/*
 * Nama File: penilaianNilaiModel.js
 * Fungsi: Model input nilai GBS (query + business logic).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 */

const db = require("../../config/db");

// ====== QUERIES ======
const Q = {
    TA_AKTIF: `SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, status_pts, status_pas, tahun_ajaran FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`,
    VALIDASI_AKSES: `SELECT 1 FROM pembelajaran WHERE user_id = ? AND mapel_id = ? AND kelas_id = ? AND tahun_ajaran_id = ?`,
    NAMA_KELAS: `SELECT nama_kelas FROM kelas WHERE id_kelas = ?`,
    SISWA_KELAS: `SELECT s.id_siswa, s.nis, s.nisn, s.nama_lengkap, k.nama_kelas 
              FROM siswa s 
              JOIN siswa_kelas sk ON s.id_siswa = sk.siswa_id 
              JOIN kelas k ON sk.kelas_id = k.id_kelas
              WHERE sk.kelas_id = ? AND sk.id_tahun_ajaran_induk = ? AND s.status = 'aktif' 
              ORDER BY s.nama_lengkap`,
    KOMPONEN: `SELECT id_komponen, nama_komponen, urutan FROM komponen_penilaian ORDER BY urutan`,
    BOBOT: `SELECT komponen_id, bobot, kelas_id FROM konfigurasi_mapel_komponen WHERE mapel_id = ? AND tahun_ajaran_id = ? AND is_active = 1 AND (kelas_id = ? OR kelas_id IS NULL)`,
    KATEGORI: `SELECT min_nilai, max_nilai, deskripsi FROM konfigurasi_nilai_rapor WHERE mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND (kelas_id = ? OR kelas_id IS NULL) ORDER BY CASE WHEN kelas_id = ? THEN 0 ELSE 1 END, min_nilai DESC`,
    NILAI_DETAIL: `SELECT siswa_id, komponen_id, nilai FROM nilai_detail WHERE mapel_id = ? AND tahun_ajaran_id = ? AND siswa_id IN (?)`,
    RAPOR: `SELECT siswa_id, nilai_rapor, deskripsi, jenis_penilaian, is_locked FROM nilai_rapor WHERE mapel_id = ? AND tahun_ajaran_id = ? AND semester = ?`,
    UPSERT_DETAIL: `INSERT INTO nilai_detail (siswa_id, mapel_id, komponen_id, nilai, tahun_ajaran_id, created_by_user_id) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE nilai = VALUES(nilai), updated_at = NOW()`,
    UPSERT_RAPOR: `INSERT INTO nilai_rapor (siswa_id, mapel_id, kelas_id, tahun_ajaran_id, semester, jenis_penilaian, nilai_rapor, deskripsi, created_by_user_id, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE nilai_rapor = VALUES(nilai_rapor), deskripsi = VALUES(deskripsi), updated_at = NOW()`,
    DELETE_DETAIL: `DELETE FROM nilai_detail WHERE siswa_id = ? AND mapel_id = ? AND komponen_id = ? AND tahun_ajaran_id = ?`,
    LOCKED: `SELECT is_locked FROM nilai_rapor WHERE siswa_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND semester = ? AND jenis_penilaian = ?`,
};

// ====== HELPERS ======
const getTahunAjaranAktif = async () => {
    const [rows] = await db.execute(Q.TA_AKTIF);
    return rows[0] || null;
};

const validateAkses = async (userId, mapelId, kelasId, semesterId) => {
    const [rows] = await db.execute(Q.VALIDASI_AKSES, [
        userId,
        mapelId,
        kelasId,
        semesterId,
    ]);
    return rows.length > 0;
};

const getNamaKelas = async (kelasId) => {
    const [rows] = await db.execute(Q.NAMA_KELAS, [kelasId]);
    return rows[0]?.nama_kelas || "Kelas Tidak Diketahui";
};

const getSiswaByKelas = async (kelasId, indukId) => {
    const [rows] = await db.execute(Q.SISWA_KELAS, [kelasId, indukId]);
    return rows;
};

const getKomponenPenilaian = async () => {
    const [rows] = await db.execute(Q.KOMPONEN);
    return rows;
};

const getBobotLengkap = async (mapelId, semesterId, kelasId) => {
    const [rows] = await db.execute(Q.BOBOT, [mapelId, semesterId, kelasId]);
    const map = new Map();
    rows.forEach((b) => {
        const existing = map.get(b.komponen_id);
        if (!existing || b.kelas_id !== null)
            map.set(b.komponen_id, parseFloat(b.bobot) || 0);
    });
    return map;
};

const getKategoriUntukDeskripsi = async (
    mapelId,
    semesterId,
    kelasId,
    jenis,
) => {
    const [rows] = await db.execute(Q.KATEGORI, [
        mapelId,
        semesterId,
        jenis,
        kelasId,
        kelasId,
    ]);
    return rows;
};

const getNilaiBySiswaMapel = async (siswaIds, mapelId, semesterId) => {
    if (siswaIds.length === 0) return [];
    const placeholders = siswaIds.map(() => "?").join(",");
    const [rows] = await db.execute(
        Q.NILAI_DETAIL.replace("(?)", `(${placeholders})`),
        [mapelId, semesterId, ...siswaIds],
    );
    return rows;
};

const getRapor = async (mapelId, semesterId, semester) => {
    const [rows] = await db.execute(Q.RAPOR, [mapelId, semesterId, semester]);
    return rows;
};

const upsertNilaiDetail = async (
    connection,
    siswaId,
    mapelId,
    semesterId,
    komponenId,
    nilai,
    userId,
) => {
    await connection.execute(Q.UPSERT_DETAIL, [
        siswaId,
        mapelId,
        komponenId,
        nilai,
        semesterId,
        userId,
    ]);
};

const deleteNilaiDetail = async (
    connection,
    siswaId,
    mapelId,
    semesterId,
    komponenId,
) => {
    await connection.execute(Q.DELETE_DETAIL, [
        siswaId,
        mapelId,
        komponenId,
        semesterId,
    ]);
};

const upsertRapor = async (connection, data) => {
    await connection.execute(Q.UPSERT_RAPOR, [
        data.siswaId,
        data.mapelId,
        data.kelasId,
        data.semesterId,
        data.semester,
        data.jenis,
        data.nilaiRapor,
        data.deskripsi,
        data.userId,
    ]);
};

const isLocked = async (siswaId, mapelId, semesterId, semester, jenis) => {
    const [rows] = await db.execute(Q.LOCKED, [
        siswaId,
        mapelId,
        semesterId,
        semester,
        jenis,
    ]);
    return rows.length > 0 && rows[0].is_locked === 1;
};

// ====== BUSINESS LOGIC ======

// Hitung nilai rapor berdasarkan jenis penilaian
const hitungRapor = (nilaiFromDB, bobotMap, komponenRows, jenis) => {
    const uhIds = komponenRows
        .filter((k) => /^UH[\s\-_]*\d+$/i.test(k.nama_komponen))
        .map((k) => k.id_komponen);
    const ptsKomponen = komponenRows.find((k) =>
        /^PTS$/i.test(k.nama_komponen),
    );
    const pasKomponen = komponenRows.find((k) =>
        /^PAS$/i.test(k.nama_komponen),
    );

    if (jenis === "PTS") {
        if (!ptsKomponen) return null;
        return nilaiFromDB[ptsKomponen.id_komponen] ?? null;
    }

    // PAS: rata UH terbobot + PTS + PAS
    const nilaiUH = uhIds
        .map((id) => nilaiFromDB[id])
        .filter((v) => v !== undefined && v !== null);
    const rataUH =
        nilaiUH.length > 0
            ? nilaiUH.reduce((a, b) => a + b, 0) / nilaiUH.length
            : 0;
    const nilaiPAS = pasKomponen
        ? (nilaiFromDB[pasKomponen.id_komponen] ?? 0)
        : 0;

    const totalBobotUH = uhIds.reduce(
        (sum, id) => sum + (bobotMap.get(id) || 0),
        0,
    );
    const bobotPTS = ptsKomponen
        ? bobotMap.get(ptsKomponen.id_komponen) || 0
        : 0;
    const bobotPAS = pasKomponen
        ? bobotMap.get(pasKomponen.id_komponen) || 0
        : 0;
    const totalBobot = totalBobotUH + bobotPTS + bobotPAS;

    if (totalBobot === 0) return null;
    return Math.round(
        (rataUH * totalBobotUH +
            (nilaiFromDB[ptsKomponen?.id_komponen] || 0) * bobotPTS +
            nilaiPAS * bobotPAS) /
            totalBobot,
    );
};

// Cari deskripsi berdasarkan range nilai
const cariDeskripsi = (nilai, katRows) => {
    if (nilai === null || nilai === undefined) return "";
    for (const k of katRows) {
        if (nilai >= k.min_nilai && nilai <= k.max_nilai) return k.deskripsi;
    }
    return "";
};

// Filter komponen yang boleh diupdate sesuai periode
const getKomponenBolehUpdate = (komponenList, jenis) => {
    if (jenis === "PTS")
        return komponenList.filter((k) => /^PTS$/i.test(k.nama_komponen));
    return komponenList.filter(
        (k) =>
            /^UH[\s\-_]*\d+$/i.test(k.nama_komponen) ||
            /^PAS$/i.test(k.nama_komponen),
    );
};

// Cek status konfigurasi (bobot + kategori)
const cekStatusKonfigurasi = async (mapelId, kelasId, semesterId, jenis) => {
    const ta = await getTahunAjaranAktif();
    if (!ta)
        return {
            configured: false,
            bobot: { total: 0, status: "error" },
            kategori: { covered: false, celah: ["TA tidak aktif"] },
        };

    const statusPTS = ta.status_pts || "nonaktif";
    const statusPAS = ta.status_pas || "nonaktif";
    const periodeAktif =
        statusPTS === "aktif" ? "PTS" : statusPAS === "aktif" ? "PAS" : null;

    // Bobot
    let bobotStatus;
    if (statusPTS === "aktif") {
        bobotStatus = { total: 100, status: "lengkap" };
    } else {
        const bobotMap = await getBobotLengkap(mapelId, semesterId, kelasId);
        const total = Array.from(bobotMap.values()).reduce(
            (sum, b) => sum + b,
            0,
        );
        bobotStatus = {
            total,
            status: Math.abs(total - 100) < 0.01 ? "lengkap" : "belum_100",
        };
    }

    // Kategori
    const cekCelah = async (jenisKat) => {
        const rows = await getKategoriUntukDeskripsi(
            mapelId,
            semesterId,
            kelasId,
            jenisKat,
        );
        if (rows.length === 0) return ["0-100 (belum ada kategori)"];
        const sorted = [...rows].sort(
            (a, b) => parseFloat(a.min_nilai) - parseFloat(b.min_nilai),
        );
        const celah = [];
        const firstMin = parseFloat(sorted[0].min_nilai);
        if (firstMin > 0) celah.push(`0-${Math.floor(firstMin - 1)}`);
        for (let i = 0; i < sorted.length - 1; i++) {
            const curMax = parseFloat(sorted[i].max_nilai);
            const nextMin = parseFloat(sorted[i + 1].min_nilai);
            if (nextMin > curMax + 1)
                celah.push(
                    `${Math.floor(curMax + 1)}-${Math.floor(nextMin - 1)}`,
                );
        }
        const lastMax = parseFloat(sorted[sorted.length - 1].max_nilai);
        if (lastMax < 100) celah.push(`${Math.floor(lastMax + 1)}-100`);
        return celah;
    };

    const celahPTS = await cekCelah("PTS");
    const celahPAS = await cekCelah("PAS");

    const configured =
        periodeAktif === "PTS"
            ? bobotStatus.status === "lengkap" && celahPTS.length === 0
            : periodeAktif === "PAS"
              ? bobotStatus.status === "lengkap" && celahPAS.length === 0
              : false;

    return {
        configured,
        bobot: bobotStatus,
        kategori: {
            pts: { covered: celahPTS.length === 0, celah: celahPTS },
            pas: { covered: celahPAS.length === 0, celah: celahPAS },
        },
        periode_aktif: periodeAktif,
    };
};

module.exports = {
    getTahunAjaranAktif,
    validateAkses,
    getNamaKelas,
    getSiswaByKelas,
    getKomponenPenilaian,
    getBobotLengkap,
    getKategoriUntukDeskripsi,
    getNilaiBySiswaMapel,
    getRapor,
    upsertNilaiDetail,
    deleteNilaiDetail,
    upsertRapor,
    isLocked,
    hitungRapor,
    cariDeskripsi,
    getKomponenBolehUpdate,
    cekStatusKonfigurasi,
};
