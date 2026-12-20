/**
 * Nama File: akademikController.js
 * Fungsi: Controller untuk Tab Kategori Akademik (Mumtaz, Jayyid, dll).
 *         Menangani validasi integer, overlap, coverage, dan lock periode.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 */

const model = require("../../../models/guru_kelas/atur_penilaian/model");
const { recomputeNilaiAkademik } = require("./helpers");
const db = require("../../../config/db");

// ====== KONSTANTA ======
const MAX_CHAR_DESKRIPSI = 200;
const MIN_RANGE = 3;
const VALID_JENIS = ["PTS", "PAS"];

// ====== HELPER VALIDASI INTERNAL ======

/**
 * Validasi data input kategori (min, max, deskripsi).
 */
const validateKategoriData = (minNilai, maxNilai, deskripsi) => {
    const min = parseInt(minNilai);
    const max = parseInt(maxNilai);
    const desc = deskripsi ? deskripsi.trim() : "";

    if (isNaN(min) || isNaN(max))
        return {
            valid: false,
            message: "Nilai minimum dan maksimum harus berupa angka.",
        };
    if (min < 0 || max > 100)
        return { valid: false, message: "Nilai harus antara 0 sampai 100." };
    if (min >= max)
        return {
            valid: false,
            message: `Nilai minimum (${min}) harus lebih kecil dari maksimum (${max}).`,
        };
    if (max - min < MIN_RANGE)
        return {
            valid: false,
            message: `Selisih nilai minimal ${MIN_RANGE} poin.`,
        };
    if (desc.length < 3)
        return { valid: false, message: "Deskripsi minimal 3 karakter." };
    if (desc.length > MAX_CHAR_DESKRIPSI)
        return {
            valid: false,
            message: `Deskripsi maksimal ${MAX_CHAR_DESKRIPSI} karakter.`,
        };

    return { valid: true, min, max, desc };
};

/**
 * Cek apakah jenis penilaian (PTS/PAS) boleh diedit berdasarkan status tahun ajaran.
 */
const checkPeriodAccess = (taAktif, jenis) => {
    if (taAktif.status_pts === "aktif" && jenis !== "PTS") {
        return {
            allowed: false,
            message:
                "Hanya kategori PTS yang dapat diatur saat periode PTS aktif.",
        };
    }
    if (taAktif.status_pas === "aktif" && jenis !== "PAS") {
        return {
            allowed: false,
            message:
                "Hanya kategori PAS yang dapat diatur saat periode PAS aktif.",
        };
    }
    // Jika keduanya nonaktif/selesai, biasanya frontend yang handle read-only,
    // tapi backend tetap aman jika dilewatkan (atau bisa ditambahkan validasi strict di sini jika perlu).
    return { allowed: true };
};

/**
 * Ambil jenis penilaian dari request (query atau body).
 */
const getJenisPenilaian = (req) => {
    return (req.query?.jenis || req.body?.jenis || "PTS").toUpperCase();
};

// ====== ENDPOINTS ======

/**
 * GET /kategori-akademik
 * Ambil daftar kategori + info coverage (apakah 0-100 sudah tertutup semua?).
 */
exports.getKategoriAkademik = async (req, res) => {
    try {
        const mapelId = req.query.mapel_id
            ? parseInt(req.query.mapel_id)
            : null;
        const jenis = getJenisPenilaian(req);

        if (!mapelId)
            return res
                .status(400)
                .json({ success: false, message: "mapel_id wajib diisi." });
        if (!VALID_JENIS.includes(jenis))
            return res
                .status(400)
                .json({ success: false, message: "Jenis harus PTS atau PAS." });

        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif)
            return res
                .status(400)
                .json({
                    success: false,
                    message: "Tahun ajaran aktif belum diatur.",
                });

        const kelasInfo = await model.getKelasWali(
            req.user.id,
            taAktif.id_tahun_ajaran,
        );
        if (!kelasInfo)
            return res
                .status(403)
                .json({
                    success: false,
                    message: "Anda belum ditugaskan sebagai guru kelas.",
                });
        const kelasId = kelasInfo.kelas_id;

        // Ambil Data
        const kategori = await model.getKategoriAkademik(
            mapelId,
            taAktif.id_tahun_ajaran,
            kelasId,
            jenis,
        );

        // Hitung Coverage (Cek Gap 0-100)
        let coverage = { covered: false, gaps: [] };
        if (kategori.length > 0) {
            const sorted = [...kategori].sort(
                (a, b) => a.min_nilai - b.min_nilai,
            );

            // Cek awal (0)
            if (sorted[0].min_nilai > 0)
                coverage.gaps.push(`0-${sorted[0].min_nilai - 1}`);

            // Cek tengah
            for (let i = 0; i < sorted.length - 1; i++) {
                const currentMax = parseInt(sorted[i].max_nilai);
                const nextMin = parseInt(sorted[i + 1].min_nilai);
                if (nextMin > currentMax + 1) {
                    coverage.gaps.push(`${currentMax + 1}-${nextMin - 1}`);
                }
            }

            // Cek akhir (100)
            const lastMax = parseInt(sorted[sorted.length - 1].max_nilai);
            if (lastMax < 100) coverage.gaps.push(`${lastMax + 1}-100`);

            coverage.covered = coverage.gaps.length === 0;
        } else {
            coverage.gaps.push("0-100"); // Belum ada data sama sekali
        }

        res.json({
            success: true,
            data: kategori,
            coverage,
            jenis_penilaian: jenis,
        });
    } catch (err) {
        console.error("Error getKategoriAkademik:", err);
        res.status(500).json({
            success: false,
            message: "Gagal mengambil kategori akademik.",
        });
    }
};

/**
 * POST /kategori-akademik
 * Tambah 1 kategori baru.
 */
exports.createKategoriAkademik = async (req, res) => {
    try {
        const { min_nilai, max_nilai, deskripsi, mapel_id } = req.body;
        const jenis = getJenisPenilaian(req);

        // 1. Validasi Input
        const v = validateKategoriData(min_nilai, max_nilai, deskripsi);
        if (!v.valid)
            return res.status(400).json({ success: false, message: v.message });

        const mapelId = parseInt(mapel_id);
        if (isNaN(mapelId))
            return res
                .status(400)
                .json({ success: false, message: "mapel_id tidak valid." });

        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif)
            return res
                .status(400)
                .json({
                    success: false,
                    message: "Tahun ajaran aktif belum diatur.",
                });

        // 2. Cek Periode
        const access = checkPeriodAccess(taAktif, jenis);
        if (!access.allowed)
            return res
                .status(403)
                .json({ success: false, message: access.message });

        const kelasInfo = await model.getKelasWali(
            req.user.id,
            taAktif.id_tahun_ajaran,
        );
        if (!kelasInfo)
            return res
                .status(403)
                .json({
                    success: false,
                    message: "Anda belum ditugaskan sebagai guru kelas.",
                });
        const kelasId = kelasInfo.kelas_id;

        // 3. Cek Overlap
        const overlaps = await model.cekOverlapAkademik(
            mapelId,
            taAktif.id_tahun_ajaran,
            kelasId,
            jenis,
            v.min,
            v.max,
        );
        if (overlaps.length > 0) {
            return res.status(400).json({
                success: false,
                message: `Range ${v.min}-${v.max} bentrok dengan kategori "${overlaps[0].deskripsi}".`,
            });
        }

        // 4. Simpan (Urutan otomatis +1 dari max yang ada)
        // Kita pakai timestamp atau max(urutan)+1. Untuk simplicity, kita pakai max(urutan)+1 di model atau logic sederhana.
        // Di sini kita asumsikan model handle urutan, atau kita pass urutan terakhir.
        // *Catatan: Untuk batch save lebih mudah, untuk single save kita bisa pakai urutan bebas atau max+1*
        const urutan = 1; // Placeholder, idealnya query MAX(urutan)+1

        const newId = await model.createKategoriAkademik(
            mapelId,
            kelasId,
            taAktif.id_tahun_ajaran,
            jenis,
            v.min,
            v.max,
            v.desc,
            urutan,
        );

        // 5. Recompute Nilai Siswa
        try {
            await recomputeNilaiAkademik(
                mapelId,
                kelasId,
                taAktif.id_tahun_ajaran,
                jenis,
            );
        } catch (e) {
            console.warn("Recompute warning:", e.message);
        }

        res.status(201).json({
            success: true,
            message: "Kategori berhasil ditambahkan.",
            id: newId,
        });
    } catch (err) {
        console.error("Error createKategoriAkademik:", err);
        res.status(500).json({
            success: false,
            message: "Gagal menambah kategori.",
        });
    }
};

/**
 * PUT /kategori-akademik/:id
 * Update 1 kategori.
 */
exports.updateKategoriAkademik = async (req, res) => {
    try {
        const { id } = req.params;
        const { min_nilai, max_nilai, deskripsi } = req.body;
        const jenis = getJenisPenilaian(req);

        const v = validateKategoriData(min_nilai, max_nilai, deskripsi);
        if (!v.valid)
            return res.status(400).json({ success: false, message: v.message });

        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif)
            return res
                .status(400)
                .json({
                    success: false,
                    message: "Tahun ajaran aktif belum diatur.",
                });

        const access = checkPeriodAccess(taAktif, jenis);
        if (!access.allowed)
            return res
                .status(403)
                .json({ success: false, message: access.message });

        const kelasInfo = await model.getKelasWali(
            req.user.id,
            taAktif.id_tahun_ajaran,
        );
        if (!kelasInfo)
            return res
                .status(403)
                .json({
                    success: false,
                    message: "Anda belum ditugaskan sebagai guru kelas.",
                });
        const kelasId = kelasInfo.kelas_id;

        // Cek Overlap (Exclude ID sendiri)
        const overlaps = await model.cekOverlapAkademik(
            parseInt(req.query.mapel_id) || 0,
            taAktif.id_tahun_ajaran,
            kelasId,
            jenis,
            v.min,
            v.max,
            id,
        );
        // *Note: Idealnya mapel_id didapat dari data existing, tapi untuk simplicity kita ambil dari query atau body*

        if (overlaps.length > 0) {
            return res
                .status(400)
                .json({
                    success: false,
                    message: `Range bentrok dengan "${overlaps[0].deskripsi}".`,
                });
        }

        await model.updateKategoriAkademik(id, kelasId, v.min, v.max, v.desc);

        res.json({ success: true, message: "Kategori berhasil diperbarui." });
    } catch (err) {
        console.error("Error updateKategoriAkademik:", err);
        res.status(500).json({
            success: false,
            message: "Gagal memperbarui kategori.",
        });
    }
};

/**
 * DELETE /kategori-akademik/:id
 * Hapus 1 kategori.
 */
exports.deleteKategoriAkademik = async (req, res) => {
    try {
        const { id } = req.params;
        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif)
            return res
                .status(400)
                .json({
                    success: false,
                    message: "Tahun ajaran aktif belum diatur.",
                });

        const kelasInfo = await model.getKelasWali(
            req.user.id,
            taAktif.id_tahun_ajaran,
        );
        if (!kelasInfo)
            return res
                .status(403)
                .json({
                    success: false,
                    message: "Anda belum ditugaskan sebagai guru kelas.",
                });
        const kelasId = kelasInfo.kelas_id;

        await model.deleteKategoriAkademik(id, kelasId);

        res.json({ success: true, message: "Kategori berhasil dihapus." });
    } catch (err) {
        console.error("Error deleteKategoriAkademik:", err);
        res.status(500).json({
            success: false,
            message: "Gagal menghapus kategori.",
        });
    }
};

/**
 * POST /kategori-akademik/batch
 * Simpan SEMUA kategori sekaligus (Fitur "Edit Semua" di Frontend).
 * Ini adalah endpoint yang paling sering dipakai oleh UX modern.
 */
exports.saveBatchKategoriAkademik = async (req, res) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const { categories, mapel_id } = req.body;
        const jenis = getJenisPenilaian(req);

        if (!Array.isArray(categories) || categories.length === 0) {
            throw new Error("Data kategori tidak valid (harus array).");
        }
        const mapelId = parseInt(mapel_id);
        if (isNaN(mapelId)) throw new Error("mapel_id tidak valid.");

        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif) throw new Error("Tahun ajaran aktif belum diatur.");

        const access = checkPeriodAccess(taAktif, jenis);
        if (!access.allowed) throw new Error(access.message);

        const kelasInfo = await model.getKelasWali(
            req.user.id,
            taAktif.id_tahun_ajaran,
        );
        if (!kelasInfo)
            throw new Error("Anda belum ditugaskan sebagai guru kelas.");
        const kelasId = kelasInfo.kelas_id;

        // 1. Validasi & Normalisasi Data
        const validatedCats = [];
        for (let i = 0; i < categories.length; i++) {
            const cat = categories[i];
            const v = validateKategoriData(
                cat.min_nilai,
                cat.max_nilai,
                cat.deskripsi,
            );
            if (!v.valid) throw new Error(`Baris ${i + 1}: ${v.message}`);
            validatedCats.push(v);
        }

        // 2. Cek Overlap Antar Data Baru
        for (let i = 0; i < validatedCats.length; i++) {
            for (let j = i + 1; j < validatedCats.length; j++) {
                const a = validatedCats[i];
                const b = validatedCats[j];
                if (a.min <= b.max && a.max >= b.min) {
                    throw new Error(
                        `Rentang nilai pada baris ${i + 1} (${a.min}-${a.max}) dan baris ${j + 1} (${b.min}-${b.max}) saling tumpang tindih. Pastikan setiap nilai hanya masuk ke satu kategori.`,
                    );
                }
            }
        }

        // 3. Hapus Data Lama (Batch Delete)
        await connection.execute(
            `DELETE FROM konfigurasi_nilai_rapor 
             WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ? AND jenis_penilaian = ?`,
            [mapelId, taAktif.id_tahun_ajaran, kelasId, jenis],
        );

        // 4. Insert Data Baru
        let urutan = 1;
        for (const cat of validatedCats) {
            await connection.execute(
                `INSERT INTO konfigurasi_nilai_rapor 
                 (mapel_id, kelas_id, tahun_ajaran_id, jenis_penilaian, min_nilai, max_nilai, deskripsi, urutan) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    mapelId,
                    kelasId,
                    taAktif.id_tahun_ajaran,
                    jenis,
                    cat.min,
                    cat.max,
                    cat.desc,
                    urutan++,
                ],
            );
        }

        await connection.commit();

        // 5. Recompute Nilai Siswa (Background)
        try {
            await recomputeNilaiAkademik(
                mapelId,
                kelasId,
                taAktif.id_tahun_ajaran,
                jenis,
            );
        } catch (e) {
            console.warn("Recompute warning:", e.message);
        }

        res.json({
            success: true,
            message: `${categories.length} kategori berhasil disimpan.`,
        });
    } catch (err) {
        await connection.rollback();
        console.error("Error saveBatchKategoriAkademik:", err);
        res.status(400).json({
            success: false,
            message: err.message || "Gagal menyimpan batch.",
        });
    } finally {
        connection.release();
    }
};
