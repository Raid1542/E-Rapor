/*
 * Nama File: aturPenilaianController.js
 * Fungsi: Controller CRUD konfigurasi penilaian Guru Al-Qur'an (bobot & kategori).
 * FIX: 
 *   1. Auto-lock PTS di GET /bobot (seragam dengan GBS)
 *   2. Validasi komponen_id di PUT /bobot (cegah data palsu)
 *   3. Cek "no changes" di PUT /kategori/:id (optimasi)
 *   4. Tambah TODO untuk recompute nilai rapor
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 4 Desember 2026
 * Update: 20 Des 2026 - Fix untuk setara dengan GBS
 */

const model = require("../../models/guru_alquran/aturPenilaianModel");
const db = require("../../config/db");

const MAX_CHAR_DESKRIPSI = 200;
const MIN_RANGE_KATEGORI = 3;
const MIN_CHAR_DESKRIPSI = 3;

// Cek akses guru ke kelompok
const cekAksesKelompok = async (userId, kelompokId, tahunAjaranIndukId) => {
    const [rows] = await db.execute(
        `SELECT id_kelompok FROM kelompok_alquran WHERE id_kelompok = ? AND user_id = ? AND id_tahun_ajaran_induk = ?`,
        [kelompokId, userId, tahunAjaranIndukId],
    );
    return rows.length > 0;
};

// Cek status periode aktif
const getPeriodeStatusAktif = async () => {
    const [rows] = await db.execute(
        `SELECT status_pts, status_pas FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`,
    );
    return rows[0] || null;
};

// Validasi 1 item bobot
const validateBobotItem = (b) => {
    if (!b.komponen_id || b.bobot === undefined)
        return { valid: false, message: "Data bobot tidak lengkap" };
    const num = parseFloat(b.bobot);
    if (isNaN(num) || num < 0 || num > 100)
        return {
            valid: false,
            message: `Bobot komponen ID ${b.komponen_id} harus antara 0-100`,
        };
    return { valid: true };
};

// Validasi total bobot = 100%
const validateTotalBobot = (bobotList) => {
    const total = bobotList.reduce(
        (sum, b) => sum + (parseFloat(b.bobot) || 0),
        0,
    );
    const valid = Math.abs(total - 100) <= 0.01;
    return {
        valid,
        total,
        message: valid
            ? ""
            : `Total bobot harus tepat 100%. Saat ini: ${total.toFixed(2)}%`,
    };
};

// Validasi 1 item kategori
const validateKategoriItem = (cat, index = 0) => {
    const minNilai = Math.round(parseFloat(cat.min_nilai));
    const maxNilai = Math.round(parseFloat(cat.max_nilai));
    const deskripsi = cat.deskripsi ? cat.deskripsi.trim() : "";

    if (isNaN(minNilai) || isNaN(maxNilai))
        return {
            valid: false,
            message: `Kategori ${index + 1}: Nilai harus angka`,
        };
    if (minNilai < 0 || maxNilai > 100)
        return {
            valid: false,
            message: `Kategori ${index + 1}: Nilai harus 0-100`,
        };
    if (minNilai >= maxNilai)
        return {
            valid: false,
            message: `Kategori ${index + 1}: Min (${minNilai}) harus < Max (${maxNilai})`,
        };
    if (maxNilai - minNilai < MIN_RANGE_KATEGORI)
        return {
            valid: false,
            message: `Kategori ${index + 1}: Range minimal ${MIN_RANGE_KATEGORI} poin`,
        };
    if (!deskripsi || deskripsi.length < MIN_CHAR_DESKRIPSI)
        return {
            valid: false,
            message: `Kategori ${index + 1}: Deskripsi minimal ${MIN_CHAR_DESKRIPSI} karakter`,
        };
    if (deskripsi.length > MAX_CHAR_DESKRIPSI)
        return {
            valid: false,
            message: `Kategori ${index + 1}: Deskripsi maksimal ${MAX_CHAR_DESKRIPSI} karakter`,
        };

    return { valid: true, minNilai, maxNilai, deskripsi };
};

// Cek overlap antar kategori dalam batch
const cekOverlapBatch = (categories) => {
    for (let i = 0; i < categories.length; i++) {
        for (let j = i + 1; j < categories.length; j++) {
            const minI = Math.round(parseFloat(categories[i].min_nilai));
            const maxI = Math.round(parseFloat(categories[i].max_nilai));
            const minJ = Math.round(parseFloat(categories[j].min_nilai));
            const maxJ = Math.round(parseFloat(categories[j].max_nilai));
            if (minI < maxJ && maxI > minJ) {
                return {
                    valid: false,
                    message: `Rentang nilai pada baris ${i + 1} (${minI}–${maxI}) dan baris ${j + 1} (${minJ}–${maxJ}) saling tumpang tindih. Pastikan setiap nilai hanya masuk ke satu kategori.`,
                };
            }
        }
    }
    return { valid: true };
};

// ====== ROUTES ======

// GET /komponen
exports.getKomponenPenilaian = async (req, res) => {
    try {
        const komponen = await model.getKomponenPenilaian();
        return res.json({ success: true, data: komponen });
    } catch (err) {
        console.error("Error getKomponenPenilaian:", err);
        return res
            .status(500)
            .json({
                success: false,
                message: "Gagal mengambil komponen penilaian",
            });
    }
};

// GET /bobot
// ✅ FIX #1: Auto-lock PTS saat periode PTS aktif (seragam dengan GBS)
exports.getBobot = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;

        const komponenList = await model.getKomponenPenilaian();
        if (komponenList.length === 0) {
            return res
                .status(404)
                .json({
                    success: false,
                    message: "Komponen penilaian belum diatur",
                });
        }

        // ✅ FIX: Cek status PTS untuk auto-lock
        const periodeStatus = await getPeriodeStatusAktif();
        const isPTSLocked = periodeStatus && periodeStatus.status_pts === 'aktif';

        if (isPTSLocked) {
            // PTS aktif: return PTS=100, lainnya=0
            const ptsKomponen = komponenList.find(k => /^PTS$/i.test(k.nama_komponen));
            const data = komponenList.map((k) => ({
                komponen_id: k.id_komponen,
                nama_komponen: k.nama_komponen,
                bobot: k.id_komponen === ptsKomponen?.id_komponen ? 100 : 0,
                locked: true
            }));

            return res.json({
                success: true,
                data,
                is_locked: true,
                message: 'Bobot terkunci otomatis karena Periode PTS sedang aktif.'
            });
        }

        // PTS tidak aktif: ambil dari DB
        const bobotRows = await model.getBobot(
            kelompokId,
            mapelId,
            tahunAjaranId,
            jenisPenilaian,
        );
        const bobotMap = new Map();
        bobotRows.forEach((b) =>
            bobotMap.set(b.komponen_id, parseFloat(b.bobot) || 0),
        );

        const data = komponenList.map((k) => ({
            komponen_id: k.id_komponen,
            nama_komponen: k.nama_komponen,
            bobot: bobotMap.get(k.id_komponen) || 0,
            locked: false
        }));

        return res.json({ 
            success: true, 
            data,
            is_locked: false
        });
    } catch (err) {
        console.error("Error getBobot:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal mengambil bobot" });
    }
};

// PUT /bobot
exports.updateBobot = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const userId = req.user.id;
        const bobotList = req.body.bobot || req.body;

        const hasAccess = await cekAksesKelompok(
            userId,
            kelompokId,
            tahunAjaranIndukId,
        );
        if (!hasAccess)
            return res
                .status(403)
                .json({
                    success: false,
                    message: "Akses ditolak. Kelompok bukan milik Anda.",
                });

        // Guard: tolak save bobot PTS saat periode PTS aktif
        if (jenisPenilaian === "PTS") {
            const periode = await getPeriodeStatusAktif();
            if (periode && periode.status_pts === "aktif") {
                return res.status(403).json({
                    success: false,
                    code: "PTS_BOBOT_LOCKED",
                    message:
                        "Bobot PTS terkunci saat periode PTS aktif. Sistem otomatis menetapkan PTS = 100%.",
                });
            }
        }

        if (!Array.isArray(bobotList) || bobotList.length === 0) {
            return res
                .status(400)
                .json({ success: false, message: "Data bobot tidak valid" });
        }

        for (const b of bobotList) {
            const check = validateBobotItem(b);
            if (!check.valid)
                return res
                    .status(400)
                    .json({ success: false, message: check.message });
        }

        const totalCheck = validateTotalBobot(bobotList);
        if (!totalCheck.valid) {
            return res
                .status(400)
                .json({
                    success: false,
                    code: "BOBOT_NOT_100",
                    message: totalCheck.message,
                });
        }

        // ✅ FIX #2: Validasi komponen_id (cegah data palsu)
        const komponenList = await model.getKomponenPenilaian();
        const validKomponenIds = new Set(komponenList.map(k => k.id_komponen));
        for (const b of bobotList) {
            if (!validKomponenIds.has(b.komponen_id)) {
                return res.status(400).json({
                    success: false,
                    message: `Komponen ID ${b.komponen_id} tidak valid.`
                });
            }
        }

        await model.saveBobot(
            kelompokId,
            mapelId,
            tahunAjaranId,
            jenisPenilaian,
            bobotList,
        );

        // ✅ TODO: Recompute nilai rapor siswa setelah bobot berubah
        // Ini perlu fungsi tambahan di model untuk Al-Qur'an
        // Contoh: await model.recomputeNilaiRaporAlquran(kelompokId, mapelId, tahunAjaranId, userId);

        return res.json({
            success: true,
            message: `Bobot penilaian ${jenisPenilaian} berhasil disimpan`,
        });
    } catch (err) {
        console.error("Error updateBobot:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal menyimpan bobot" });
    }
};

// GET /kategori
exports.getKategori = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;

        const kategori = await model.getKategori(
            kelompokId,
            mapelId,
            tahunAjaranId,
            jenisPenilaian,
        );
        const coverage = await model.cekCoverage0to100(
            kelompokId,
            mapelId,
            tahunAjaranId,
            jenisPenilaian,
        );

        const cleanKategori = kategori.map((k) => ({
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
        console.error("Error getKategori:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal mengambil kategori" });
    }
};

// POST /kategori
exports.createKategori = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const userId = req.user.id;
        const { min_nilai, max_nilai, deskripsi, urutan } = req.body;

        const hasAccess = await cekAksesKelompok(
            userId,
            kelompokId,
            tahunAjaranIndukId,
        );
        if (!hasAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak." });

        const validation = validateKategoriItem(
            { min_nilai, max_nilai, deskripsi },
            0,
        );
        if (!validation.valid)
            return res
                .status(400)
                .json({ success: false, message: validation.message });

        const overlaps = await model.cekOverlapKategori(
            kelompokId,
            mapelId,
            tahunAjaranId,
            jenisPenilaian,
            validation.minNilai,
            validation.maxNilai,
        );
        if (overlaps.length > 0) {
            return res.status(400).json({
                success: false,
                code: "RANGE_OVERLAP",
                message: `Range ${validation.minNilai}-${validation.maxNilai} sudah digunakan oleh "${overlaps[0].deskripsi}"`,
            });
        }

        const existingKategori = await model.getKategori(
            kelompokId,
            mapelId,
            tahunAjaranId,
            jenisPenilaian,
        );
        const urutanFinal = urutan || existingKategori.length + 1;
        const newId = await model.createKategori(
            kelompokId,
            mapelId,
            tahunAjaranId,
            jenisPenilaian,
            validation.minNilai,
            validation.maxNilai,
            validation.deskripsi,
            urutanFinal,
        );

        return res
            .status(201)
            .json({
                success: true,
                message: `Kategori ${jenisPenilaian} berhasil ditambahkan`,
                id: newId,
            });
    } catch (err) {
        console.error("Error createKategori:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal menambah kategori" });
    }
};

// PUT /kategori/:id
// ✅ FIX #3: Cek "no changes" sebelum update (optimasi)
exports.updateKategori = async (req, res) => {
    try {
        const { id } = req.params;
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const userId = req.user.id;
        const { min_nilai, max_nilai, deskripsi } = req.body;

        const hasAccess = await cekAksesKelompok(
            userId,
            kelompokId,
            tahunAjaranIndukId,
        );
        if (!hasAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak." });

        const validation = validateKategoriItem(
            { min_nilai, max_nilai, deskripsi },
            0,
        );
        if (!validation.valid)
            return res
                .status(400)
                .json({ success: false, message: validation.message });

        // ✅ FIX: Ambil data existing untuk cek perubahan
        const existingKategori = await model.getKategori(
            kelompokId,
            mapelId,
            tahunAjaranId,
            jenisPenilaian,
        );
        const existing = existingKategori.find(k => parseInt(k.id_kategori) === parseInt(id));
        
        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Kategori tidak ditemukan"
            });
        }

        // Cek apakah ada perubahan
        const existingMin = Math.round(parseFloat(existing.min_nilai));
        const existingMax = Math.round(parseFloat(existing.max_nilai));
        const existingDesc = (existing.deskripsi || '').trim();

        if (existingMin === validation.minNilai && 
            existingMax === validation.maxNilai && 
            existingDesc === validation.deskripsi) {
            return res.status(200).json({ 
                success: true, 
                message: "Data sudah sesuai, tidak ada perubahan yang diperlukan" 
            });
        }

        const overlaps = await model.cekOverlapKategori(
            kelompokId,
            mapelId,
            tahunAjaranId,
            jenisPenilaian,
            validation.minNilai,
            validation.maxNilai,
            parseInt(id, 10),
        );
        if (overlaps.length > 0) {
            return res.status(400).json({
                success: false,
                code: "RANGE_OVERLAP",
                message: `Range ${validation.minNilai}-${validation.maxNilai} sudah digunakan oleh "${overlaps[0].deskripsi}"`,
            });
        }

        await model.updateKategori(
            id,
            validation.minNilai,
            validation.maxNilai,
            validation.deskripsi,
        );
        return res.json({
            success: true,
            message: `Kategori ${jenisPenilaian} berhasil diperbarui`,
        });
    } catch (err) {
        console.error("Error updateKategori:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal memperbarui kategori" });
    }
};

// DELETE /kategori/:id
exports.deleteKategori = async (req, res) => {
    try {
        const { id } = req.params;
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const userId = req.user.id;

        const hasAccess = await cekAksesKelompok(
            userId,
            kelompokId,
            tahunAjaranIndukId,
        );
        if (!hasAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak." });

        await model.deleteKategori(id);
        return res.json({
            success: true,
            message: `Kategori ${jenisPenilaian} berhasil dihapus`,
        });
    } catch (err) {
        console.error("Error deleteKategori:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal menghapus kategori" });
    }
};

// POST /kategori-batch
exports.saveBatchKategori = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const jenisPenilaian = req.jenisPenilaian;
        const tahunAjaranId = req.idSemesterAktif;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const userId = req.user.id;
        const { categories } = req.body;

        const hasAccess = await cekAksesKelompok(
            userId,
            kelompokId,
            tahunAjaranIndukId,
        );
        if (!hasAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak." });

        if (!Array.isArray(categories) || categories.length === 0) {
            return res
                .status(400)
                .json({ success: false, message: "Data kategori tidak valid" });
        }

        // Validasi per kategori
        const validatedCategories = [];
        for (let i = 0; i < categories.length; i++) {
            const validation = validateKategoriItem(categories[i], i);
            if (!validation.valid)
                return res
                    .status(400)
                    .json({ success: false, message: validation.message });
            validatedCategories.push(validation);
        }

        // Cek overlap antar kategori
        const overlapCheck = cekOverlapBatch(categories);
        if (!overlapCheck.valid) {
            return res
                .status(400)
                .json({
                    success: false,
                    code: "RANGE_OVERLAP",
                    message: overlapCheck.message,
                });
        }

        // Transaction: delete semua → insert ulang
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();
            await model.deleteKategoriByJenis(
                kelompokId,
                mapelId,
                tahunAjaranId,
                jenisPenilaian,
            );

            let urutan = 1;
            for (const cat of validatedCategories) {
                await model.createKategori(
                    kelompokId,
                    mapelId,
                    tahunAjaranId,
                    jenisPenilaian,
                    cat.minNilai,
                    cat.maxNilai,
                    cat.deskripsi,
                    urutan++,
                );
            }

            await connection.commit();
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }

        return res.json({
            success: true,
            message: `${categories.length} kategori ${jenisPenilaian} berhasil disimpan`,
        });
    } catch (err) {
        console.error("Error saveBatchKategori:", err);
        return res
            .status(500)
            .json({
                success: false,
                message: "Gagal menyimpan batch kategori",
            });
    }
};

// GET /periode-aktif
exports.getPeriodeAktif = async (req, res) => {
    try {
        const periode = await model.getPeriodeAktif();
        if (!periode)
            return res
                .status(404)
                .json({
                    success: false,
                    message: "Tidak ada tahun ajaran aktif",
                });
        return res.json({ success: true, data: periode });
    } catch (err) {
        console.error("Error getPeriodeAktif:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal mengambil periode aktif" });
    }
};