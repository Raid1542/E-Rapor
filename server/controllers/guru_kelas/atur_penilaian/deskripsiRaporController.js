/**
 * Nama File: deskripsiRaporController.js
 * Fungsi: Controller untuk Tab Deskripsi Rapor PTS.
 *         Khusus PTS, mendukung nilai desimal, dan auto-lock jika bukan PTS.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 */

const model = require('../../../models/guru_kelas/atur_penilaian/model');
const { recomputeDeskripsiRaporPTS } = require('./helpers');
const db = require('../../../config/db');

// ====== KONSTANTA ======
const MAX_CHAR_DESKRIPSI = 200;
const MIN_CHAR_DESKRIPSI = 3;

// ====== HELPER VALIDASI INTERNAL ======

/**
 * Validasi data input deskripsi (mendukung desimal).
 */
const validateDeskripsiData = (minNilai, maxNilai, deskripsi) => {
    const min = parseFloat(minNilai);
    const max = parseFloat(maxNilai);
    const desc = deskripsi ? deskripsi.trim() : '';

    if (isNaN(min) || isNaN(max)) return { valid: false, message: 'Nilai harus berupa angka.' };
    if (min < 0 || max > 100) return { valid: false, message: 'Nilai harus antara 0 sampai 100.' };
    if (min >= max) return { valid: false, message: `Min (${min}) harus lebih kecil dari Max (${max}).` };
    
    // Tidak ada validasi MIN_RANGE ketat seperti akademik, karena ini rata-rata desimal
    // Tapi minimal harus ada selisih (misal 0.01)
    if (max - min <= 0) return { valid: false, message: 'Range nilai tidak valid.' };

    if (desc.length < MIN_CHAR_DESKRIPSI) return { valid: false, message: 'Deskripsi minimal 3 karakter.' };
    if (desc.length > MAX_CHAR_DESKRIPSI) return { valid: false, message: `Deskripsi maksimal ${MAX_CHAR_DESKRIPSI} karakter.` };

    return { valid: true, min, max, desc };
};

/**
 * 🛡️ SATPAM PERIODE: HANYA PTS
 */
const checkPTSAccess = (taAktif) => {
    if (taAktif.status_pts !== 'aktif') {
        return { 
            allowed: false, 
            message: 'Deskripsi Rapor PTS hanya dapat diatur saat periode PTS aktif.' 
        };
    }
    return { allowed: true };
};

// ====== ENDPOINTS ======

/**
 * GET /deskripsi-rata-rata
 * Ambil config deskripsi + info coverage (0.00 - 100.00).
 */
exports.getDeskripsiRataRata = async (req, res) => {
    try {
        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur.' });

        // Cek akses (Read-only jika bukan PTS, tapi data tetap bisa dilihat)
        // Kita tidak block GET, hanya block POST/PUT/DELETE
        
        const kelasInfo = await model.getKelasWali(req.user.id, taAktif.id_tahun_ajaran);
        if (!kelasInfo) return res.status(403).json({ success: false, message: 'Anda belum ditugaskan sebagai guru kelas.' });
        const kelasId = kelasInfo.kelas_id;

        const kategori = await model.getDeskripsiRataRata(taAktif.id_tahun_ajaran, taAktif.semester, kelasId);

        // Hitung Coverage (Desimal)
        let coverage = { covered: false, gaps: [] };
        if (kategori.length > 0) {
            const sorted = [...kategori].sort((a, b) => a.min_nilai - b.min_nilai);
            
            // Cek awal (0.00)
            if (parseFloat(sorted[0].min_nilai) > 0.01) {
                coverage.gaps.push(`0.00-${(parseFloat(sorted[0].min_nilai) - 0.01).toFixed(2)}`);
            }
            
            // Cek tengah
            for (let i = 0; i < sorted.length - 1; i++) {
                const currentMax = parseFloat(sorted[i].max_nilai);
                const nextMin = parseFloat(sorted[i + 1].min_nilai);
                if (nextMin > currentMax + 0.01) {
                    coverage.gaps.push(`${(currentMax + 0.01).toFixed(2)}-${(nextMin - 0.01).toFixed(2)}`);
                }
            }

            // Cek akhir (100.00)
            const lastMax = parseFloat(sorted[sorted.length - 1].max_nilai);
            if (lastMax < 99.99) {
                coverage.gaps.push(`${(lastMax + 0.01).toFixed(2)}-100.00`);
            }

            coverage.covered = coverage.gaps.length === 0;
        } else {
            coverage.gaps.push('0.00-100.00');
        }

        res.json({ success: true, data: kategori, coverage });

    } catch (err) {
        console.error('Error getDeskripsiRataRata:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil deskripsi rata-rata.' });
    }
};

/**
 * POST /deskripsi-rata-rata/batch
 * Simpan SEMUA deskripsi sekaligus (Fitur "Edit Semua").
 * Endpoint utama untuk tab ini.
 */
exports.saveBatchDeskripsiRataRata = async (req, res) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const { categories } = req.body;

        if (!Array.isArray(categories) || categories.length === 0) {
            throw new Error('Data kategori tidak valid (harus array).');
        }

        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif) throw new Error('Tahun ajaran aktif belum diatur.');

        // 🛡️ Cek Akses: HANYA PTS
        const access = checkPTSAccess(taAktif);
        if (!access.allowed) throw new Error(access.message);

        const kelasInfo = await model.getKelasWali(req.user.id, taAktif.id_tahun_ajaran);
        if (!kelasInfo) throw new Error('Anda belum ditugaskan sebagai guru kelas.');
        const kelasId = kelasInfo.kelas_id;

        // 1. Validasi Data
        const validatedCats = [];
        for (let i = 0; i < categories.length; i++) {
            const cat = categories[i];
            const v = validateDeskripsiData(cat.min_nilai, cat.max_nilai, cat.deskripsi);
            if (!v.valid) throw new Error(`Baris ${i + 1}: ${v.message}`);
            validatedCats.push(v);
        }

        // 2. Cek Overlap Antar Data Baru
        for (let i = 0; i < validatedCats.length; i++) {
    for (let j = i + 1; j < validatedCats.length; j++) {
        const a = validatedCats[i];
        const b = validatedCats[j];
        if (a.min <= b.max && a.max >= b.min) {
            throw new Error(`Rentang nilai pada baris ${i + 1} (${a.min}-${a.max}) dan baris ${j + 1} (${b.min}-${b.max}) saling tumpang tindih. Pastikan setiap nilai hanya masuk ke satu kategori.`);
        }
    }
}

        // 3. Hapus Data Lama (Batch Delete)
        await connection.execute(
            `DELETE FROM kategori_deskripsi_rata_rata 
             WHERE tahun_ajaran_id = ? AND semester = ? AND kelas_id = ?`,
            [taAktif.id_tahun_ajaran, taAktif.semester, kelasId]
        );

        // 4. Insert Data Baru
        let urutan = 1;
        for (const cat of validatedCats) {
            await connection.execute(
                `INSERT INTO kategori_deskripsi_rata_rata 
                 (tahun_ajaran_id, semester, kelas_id, rentang_min, rentang_max, deskripsi, urutan) 
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [taAktif.id_tahun_ajaran, taAktif.semester, kelasId, cat.min, cat.max, cat.desc, urutan++]
            );
        }

        await connection.commit();

        // 5. Recompute Deskripsi Rapor PTS (Background)
        try { 
            await recomputeDeskripsiRaporPTS(kelasId, taAktif.id_tahun_ajaran, taAktif.semester); 
        } catch (e) { 
            console.warn('Recompute warning:', e.message); 
        }

        res.json({ success: true, message: `${categories.length} deskripsi berhasil disimpan.` });

    } catch (err) {
        await connection.rollback();
        console.error('Error saveBatchDeskripsiRataRata:', err);
        res.status(400).json({ success: false, message: err.message || 'Gagal menyimpan batch.' });
    } finally {
        connection.release();
    }
};

/**
 * DELETE /deskripsi-rata-rata/:id
 * Hapus 1 kategori (Opsional, biasanya pakai batch).
 */
exports.deleteDeskripsiRataRata = async (req, res) => {
    try {
        const { id } = req.params;
        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur.' });

        const access = checkPTSAccess(taAktif);
        if (!access.allowed) return res.status(403).json({ success: false, message: access.message });

        const kelasInfo = await model.getKelasWali(req.user.id, taAktif.id_tahun_ajaran);
        if (!kelasInfo) return res.status(403).json({ success: false, message: 'Anda belum ditugaskan sebagai guru kelas.' });
        const kelasId = kelasInfo.kelas_id;

        await model.deleteDeskripsiRataRata(id, kelasId);

        res.json({ success: true, message: 'Deskripsi berhasil dihapus.' });

    } catch (err) {
        console.error('Error deleteDeskripsiRataRata:', err);
        res.status(500).json({ success: false, message: 'Gagal menghapus deskripsi.' });
    }
};