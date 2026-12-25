/*
 * Nama File: penilaianKategoriController.js
 * Fungsi: Controller kategori nilai akademik (CRUD + validasi overlap + batch upsert).
 * FIX: 
 *   1. Batch upsert pakai transaction (aman dari partial failure)
 *   2. Hapus existing dengan 1 query (lebih cepat dari loop)
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 * Update: 20 Des 2026 - Fix bug overlap + tambah transaction + optimasi delete
 */

const kategoriModel = require('../../../models/guru_bidang_studi/atur_penilaian/penilaianKategoriModel');
const db = require('../../../config/db');

const MAX_CHAR_AKADEMIK = 190;

// ====== HELPER: Validasi kategori single ======
const validateKategoriItem = (c, index) => {
    const minNilai = Math.floor(parseFloat(c.min_nilai));
    const maxNilai = Math.floor(parseFloat(c.max_nilai));
    const deskripsi = (c.deskripsi || '').trim();

    if (isNaN(minNilai) || isNaN(maxNilai)) {
        return { valid: false, message: `Baris ${index + 1}: Nilai harus angka` };
    }
    if (minNilai < 0 || maxNilai > 100) {
        return { valid: false, message: `Baris ${index + 1}: Nilai harus di antara 0 dan 100` };
    }
    if (minNilai >= maxNilai) {
        return { valid: false, message: `Baris ${index + 1}: Min (${minNilai}) harus < Max (${maxNilai})` };
    }
    if (maxNilai - minNilai < 3) {
        return { valid: false, message: `Baris ${index + 1}: Rentang terlalu sempit (selisih minimal 3, mis. 0–3)` };
    }
    if (deskripsi.length < 3) {
        return { valid: false, message: `Baris ${index + 1}: Deskripsi minimal 3 karakter` };
    }
    if (deskripsi.length > MAX_CHAR_AKADEMIK) {
        return { valid: false, message: `Baris ${index + 1}: Deskripsi maksimal ${MAX_CHAR_AKADEMIK} karakter` };
    }
    return { valid: true, minNilai, maxNilai, deskripsi };
};

// ====== HELPER: Cek overlap antar kategori baru ======
const cekOverlapInternal = (categories) => {
    const sorted = [...categories].sort((a, b) => a.minNilai - b.minNilai);
    for (let i = 0; i < sorted.length - 1; i++) {
        if (sorted[i].maxNilai >= sorted[i + 1].minNilai) {
            return {
                overlap: true,
                message: `Overlap: Baris ${i + 1} (${sorted[i].minNilai}–${sorted[i].maxNilai}) dan baris ${i + 2} (${sorted[i + 1].minNilai}–${sorted[i + 1].maxNilai})`
            };
        }
    }
    return { overlap: false };
};

// ====== HELPER: Ambil TA aktif + jenis ======
const getTAKonteks = async () => {
    const taAktif = await kategoriModel.getTahunAjaranAktif();
    if (!taAktif) return null;
    const jenisPenilaianAktif = taAktif.status_pts === 'aktif' ? 'PTS' : (taAktif.status_pas === 'aktif' ? 'PAS' : null);
    return { taAktif, semesterId: taAktif.id_tahun_ajaran, jenisPenilaianAktif };
};

// ====== ENDPOINTS ======

// GET /kategori-akademik - Ambil daftar kategori nilai akademik
exports.getKategoriAkademik = async (req, res) => {
    try {
        const { mapel_id, kelas_id } = req.query;

        if (!mapel_id || !kelas_id) {
            return res.status(400).json({ success: false, message: 'Parameter mapel_id dan kelas_id wajib diisi' });
        }

        const mapelIdNum = parseInt(mapel_id, 10);
        const kelasIdNum = parseInt(kelas_id, 10);

        if (isNaN(mapelIdNum) || mapelIdNum <= 0) {
            return res.status(400).json({ success: false, message: 'mapel_id tidak valid' });
        }
        if (isNaN(kelasIdNum) || kelasIdNum <= 0) {
            return res.status(400).json({ success: false, message: 'kelas_id tidak valid' });
        }

        const konteks = await getTAKonteks();
        if (!konteks) {
            return res.status(400).json({ success: false, message: 'Tidak ada semester aktif' });
        }

        const kategori = await kategoriModel.getKategoriByMapel(mapelIdNum, konteks.semesterId, kelasIdNum, konteks.jenisPenilaianAktif);
        const coverage = await kategoriModel.cekCoverage0to100(mapelIdNum, konteks.semesterId, kelasIdNum, konteks.jenisPenilaianAktif);

        res.json({
            success: true,
            data: kategori,
            coverage,
            mapel: req.penugasanMapel?.nama_mapel || 'Mata Pelajaran',
            kelas_id: kelasIdNum,
            jenis_penilaian: konteks.jenisPenilaianAktif
        });
    } catch (err) {
        console.error('Error getKategoriAkademik:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil kategori akademik' });
    }
};

// POST /kategori-akademik - Tambah kategori nilai akademik baru (single)
exports.createKategoriAkademik = async (req, res) => {
    try {
        const { min_nilai, max_nilai, deskripsi, mapel_id, kelas_id } = req.body;

        const minNilai = Math.floor(parseFloat(min_nilai));
        const maxNilai = Math.floor(parseFloat(max_nilai));

        if (isNaN(minNilai) || isNaN(maxNilai)) {
            return res.status(400).json({ success: false, message: 'Nilai minimum dan maksimum harus berupa angka' });
        }
        if (minNilai < 0 || maxNilai > 100) {
            return res.status(400).json({ success: false, message: 'Nilai harus antara 0 sampai 100' });
        }
        if (minNilai >= maxNilai) {
            return res.status(400).json({ success: false, message: `Nilai minimum (${minNilai}) harus lebih kecil dari nilai maksimum (${maxNilai})` });
        }
        if (!deskripsi || deskripsi.trim().length < 3) {
            return res.status(400).json({ success: false, message: 'Deskripsi minimal 3 karakter' });
        }
        if (deskripsi.trim().length > MAX_CHAR_AKADEMIK) {
            return res.status(400).json({ success: false, message: `Deskripsi maksimal ${MAX_CHAR_AKADEMIK} karakter (saat ini ${deskripsi.trim().length})` });
        }

        const cleanDeskripsi = deskripsi.trim();
        const mapelIdNum = parseInt(mapel_id, 10);
        if (isNaN(mapelIdNum) || mapelIdNum <= 0) {
            return res.status(400).json({ success: false, message: 'mapel_id tidak valid' });
        }

        const kelasIdNum = parseInt(kelas_id, 10);
        if (isNaN(kelasIdNum) || kelasIdNum <= 0) {
            return res.status(400).json({ success: false, message: 'kelas_id tidak valid' });
        }

        const konteks = await getTAKonteks();
        if (!konteks) {
            return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        }

        const overlaps = await kategoriModel.cekRangeOverlap(mapelIdNum, konteks.semesterId, minNilai, maxNilai, kelasIdNum, null, konteks.jenisPenilaianAktif);
        if (overlaps.length > 0) {
            const overlapList = overlaps.map(o => `"${o.deskripsi}" (${o.min_nilai}-${o.max_nilai})`).join(', ');
            return res.status(400).json({ success: false, message: `Range nilai ${minNilai}-${maxNilai} tidak bisa digunakan karena sudah ada kategori lain: ${overlapList}.` });
        }

        const userId = req.user.id;
        const isValid = await kategoriModel.validateGuruMapel(userId, mapelIdNum, konteks.semesterId);
        if (!isValid) {
            return res.status(403).json({ success: false, message: 'Anda tidak mengajar mata pelajaran ini' });
        }

        const result = await kategoriModel.createKategori({
            mapel_id: mapelIdNum,
            semester_id: konteks.semesterId,
            min_nilai: minNilai,
            max_nilai: maxNilai,
            deskripsi: cleanDeskripsi,
            kelas_id: kelasIdNum,
            jenis_penilaian: konteks.jenisPenilaianAktif
        });

        res.json({
            success: true,
            message: 'Kategori berhasil ditambahkan',
            id: result.insertId,
            mapel: req.penugasanMapel?.nama_mapel,
            jenis_penilaian: konteks.jenisPenilaianAktif
        });
    } catch (err) {
        console.error('Error createKategoriAkademik:', err);
        res.status(500).json({ success: false, message: 'Gagal menambah kategori' });
    }
};

// POST /kategori-akademik/batch - Batch upsert kategori (FIX: transaction + single delete)
exports.batchUpsertKategoriAkademik = async (req, res) => {
    const connection = await db.getConnection();
    try {
        const { mapel_id, kelas_id, categories } = req.body;

        if (!mapel_id || !kelas_id) {
            return res.status(400).json({ success: false, message: 'mapel_id dan kelas_id wajib diisi' });
        }
        if (!Array.isArray(categories) || categories.length === 0) {
            return res.status(400).json({ success: false, message: 'categories harus array tidak kosong' });
        }

        const mapelIdNum = parseInt(mapel_id, 10);
        const kelasIdNum = parseInt(kelas_id, 10);
        const userId = req.user.id;

        if (isNaN(mapelIdNum) || mapelIdNum <= 0) {
            return res.status(400).json({ success: false, message: 'mapel_id tidak valid' });
        }
        if (isNaN(kelasIdNum) || kelasIdNum <= 0) {
            return res.status(400).json({ success: false, message: 'kelas_id tidak valid' });
        }

        const konteks = await getTAKonteks();
        if (!konteks) {
            return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        }

        // Validasi akses guru
        const isValid = await kategoriModel.validateGuruMapel(userId, mapelIdNum, konteks.semesterId);
        if (!isValid) {
            return res.status(403).json({ success: false, message: 'Anda tidak mengajar mata pelajaran ini' });
        }

        // Validasi setiap kategori
        const parsedCategories = [];
        for (let i = 0; i < categories.length; i++) {
            const v = validateKategoriItem(categories[i], i);
            if (!v.valid) {
                return res.status(400).json({ success: false, message: v.message });
            }
            parsedCategories.push(v);
        }

        // Cek overlap antar kategori baru saja
        const internalOverlap = cekOverlapInternal(parsedCategories);
        if (internalOverlap.overlap) {
            return res.status(400).json({ success: false, message: internalOverlap.message });
        }

        // ✅ FIX #1: Mulai transaction
        await connection.beginTransaction();

        try {
            // ✅ FIX #2: Hapus SEMUA existing dengan 1 query (lebih cepat dari loop)
            await connection.execute(
                `DELETE FROM konfigurasi_nilai_rapor 
                 WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ? AND jenis_penilaian = ?`,
                [mapelIdNum, konteks.semesterId, kelasIdNum, konteks.jenisPenilaianAktif]
            );

            // Insert semua kategori baru
            for (const c of parsedCategories) {
                await connection.execute(
                    `INSERT INTO konfigurasi_nilai_rapor 
                     (mapel_id, kelas_id, tahun_ajaran_id, jenis_penilaian, min_nilai, max_nilai, deskripsi, urutan) 
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [mapelIdNum, kelasIdNum, konteks.semesterId, konteks.jenisPenilaianAktif, c.minNilai, c.maxNilai, c.deskripsi, 0]
                );
            }

            // ✅ FIX #1: Commit transaction (simpan semua perubahan)
            await connection.commit();
        } catch (err) {
            // ✅ FIX #1: Rollback jika ada error (kembali ke kondisi awal)
            await connection.rollback();
            throw err;
        }

        res.json({
            success: true,
            message: `${categories.length} kategori berhasil disimpan`,
            mapel: req.penugasanMapel?.nama_mapel,
            kelas_id: kelasIdNum,
            jenis_penilaian: konteks.jenisPenilaianAktif
        });
    } catch (err) {
        console.error('Error batchUpsertKategoriAkademik:', err);
        res.status(500).json({ success: false, message: err.message || 'Gagal menyimpan kategori' });
    } finally {
        connection.release();
    }
};

// PUT /kategori-akademik/:id - Update kategori nilai akademik
exports.updateKategoriAkademik = async (req, res) => {
    try {
        const { id } = req.params;
        const { min_nilai, max_nilai, deskripsi } = req.body;

        const minNilai = Math.floor(parseFloat(min_nilai));
        const maxNilai = Math.floor(parseFloat(maxNilai));

        if (isNaN(minNilai) || isNaN(maxNilai)) {
            return res.status(400).json({ success: false, message: 'Nilai minimum dan maksimum harus berupa angka' });
        }
        if (minNilai < 0 || maxNilai > 100) {
            return res.status(400).json({ success: false, message: 'Nilai harus antara 0 sampai 100' });
        }
        if (minNilai >= maxNilai) {
            return res.status(400).json({ success: false, message: `Nilai minimum (${minNilai}) harus lebih kecil dari nilai maksimum (${maxNilai})` });
        }
        if (!deskripsi || deskripsi.trim().length < 3) {
            return res.status(400).json({ success: false, message: 'Deskripsi minimal 3 karakter' });
        }
        if (deskripsi.trim().length > MAX_CHAR_AKADEMIK) {
            return res.status(400).json({ success: false, message: `Deskripsi maksimal ${MAX_CHAR_AKADEMIK} karakter (saat ini ${deskripsi.trim().length})` });
        }

        const cleanDeskripsi = deskripsi.trim();
        const konteks = await getTAKonteks();
        if (!konteks) {
            return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        }

        const existing = await kategoriModel.getKategoriById(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
        }

        const existingMin = Math.floor(parseFloat(existing.min_nilai));
        const existingMax = Math.floor(parseFloat(existing.max_nilai));
        const existingDeskripsi = (existing.deskripsi || '').trim();

        if (existingMin === minNilai && existingMax === maxNilai && existingDeskripsi === cleanDeskripsi) {
            return res.status(200).json({ success: true, message: 'Data sudah sesuai, tidak ada perubahan yang diperlukan' });
        }

        const overlaps = await kategoriModel.cekRangeOverlap(existing.mapel_id, konteks.semesterId, minNilai, maxNilai, existing.kelas_id, id, konteks.jenisPenilaianAktif);
        if (overlaps.length > 0) {
            const overlapList = overlaps.map(o => `"${o.deskripsi}" (${o.min_nilai}-${o.max_nilai})`).join(', ');
            return res.status(400).json({ success: false, message: `Range nilai ${minNilai}-${maxNilai} tidak bisa digunakan karena sudah ada kategori lain: ${overlapList}.` });
        }

        const userId = req.user.id;
        const isValid = await kategoriModel.validateGuruMapel(userId, existing.mapel_id, konteks.semesterId);
        if (!isValid) {
            return res.status(403).json({ success: false, message: 'Anda tidak mengajar mata pelajaran ini' });
        }

        const affectedRows = await kategoriModel.updateKategori(id, { min_nilai: minNilai, max_nilai: maxNilai, deskripsi: cleanDeskripsi });
        if (affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
        }

        res.json({ success: true, message: 'Kategori akademik berhasil diperbarui', mapel: req.penugasanMapel?.nama_mapel });
    } catch (err) {
        console.error('Error updateKategoriAkademik:', err);
        res.status(500).json({ success: false, message: 'Gagal memperbarui kategori' });
    }
};

// DELETE /kategori-akademik/:id - Hapus kategori nilai akademik
exports.deleteKategoriAkademik = async (req, res) => {
    try {
        const { id } = req.params;

        const konteks = await getTAKonteks();
        if (!konteks) {
            return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        }

        const kategori = await kategoriModel.getKategoriById(id);
        if (!kategori) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
        }

        const userId = req.user.id;
        const isValid = await kategoriModel.validateGuruMapel(userId, kategori.mapel_id, konteks.semesterId);
        if (!isValid) {
            return res.status(403).json({ success: false, message: 'Anda tidak mengajar mata pelajaran ini' });
        }

        const affectedRows = await kategoriModel.deleteKategori(id);
        if (affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan' });
        }

        res.json({ success: true, message: 'Kategori berhasil dihapus', mapel: req.penugasanMapel?.nama_mapel });
    } catch (err) {
        console.error('Error deleteKategoriAkademik:', err);
        res.status(500).json({ success: false, message: 'Gagal menghapus kategori' });
    }
};