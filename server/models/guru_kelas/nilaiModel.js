/**
 * Nama File: nilaiModel.js
 * Fungsi: Model input nilai Guru Kelas (query + business logic).
 *         Validasi: Guru kelas bisa lihat semua mapel, edit hanya wajib.
 *         Support: Mapel 'pilihan_alquran' pakai tabel nilai_rapor_alquran.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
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
    
    // Cek apakah user adalah wali kelas di kelas tersebut
    VALIDASI_WALI_KELAS: `
        SELECT 1 FROM guru_kelas 
        WHERE user_id = ? AND kelas_id = ? AND tahun_ajaran_id = ?
    `,
    
    // Cek apakah mapel ada di kelas tersebut (dari tabel pembelajaran)
    VALIDASI_MAPEL_DI_KELAS: `
        SELECT 1 FROM pembelajaran 
        WHERE kelas_id = ? AND mapel_id = ? AND tahun_ajaran_id = ?
    `,
    
    // Ambil jenis mapel (wajib/pilihan/pilihan_alquran)
    JENIS_MAPEL: `
        SELECT jenis FROM mata_pelajaran WHERE id_mata_pelajaran = ?
    `,
    
    // Ambil SEMUA mapel di kelas (untuk dropdown)
    MAPEL_BY_KELAS: `
        SELECT mp.id_mata_pelajaran, mp.nama_mapel, mp.kode_mapel, mp.jenis,
               CASE WHEN mp.jenis = 'wajib' THEN 1 ELSE 0 END AS bisa_input
        FROM pembelajaran p
        JOIN mata_pelajaran mp ON p.mapel_id = mp.id_mata_pelajaran
        WHERE p.kelas_id = ? AND p.tahun_ajaran_id = ?
        ORDER BY 
            CASE mp.jenis 
                WHEN 'wajib' THEN 1 
                WHEN 'pilihan' THEN 2 
                WHEN 'pilihan_alquran' THEN 3 
            END,
            mp.nama_mapel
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
    
    // Rapor untuk mapel akademik (wajib + pilihan)
    RAPOR: `
        SELECT siswa_id, nilai_rapor, deskripsi, jenis_penilaian, is_locked
        FROM nilai_rapor
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND semester = ?
    `,
    
    // ✅ BARU: Rapor untuk mapel Al-Qur'an (pilihan_alquran)
    RAPOR_ALQURAN: `
        SELECT siswa_id, nilai_rapor, deskripsi, jenis_penilaian, is_locked
        FROM nilai_rapor_alquran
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
    
    // ✅ BARU: Cek kunci untuk mapel alquran
    LOCKED_ALQURAN: `SELECT is_locked FROM nilai_rapor_alquran WHERE siswa_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND semester = ? AND jenis_penilaian = ?`,
    
    // Hitung jumlah siswa yang sudah dinilai per mapel (akademik)
    JUMLAH_SISWA_DINILAI: `
        SELECT COUNT(DISTINCT siswa_id) as sudah_dinilai
        FROM nilai_detail
        WHERE mapel_id = ? AND tahun_ajaran_id = ?
    `,
    
    // ✅ BARU: Hitung jumlah siswa yang sudah dinilai (alquran)
    JUMLAH_SISWA_DINILAI_ALQURAN: `
        SELECT COUNT(DISTINCT siswa_id) as sudah_dinilai
        FROM nilai_rapor_alquran
        WHERE mapel_id = ? AND tahun_ajaran_id = ?
    `,
    
    // Total siswa aktif di kelas
    TOTAL_SISWA_KELAS: `
        SELECT COUNT(*) as total_siswa
        FROM siswa_kelas
        WHERE kelas_id = ? AND id_tahun_ajaran_induk = ?
    `
};

// ====== DATA ACCESS ======

// Ambil TA aktif
const getTahunAjaranAktif = async () => {
    const [rows] = await db.execute(Q.TA_AKTIF);
    return rows[0] || null;
};

// Cek apakah user adalah wali kelas di kelas tersebut
const validateWaliKelas = async (userId, kelasId, tahunAjaranId) => {
    const [rows] = await db.execute(Q.VALIDASI_WALI_KELAS, [userId, kelasId, tahunAjaranId]);
    return rows.length > 0;
};

// Cek apakah mapel ada di kelas tersebut
const validateMapelDiKelas = async (mapelId, kelasId, tahunAjaranId) => {
    const [rows] = await db.execute(Q.VALIDASI_MAPEL_DI_KELAS, [kelasId, mapelId, tahunAjaranId]);
    return rows.length > 0;
};

// Ambil jenis mapel
const getJenisMapel = async (mapelId) => {
    const [rows] = await db.execute(Q.JENIS_MAPEL, [mapelId]);
    return rows[0]?.jenis || null;
};

// Validasi akses READ: wali kelas + (mapel ada di kelas ATAU mapel alquran)
const validateAksesRead = async (userId, mapelId, kelasId, tahunAjaranId) => {
    const isWali = await validateWaliKelas(userId, kelasId, tahunAjaranId);
    if (!isWali) return false;
    
    // Jika mapel alquran, langsung izinkan (read-only)
    const jenis = await getJenisMapel(mapelId);
    if (jenis === 'pilihan_alquran') {
        return true;
    }
    
    // Mapel lain (wajib/pilihan) cek di tabel pembelajaran
    const mapelAda = await validateMapelDiKelas(mapelId, kelasId, tahunAjaranId);
    return mapelAda;
};

// Validasi akses WRITE: mapel harus WAJIB
const validateAksesWrite = async (mapelId) => {
    const jenis = await getJenisMapel(mapelId);
    return jenis === 'wajib';
};

// Ambil SEMUA mapel di kelas (wajib + pilihan dari pembelajaran) + mapel alquran
const getMapelByKelas = async (kelasId, tahunAjaranId) => {
    // 1. Ambil mapel dari tabel pembelajaran (wajib + pilihan)
    const [rows] = await db.execute(Q.MAPEL_BY_KELAS, [kelasId, tahunAjaranId]);
    
    // 2. Ambil SEMUA mapel alquran dari mata_pelajaran
    const [alquranRows] = await db.execute(
        `SELECT id_mata_pelajaran, nama_mapel, kode_mapel, jenis
         FROM mata_pelajaran
         WHERE jenis = 'pilihan_alquran'
         ORDER BY nama_mapel`
    );
    
    // 3. Gabungkan hasil
    const mapelFromPembelajaran = rows.map(row => ({
        id_mata_pelajaran: row.id_mata_pelajaran,
        nama_mapel: row.nama_mapel,
        kode_mapel: row.kode_mapel,
        jenis: row.jenis,
        bisa_input: Boolean(row.bisa_input)
    }));
    
    const mapelAlquran = alquranRows.map(row => ({
        id_mata_pelajaran: row.id_mata_pelajaran,
        nama_mapel: row.nama_mapel,
        kode_mapel: row.kode_mapel,
        jenis: row.jenis,
        bisa_input: false  // Guru Kelas TIDAK bisa input nilai alquran
    }));
    
    return [...mapelFromPembelajaran, ...mapelAlquran];
};

// Ambil nama kelas
const getNamaKelas = async (kelasId) => {
    const [rows] = await db.execute(Q.NAMA_KELAS, [kelasId]);
    return rows[0]?.nama_kelas || 'Kelas Tidak Diketahui';
};

// Ambil daftar siswa aktif di kelas
const getSiswaByKelas = async (kelasId, tahunAjaranIndukId) => {
    const [rows] = await db.execute(Q.SISWA_KELAS, [kelasId, tahunAjaranIndukId]);
    return rows;
};

// Ambil semua komponen penilaian
const getKomponenPenilaian = async () => {
    const [rows] = await db.execute(Q.KOMPONEN);
    return rows;
};

// Ambil bobot komponen (prioritas per-kelas, fallback global)
const getBobotLengkap = async (mapelId, tahunAjaranId, kelasId) => {
    const [rows] = await db.execute(Q.BOBOT, [mapelId, tahunAjaranId, kelasId]);
    const map = new Map();
    rows.forEach((b) => {
        const existing = map.get(b.komponen_id);
        if (!existing || b.kelas_id !== null) map.set(b.komponen_id, parseFloat(b.bobot) || 0);
    });
    return map;
};

// Ambil kategori rapor untuk deskripsi (prioritas per-kelas)
const getKategoriUntukDeskripsi = async (mapelId, tahunAjaranId, kelasId, jenis) => {
    const [rows] = await db.execute(Q.KATEGORI, [mapelId, tahunAjaranId, jenis, kelasId, kelasId]);
    return rows;
};

// Ambil nilai detail per siswa (IN clause dinamis, aman dari SQL injection)
const getNilaiBySiswaMapel = async (siswaIds, mapelId, tahunAjaranId) => {
    if (!siswaIds || siswaIds.length === 0) return [];
    const placeholders = siswaIds.map(() => '?').join(',');
    const query = `
        SELECT siswa_id, komponen_id, nilai
        FROM nilai_detail
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND siswa_id IN (${placeholders})
    `;
    const [rows] = await db.execute(query, [mapelId, tahunAjaranId, ...siswaIds]);
    return rows;
};

// Ambil nilai detail 1 siswa (untuk hitung rapor setelah simpan)
const getNilaiDetailBySiswa = async (connection, siswaId, mapelId, tahunAjaranId) => {
    const [rows] = await connection.execute(Q.NILAI_DETAIL_BY_SISWA_ID, [siswaId, mapelId, tahunAjaranId]);
    return rows;
};

// Ambil rapor PTS & PAS (mapel akademik)
const getRapor = async (mapelId, tahunAjaranId, semester) => {
    const [rows] = await db.execute(Q.RAPOR, [mapelId, tahunAjaranId, semester]);
    return rows;
};

// ✅ BARU: Ambil rapor PTS & PAS (mapel Al-Qur'an)
const getRaporAlquran = async (mapelId, tahunAjaranId, semester) => {
    const [rows] = await db.execute(Q.RAPOR_ALQURAN, [mapelId, tahunAjaranId, semester]);
    return rows;
};

// ✅ BARU: Fungsi pintar - otomatis pilih tabel berdasarkan jenis mapel
const getRaporByMapel = async (mapelId, tahunAjaranId, semester) => {
    const jenis = await getJenisMapel(mapelId);
    if (jenis === 'pilihan_alquran') {
        return await getRaporAlquran(mapelId, tahunAjaranId, semester);
    }
    return await getRapor(mapelId, tahunAjaranId, semester);
};

// Upsert nilai detail (transactional)
const upsertNilaiDetail = async (connection, siswaId, mapelId, tahunAjaranId, komponenId, nilai, userId) => {
    await connection.execute(Q.UPSERT_DETAIL, [siswaId, mapelId, komponenId, nilai, tahunAjaranId, userId]);
};

// Hapus nilai detail (transactional)
const deleteNilaiDetail = async (connection, siswaId, mapelId, tahunAjaranId, komponenId) => {
    await connection.execute(Q.DELETE_DETAIL, [siswaId, mapelId, komponenId, tahunAjaranId]);
};

// Upsert rapor (transactional)
const upsertRapor = async (connection, data) => {
    await connection.execute(Q.UPSERT_RAPOR, [
        data.siswaId, data.mapelId, data.kelasId, data.tahunAjaranId,
        data.semester, data.jenis, data.nilaiRapor, data.deskripsi, data.userId,
    ]);
};

// Cek status kunci rapor
const isLocked = async (siswaId, mapelId, tahunAjaranId, semester, jenis) => {
    const jenisMapel = await getJenisMapel(mapelId);
    const query = jenisMapel === 'pilihan_alquran' ? Q.LOCKED_ALQURAN : Q.LOCKED;
    const [rows] = await db.execute(query, [siswaId, mapelId, tahunAjaranId, semester, jenis]);
    return rows.length > 0 && rows[0].is_locked === 1;
};

// Ambil jumlah siswa yang sudah dinilai (otomatis pilih tabel)
const getJumlahSiswaDinilai = async (mapelId, tahunAjaranId) => {
    const jenis = await getJenisMapel(mapelId);
    if (jenis === 'pilihan_alquran') {
        const [rows] = await db.execute(Q.JUMLAH_SISWA_DINILAI_ALQURAN, [mapelId, tahunAjaranId]);
        return rows[0]?.sudah_dinilai || 0;
    }
    const [rows] = await db.execute(Q.JUMLAH_SISWA_DINILAI, [mapelId, tahunAjaranId]);
    return rows[0]?.sudah_dinilai || 0;
};

// Ambil total siswa di kelas
const getTotalSiswaKelas = async (kelasId, tahunAjaranIndukId) => {
    const [rows] = await db.execute(Q.TOTAL_SISWA_KELAS, [kelasId, tahunAjaranIndukId]);
    return rows[0]?.total_siswa || 0;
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
const cekStatusKonfigurasi = async (mapelId, kelasId, tahunAjaranId, jenis) => {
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
        const bobotMap = await getBobotLengkap(mapelId, tahunAjaranId, kelasId);
        const total = [...bobotMap.values()].reduce((sum, b) => sum + b, 0);
        bobotStatus = { total, status: Math.abs(total - 100) < 0.01 ? 'lengkap' : 'belum_100' };
    }

    // Cek celah kategori rapor
    const cekCelah = async (jenisKat) => {
        const rows = await getKategoriUntukDeskripsi(mapelId, tahunAjaranId, kelasId, jenisKat);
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
    validateWaliKelas,
    validateMapelDiKelas,
    getJenisMapel,
    validateAksesRead,
    validateAksesWrite,
    getMapelByKelas,
    getNamaKelas,
    getSiswaByKelas,
    getKomponenPenilaian,
    getBobotLengkap,
    getKategoriUntukDeskripsi,
    getNilaiBySiswaMapel,
    getNilaiDetailBySiswa,
    getRapor,
    getRaporAlquran,      // ✅ BARU
    getRaporByMapel,      // ✅ BARU
    upsertNilaiDetail,
    deleteNilaiDetail,
    upsertRapor,
    isLocked,
    getJumlahSiswaDinilai,
    getTotalSiswaKelas,
    hitungRapor,
    cariDeskripsi,
    getKomponenBolehUpdate,
    cekStatusKonfigurasi,
};