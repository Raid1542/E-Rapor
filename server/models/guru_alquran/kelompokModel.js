/*
 * Nama File: kelompokModel.js
 * Fungsi: Model untuk operasi database kelompok & siswa Guru Al-Qur'an.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 1 Desember 2026
 */

const db = require("../../config/db");

class KelompokModel {
    // Ambil daftar kelompok yang diampu guru + jumlah siswa
    static async getDaftarByUserId(userId, tahunAjaranId) {
        const [rows] = await db.execute(
            `SELECT 
                ka.id_kelompok,
                ka.nama_kelompok,
                ka.user_id,
                ka.tahun_ajaran_id,
                (SELECT COUNT(*) 
                 FROM anggota_kelompok_alquran ang 
                 INNER JOIN siswa s ON ang.siswa_id = s.id_siswa 
                 WHERE ang.kelompok_id = ka.id_kelompok AND s.status = 'aktif'
                ) AS jumlah_siswa
             FROM kelompok_alquran ka
             WHERE ka.user_id = ? AND ka.tahun_ajaran_id = ?
             ORDER BY ka.nama_kelompok ASC`,
            [userId, tahunAjaranId],
        );
        return rows;
    }

    // Ambil detail satu kelompok (validasi kepemilikan)
    static async getDetailById(kelompokId, userId, tahunAjaranId) {
        const [rows] = await db.execute(
            `SELECT 
                ka.id_kelompok,
                ka.nama_kelompok,
                ka.user_id,
                ka.tahun_ajaran_id,
                u.nama_lengkap AS nama_guru,
                ta.tahun_ajaran,
                ta.semester,
                (SELECT COUNT(*) 
                 FROM anggota_kelompok_alquran ang 
                 INNER JOIN siswa s ON ang.siswa_id = s.id_siswa 
                 WHERE ang.kelompok_id = ka.id_kelompok AND s.status = 'aktif'
                ) AS jumlah_siswa
             FROM kelompok_alquran ka
             INNER JOIN user u ON ka.user_id = u.id_user
             INNER JOIN tahun_ajaran ta ON ka.tahun_ajaran_id = ta.id_tahun_ajaran
             WHERE ka.id_kelompok = ? AND ka.user_id = ? AND ka.tahun_ajaran_id = ?
             LIMIT 1`,
            [kelompokId, userId, tahunAjaranId],
        );
        return rows[0] || null;
    }

    // Cek apakah kelompok milik guru ini (untuk guard akses)
    static async verifyKepemilikan(kelompokId, userId, tahunAjaranId) {
        const [rows] = await db.execute(
            `SELECT 1 FROM kelompok_alquran 
             WHERE id_kelompok = ? AND user_id = ? AND tahun_ajaran_id = ?
             LIMIT 1`,
            [kelompokId, userId, tahunAjaranId],
        );
        return rows.length > 0;
    }

    // Ambil daftar siswa + data lengkap (NIS, NISN, JK, TTL, Fase, Kelas) untuk modal detail
    static async getDaftarSiswa(kelompokId, tahunAjaranIndukId) {
        const [rows] = await db.execute(
            `SELECT 
            s.id_siswa,
            s.nis,
            s.nisn,
            s.nama_lengkap,
            s.jenis_kelamin,
            s.tempat_lahir,
            s.tanggal_lahir,
            k.fase,
            sk.kelas_id,
            k.nama_kelas AS kelas_asal,
            NULL AS rombel
         FROM anggota_kelompok_alquran ang
         INNER JOIN siswa s ON ang.siswa_id = s.id_siswa
         LEFT JOIN siswa_kelas sk 
            ON s.id_siswa = sk.siswa_id 
            AND sk.id_tahun_ajaran_induk = ?
         LEFT JOIN kelas k 
            ON sk.kelas_id = k.id_kelas
         WHERE ang.kelompok_id = ? AND s.status = 'aktif'
         ORDER BY s.nama_lengkap ASC`,
            [tahunAjaranIndukId, kelompokId],
        );
        return rows;
    }
}

module.exports = KelompokModel;
