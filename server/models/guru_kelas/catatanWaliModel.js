/**
 * Nama File: catatanWaliModel.js
 * Fungsi: Model query untuk Catatan Wali Kelas.
 *         Memisahkan logic database dari controller.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

const db = require('../../config/db');

const catatanWaliModel = {
    /**
     * Ambil kelas yang diampu guru (wali kelas).
     * @param {number} userId - ID user guru
     * @param {number} tahunAjaranId - ID tahun ajaran aktif
     * @returns {Promise<Object|null>} Data kelas atau null jika tidak ada
     */
    async getKelasByGuru(userId, tahunAjaranId) {
        const [rows] = await db.execute(
            `SELECT gk.kelas_id, k.nama_kelas
             FROM guru_kelas gk
             JOIN kelas k ON gk.kelas_id = k.id_kelas
             WHERE gk.user_id = ? AND gk.tahun_ajaran_id = ? LIMIT 1`,
            [userId, tahunAjaranId]
        );
        return rows[0] || null;
    },

    /**
     * Ambil catatan wali semua siswa di kelas.
     * Menggunakan LEFT JOIN agar siswa yang belum punya catatan tetap muncul.
     * 
     * @param {number} kelasId - ID kelas
     * @param {number} tahunAjaranId - ID tahun ajaran
     * @param {number} indukId - ID tahun ajaran induk
     * @param {string} semester - Ganjil/Genap
     * @param {string} jenisPenilaian - PTS/PAS
     * @returns {Promise<Array>} Daftar siswa beserta catatan
     */
    async getCatatanByKelas(kelasId, tahunAjaranId, indukId, semester, jenisPenilaian) {
        const [rows] = await db.execute(
            `SELECT s.id_siswa, s.nama_lengkap AS nama, s.nis, s.nisn, s.jenis_kelamin,
                    COALESCE(c.catatan_wali_kelas, '') AS catatan_wali_kelas, c.naik_tingkat
             FROM siswa s
             INNER JOIN siswa_kelas sk ON s.id_siswa = sk.siswa_id
             LEFT JOIN catatan_wali_kelas c ON s.id_siswa = c.siswa_id
                 AND c.tahun_ajaran_id = ? AND c.semester = ? AND c.jenis_penilaian = ?
             WHERE sk.kelas_id = ? AND sk.id_tahun_ajaran_induk = ? AND s.status = 'aktif'
             ORDER BY s.nama_lengkap ASC`,
            [tahunAjaranId, semester, jenisPenilaian, kelasId, indukId]
        );
        return rows;
    },

    /**
     * Ambil daftar siswa aktif di kelas.
     * Digunakan untuk template Excel dan validasi import.
     * 
     * @param {number} kelasId - ID kelas
     * @param {number} indukId - ID tahun ajaran induk
     * @returns {Promise<Array>} Daftar siswa
     */
    async getSiswaByKelas(kelasId, indukId) {
        const [rows] = await db.execute(
            `SELECT s.id_siswa, s.nis, s.nisn, s.nama_lengkap
             FROM siswa s
             INNER JOIN siswa_kelas sk ON s.id_siswa = sk.siswa_id
             WHERE sk.kelas_id = ? AND sk.id_tahun_ajaran_induk = ? AND s.status = 'aktif'
             ORDER BY s.nama_lengkap ASC`,
            [kelasId, indukId]
        );
        return rows;
    },

    /**
     * Validasi apakah siswa terdaftar di kelas guru tertentu.
     * Mencegah guru mengedit catatan siswa di luar kelasnya.
     * 
     * @param {number} siswaId - ID siswa
     * @param {number} kelasId - ID kelas
     * @param {number} indukId - ID tahun ajaran induk
     * @returns {Promise<boolean>} true jika siswa ada di kelas
     */
    async validateSiswaInKelas(siswaId, kelasId, indukId) {
        const [rows] = await db.execute(
            `SELECT 1 FROM siswa_kelas
             WHERE siswa_id = ? AND kelas_id = ? AND id_tahun_ajaran_induk = ?`,
            [siswaId, kelasId, indukId]
        );
        return rows.length > 0;
    },

    /**
     * Upsert catatan wali (Insert baru / Update jika sudah ada).
     * 
     * @param {Object} data - { siswaId, kelasId, tahunAjaranId, semester, jenisPenilaian, catatan, naikTingkat }
     * @param {Object} [connection=db] - Koneksi DB (bisa pakai transaction dari controller)
     */
    async upsertCatatan(data, connection = db) {
        await connection.execute(
            `INSERT INTO catatan_wali_kelas
                (siswa_id, kelas_id, tahun_ajaran_id, semester, jenis_penilaian, catatan_wali_kelas, naik_tingkat)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                catatan_wali_kelas = VALUES(catatan_wali_kelas),
                naik_tingkat = VALUES(naik_tingkat),
                updated_at = NOW()`,
            [
                data.siswaId, 
                data.kelasId, 
                data.tahunAjaranId, 
                data.semester, 
                data.jenisPenilaian, 
                data.catatan, 
                data.naikTingkat
            ]
        );
    },
};

module.exports = catatanWaliModel;