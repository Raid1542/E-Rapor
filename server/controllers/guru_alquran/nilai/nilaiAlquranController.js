/*
 * Nama File: nilaiAlquranController.js
 * Fungsi: Controller utama input nilai Al-Qur'an.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 4 Desember 2026
 * Update: 20 Des 2026 - Tambah statusKonfigurasi di response + validasi di download template
 */

const model = require("../../../models/guru_alquran/nilaiAlquranModel");
const db = require("../../../config/db");
const {
    generateTemplateBuffer,
    filterKomponenPerPeriode,
} = require("./excelTemplate");
const { importNilaiFromExcel } = require("./excelImport");

// Helper: ambil ID tahun ajaran induk dari request
const getTahunAjaranIndukId = (req) => req.idTahunAjaranInduk;

// Helper: ambil semester ID (aktif atau fallback)
const getSemesterId = (req) =>
    req.idSemesterAktif || req.tahunAjaranAktif?.id_tahun_ajaran;

// Helper: ambil semester string (aktif atau fallback)
const getSemester = (req) =>
    req.penilaianContext?.semester || req.tahunAjaranAktif?.semester;

// Fallback semester dari DB jika tidak ada di context
const getSemesterWithFallback = async (req) => {
    let semester = getSemester(req);
    if (!semester) {
        const [taFallback] = await db.execute(
            `SELECT semester FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`,
        );
        semester = taFallback[0]?.semester || "Ganjil";
    }
    return semester;
};

// Cek akses guru ke kelompok
const cekAksesKelompok = async (userId, kelompokId, tahunAjaranIndukId) => {
    const [rows] = await db.execute(
        `SELECT id_kelompok FROM kelompok_alquran WHERE id_kelompok = ? AND user_id = ? AND id_tahun_ajaran_induk = ?`,
        [kelompokId, userId, tahunAjaranIndukId],
    );
    return rows.length > 0;
};

// GET /nilai/cek-status-kategori
exports.cekStatusKategoriAlquran = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const tahunAjaranIndukId = getTahunAjaranIndukId(req);
        const semesterId = getSemesterId(req);
        const semester = await getSemesterWithFallback(req);
        const userId = req.user.id;
        const jenis = req.penilaianContext?.jenis || "PTS";

        const hasAccess = await cekAksesKelompok(
            userId,
            kelompokId,
            tahunAjaranIndukId,
        );
        if (!hasAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak." });

        const mapelInfo = await model.cekMapelAlquran(mapelId);
        if (!mapelInfo)
            return res
                .status(400)
                .json({ success: false, message: "Mapel bukan Al-Qur'an." });

        const status = await model.cekStatusKonfigurasi(
            kelompokId,
            mapelId,
            semesterId,
            jenis,
        );

        return res.json({
            success: true,
            data: {
                configured: status.configured,
                bobot: status.bobot,
                kategori: status.kategori,
                jenis_penilaian: jenis,
                semester,
                message: status.configured
                    ? "Konfigurasi lengkap"
                    : "Konfigurasi belum lengkap",
            },
        });
    } catch (err) {
        console.error("Error cekStatusKategoriAlquran:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal mengecek status" });
    }
};

// GET /nilai/:kelompokId/:mapelId
exports.getNilaiByKelompokAndMapel = async (req, res) => {
    try {
        const { kelompokId, mapelId } = req.params;
        const tahunAjaranIndukId = getTahunAjaranIndukId(req);
        const semesterId = getSemesterId(req);
        const userId = req.user.id;

        const [taRows] = await db.execute(
            `SELECT semester, status_pts, status_pas FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`,
        );
        let jenisAktif = req.penilaianContext?.jenis || null;
        let semester = req.penilaianContext?.semester || null;

        if (taRows.length > 0) {
            const ta = taRows[0];
            if (!jenisAktif) {
                if (ta.status_pts === "aktif") jenisAktif = "PTS";
                else if (ta.status_pas === "aktif") jenisAktif = "PAS";
                else if (ta.status_pts === "selesai") jenisAktif = "PTS";
                else if (ta.status_pas === "selesai") jenisAktif = "PAS";
            }
            if (!semester) semester = ta.semester;
        }
        if (!jenisAktif) jenisAktif = "PTS";

        const hasAccess = await cekAksesKelompok(
            userId,
            kelompokId,
            tahunAjaranIndukId,
        );
        if (!hasAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak." });

        const mapelInfo = await model.cekMapelAlquran(mapelId);
        if (!mapelInfo)
            return res
                .status(400)
                .json({ success: false, message: "Mapel bukan Al-Qur'an." });

        const siswaRows = await model.getSiswaKelompok(
            kelompokId,
            tahunAjaranIndukId,
        );
        const komponenList = await model.getKomponenPenilaian();

        if (siswaRows.length === 0) {
            // ✅ TAMBAH: Cek status konfigurasi meskipun siswa kosong
            const statusKonfigurasi = await model.cekStatusKonfigurasi(
                kelompokId,
                mapelId,
                semesterId,
                jenisAktif || "PTS",
            );
            return res.json({
                success: true,
                kelompok: kelompokId,
                nama_mapel: mapelInfo.nama_mapel,
                komponen: komponenList,
                siswaList: [],
                jenis_penilaian_aktif: jenisAktif,
                semester,
                statusKonfigurasi,  // ✅ TAMBAH
            });
        }

        const siswaIds = siswaRows.map((s) => s.id_siswa);
        const nilaiRows = await model.getNilaiBySiswaMapel(
            siswaIds,
            mapelId,
            semesterId,
        );
        const raporRows = await model.getRaporAlquran(
            siswaIds,
            mapelId,
            semesterId,
        );

        const katPTS = await model.getKategoriUntukDeskripsi(
            kelompokId,
            mapelId,
            semesterId,
            "PTS",
        );
        const katPAS = await model.getKategoriUntukDeskripsi(
            kelompokId,
            mapelId,
            semesterId,
            "PAS",
        );

        const nilaiMap = {};
        nilaiRows.forEach((n) => {
            if (!nilaiMap[n.siswa_id]) nilaiMap[n.siswa_id] = {};
            nilaiMap[n.siswa_id][n.komponen_id] =
                n.nilai !== null ? Math.round(parseFloat(n.nilai)) : null;
        });

        const raporPTSMap = new Map();
        const raporPASMap = new Map();
        raporRows.forEach((r) => {
            const roundedNilai =
                r.nilai_rapor !== null
                    ? Math.round(parseFloat(r.nilai_rapor))
                    : null;

            const kat = r.jenis_penilaian === "PAS" ? katPAS : katPTS;
            const deskripsiLive =
                roundedNilai !== null
                    ? model.cariDeskripsi(roundedNilai, kat)
                    : "";

            const data = {
                nilai_rapor: roundedNilai,
                deskripsi: deskripsiLive,
                is_locked: r.is_locked || false,
            };
            if (r.jenis_penilaian === "PTS") raporPTSMap.set(r.siswa_id, data);
            else if (r.jenis_penilaian === "PAS")
                raporPASMap.set(r.siswa_id, data);
        });

        const siswaList = siswaRows.map((s) => {
            const nilai = nilaiMap[s.id_siswa] || {};
            const raporPTS = raporPTSMap.get(s.id_siswa) || {
                nilai_rapor: null,
                deskripsi: "",
                is_locked: false,
            };
            const raporPAS = raporPASMap.get(s.id_siswa) || {
                nilai_rapor: null,
                deskripsi: "",
                is_locked: false,
            };
            return {
                id: s.id_siswa,
                nama: s.nama_lengkap,
                nis: s.nis || "-",
                nisn: s.nisn || "-",
                kelas: s.nama_kelas || "-",
                nilai: { ...nilai },
                nilai_rapor_pts: raporPTS.nilai_rapor,
                deskripsi_pts: raporPTS.deskripsi,
                is_locked_pts: raporPTS.is_locked,
                nilai_rapor_pas: raporPAS.nilai_rapor,
                deskripsi_pas: raporPAS.deskripsi,
                is_locked_pas: raporPAS.is_locked,
            };
        });

        // ✅ TAMBAH: Cek status konfigurasi lengkap (bobot + kategori)
        const statusKonfigurasi = await model.cekStatusKonfigurasi(
            kelompokId,
            mapelId,
            semesterId,
            jenisAktif || "PTS",
        );

        return res.json({
            success: true,
            kelompok: kelompokId,
            nama_mapel: mapelInfo.nama_mapel,
            komponen: komponenList,
            siswaList,
            jenis_penilaian_aktif: jenisAktif,
            semester,
            statusKonfigurasi,  // ✅ TAMBAH: info lengkap bobot + kategori
        });
    } catch (err) {
        console.error("Error getNilaiByKelompokAndMapel:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal mengambil data nilai" });
    }
};

// PUT /nilai-komponen/:mapelId/:siswaId — simpan nilai + hitung rapor (transactional)
exports.simpanNilaiKomponenBanyak = async (req, res) => {
    try {
        const { mapelId, siswaId } = req.params;
        const { nilai, kelompok_id: kelompokId } = req.body;
        const userId = req.user.id;
        const tahunAjaranIndukId = getTahunAjaranIndukId(req);
        const semesterId = getSemesterId(req);
        const semester = await getSemesterWithFallback(req);
        const jenis = req.penilaianContext?.jenis || "PTS";

        if (!nilai || typeof nilai !== "object")
            return res
                .status(400)
                .json({ success: false, message: "Data nilai tidak valid" });

        const hasAccess = await cekAksesKelompok(
            userId,
            kelompokId,
            tahunAjaranIndukId,
        );
        if (!hasAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak." });

        const mapelInfo = await model.cekMapelAlquran(mapelId);
        if (!mapelInfo)
            return res
                .status(400)
                .json({ success: false, message: "Mapel bukan Al-Qur'an." });

        const statusCheck = await model.cekStatusKonfigurasi(
            kelompokId,
            mapelId,
            semesterId,
            jenis,
        );
        if (!statusCheck.configured) {
            return res.status(400).json({
                success: false,
                message: `Konfigurasi ${jenis} Belum Lengkap. Bobot: ${statusCheck.bobot.total}%, Celah: ${statusCheck.kategori.celah.join(", ")}`,
                code: "KONFIGURASI_BELUM_LENGKAP",
            });
        }

        const komponenList = await model.getKomponenPenilaian();
        const validIds = new Set(komponenList.map((k) => k.id_komponen));

        // Filter nilai sesuai periode aktif
        const filteredNilai = {};
        if (jenis === "PTS") {
            const ptsKomponen = komponenList.find((k) =>
                /^PTS$/i.test(k.nama_komponen),
            );
            if (ptsKomponen && nilai[ptsKomponen.id_komponen] !== undefined)
                filteredNilai[ptsKomponen.id_komponen] =
                    nilai[ptsKomponen.id_komponen];
        } else if (jenis === "PAS") {
            const uhKomponenIds = komponenList
                .filter((k) => /^UH[\s\-_]*\d+$/i.test(k.nama_komponen))
                .map((k) => k.id_komponen);
            const pasKomponen = komponenList.find((k) =>
                /^PAS$/i.test(k.nama_komponen),
            );
            for (const [idStr, val] of Object.entries(nilai)) {
                const idNum = parseInt(idStr, 10);
                if (
                    uhKomponenIds.includes(idNum) ||
                    (pasKomponen && idNum === pasKomponen.id_komponen)
                )
                    filteredNilai[idStr] = val;
            }
        }

        // 🔧 FIX: Bungkus dengan transaction
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            for (const [kIdStr, val] of Object.entries(filteredNilai)) {
                const kId = parseInt(kIdStr, 10);
                if (!validIds.has(kId)) {
                    await connection.rollback();
                    return res
                        .status(400)
                        .json({
                            success: false,
                            message: `Komponen ${kId} tidak valid.`,
                        });
                }
                if (val === null || val === undefined || val === "") {
                    await connection.execute(
                        `DELETE FROM nilai_detail WHERE siswa_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND komponen_id = ?`,
                        [siswaId, mapelId, semesterId, kId],
                    );
                    continue;
                }
                const parsed = parseFloat(val);
                if (isNaN(parsed)) {
                    await connection.rollback();
                    return res
                        .status(400)
                        .json({
                            success: false,
                            message: "Nilai harus angka.",
                        });
                }
                const numVal = Math.min(100, Math.max(0, Math.floor(parsed)));
                await connection.execute(
                    `INSERT INTO nilai_detail (siswa_id, mapel_id, komponen_id, nilai, tahun_ajaran_id, created_by_user_id)
                     VALUES (?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE nilai = VALUES(nilai), updated_at = NOW()`,
                    [siswaId, mapelId, kId, numVal, semesterId, userId],
                );
            }

            // Hitung rapor dari DB (pakai connection)
            const [detailRows] = await connection.execute(
                `SELECT komponen_id, nilai FROM nilai_detail WHERE siswa_id = ? AND mapel_id = ? AND tahun_ajaran_id = ?`,
                [siswaId, mapelId, semesterId],
            );
            const nilaiFromDB = {};
            detailRows.forEach((r) => {
                if (r.nilai != null)
                    nilaiFromDB[r.komponen_id] = parseFloat(r.nilai);
            });

            let bobotRows = await model.getBobotLengkap(
                kelompokId,
                mapelId,
                semesterId,
                connection,
            );

            // Fallback PTS = 100% jika DB kosong
            if (jenis === "PTS" && bobotRows.length === 0) {
                const ptsKomponen = komponenList.find((k) =>
                    /^PTS$/i.test(k.nama_komponen),
                );
                if (ptsKomponen) {
                    bobotRows = [
                        {
                            komponen_id: ptsKomponen.id_komponen,
                            jenis_penilaian: "PTS",
                            bobot: 100,
                        },
                    ];
                }
            }

            const nilaiRapor = model.hitungRapor(nilaiFromDB, bobotRows, jenis);

            let deskripsi = "";
            if (nilaiRapor !== null) {
                const katRows = await model.getKategoriUntukDeskripsi(
                    kelompokId,
                    mapelId,
                    semesterId,
                    jenis,
                    connection,
                );
                deskripsi = model.cariDeskripsi(nilaiRapor, katRows);
            }

            await model.upsertRaporAlquran(
                siswaId,
                mapelId,
                kelompokId,
                semesterId,
                semester,
                jenis,
                nilaiRapor,
                deskripsi,
                userId,
                connection,
            );

            await connection.commit();

            const response = {
                success: true,
                message: `Nilai ${jenis} berhasil disimpan`,
            };
            if (jenis === "PTS") {
                response.nilai_rapor_pts = nilaiRapor;
                response.deskripsi_pts = deskripsi;
            } else if (jenis === "PAS") {
                response.nilai_rapor_pas = nilaiRapor;
                response.deskripsi_pas = deskripsi;
            }
            return res.json(response);
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error("Error simpanNilaiKomponenBanyak:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal menyimpan nilai" });
    }
};

// GET /nilai/import-template
exports.downloadTemplateNilaiAlquran = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const tahunAjaranIndukId = getTahunAjaranIndukId(req);
        const userId = req.user.id;
        const jenis = req.penilaianContext?.jenis || "PTS";  // ✅ TAMBAH

        if (
            !mapelId ||
            !kelompokId ||
            isNaN(Number(mapelId)) ||
            isNaN(Number(kelompokId))
        ) {
            return res.status(400).json({
                success: false,
                message: "mapel_id dan kelompok_id wajib diisi",
            });
        }

        const mapelIdNum = Number(mapelId);
        const kelompokIdNum = Number(kelompokId);

        const hasAccess = await cekAksesKelompok(
            userId,
            kelompokIdNum,
            tahunAjaranIndukId,
        );
        if (!hasAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak." });

        const mapelInfo = await model.cekMapelAlquran(mapelIdNum);
        if (!mapelInfo)
            return res
                .status(400)
                .json({ success: false, message: "Mapel bukan Al-Qur'an." });

        const [taRows] = await db.execute(
            `SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, status_pts, status_pas, tahun_ajaran FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`,
        );
        if (taRows.length === 0)
            return res.status(400).json({
                success: false,
                message: "Tahun ajaran aktif belum diatur",
            });

        const semesterId = taRows[0].id_tahun_ajaran;
        const semester = taRows[0].semester;
        const tahunAjaran = taRows[0].tahun_ajaran || "-";

        // ✅ TAMBAH: Validasi konfigurasi sebelum download template (seragam dengan GK/GBS)
        const statusCheck = await model.cekStatusKonfigurasi(
            kelompokIdNum,
            mapelIdNum,
            semesterId,
            jenis,
        );
        if (!statusCheck.configured) {
            const celah = statusCheck.kategori?.celah || [];
            return res.status(400).json({
                success: false,
                message: `Konfigurasi ${jenis} Belum Lengkap. Bobot: ${statusCheck.bobot.total}%, Celah: ${celah.join(", ")}`,
                code: "KONFIGURASI_BELUM_LENGKAP",
            });
        }

        const komponenList = await model.getKomponenPenilaian();
        const { komponen: komponenUntukTemplate, jenis: jenisPenilaian } =
            filterKomponenPerPeriode(
                komponenList,
                taRows[0].status_pts || "nonaktif",
                taRows[0].status_pas || "nonaktif",
            );
        if (!jenisPenilaian)
            return res.status(400).json({
                success: false,
                message: "Periode penilaian belum aktif",
            });

        const [kelompokRows] = await db.execute(
            `SELECT nama_kelompok FROM kelompok_alquran WHERE id_kelompok = ? LIMIT 1`,
            [kelompokIdNum],
        );
        const namaKelompok = kelompokRows[0]?.nama_kelompok || "-";

        const siswaRows = await model.getSiswaKelompok(
            kelompokIdNum,
            tahunAjaranIndukId,
        );
        const siswaIds = siswaRows.map((s) => s.id_siswa);
        let existingNilaiMap = {};
        if (siswaIds.length > 0) {
            const placeholders = siswaIds.map(() => "?").join(",");
            const [existingNilaiRows] = await db.execute(
                `SELECT siswa_id, komponen_id, nilai FROM nilai_detail WHERE mapel_id = ? AND tahun_ajaran_id = ? AND siswa_id IN (${placeholders})`,
                [mapelIdNum, semesterId, ...siswaIds],
            );
            existingNilaiRows.forEach((row) => {
                if (!existingNilaiMap[row.siswa_id])
                    existingNilaiMap[row.siswa_id] = {};
                existingNilaiMap[row.siswa_id][row.komponen_id] = row.nilai;
            });
        }

        const { buffer, fileName } = await generateTemplateBuffer({
            mapelInfo,
            namaKelompok,
            semester,
            tahunAjaran,
            siswaRows,
            komponenUntukTemplate,
            existingNilaiMap,
            jenisPenilaian,
        });

        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${fileName}"`,
        );
        return res.send(buffer);
    } catch (err) {
        console.error("Error downloadTemplateNilaiAlquran:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal membuat template" });
    }
};

// POST /nilai/import
exports.importNilaiExcelAlquran = async (req, res) => {
    try {
        if (!req.file)
            return res
                .status(400)
                .json({ success: false, message: "File Excel wajib diupload" });

        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const tahunAjaranIndukId = getTahunAjaranIndukId(req);
        const semesterId = getSemesterId(req);
        const semester = await getSemesterWithFallback(req);
        const userId = req.user.id;
        const jenis = req.penilaianContext?.jenis || "PTS";

        if (
            !mapelId ||
            !kelompokId ||
            isNaN(Number(mapelId)) ||
            isNaN(Number(kelompokId))
        ) {
            return res.status(400).json({
                success: false,
                message: "mapel_id dan kelompok_id wajib diisi",
            });
        }

        const mapelIdNum = Number(mapelId);
        const kelompokIdNum = Number(kelompokId);

        const hasAccess = await cekAksesKelompok(
            userId,
            kelompokIdNum,
            tahunAjaranIndukId,
        );
        if (!hasAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak." });

        const mapelInfo = await model.cekMapelAlquran(mapelIdNum);
        if (!mapelInfo)
            return res
                .status(400)
                .json({ success: false, message: "Mapel bukan Al-Qur'an." });

        const statusCheck = await model.cekStatusKonfigurasi(
            kelompokIdNum,
            mapelIdNum,
            semesterId,
            jenis,
        );
        if (!statusCheck.configured) {
            return res.status(400).json({
                success: false,
                message: `Konfigurasi ${jenis} Belum Lengkap. Bobot: ${statusCheck.bobot.total}%, Celah: ${statusCheck.kategori.celah.join(", ")}`,
                code: "KONFIGURASI_BELUM_LENGKAP",
            });
        }

        const result = await importNilaiFromExcel({
            fileBuffer: req.file.buffer,
            mapelIdNum,
            kelompokIdNum,
            semesterId,
            semester,
            tahunAjaranIndukId,
            userId,
            jenis,
        });

        return res.json(result);
    } catch (err) {
        console.error("Error importNilaiExcelAlquran:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal mengimport nilai" });
    }
};

// GET /mapel-alquran
exports.getDaftarMapelAlquran = async (req, res) => {
    try {
        const mapelList = await model.getDaftarMapelAlquran();
        return res.json({
            success: true,
            data: mapelList,
            total: mapelList.length,
        });
    } catch (err) {
        console.error("Error getDaftarMapelAlquran:", err);
        return res.status(500).json({
            success: false,
            message: "Gagal mengambil daftar mapel Al-Qur'an",
        });
    }
};