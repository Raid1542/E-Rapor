/**
 * Nama File: penilaianNilaiModel.js
 * Fungsi: Model input nilai GBS (query + business logic).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 * Update: 11 Desember 2026 - Fix getNilaiDetailBySiswa + hapus query mati
 */

const db = require('../../config/db');

// ====== QUERIES ======
const Q = {
    TA_AKTIF: `
        SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, status_pts, status_pas, tahun_ajaran
        FROM tahun_ajaran
        WHERE status = 'aktif'
        LIMIT 1
    `,
    VALIDASI_AKSES: `
        SELECT 1
        FROM pembelajaran
        WHERE user_id = ? AND mapel_id = ? AND kelas_id = ? AND tahun_ajaran_id = ?
    `,
    NAMA_KELAS: `SELECT nama_kelas FROM kelas WHERE id_kelas = ?`,
    SISWA_KELAS: `
        SELECT s.id_siswa, s.nis, s.nisn, s.nama_lengkap, k.nama_kelas
        FROM siswa s
        JOIN siswa_kelas sk ON s.id_siswa = sk.siswa_id
        JOIN kelas k ON sk.kelas_id = k.id_kelas
        WHERE sk.kelas_id = ? AND sk.id_tahun_ajaran_induk = ? AND s.status = 'aktif'
        ORDER BY s.nama_lengkap
    `,
    KOMPONEN: `SELECT id_komponen, nama_komponen, urutan FROM komponen_penilaian ORDER BY urutan`,
    BOBOT: `
        SELECT komponen_id, bobot, kelas_id
        FROM konfigurasi_mapel_komponen
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND is_active = 1 AND (kelas_id = ? OR kelas_id IS NULL)
    `,
    KATEGORI: `
        SELECT min_nilai, max_nilai, deskripsi
        FROM konfigurasi_nilai_rapor
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND (kelas_id = ? OR kelas_id IS NULL)
        ORDER BY CASE WHEN kelas_id = ? THEN 0 ELSE 1 END, min_nilai DESC
    `,
    NILAI_DETAIL_BY_SISWA_ID: `
        SELECT komponen_id, nilai
        FROM nilai_detail
        WHERE siswa_id = ? AND mapel_id = ? AND tahun_ajaran_id = ?
    `,
    RAPOR: `
        SELECT siswa_id, nilai_rapor, deskripsi, jenis_penilaian, is_locked
        FROM nilai_rapor
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND semester = ?
    `,
    UPSERT_DETAIL: `
        INSERT INTO nilai_detail (siswa_id, mapel_id, komponen_id, nilai, tahun_ajaran_id, created_by_user_id)
        VALUES (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE nilai = VALUES(nilai), updated_at = NOW()
    `,
    UPSERT_RAPOR: `
        INSERT INTO nilai_rapor (siswa_id, mapel_id, kelas_id, tahun_ajaran_id, semester, jenis_penilaian, nilai_rapor, deskripsi, created_by_user_id, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
        ON DUPLICATE KEY UPDATE nilai_rapor = VALUES(nilai_rapor), deskripsi = VALUES(deskripsi), updated_at = NOW()
    `,
    DELETE_DETAIL: `DELETE FROM nilai_detail WHERE siswa_id = ? AND mapel_id = ? AND komponen_id = ? AND tahun_ajaran_id = ?`,
    LOCKED: `SELECT is_locked FROM nilai_rapor WHERE siswa_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND semester = ? AND jenis_penilaian = ?`,
};

// ====== DATA ACCESS ======

// Ambil TA aktif
const getTahunAjaranAktif = async () => {
    const [rows] = await db.execute(Q.TA_AKTIF);
    return rows[0] || null;
};

// Cek akses guru mengajar mapel di kelas
const validateAkses = async (userId, mapelId, kelasId, semesterId) => {
    const [rows] = await db.execute(Q.VALIDASI_AKSES, [userId, mapelId, kelasId, semesterId]);
    return rows.length > 0;
};

// Ambil nama kelas
const getNamaKelas = async (kelasId) => {
    const [rows] = await db.execute(Q.NAMA_KELAS, [kelasId]);
    return rows[0]?.nama_kelas || 'Kelas Tidak Diketahui';
};

// Ambil daftar siswa aktif di kelas
const getSiswaByKelas = async (kelasId, indukId) => {
    const [rows] = await db.execute(Q.SISWA_KELAS, [kelasId, indukId]);
    return rows;
};

// Ambil semua komponen penilaian
const getKomponenPenilaian = async () => {
    const [rows] = await db.execute(Q.KOMPONEN);
    return rows;
};

// Ambil bobot komponen (prioritas per-kelas, fallback global)
const getBobotLengkap = async (mapelId, semesterId, kelasId) => {
    const [rows] = await db.execute(Q.BOBOT, [mapelId, semesterId, kelasId]);
    const map = new Map();
    rows.forEach((b) => {
        const existing = map.get(b.komponen_id);
        if (!existing || b.kelas_id !== null) map.set(b.komponen_id, parseFloat(b.bobot) || 0);
    });
    return map;
};

// Ambil kategori rapor untuk deskripsi (prioritas per-kelas)
const getKategoriUntukDeskripsi = async (mapelId, semesterId, kelasId, jenis) => {
    const [rows] = await db.execute(Q.KATEGORI, [mapelId, semesterId, jenis, kelasId, kelasId]);
    return rows;
};

// Ambil nilai detail per siswa (IN clause dinamis, aman dari SQL injection)
const getNilaiBySiswaMapel = async (siswaIds, mapelId, semesterId) => {
    if (!siswaIds || siswaIds.length === 0) return [];
    const placeholders = siswaIds.map(() => '?').join(',');
    const query = `
        SELECT siswa_id, komponen_id, nilai
        FROM nilai_detail
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND siswa_id IN (${placeholders})
    `;
    const [rows] = await db.execute(query, [mapelId, semesterId, ...siswaIds]);
    return rows;
};

// Ambil nilai detail 1 siswa (untuk hitung rapor setelah simpan)
const getNilaiDetailBySiswa = async (connection, siswaId, mapelId, semesterId) => {
    const [rows] = await connection.execute(Q.NILAI_DETAIL_BY_SISWA_ID, [siswaId, mapelId, semesterId]);
    return rows;
};

// Ambil rapor PTS & PAS
const getRapor = async (mapelId, semesterId, semester) => {
    const [rows] = await db.execute(Q.RAPOR, [mapelId, semesterId, semester]);
    return rows;
};

// Upsert nilai detail (transactional)
const upsertNilaiDetail = async (connection, siswaId, mapelId, semesterId, komponenId, nilai, userId) => {
    await connection.execute(Q.UPSERT_DETAIL, [siswaId, mapelId, komponenId, nilai, semesterId, userId]);
};

// Hapus nilai detail (transactional)
const deleteNilaiDetail = async (connection, siswaId, mapelId, semesterId, komponenId) => {
    await connection.execute(Q.DELETE_DETAIL, [siswaId, mapelId, komponenId, semesterId]);
};

// Upsert rapor (transactional)
const upsertRapor = async (connection, data) => {
    await connection.execute(Q.UPSERT_RAPOR, [
        data.siswaId, data.mapelId, data.kelasId, data.semesterId,
        data.semester, data.jenis, data.nilaiRapor, data.deskripsi, data.userId,
    ]);
};

// Cek status kunci rapor
const isLocked = async (siswaId, mapelId, semesterId, semester, jenis) => {
    const [rows] = await db.execute(Q.LOCKED, [siswaId, mapelId, semesterId, semester, jenis]);
    return rows.length > 0 && rows[0].is_locked === 1;
};

// ====== BUSINESS LOGIC ======

// Hitung rapor terbobot (setiap komponen × bobotnya)
const hitungRapor = (nilaiFromDB, bobotMap, komponenRows, jenis) => {
    let totalBobot = 0;
    let totalSkor = 0;

    for (const k of komponenRows) {
        const bobot = bobotMap.get(k.id_komponen) || 0;
        if (bobot === 0) continue;

        const nilai = nilaiFromDB[k.id_komponen];
        if (nilai === null || nilai === undefined) continue;

        totalBobot += bobot;
        totalSkor += nilai * bobot;
    }

    if (totalBobot === 0) return null;
    return Math.floor(totalSkor / totalBobot);
};

// Cari deskripsi rapor berdasarkan rentang nilai
const cariDeskripsi = (nilai, katRows) => {
    if (nilai === null || nilai === undefined) return '';
    for (const k of katRows) {
        if (nilai >= k.min_nilai && nilai <= k.max_nilai) return k.deskripsi;
    }
    return '';
};

// Filter komponen yang boleh diupdate sesuai periode (PTS: PTS saja; PAS: UH + PAS)
const getKomponenBolehUpdate = (komponenList, jenis) => {
    if (jenis === 'PTS') return komponenList.filter((k) => /^PTS$/i.test(k.nama_komponen));
    return komponenList.filter((k) => /^UH[\s\-_]*\d+$/i.test(k.nama_komponen) || /^PAS$/i.test(k.nama_komponen));
};

// Cek kelengkapan konfigurasi (bobot + kategori)
const cekStatusKonfigurasi = async (mapelId, kelasId, semesterId, jenis) => {
    const ta = await getTahunAjaranAktif();
    if (!ta) return { configured: false, bobot: { total: 0, status: 'error' }, kategori: { covered: false, celah: ['TA tidak aktif'] } };

    const statusPTS = ta.status_pts || 'nonaktif';
    const statusPAS = ta.status_pas || 'nonaktif';
    const periodeAktif = statusPTS === 'aktif' ? 'PTS' : statusPAS === 'aktif' ? 'PAS' : null;

    // Bobot: PTS auto 100%, PAS cek DB
    let bobotStatus;
    if (statusPTS === 'aktif') {
        bobotStatus = { total: 100, status: 'lengkap' };
    } else {
        const bobotMap = await getBobotLengkap(mapelId, semesterId, kelasId);
        const total = [...bobotMap.values()].reduce((sum, b) => sum + b, 0);
        bobotStatus = { total, status: Math.abs(total - 100) < 0.01 ? 'lengkap' : 'belum_100' };
    }

    // Cek celah kategori rapor
    const cekCelah = async (jenisKat) => {
        const rows = await getKategoriUntukDeskripsi(mapelId, semesterId, kelasId, jenisKat);
        if (rows.length === 0) return ['0-100 (belum ada kategori)'];

        const sorted = [...rows].sort((a, b) => parseFloat(a.min_nilai) - parseFloat(b.min_nilai));
        const celah = [];
        const firstMin = parseFloat(sorted[0].min_nilai);
        if (firstMin > 0) celah.push(`0-${Math.floor(firstMin - 1)}`);
        for (let i = 0; i < sorted.length - 1; i++) {
            const curMax = parseFloat(sorted[i].max_nilai);
            const nextMin = parseFloat(sorted[i + 1].min_nilai);
            if (nextMin > curMax + 1) celah.push(`${Math.floor(curMax + 1)}-${Math.floor(nextMin - 1)}`);
        }
        const lastMax = parseFloat(sorted[sorted.length - 1].max_nilai);
        if (lastMax < 100) celah.push(`${Math.floor(lastMax + 1)}-100`);
        return celah;
    };

    const celahPTS = await cekCelah('PTS');
    const celahPAS = await cekCelah('PAS');

    const configured = periodeAktif === 'PTS'
        ? bobotStatus.status === 'lengkap' && celahPTS.length === 0
        : periodeAktif === 'PAS'
            ? bobotStatus.status === 'lengkap' && celahPAS.length === 0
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

// ====== EXPORTS ======
module.exports = {
    getTahunAjaranAktif,
    validateAkses,
    getNamaKelas,
    getSiswaByKelas,
    getKomponenPenilaian,
    getBobotLengkap,
    getKategoriUntukDeskripsi,
    getNilaiBySiswaMapel,
    getNilaiDetailBySiswa,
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