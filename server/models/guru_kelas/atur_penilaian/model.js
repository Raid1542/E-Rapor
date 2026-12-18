/**
 * Nama File: model.js
 * Fungsi: Database Layer untuk fitur Atur Penilaian Guru Kelas.
 *         Berisi semua query SQL yang dibutuhkan oleh controller.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 */

const db = require('../../../config/db');

// ====== QUERY CONSTANTS ======
const QUERIES = {
    // --- DATA DASAR ---
    GET_TAHUN_AJARAN_AKTIF: `
        SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, tahun_ajaran, status_pts, status_pas 
        FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1
    `,
    GET_KELAS_WALI: `
        SELECT gk.kelas_id, k.nama_kelas 
        FROM guru_kelas gk 
        JOIN kelas k ON gk.kelas_id = k.id_kelas 
        WHERE gk.user_id = ? AND gk.tahun_ajaran_id = ? LIMIT 1
    `,
    GET_MAPEL_WAJIB: `
        SELECT id_mata_pelajaran, nama_mapel, kode_mapel 
        FROM mata_pelajaran 
        WHERE jenis = 'wajib' AND tahun_ajaran_id = ? 
        ORDER BY nama_mapel ASC
    `,
    GET_ASPEK_KOKURIKULER: `
        SELECT id_aspek_kokurikuler, kode, nama, urutan 
        FROM aspek_kokurikuler ORDER BY urutan ASC
    `,
    GET_ASPEK_MUTABAAH_ID: `
        SELECT id_aspek_kokurikuler FROM aspek_kokurikuler WHERE kode = 'MUTABAAH_YAUMIYAH' LIMIT 1
    `,
    GET_KOMPONEN_PENILAIAN: `
        SELECT id_komponen, nama_komponen, urutan 
        FROM komponen_penilaian ORDER BY urutan ASC
    `,

    // --- AKADEMIK ---
    GET_KATEGORI_AKADEMIK: `
        SELECT id_config AS id, min_nilai, max_nilai, deskripsi, urutan 
        FROM konfigurasi_nilai_rapor 
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ? AND jenis_penilaian = ? 
        ORDER BY min_nilai ASC
    `,
    CREATE_KATEGORI_AKADEMIK: `
        INSERT INTO konfigurasi_nilai_rapor (mapel_id, kelas_id, tahun_ajaran_id, jenis_penilaian, min_nilai, max_nilai, deskripsi, urutan) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    UPDATE_KATEGORI_AKADEMIK: `
        UPDATE konfigurasi_nilai_rapor SET min_nilai = ?, max_nilai = ?, deskripsi = ?, updated_at = NOW() 
        WHERE id_config = ? AND kelas_id = ?
    `,
    DELETE_KATEGORI_AKADEMIK: `
        DELETE FROM konfigurasi_nilai_rapor WHERE id_config = ? AND kelas_id = ?
    `,
    DELETE_KATEGORI_AKADEMIK_BATCH: `
        DELETE FROM konfigurasi_nilai_rapor 
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ? AND jenis_penilaian = ?
    `,
    CEK_OVERLAP_AKADEMIK: `
        SELECT id_config, min_nilai, max_nilai, deskripsi 
        FROM konfigurasi_nilai_rapor 
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ? AND jenis_penilaian = ? 
          AND (? <= max_nilai AND ? >= min_nilai)
    `,
    CEK_KATEGORI_AKADEMIK_DIPAKAI: `
        SELECT COUNT(*) as total FROM nilai_rapor 
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ? AND jenis_penilaian = ? 
          AND nilai_rapor BETWEEN ? AND ?
    `,

    // --- KOKURIKULER ---
    GET_KATEGORI_KOKURIKULER: `
        SELECT id_kategori_grade_kokurikuler AS id, id_aspek_kokurikuler, rentang_min AS min_nilai, rentang_max AS max_nilai, grade, deskripsi, urutan 
        FROM kategori_grade_kokurikuler 
        WHERE tahun_ajaran_id = ? AND semester = ? AND kelas_id = ? AND jenis_penilaian = ? 
        ORDER BY id_aspek_kokurikuler, rentang_min ASC
    `,
    CREATE_KATEGORI_KOKURIKULER: `
        INSERT INTO kategori_grade_kokurikuler (id_aspek_kokurikuler, tahun_ajaran_id, semester, kelas_id, rentang_min, rentang_max, grade, deskripsi, urutan, jenis_penilaian) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    UPDATE_KATEGORI_KOKURIKULER: `
        UPDATE kategori_grade_kokurikuler SET rentang_min = ?, rentang_max = ?, grade = ?, deskripsi = ?, updated_at = NOW() 
        WHERE id_kategori_grade_kokurikuler = ? AND kelas_id = ?
    `,
    DELETE_KATEGORI_KOKURIKULER: `
        DELETE FROM kategori_grade_kokurikuler WHERE id_kategori_grade_kokurikuler = ? AND kelas_id = ?
    `,
    DELETE_KATEGORI_KOKURIKULER_BATCH: `
        DELETE FROM kategori_grade_kokurikuler 
        WHERE id_aspek_kokurikuler = ? AND tahun_ajaran_id = ? AND semester = ? AND kelas_id = ? AND jenis_penilaian = ?
    `,
    CEK_OVERLAP_KOKURIKULER: `
        SELECT id_kategori_grade_kokurikuler, rentang_min, rentang_max, grade 
        FROM kategori_grade_kokurikuler 
        WHERE id_aspek_kokurikuler = ? AND tahun_ajaran_id = ? AND semester = ? AND kelas_id = ? AND jenis_penilaian = ? 
          AND (? <= rentang_max AND ? >= rentang_min)
    `,
    CEK_DUPLIKASI_GRADE: `
        SELECT id_kategori_grade_kokurikuler, grade 
        FROM kategori_grade_kokurikuler 
        WHERE id_aspek_kokurikuler = ? AND tahun_ajaran_id = ? AND semester = ? AND kelas_id = ? AND jenis_penilaian = ? AND grade = ?
    `,

    // --- DESKRIPSI RAPOR (PTS) ---
    GET_DESKRIPSI_RATA_RATA: `
        SELECT id_kategori AS id, rentang_min AS min_nilai, rentang_max AS max_nilai, deskripsi, urutan 
        FROM kategori_deskripsi_rata_rata 
        WHERE tahun_ajaran_id = ? AND semester = ? AND kelas_id = ? 
        ORDER BY rentang_min ASC
    `,
    CREATE_DESKRIPSI_RATA_RATA: `
        INSERT INTO kategori_deskripsi_rata_rata (tahun_ajaran_id, semester, kelas_id, rentang_min, rentang_max, deskripsi, urutan) 
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    UPDATE_DESKRIPSI_RATA_RATA: `
        UPDATE kategori_deskripsi_rata_rata SET rentang_min = ?, rentang_max = ?, deskripsi = ?, updated_at = NOW() 
        WHERE id_kategori = ? AND kelas_id = ?
    `,
    DELETE_DESKRIPSI_RATA_RATA: `
        DELETE FROM kategori_deskripsi_rata_rata WHERE id_kategori = ? AND kelas_id = ?
    `,
    DELETE_DESKRIPSI_RATA_RATA_BATCH: `
        DELETE FROM kategori_deskripsi_rata_rata 
        WHERE tahun_ajaran_id = ? AND semester = ? AND kelas_id = ?
    `,
    CEK_OVERLAP_DESKRIPSI: `
        SELECT id_kategori, rentang_min, rentang_max, deskripsi 
        FROM kategori_deskripsi_rata_rata 
        WHERE tahun_ajaran_id = ? AND semester = ? AND kelas_id = ? 
          AND (? <= rentang_max AND ? >= rentang_min)
    `,

    // --- BOBOT ---
    GET_BOBOT: `
        SELECT komponen_id, bobot 
        FROM konfigurasi_mapel_komponen 
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ?
    `,
    DELETE_BOBOT_BATCH: `
        DELETE FROM konfigurasi_mapel_komponen 
        WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ?
    `,
    INSERT_BOBOT: `
        INSERT INTO konfigurasi_mapel_komponen (mapel_id, kelas_id, tahun_ajaran_id, komponen_id, bobot, is_active, jenis_penilaian, created_at, updated_at) 
        VALUES (?, ?, ?, ?, ?, 1, ?, NOW(), NOW())
    `
};

// ====== EXPORTED FUNCTIONS ======

// --- DATA DASAR ---
exports.getTahunAjaranAktif = async () => {
    const [rows] = await db.execute(QUERIES.GET_TAHUN_AJARAN_AKTIF);
    return rows.length > 0 ? rows[0] : null;
};

exports.getKelasWali = async (userId, tahunAjaranId) => {
    const [rows] = await db.execute(QUERIES.GET_KELAS_WALI, [userId, tahunAjaranId]);
    return rows.length > 0 ? rows[0] : null;
};

exports.getMapelWajib = async (tahunAjaranId) => {
    const [rows] = await db.execute(QUERIES.GET_MAPEL_WAJIB, [tahunAjaranId]);
    return rows;
};

exports.getAspekKokurikuler = async () => {
    const [rows] = await db.execute(QUERIES.GET_ASPEK_KOKURIKULER);
    return rows;
};

exports.getAspekMutabaahId = async () => {
    const [rows] = await db.execute(QUERIES.GET_ASPEK_MUTABAAH_ID);
    return rows.length > 0 ? rows[0].id_aspek_kokurikuler : null;
};

exports.getKomponenPenilaian = async () => {
    const [rows] = await db.execute(QUERIES.GET_KOMPONEN_PENILAIAN);
    return rows;
};

// --- AKADEMIK ---
exports.getKategoriAkademik = async (mapelId, tahunAjaranId, kelasId, jenis) => {
    const [rows] = await db.execute(QUERIES.GET_KATEGORI_AKADEMIK, [mapelId, tahunAjaranId, kelasId, jenis]);
    return rows;
};

exports.createKategoriAkademik = async (mapelId, kelasId, tahunAjaranId, jenis, min, max, deskripsi, urutan) => {
    const [result] = await db.execute(QUERIES.CREATE_KATEGORI_AKADEMIK, [mapelId, kelasId, tahunAjaranId, jenis, min, max, deskripsi, urutan]);
    return result.insertId;
};

exports.updateKategoriAkademik = async (id, kelasId, min, max, deskripsi) => {
    await db.execute(QUERIES.UPDATE_KATEGORI_AKADEMIK, [min, max, deskripsi, id, kelasId]);
};

exports.deleteKategoriAkademik = async (id, kelasId) => {
    await db.execute(QUERIES.DELETE_KATEGORI_AKADEMIK, [id, kelasId]);
};

exports.deleteKategoriAkademikBatch = async (mapelId, tahunAjaranId, kelasId, jenis) => {
    await db.execute(QUERIES.DELETE_KATEGORI_AKADEMIK_BATCH, [mapelId, tahunAjaranId, kelasId, jenis]);
};

exports.cekOverlapAkademik = async (mapelId, tahunAjaranId, kelasId, jenis, min, max, excludeId = null) => {
    let query = QUERIES.CEK_OVERLAP_AKADEMIK;
    const params = [mapelId, tahunAjaranId, kelasId, jenis, min, max];
    if (excludeId) { query += ' AND id_config != ?'; params.push(excludeId); }
    const [rows] = await db.execute(query, params);
    return rows;
};

exports.cekKategoriAkademikDipakai = async (mapelId, tahunAjaranId, kelasId, jenis, min, max) => {
    const [rows] = await db.execute(QUERIES.CEK_KATEGORI_AKADEMIK_DIPAKAI, [mapelId, tahunAjaranId, kelasId, jenis, min, max]);
    return rows[0].total;
};

// --- KOKURIKULER ---
exports.getKategoriKokurikuler = async (tahunAjaranId, semester, kelasId, jenis) => {
    const [rows] = await db.execute(QUERIES.GET_KATEGORI_KOKURIKULER, [tahunAjaranId, semester, kelasId, jenis]);
    return rows;
};

exports.createKategoriKokurikuler = async (aspekId, tahunAjaranId, semester, kelasId, min, max, grade, deskripsi, urutan, jenis) => {
    const [result] = await db.execute(QUERIES.CREATE_KATEGORI_KOKURIKULER, [aspekId, tahunAjaranId, semester, kelasId, min, max, grade, deskripsi, urutan, jenis]);
    return result.insertId;
};

exports.updateKategoriKokurikuler = async (id, kelasId, min, max, grade, deskripsi) => {
    await db.execute(QUERIES.UPDATE_KATEGORI_KOKURIKULER, [min, max, grade, deskripsi, id, kelasId]);
};

exports.deleteKategoriKokurikuler = async (id, kelasId) => {
    await db.execute(QUERIES.DELETE_KATEGORI_KOKURIKULER, [id, kelasId]);
};

exports.deleteKategoriKokurikulerBatch = async (aspekId, tahunAjaranId, semester, kelasId, jenis) => {
    await db.execute(QUERIES.DELETE_KATEGORI_KOKURIKULER_BATCH, [aspekId, tahunAjaranId, semester, kelasId, jenis]);
};

exports.cekOverlapKokurikuler = async (aspekId, tahunAjaranId, semester, kelasId, jenis, min, max, excludeId = null) => {
    let query = QUERIES.CEK_OVERLAP_KOKURIKULER;
    const params = [aspekId, tahunAjaranId, semester, kelasId, jenis, min, max];
    if (excludeId) { query += ' AND id_kategori_grade_kokurikuler != ?'; params.push(excludeId); }
    const [rows] = await db.execute(query, params);
    return rows;
};

exports.cekDuplikasiGrade = async (aspekId, tahunAjaranId, semester, kelasId, jenis, grade, excludeId = null) => {
    let query = QUERIES.CEK_DUPLIKASI_GRADE;
    const params = [aspekId, tahunAjaranId, semester, kelasId, jenis, grade];
    if (excludeId) { query += ' AND id_kategori_grade_kokurikuler != ?'; params.push(excludeId); }
    const [rows] = await db.execute(query, params);
    return rows;
};

// --- DESKRIPSI RAPOR ---
exports.getDeskripsiRataRata = async (tahunAjaranId, semester, kelasId) => {
    const [rows] = await db.execute(QUERIES.GET_DESKRIPSI_RATA_RATA, [tahunAjaranId, semester, kelasId]);
    return rows;
};

exports.createDeskripsiRataRata = async (tahunAjaranId, semester, kelasId, min, max, deskripsi, urutan) => {
    const [result] = await db.execute(QUERIES.CREATE_DESKRIPSI_RATA_RATA, [tahunAjaranId, semester, kelasId, min, max, deskripsi, urutan]);
    return result.insertId;
};

exports.updateDeskripsiRataRata = async (id, kelasId, min, max, deskripsi) => {
    await db.execute(QUERIES.UPDATE_DESKRIPSI_RATA_RATA, [min, max, deskripsi, id, kelasId]);
};

exports.deleteDeskripsiRataRata = async (id, kelasId) => {
    await db.execute(QUERIES.DELETE_DESKRIPSI_RATA_RATA, [id, kelasId]);
};

exports.deleteDeskripsiRataRataBatch = async (tahunAjaranId, semester, kelasId) => {
    await db.execute(QUERIES.DELETE_DESKRIPSI_RATA_RATA_BATCH, [tahunAjaranId, semester, kelasId]);
};

exports.cekOverlapDeskripsi = async (tahunAjaranId, semester, kelasId, min, max, excludeId = null) => {
    let query = QUERIES.CEK_OVERLAP_DESKRIPSI;
    const params = [tahunAjaranId, semester, kelasId, min, max];
    if (excludeId) { query += ' AND id_kategori != ?'; params.push(excludeId); }
    const [rows] = await db.execute(query, params);
    return rows;
};

// --- BOBOT ---
exports.getBobot = async (mapelId, tahunAjaranId, kelasId) => {
    const [rows] = await db.execute(QUERIES.GET_BOBOT, [mapelId, tahunAjaranId, kelasId]);
    return rows;
};

exports.deleteBobotBatch = async (mapelId, tahunAjaranId, kelasId) => {
    await db.execute(QUERIES.DELETE_BOBOT_BATCH, [mapelId, tahunAjaranId, kelasId]);
};

exports.insertBobot = async (mapelId, kelasId, tahunAjaranId, komponenId, bobot, jenis) => {
    await db.execute(QUERIES.INSERT_BOBOT, [mapelId, kelasId, tahunAjaranId, komponenId, bobot, jenis]);
};