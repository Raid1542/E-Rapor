/*
 * Nama File: aturPenilaianController.js
 * Fungsi: Controller CRUD konfigurasi penilaian Guru Al-Qur'an (bobot & kategori).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 4 Desember 2026
 */

const model = require("../../models/guru_alquran/aturPenilaianModel");
const db = require("../../config/db");

const MAX_CHAR_DESKRIPSI = 200;

// Cek akses guru ke kelompok
const cekAksesKelompok = async (userId, kelompokId, tahunAjaranIndukId) => {
    const [rows] = await db.execute(
        `SELECT id_kelompok FROM kelompok_alquran 
         WHERE id_kelompok = ? AND user_id = ? AND id_tahun_ajaran_induk = ?`,
        [kelompokId, userId, tahunAjaranIndukId]
    );
    return rows.length > 0;
};

// Cek status periode aktif (untuk guard bobot PTS)
const getPeriodeStatusAktif = async () => {
    const [rows] = await db.execute(
        `SELECT status_pts, status_pas FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`
    );
    return rows[0] || null;
};

// Validasi 1 item bobot
const validateBobotItem = (b) => {
    if (!b.komponen_id || b.bobot === undefined) {
        return { valid: false, message: 'Data bobot tidak lengkap' };
    }
    const num = parseFloat(b.bobot);
    if (isNaN(num) || num < 0 || num > 100) {
        return { valid: false, message: `Bobot komponen ID ${b.komponen_id} harus antara 0-100` };
    }
    return { valid: true };
};

// Validasi total bobot = 100%
const validateTotalBobot = (bobotList) => {
    const total = bobotList.reduce((sum, b) => sum + (parseFloat(b.bobot) || 0), 0);
    const valid = Math.abs(total - 100) <= 0.01;
    return { valid, total, message: valid ? '' : `Total bobot harus tepat 100%. Saat ini: ${total.toFixed(2)}%` };
};

// GET /komponen — ambil semua komponen penilaian
exports.getKomponenPenilaian = async (req, res) => {
    try {
        const komponen = await model.getKomponenPenilaian();
        return res.json({ success: true, data: komponen });
    } catch (err) {
        console.error("Error getKomponenPenilaian guru_alquran:", err);
        return res.status(500).json({ success: false, message: "Gagal mengambil komponen penilaian" });
    }
};

// GET /bobot — ambil bobot per mapel/kelompok/jenis
exports.getBobot = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;

        const komponenList = await model.getKomponenPenilaian();
        if (komponenList.length === 0) {
            return res.status(404).json({ success: false, message: "Komponen penilaian belum diatur" });
        }

        const bobotRows = await model.getBobot(kelompokId, mapelId, tahunAjaranId, jenisPenilaian);
        const bobotMap = new Map();
        bobotRows.forEach((b) => bobotMap.set(b.komponen_id, parseFloat(b.bobot) || 0));

        const data = komponenList.map((k) => ({
            komponen_id: k.id_komponen,
            nama_komponen: k.nama_komponen,
            bobot: bobotMap.get(k.id_komponen) || 0,
        }));

        return res.json({ success: true, data });
    } catch (err) {
        console.error("Error getBobot guru_alquran:", err);
        return res.status(500).json({ success: false, message: "Gagal mengambil bobot" });
    }
};

// PUT /bobot — simpan bobot (guard: tolak save PTS saat periode PTS aktif)
exports.updateBobot = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const userId = req.user.id;
        const bobotList = req.body.bobot || req.body;

        const hasAccess = await cekAksesKelompok(userId, kelompokId, tahunAjaranIndukId);
        if (!hasAccess) {
            return res.status(403).json({ success: false, message: "Akses ditolak. Kelompok bukan milik Anda." });
        }

        // Guard: tolak save bobot PTS saat periode PTS aktif
        if (jenisPenilaian === 'PTS') {
            const periode = await getPeriodeStatusAktif();
            if (periode && periode.status_pts === 'aktif') {
                return res.status(403).json({
                    success: false,
                    code: 'PTS_BOBOT_LOCKED',
                    message: 'Bobot PTS terkunci saat periode PTS aktif. Sistem otomatis menetapkan PTS = 100%.'
                });
            }
        }

        if (!Array.isArray(bobotList) || bobotList.length === 0) {
            return res.status(400).json({ success: false, message: "Data bobot tidak valid" });
        }

        for (const b of bobotList) {
            const check = validateBobotItem(b);
            if (!check.valid) return res.status(400).json({ success: false, message: check.message });
        }

        const totalCheck = validateTotalBobot(bobotList);
        if (!totalCheck.valid) {
            return res.status(400).json({ success: false, code: "BOBOT_NOT_100", message: totalCheck.message });
        }

        await model.saveBobot(kelompokId, mapelId, tahunAjaranId, jenisPenilaian, bobotList);
        return res.json({ success: true, message: `Bobot penilaian ${jenisPenilaian} berhasil disimpan` });
    } catch (err) {
        console.error("Error updateBobot guru_alquran:", err);
        return res.status(500).json({ success: false, message: "Gagal menyimpan bobot" });
    }
};

// GET /kategori — ambil kategori + coverage 0-100
exports.getKategori = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;

        const kategori = await model.getKategori(kelompokId, mapelId, tahunAjaranId, jenisPenilaian);
        const coverage = await model.cekCoverage0to100(kelompokId, mapelId, tahunAjaranId, jenisPenilaian);

        const cleanKategori = kategori.map(k => ({
            ...k,
            min_nilai: Math.round(parseFloat(k.min_nilai)),
            max_nilai: Math.round(parseFloat(k.max_nilai)),
        }));

        return res.json({
            success: true,
            data: cleanKategori,
            coverage,
            jenis_penilaian: jenisPenilaian,
        });
    } catch (err) {
        console.error("Error getKategori guru_alquran:", err);
        return res.status(500).json({ success: false, message: "Gagal mengambil kategori" });
    }
};

// POST /kategori — tambah 1 kategori
exports.createKategori = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const userId = req.user.id;
        const { min_nilai, max_nilai, deskripsi, urutan } = req.body;

        const hasAccess = await cekAksesKelompok(userId, kelompokId, tahunAjaranIndukId);
        if (!hasAccess) {
            return res.status(403).json({ success: false, message: "Akses ditolak. Kelompok bukan milik Anda." });
        }

        const minNilai = Math.round(parseFloat(min_nilai));
        const maxNilai = Math.round(parseFloat(max_nilai));

        if (isNaN(minNilai) || isNaN(maxNilai)) return res.status(400).json({ success: false, message: "Nilai harus angka" });
        if (minNilai < 0 || maxNilai > 100) return res.status(400).json({ success: false, message: "Nilai harus 0-100" });
        if (minNilai >= maxNilai) return res.status(400).json({ success: false, message: `Min (${minNilai}) harus < Max (${maxNilai})` });
        if (maxNilai - minNilai < 3) return res.status(400).json({ success: false, message: "Range minimal 3 poin" });
        if (!deskripsi || deskripsi.trim().length < 3) return res.status(400).json({ success: false, message: "Deskripsi minimal 3 karakter" });
        if (deskripsi.trim().length > MAX_CHAR_DESKRIPSI) return res.status(400).json({ success: false, message: `Deskripsi maksimal ${MAX_CHAR_DESKRIPSI} karakter` });

        const overlaps = await model.cekOverlapKategori(kelompokId, mapelId, tahunAjaranId, jenisPenilaian, minNilai, maxNilai);
        if (overlaps.length > 0) {
            return res.status(400).json({
                success: false, code: "RANGE_OVERLAP",
                message: `Range ${minNilai}-${maxNilai} sudah digunakan oleh "${overlaps[0].deskripsi}"`,
            });
        }

        const urutanFinal = urutan || (await model.getKategori(kelompokId, mapelId, tahunAjaranId, jenisPenilaian)).length + 1;
        const newId = await model.createKategori(kelompokId, mapelId, tahunAjaranId, jenisPenilaian, minNilai, maxNilai, deskripsi.trim(), urutanFinal);

        return res.status(201).json({ success: true, message: `Kategori ${jenisPenilaian} berhasil ditambahkan`, id: newId });
    } catch (err) {
        console.error("Error createKategori guru_alquran:", err);
        return res.status(500).json({ success: false, message: "Gagal menambah kategori" });
    }
};

// PUT /kategori/:id — update 1 kategori
exports.updateKategori = async (req, res) => {
    try {
        const { id } = req.params;
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const userId = req.user.id;
        const { min_nilai, max_nilai, deskripsi } = req.body;

        const hasAccess = await cekAksesKelompok(userId, kelompokId, tahunAjaranIndukId);
        if (!hasAccess) {
            return res.status(403).json({ success: false, message: "Akses ditolak. Kelompok bukan milik Anda." });
        }

        const minNilai = Math.round(parseFloat(min_nilai));
        const maxNilai = Math.round(parseFloat(max_nilai));

        if (isNaN(minNilai) || isNaN(maxNilai)) return res.status(400).json({ success: false, message: "Nilai harus angka" });
        if (minNilai < 0 || maxNilai > 100) return res.status(400).json({ success: false, message: "Nilai harus 0-100" });
        if (minNilai >= maxNilai) return res.status(400).json({ success: false, message: `Min (${minNilai}) harus < Max (${maxNilai})` });
        if (maxNilai - minNilai < 3) return res.status(400).json({ success: false, message: "Range minimal 3 poin" });
        if (!deskripsi || deskripsi.trim().length < 3) return res.status(400).json({ success: false, message: "Deskripsi minimal 3 karakter" });
        if (deskripsi.trim().length > MAX_CHAR_DESKRIPSI) return res.status(400).json({ success: false, message: `Deskripsi maksimal ${MAX_CHAR_DESKRIPSI} karakter` });

        const overlaps = await model.cekOverlapKategori(kelompokId, mapelId, tahunAjaranId, jenisPenilaian, minNilai, maxNilai, parseInt(id, 10));
        if (overlaps.length > 0) {
            return res.status(400).json({
                success: false, code: "RANGE_OVERLAP",
                message: `Range ${minNilai}-${maxNilai} sudah digunakan oleh "${overlaps[0].deskripsi}"`,
            });
        }

        await model.updateKategori(id, minNilai, maxNilai, deskripsi.trim());
        return res.json({ success: true, message: `Kategori ${jenisPenilaian} berhasil diperbarui` });
    } catch (err) {
        console.error("Error updateKategori guru_alquran:", err);
        return res.status(500).json({ success: false, message: "Gagal memperbarui kategori" });
    }
};

// DELETE /kategori/:id — hapus 1 kategori
exports.deleteKategori = async (req, res) => {
    try {
        const { id } = req.params;
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const userId = req.user.id;

        const hasAccess = await cekAksesKelompok(userId, kelompokId, tahunAjaranIndukId);
        if (!hasAccess) {
            return res.status(403).json({ success: false, message: "Akses ditolak. Kelompok bukan milik Anda." });
        }

        await model.deleteKategori(id);
        return res.json({ success: true, message: `Kategori ${jenisPenilaian} berhasil dihapus` });
    } catch (err) {
        console.error("Error deleteKategori guru_alquran:", err);
        return res.status(500).json({ success: false, message: "Gagal menghapus kategori" });
    }
};

// POST /kategori-batch — simpan semua kategori sekaligus (delete + insert ulang)
exports.saveBatchKategori = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const userId = req.user.id;
        const { categories } = req.body;

        const hasAccess = await cekAksesKelompok(userId, kelompokId, tahunAjaranIndukId);
        if (!hasAccess) {
            return res.status(403).json({ success: false, message: "Akses ditolak. Kelompok bukan milik Anda." });
        }

        if (!Array.isArray(categories) || categories.length === 0) {
            return res.status(400).json({ success: false, message: "Data kategori tidak valid" });
        }

        // Validasi per kategori
        for (let i = 0; i < categories.length; i++) {
            const cat = categories[i];
            const minNilai = Math.round(parseFloat(cat.min_nilai));
            const maxNilai = Math.round(parseFloat(cat.max_nilai));

            if (isNaN(minNilai) || isNaN(maxNilai)) return res.status(400).json({ success: false, message: `Kategori ${i + 1}: Nilai harus angka` });
            if (minNilai < 0 || maxNilai > 100) return res.status(400).json({ success: false, message: `Kategori ${i + 1}: Nilai harus 0-100` });
            if (minNilai >= maxNilai) return res.status(400).json({ success: false, message: `Kategori ${i + 1}: Min harus < Max` });
            if (maxNilai - minNilai < 3) return res.status(400).json({ success: false, message: `Kategori ${i + 1}: Range minimal 3 poin` });
            if (!cat.deskripsi || cat.deskripsi.trim().length < 3) return res.status(400).json({ success: false, message: `Kategori ${i + 1}: Deskripsi minimal 3 karakter` });
            if (cat.deskripsi.trim().length > MAX_CHAR_DESKRIPSI) return res.status(400).json({ success: false, message: `Kategori ${i + 1}: Deskripsi maksimal ${MAX_CHAR_DESKRIPSI} karakter` });
        }

        // Cek overlap antar kategori
        for (let i = 0; i < categories.length; i++) {
            for (let j = i + 1; j < categories.length; j++) {
                const minI = Math.round(parseFloat(categories[i].min_nilai));
                const maxI = Math.round(parseFloat(categories[i].max_nilai));
                const minJ = Math.round(parseFloat(categories[j].min_nilai));
                const maxJ = Math.round(parseFloat(categories[j].max_nilai));
                if (minI < maxJ && maxI > minJ) {
                    return res.status(400).json({
                        success: false, code: "RANGE_OVERLAP",
                        message: `Overlap antara kategori ${i + 1} (${minI}-${maxI}) dan ${j + 1} (${minJ}-${maxJ})`,
                    });
                }
            }
        }

        // Transaction: delete semua → insert ulang
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            await connection.execute(
                `DELETE FROM konfigurasi_alquran_kategori 
                 WHERE mapel_id = ? AND kelompok_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ?`,
                [mapelId, kelompokId, tahunAjaranId, jenisPenilaian]
            );

            let urutan = 1;
            for (const cat of categories) {
                await connection.execute(
                    `INSERT INTO konfigurasi_alquran_kategori 
                     (mapel_id, kelompok_id, tahun_ajaran_id, jenis_penilaian, min_nilai, max_nilai, deskripsi, urutan, is_active) 
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
                    [
                        mapelId, kelompokId, tahunAjaranId, jenisPenilaian,
                        Math.round(parseFloat(cat.min_nilai)),
                        Math.round(parseFloat(cat.max_nilai)),
                        cat.deskripsi.trim(), urutan++,
                    ]
                );
            }

            await connection.commit();
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }

        return res.json({ success: true, message: `${categories.length} kategori ${jenisPenilaian} berhasil disimpan` });
    } catch (err) {
        console.error("Error saveBatchKategori guru_alquran:", err);
        return res.status(500).json({ success: false, message: "Gagal menyimpan batch kategori" });
    }
};

// GET /periode-aktif — ambil info periode tahun ajaran aktif
exports.getPeriodeAktif = async (req, res) => {
    try {
        const periode = await model.getPeriodeAktif();
        if (!periode) {
            return res.status(404).json({ success: false, message: "Tidak ada tahun ajaran aktif" });
        }
        return res.json({ success: true, data: periode });
    } catch (err) {
        console.error("Error getPeriodeAktif guru_alquran:", err);
        return res.status(500).json({ success: false, message: "Gagal mengambil periode aktif" });
    }
};