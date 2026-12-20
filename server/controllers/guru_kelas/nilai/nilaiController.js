/**
 * Nama File: nilaiController.js
 * Fungsi: Controller Input Nilai Guru Kelas (Tipis, delegasi ke model & helper).
 *         Logika: Bisa lihat semua mapel, tapi hanya bisa edit mapel 'wajib'.
 *         Support: Mapel 'pilihan_alquran' otomatis query ke nilai_rapor_alquran.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 */

const db = require("../../../config/db");
const model = require("../../../models/guru_kelas/nilaiModel");
const {
    generateTemplateBuffer,
    filterKomponenPerPeriode,
} = require("./excelTemplate");
const { importNilaiFromExcel } = require("./excelImport");

// ====== HELPERS ======

// Ekstrak konteks dari request (diisi oleh middleware)
const getContext = (req) => ({
    userId: req.user.id,
    tahunAjaranId: req.idSemesterAktif,
    tahunAjaranIndukId: req.idTahunAjaranInduk,
    semester: req.penilaianContext?.semester,
    jenis: req.penilaianContext?.jenis || "PTS",
    statusPTS: req.penilaianContext?.status_pts,
    statusPAS: req.penilaianContext?.status_pas,
});

// Helper untuk mengambil celah kategori (untuk pesan error)
const ambilCelahKategori = (statusCheck, jenis) => {
    if (jenis === "PTS")
        return (
            statusCheck.kategori?.pts?.celah ||
            statusCheck.kategori?.celah ||
            []
        );
    return (
        statusCheck.kategori?.pas?.celah || statusCheck.kategori?.celah || []
    );
};

// ====== CONTROLLERS ======

/**
 * GET /mapel
 * Ambil daftar semua mapel di kelas guru (Wajib, Pilihan, Al-Qur'an) + Progress.
 */
exports.getDaftarMapel = async (req, res) => {
    try {
        const { userId, tahunAjaranId } = getContext(req);

        // 1. Ambil kelas guru
        const [kelasRow] = await db.execute(
            `SELECT kelas_id FROM guru_kelas WHERE user_id = ? AND tahun_ajaran_id = ?`,
            [userId, tahunAjaranId],
        );
        if (kelasRow.length === 0)
            return res.status(403).json({
                success: false,
                message: "Anda tidak memiliki kelas aktif",
            });
        const kelasId = kelasRow[0].kelas_id;

        // 2. Ambil semua mapel di kelas
        const mapelList = await model.getMapelByKelas(kelasId, tahunAjaranId);

        const { tahunAjaranIndukId } = getContext(req);
        const totalSiswa = await model.getTotalSiswaKelas(
            kelasId,
            tahunAjaranIndukId,
        );

        // 3. Kelompokkan & hitung progress
        const grouped = { wajib: [], pilihan: [], pilihan_alquran: [] };

        for (const m of mapelList) {
            const sudahDinilai = await model.getJumlahSiswaDinilai(
                m.id_mata_pelajaran,
                tahunAjaranId,
            );
            const mapelData = {
                ...m,
                sudah_dinilai: sudahDinilai,
                total_siswa: totalSiswa,
            };

            if (m.jenis === "wajib") grouped.wajib.push(mapelData);
            else if (m.jenis === "pilihan") grouped.pilihan.push(mapelData);
            else if (m.jenis === "pilihan_alquran")
                grouped.pilihan_alquran.push(mapelData);
        }

        res.json({ success: true, data: grouped });
    } catch (err) {
        console.error("Error getDaftarMapel:", err);
        res.status(500).json({
            success: false,
            message: "Gagal mengambil daftar mapel",
        });
    }
};

/**
 * GET /nilai/:mapelId
 * Ambil detail nilai siswa untuk satu mapel (Read Access).
 * ✅ FIX: Pakai getRaporByMapel untuk support mapel alquran
 */
exports.getNilaiByMapel = async (req, res) => {
    try {
        const { mapelId } = req.params;
        const { userId, tahunAjaranId, tahunAjaranIndukId } = getContext(req);
        const mapelIdNum = parseInt(mapelId, 10);

        if (isNaN(mapelIdNum))
            return res
                .status(400)
                .json({ success: false, message: "ID Mapel tidak valid" });

        // 1. Ambil kelas guru
        const [kelasRow] = await db.execute(
            `SELECT kelas_id FROM guru_kelas WHERE user_id = ? AND tahun_ajaran_id = ?`,
            [userId, tahunAjaranId],
        );
        if (kelasRow.length === 0)
            return res.status(403).json({
                success: false,
                message: "Anda tidak memiliki kelas aktif",
            });
        const kelasId = kelasRow[0].kelas_id;

        // 2. Validasi Akses READ (Wali kelas + Mapel ada di kelas)
        const hasReadAccess = await model.validateAksesRead(
            userId,
            mapelIdNum,
            kelasId,
            tahunAjaranId,
        );
        if (!hasReadAccess)
            return res.status(403).json({
                success: false,
                message: "Akses ditolak: Mapel tidak ada di kelas Anda",
            });

        // 3. Cek apakah bisa edit (Hanya jika 'wajib')
        const bisaInput = await model.validateAksesWrite(mapelIdNum);

        const ta = await model.getTahunAjaranAktif();
        const kelasNama = await model.getNamaKelas(kelasId);
        const siswaRows = await model.getSiswaByKelas(
            kelasId,
            tahunAjaranIndukId,
        );
        const komponenList = await model.getKomponenPenilaian();

        const [mapelRows] = await db.execute(
            `SELECT nama_mapel, jenis FROM mata_pelajaran WHERE id_mata_pelajaran = ?`,
            [mapelIdNum],
        );
        const namaMapel = mapelRows[0]?.nama_mapel || "Mata Pelajaran";
        const jenisMapel = mapelRows[0]?.jenis || "wajib";

        if (siswaRows.length === 0) {
            return res.json({
                success: true,
                kelas: kelasNama,
                nama_mapel: namaMapel,
                jenis_mapel: jenisMapel,
                bisa_input: bisaInput,
                komponen: komponenList,
                siswaList: [],
            });
        }

        const siswaIds = siswaRows.map((s) => s.id_siswa);
        const nilaiRows = await model.getNilaiBySiswaMapel(
            siswaIds,
            mapelIdNum,
            tahunAjaranId,
        );

        // ✅ FIX: Ganti getRapor → getRaporByMapel (otomatis pilih tabel)
        const raporRows = await model.getRaporByMapel(
            mapelIdNum,
            tahunAjaranId,
            ta.semester,
        );

        // Mapping nilai & rapor
        const nilaiMap = {};
        nilaiRows.forEach((n) => {
            if (!nilaiMap[n.siswa_id]) nilaiMap[n.siswa_id] = {};
            nilaiMap[n.siswa_id][n.komponen_id] =
                n.nilai !== null ? Math.round(parseFloat(n.nilai)) : null;
        });

        const raporPTSMap = new Map();
        const raporPASMap = new Map();
        raporRows.forEach((r) => {
            const rounded =
                r.nilai_rapor !== null
                    ? Math.round(parseFloat(r.nilai_rapor))
                    : null;
            const data = {
                nilai_rapor: rounded,
                deskripsi: r.deskripsi,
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
                nilai: { ...nilai },
                nilai_rapor_pts: raporPTS.nilai_rapor,
                deskripsi_pts: raporPTS.deskripsi,
                is_locked_pts: raporPTS.is_locked,
                nilai_rapor_pas: raporPAS.nilai_rapor,
                deskripsi_pas: raporPAS.deskripsi,
                is_locked_pas: raporPAS.is_locked,
            };
        });

        return res.json({
            success: true,
            kelas: kelasNama,
            nama_mapel: namaMapel,
            jenis_mapel: jenisMapel,
            bisa_input: bisaInput,
            komponen: komponenList,
            siswaList,
            jenis_penilaian_aktif: ta.status_pts === "aktif" ? "PTS" : "PAS",
            semester: ta.semester,
        });
    } catch (err) {
        console.error("Error getNilaiByMapel:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal mengambil data nilai" });
    }
};

/**
 * PUT /nilai-komponen/:mapelId/:siswaId
 * Simpan/Update nilai komponen (WRITE ACCESS - HANYA WAJIB).
 */
exports.simpanNilaiKomponen = async (req, res) => {
    try {
        const { mapelId, siswaId } = req.params;
        const { nilai, kelas_id: reqKelasId } = req.body;
        const { userId, tahunAjaranId, semester, jenis } = getContext(req);
        const mapelIdNum = parseInt(mapelId, 10);
        const siswaIdNum = parseInt(siswaId, 10);

        if (isNaN(mapelIdNum) || isNaN(siswaIdNum))
            return res
                .status(400)
                .json({ success: false, message: "ID tidak valid" });
        if (!nilai || typeof nilai !== "object")
            return res
                .status(400)
                .json({ success: false, message: "Data nilai tidak valid" });

        // 1. Ambil kelas guru
        const [kelasRow] = await db.execute(
            `SELECT kelas_id FROM guru_kelas WHERE user_id = ? AND tahun_ajaran_id = ?`,
            [userId, tahunAjaranId],
        );
        if (kelasRow.length === 0)
            return res.status(403).json({
                success: false,
                message: "Anda tidak memiliki kelas aktif",
            });
        const kelasId = kelasRow[0].kelas_id;

        // 2. Validasi Akses READ (Mapel ada di kelas)
        const hasReadAccess = await model.validateAksesRead(
            userId,
            mapelIdNum,
            kelasId,
            tahunAjaranId,
        );
        if (!hasReadAccess)
            return res.status(403).json({
                success: false,
                message: "Akses ditolak: Mapel tidak ada di kelas Anda",
            });

        // 3. VALIDASI WRITE (HANYA WAJIB)
        const bisaInput = await model.validateAksesWrite(mapelIdNum);
        if (!bisaInput) {
            return res.status(403).json({
                success: false,
                message:
                    "Akses Ditolak: Mapel Pilihan/Al-Qur'an hanya bisa diinput oleh Guru Bidang Studi/Guru Al-Qur'an pengajar mapel tersebut.",
            });
        }

        // 4. Cek Status Kunci
        const locked = await model.isLocked(
            siswaIdNum,
            mapelIdNum,
            tahunAjaranId,
            semester,
            jenis,
        );
        if (locked)
            return res.status(403).json({
                success: false,
                message: `Nilai ${jenis} sudah dikunci.`,
            });

        // 5. Cek Konfigurasi
        const statusCheck = await model.cekStatusKonfigurasi(
            mapelIdNum,
            kelasId,
            tahunAjaranId,
            jenis,
        );
        if (!statusCheck.configured) {
            const celah = ambilCelahKategori(statusCheck, jenis);
            return res.status(400).json({
                success: false,
                message: `Konfigurasi ${jenis} Belum Lengkap. Bobot: ${statusCheck.bobot.total}%, Celah: ${celah.join(", ")}`,
                code: "KONFIGURASI_BELUM_LENGKAP",
            });
        }

        // 6. Filter Nilai (PTS hanya PTS, PAS hanya UH+PAS)
        const komponenList = await model.getKomponenPenilaian();
        const validIds = new Set(komponenList.map((k) => k.id_komponen));
        const filteredNilai = {};

        if (jenis === "PTS") {
            const ptsKomponen = komponenList.find((k) =>
                /^PTS$/i.test(k.nama_komponen),
            );
            if (ptsKomponen && nilai[ptsKomponen.id_komponen] !== undefined)
                filteredNilai[ptsKomponen.id_komponen] =
                    nilai[ptsKomponen.id_komponen];
        } else if (jenis === "PAS") {
            const uhIds = komponenList
                .filter((k) => /^UH[\s\-_]*\d+$/i.test(k.nama_komponen))
                .map((k) => k.id_komponen);
            const pasKomponen = komponenList.find((k) =>
                /^PAS$/i.test(k.nama_komponen),
            );
            for (const [idStr, val] of Object.entries(nilai)) {
                const idNum = parseInt(idStr, 10);
                if (
                    uhIds.includes(idNum) ||
                    (pasKomponen && idNum === pasKomponen.id_komponen)
                )
                    filteredNilai[idStr] = val;
            }
        }

        // 7. Simpan ke Database (Transaction)
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            for (const [kIdStr, val] of Object.entries(filteredNilai)) {
                const kId = parseInt(kIdStr, 10);
                if (!validIds.has(kId)) {
                    await connection.rollback();
                    return res.status(400).json({
                        success: false,
                        message: `Komponen ${kId} tidak valid.`,
                    });
                }

                if (val === null || val === undefined || val === "") {
                    await model.deleteNilaiDetail(
                        connection,
                        siswaIdNum,
                        mapelIdNum,
                        tahunAjaranId,
                        kId,
                    );
                    continue;
                }
                const parsed = parseFloat(val);
                if (isNaN(parsed)) {
                    await connection.rollback();
                    return res.status(400).json({
                        success: false,
                        message: "Nilai harus angka.",
                    });
                }
                const numVal = Math.min(100, Math.max(0, Math.floor(parsed)));
                await model.upsertNilaiDetail(
                    connection,
                    siswaIdNum,
                    mapelIdNum,
                    tahunAjaranId,
                    kId,
                    numVal,
                    userId,
                );
            }

            // Hitung Ulang Rapor
            const [detailRows] = await connection.execute(
                `SELECT komponen_id, nilai FROM nilai_detail WHERE siswa_id = ? AND mapel_id = ? AND tahun_ajaran_id = ?`,
                [siswaIdNum, mapelIdNum, tahunAjaranId],
            );
            const nilaiFromDB = {};
            detailRows.forEach((r) => {
                if (r.nilai != null)
                    nilaiFromDB[r.komponen_id] = parseFloat(r.nilai);
            });

            const bobotMap = await model.getBobotLengkap(
                mapelIdNum,
                tahunAjaranId,
                kelasId,
            );
            let finalBobotMap = bobotMap;
            if (jenis === "PTS" && bobotMap.size === 0) {
                const ptsKomponen = komponenList.find((k) =>
                    /^PTS$/i.test(k.nama_komponen),
                );
                if (ptsKomponen)
                    finalBobotMap = new Map([[ptsKomponen.id_komponen, 100]]);
            }

            const komponenRows = await model.getKomponenPenilaian();
            const nilaiRapor = model.hitungRapor(
                nilaiFromDB,
                finalBobotMap,
                komponenRows,
                jenis,
            );

            let deskripsi = "";
            if (nilaiRapor !== null) {
                const katRows = await model.getKategoriUntukDeskripsi(
                    mapelIdNum,
                    tahunAjaranId,
                    kelasId,
                    jenis,
                );
                deskripsi = model.cariDeskripsi(nilaiRapor, katRows);
            }

            await model.upsertRapor(connection, {
                siswaId: siswaIdNum,
                mapelId: mapelIdNum,
                kelasId: kelasId,
                tahunAjaranId,
                semester,
                jenis,
                nilaiRapor,
                deskripsi,
                userId,
            });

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
        console.error("Error simpanNilaiKomponen:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal menyimpan nilai" });
    }
};

/**
 * GET /import-template
 * Download template Excel (WRITE ACCESS - HANYA WAJIB).
 */
exports.downloadTemplate = async (req, res) => {
    try {
        const { mapel_id: mapelId } = req.query;
        const { userId, tahunAjaranId, tahunAjaranIndukId } = getContext(req);
        const mapelIdNum = Number(mapelId);

        if (!mapelIdNum)
            return res
                .status(400)
                .json({ success: false, message: "mapel_id wajib diisi" });

        const [kelasRow] = await db.execute(
            `SELECT kelas_id FROM guru_kelas WHERE user_id = ? AND tahun_ajaran_id = ?`,
            [userId, tahunAjaranId],
        );
        if (kelasRow.length === 0)
            return res.status(403).json({
                success: false,
                message: "Anda tidak memiliki kelas aktif",
            });
        const kelasId = kelasRow[0].kelas_id;

        const hasReadAccess = await model.validateAksesRead(
            userId,
            mapelIdNum,
            kelasId,
            tahunAjaranId,
        );
        if (!hasReadAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak" });

        // VALIDASI WRITE
        const bisaInput = await model.validateAksesWrite(mapelIdNum);
        if (!bisaInput)
            return res.status(403).json({
                success: false,
                message:
                    "Template Excel hanya tersedia untuk Mata Pelajaran Wajib",
            });

        const ta = await model.getTahunAjaranAktif();
        if (!ta)
            return res.status(400).json({
                success: false,
                message: "Tahun ajaran aktif belum diatur",
            });

        const komponenList = await model.getKomponenPenilaian();
        const { komponen: komponenUntukTemplate, jenis: jenisPenilaian } =
            filterKomponenPerPeriode(
                komponenList,
                ta.status_pts || "nonaktif",
                ta.status_pas || "nonaktif",
            );
        if (!jenisPenilaian)
            return res.status(400).json({
                success: false,
                message: "Periode penilaian belum aktif",
            });

        const [mapelRows] = await db.execute(
            `SELECT nama_mapel FROM mata_pelajaran WHERE id_mata_pelajaran = ?`,
            [mapelIdNum],
        );
        const mapelNama = mapelRows[0]?.nama_mapel || "Mata Pelajaran";

        const namaKelas = await model.getNamaKelas(kelasId);
        const siswaRows = await model.getSiswaByKelas(
            kelasId,
            tahunAjaranIndukId,
        );
        const siswaIds = siswaRows.map((s) => s.id_siswa);

        let existingNilaiMap = {};
        if (siswaIds.length > 0) {
            const nilaiRows = await model.getNilaiBySiswaMapel(
                siswaIds,
                mapelIdNum,
                tahunAjaranId,
            );
            nilaiRows.forEach((row) => {
                if (!existingNilaiMap[row.siswa_id])
                    existingNilaiMap[row.siswa_id] = {};
                existingNilaiMap[row.siswa_id][row.komponen_id] = row.nilai;
            });
        }

        const { buffer, fileName } = await generateTemplateBuffer({
            mapelNama,
            namaKelas,
            semester: ta.semester,
            tahunAjaran: ta.tahun_ajaran || "-",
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
        console.error("Error downloadTemplate:", err);
        return res
            .status(500)
            .json({ success: false, message: "Gagal membuat template" });
    }
};

/**
 * POST /import
 * Import nilai dari Excel (WRITE ACCESS - HANYA WAJIB).
 */
exports.importNilaiExcel = async (req, res) => {
    try {
        if (!req.file)
            return res
                .status(400)
                .json({ success: false, message: "File Excel wajib diupload" });

        const { mapel_id: mapelId } = req.query;
        const { userId, tahunAjaranId, tahunAjaranIndukId, semester, jenis } =
            getContext(req);
        const mapelIdNum = Number(mapelId);

        if (!mapelIdNum)
            return res
                .status(400)
                .json({ success: false, message: "mapel_id wajib diisi" });

        const [kelasRow] = await db.execute(
            `SELECT kelas_id FROM guru_kelas WHERE user_id = ? AND tahun_ajaran_id = ?`,
            [userId, tahunAjaranId],
        );
        if (kelasRow.length === 0)
            return res.status(403).json({
                success: false,
                message: "Anda tidak memiliki kelas aktif",
            });
        const kelasId = kelasRow[0].kelas_id;

        const hasReadAccess = await model.validateAksesRead(
            userId,
            mapelIdNum,
            kelasId,
            tahunAjaranId,
        );
        if (!hasReadAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak" });

        // VALIDASI WRITE
        const bisaInput = await model.validateAksesWrite(mapelIdNum);
        if (!bisaInput)
            return res.status(403).json({
                success: false,
                message:
                    "Import Excel hanya tersedia untuk Mata Pelajaran Wajib",
            });

        const ta = await model.getTahunAjaranAktif();
        if (!ta)
            return res.status(400).json({
                success: false,
                message: "Tahun ajaran aktif belum diatur",
            });

        const statusCheck = await model.cekStatusKonfigurasi(
            mapelIdNum,
            kelasId,
            tahunAjaranId,
            jenis,
        );
        if (!statusCheck.configured) {
            const celah = ambilCelahKategori(statusCheck, jenis);
            return res.status(400).json({
                success: false,
                message: `Konfigurasi ${jenis} Belum Lengkap. Bobot: ${statusCheck.bobot.total}%, Celah: ${celah.join(", ")}`,
                code: "KONFIGURASI_BELUM_LENGKAP",
            });
        }

        const result = await importNilaiFromExcel({
            fileBuffer: req.file.buffer,
            mapelIdNum,
            kelasIdNum: kelasId,
            tahunAjaranId,
            semester,
            indukId: tahunAjaranIndukId,
            userId,
            jenis,
        });
        return res.json(result);
    } catch (err) {
        console.error("Error importNilaiExcel:", err);
        return res.status(500).json({
            success: false,
            message: err.message || "Gagal mengimport nilai",
        });
    }
};

/**
 * GET /cek-status-kategori
 * Cek kelengkapan konfigurasi (bobot + kategori).
 */
exports.cekStatusKategori = async (req, res) => {
    try {
        const { mapel_id } = req.query;
        const { userId, tahunAjaranId, semester, jenis } = getContext(req);
        const mapelIdNum = Number(mapel_id);

        if (!mapelIdNum)
            return res
                .status(400)
                .json({ success: false, message: "mapel_id wajib diisi" });

        const [kelasRow] = await db.execute(
            `SELECT kelas_id FROM guru_kelas WHERE user_id = ? AND tahun_ajaran_id = ?`,
            [userId, tahunAjaranId],
        );
        if (kelasRow.length === 0)
            return res.status(403).json({
                success: false,
                message: "Anda tidak memiliki kelas aktif",
            });
        const kelasId = kelasRow[0].kelas_id;

        const hasReadAccess = await model.validateAksesRead(
            userId,
            mapelIdNum,
            kelasId,
            tahunAjaranId,
        );
        if (!hasReadAccess)
            return res
                .status(403)
                .json({ success: false, message: "Akses ditolak" });

        const statusCheck = await model.cekStatusKonfigurasi(
            mapelIdNum,
            kelasId,
            tahunAjaranId,
            jenis,
        );

        return res.json({
            success: true,
            data: {
                configured: statusCheck.configured,
                bobot: statusCheck.bobot,
                kategori: statusCheck.kategori,
                jenis_penilaian: jenis,
                semester,
                message: statusCheck.configured
                    ? "Konfigurasi lengkap"
                    : "Konfigurasi belum lengkap",
            },
        });
    } catch (err) {
        console.error("Error cekStatusKategori:", err);
        return res.status(500).json({
            success: false,
            message: "Gagal mengecek status konfigurasi",
        });
    }
};
