/**
 * Nama File: akademikController.js
 * Fungsi: Controller untuk Tab Kategori Akademik (Mumtaz, Jayyid, dll).
 *         FIX: updateKategoriAmbil mapel_id dari existing, createKategori urutan dinamis.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 * Update: 20 Des 2026 - Fix mapel_id & urutan
 */

const model = require("../../../models/guru_kelas/atur_penilaian/model");
const { recomputeNilaiAkademik } = require("./helpers");
const db = require("../../../config/db");

// ====== KONSTANTA ======
const MAX_CHAR_DESKRIPSI = 200;
const MIN_RANGE = 3;
const VALID_JENIS = ["PTS", "PAS"];

// ====== HELPER VALIDASI INTERNAL ======

const validateKategoriData = (minNilai, maxNilai, deskripsi) => {
    const min = parseInt(minNilai);
    const max = parseInt(maxNilai);
    const desc = deskripsi ? deskripsi.trim() : "";

    if (isNaN(min) || isNaN(max))
        return { valid: false, message: "Nilai minimum dan maksimum harus berupa angka." };
    if (min < 0 || max > 100)
        return { valid: false, message: "Nilai harus antara 0 sampai 100." };
    if (min >= max)
        return { valid: false, message: `Nilai minimum (${min}) harus lebih kecil dari maksimum (${max}).` };
    if (max - min < MIN_RANGE)
        return { valid: false, message: `Selisih nilai minimal ${MIN_RANGE} poin.` };
    if (desc.length < 3)
        return { valid: false, message: "Deskripsi minimal 3 karakter." };
    if (desc.length > MAX_CHAR_DESKRIPSI)
        return { valid: false, message: `Deskripsi maksimal ${MAX_CHAR_DESKRIPSI} karakter.` };

    return { valid: true, min, max, desc };
};

const checkPeriodAccess = (taAktif, jenis) => {
    if (taAktif.status_pts === "aktif" && jenis !== "PTS") {
        return { allowed: false, message: "Hanya kategori PTS yang dapat diatur saat periode PTS aktif." };
    }
    if (taAktif.status_pas === "aktif" && jenis !== "PAS") {
        return { allowed: false, message: "Hanya kategori PAS yang dapat diatur saat periode PAS aktif." };
    }
    return { allowed: true };
};

const getJenisPenilaian = (req) => {
    return (req.query?.jenis || req.body?.jenis || "PTS").toUpperCase();
};

// ====== ENDPOINTS ======

// GET /kategori-akademik
exports.getKategoriAkademik = async (req, res) => {
    try {
        const mapelId = req.query.mapel_id ? parseInt(req.query.mapel_id) : null;
        const jenis = getJenisPenilaian(req);

        if (!mapelId) return res.status(400).json({ success: false, message: "mapel_id wajib diisi." });
        if (!VALID_JENIS.includes(jenis)) return res.status(400).json({ success: false, message: "Jenis harus PTS atau PAS." });

        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: "Tahun ajaran aktif belum diatur." });

        const kelasInfo = await model.getKelasWali(req.user.id, taAktif.id_tahun_ajaran);
        if (!kelasInfo) return res.status(403).json({ success: false, message: "Anda belum ditugaskan sebagai guru kelas." });
        const kelasId = kelasInfo.kelas_id;

        const kategori = await model.getKategoriAkademik(mapelId, taAktif.id_tahun_ajaran, kelasId, jenis);

        let coverage = { covered: false, gaps: [] };
        if (kategori.length > 0) {
            const sorted = [...kategori].sort((a, b) => a.min_nilai - b.min_nilai);
            if (sorted[0].min_nilai > 0) coverage.gaps.push(`0-${sorted[0].min_nilai - 1}`);
            for (let i = 0; i < sorted.length - 1; i++) {
                const currentMax = parseInt(sorted[i].max_nilai);
                const nextMin = parseInt(sorted[i + 1].min_nilai);
                if (nextMin > currentMax + 1) coverage.gaps.push(`${currentMax + 1}-${nextMin - 1}`);
            }
            const lastMax = parseInt(sorted[sorted.length - 1].max_nilai);
            if (lastMax < 100) coverage.gaps.push(`${lastMax + 1}-100`);
            coverage.covered = coverage.gaps.length === 0;
        } else {
            coverage.gaps.push("0-100");
        }

        res.json({ success: true, data: kategori, coverage, jenis_penilaian: jenis });
    } catch (err) {
        console.error("Error getKategoriAkademik:", err);
        res.status(500).json({ success: false, message: "Gagal mengambil kategori akademik." });
    }
};

// POST /kategori-akademik
exports.createKategoriAkademik = async (req, res) => {
    try {
        const { min_nilai, max_nilai, deskripsi, mapel_id } = req.body;
        const jenis = getJenisPenilaian(req);

        const v = validateKategoriData(min_nilai, max_nilai, deskripsi);
        if (!v.valid) return res.status(400).json({ success: false, message: v.message });

        const mapelId = parseInt(mapel_id);
        if (isNaN(mapelId)) return res.status(400).json({ success: false, message: "mapel_id tidak valid." });

        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: "Tahun ajaran aktif belum diatur." });

        const access = checkPeriodAccess(taAktif, jenis);
        if (!access.allowed) return res.status(403).json({ success: false, message: access.message });

        const kelasInfo = await model.getKelasWali(req.user.id, taAktif.id_tahun_ajaran);
        if (!kelasInfo) return res.status(403).json({ success: false, message: "Anda belum ditugaskan sebagai guru kelas." });
        const kelasId = kelasInfo.kelas_id;

        const overlaps = await model.cekOverlapAkademik(mapelId, taAktif.id_tahun_ajaran, kelasId, jenis, v.min, v.max);
        if (overlaps.length > 0) {
            return res.status(400).json({ success: false, message: `Range ${v.min}-${v.max} bentrok dengan kategori "${overlaps[0].deskripsi}".` });
        }

        // ✅ FIX: Query MAX(urutan) + 1 dari database
        const [lastUrutan] = await db.execute(
            `SELECT IFNULL(MAX(urutan), 0) as max_urutan 
             FROM konfigurasi_nilai_rapor 
             WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ? AND jenis_penilaian = ?`,
            [mapelId, taAktif.id_tahun_ajaran, kelasId, jenis]
        );
        const urutan = lastUrutan[0].max_urutan + 1;

        const newId = await model.createKategoriAkademik(
            mapelId, kelasId, taAktif.id_tahun_ajaran, jenis, v.min, v.max, v.desc, urutan
        );

        try {
            await recomputeNilaiAkademik(mapelId, kelasId, taAktif.id_tahun_ajaran, jenis);
        } catch (e) {
            console.warn("Recompute warning:", e.message);
        }

        res.status(201).json({ success: true, message: "Kategori berhasil ditambahkan.", id: newId });
    } catch (err) {
        console.error("Error createKategoriAkademik:", err);
        res.status(500).json({ success: false, message: "Gagal menambah kategori." });
    }
};

// PUT /kategori-akademik/:id
exports.updateKategoriAkademik = async (req, res) => {
    try {
        const { id } = req.params;
        const { min_nilai, max_nilai, deskripsi } = req.body;
        const jenis = getJenisPenilaian(req);

        const v = validateKategoriData(min_nilai, max_nilai, deskripsi);
        if (!v.valid) return res.status(400).json({ success: false, message: v.message });

        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: "Tahun ajaran aktif belum diatur." });

        const access = checkPeriodAccess(taAktif, jenis);
        if (!access.allowed) return res.status(403).json({ success: false, message: access.message });

        const kelasInfo = await model.getKelasWali(req.user.id, taAktif.id_tahun_ajaran);
        if (!kelasInfo) return res.status(403).json({ success: false, message: "Anda belum ditugaskan sebagai guru kelas." });
        const kelasId = kelasInfo.kelas_id;

        // ✅ FIX: Ambil mapel_id dari data existing (bukan dari query)
        const existing = await model.getKategoriById(id);
        if (!existing) return res.status(404).json({ success: false, message: "Kategori tidak ditemukan." });

        // Cek apakah ada perubahan
        const existingMin = parseInt(existing.min_nilai);
        const existingMax = parseInt(existing.max_nilai);
        const existingDesc = (existing.deskripsi || '').trim();
        if (existingMin === v.min && existingMax === v.max && existingDesc === v.desc) {
            return res.status(200).json({ success: true, message: "Data sudah sesuai, tidak ada perubahan." });
        }

        // Cek Overlap (Exclude ID sendiri)
        const overlaps = await model.cekOverlapAkademik(
            existing.mapel_id,  // ✅ Dari data existing, bukan dari query
            taAktif.id_tahun_ajaran,
            kelasId,
            jenis,
            v.min,
            v.max,
            id,  // Exclude ID sendiri
        );

        if (overlaps.length > 0) {
            return res.status(400).json({ success: false, message: `Range bentrok dengan "${overlaps[0].deskripsi}".` });
        }

        await model.updateKategoriAkademik(id, kelasId, v.min, v.max, v.desc);

        res.json({ success: true, message: "Kategori berhasil diperbarui." });
    } catch (err) {
        console.error("Error updateKategoriAkademik:", err);
        res.status(500).json({ success: false, message: "Gagal memperbarui kategori." });
    }
};

// DELETE /kategori-akademik/:id
exports.deleteKategoriAkademik = async (req, res) => {
    try {
        const { id } = req.params;
        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: "Tahun ajaran aktif belum diatur." });

        const kelasInfo = await model.getKelasWali(req.user.id, taAktif.id_tahun_ajaran);
        if (!kelasInfo) return res.status(403).json({ success: false, message: "Anda belum ditugaskan sebagai guru kelas." });
        const kelasId = kelasInfo.kelas_id;

        await model.deleteKategoriAkademik(id, kelasId);

        res.json({ success: true, message: "Kategori berhasil dihapus." });
    } catch (err) {
        console.error("Error deleteKategoriAkademik:", err);
        res.status(500).json({ success: false, message: "Gagal menghapus kategori." });
    }
};

// POST /kategori-akademik/batch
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

        const kelasInfo = await model.getKelasWali(req.user.id, taAktif.id_tahun_ajaran);
        if (!kelasInfo) throw new Error("Anda belum ditugaskan sebagai guru kelas.");
        const kelasId = kelasInfo.kelas_id;

        // 1. Validasi & Normalisasi Data
        const validatedCats = [];
        for (let i = 0; i < categories.length; i++) {
            const cat = categories[i];
            const v = validateKategoriData(cat.min_nilai, cat.max_nilai, cat.deskripsi);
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
                [mapelId, kelasId, taAktif.id_tahun_ajaran, jenis, cat.min, cat.max, cat.desc, urutan++],
            );
        }

        await connection.commit();

        // 5. Recompute Nilai Siswa (Background)
        try {
            await recomputeNilaiAkademik(mapelId, kelasId, taAktif.id_tahun_ajaran, jenis);
        } catch (e) {
            console.warn("Recompute warning:", e.message);
        }

        res.json({ success: true, message: `${categories.length} kategori berhasil disimpan.` });
    } catch (err) {
        await connection.rollback();
        console.error("Error saveBatchKategoriAkademik:", err);
        res.status(400).json({ success: false, message: err.message || "Gagal menyimpan batch." });
    } finally {
        connection.release();
    }
};