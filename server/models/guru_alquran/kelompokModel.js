/*
 * Nama File: kelompokModel.js
 * Fungsi: Model untuk operasi database kelompok & siswa Guru Al-Qur'an.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 4 Desember 2026
 */

const db = require("../../config/db");

class KelompokModel {
    // Ambil daftar kelompok yang diampu guru
    static async getDaftarByUserId(userId, tahunAjaranIndukId) {
        const [rows] = await db.execute(
            `SELECT 
                ka.id_kelompok,
                ka.nama_kelompok,
                ka.user_id,
                ka.id_tahun_ajaran_induk,
                (SELECT COUNT(*) 
                 FROM anggota_kelompok_alquran ang 
                 INNER JOIN siswa s ON ang.siswa_id = s.id_siswa 
                 WHERE ang.kelompok_id = ka.id_kelompok AND s.status = 'aktif'
                ) AS jumlah_siswa
             FROM kelompok_alquran ka
             WHERE ka.user_id = ? AND ka.id_tahun_ajaran_induk = ?
             ORDER BY ka.nama_kelompok ASC`,
            [userId, tahunAjaranIndukId],
        );
        return rows;
    }

    // Ambil detail 1 kelompok + info guru & tahun ajaran
    static async getDetailById(kelompokId, userId, tahunAjaranIndukId) {
        const [rows] = await db.execute(
            `SELECT 
                ka.id_kelompok,
                ka.nama_kelompok,
                ka.user_id,
                ka.id_tahun_ajaran_induk,
                u.nama_lengkap AS nama_guru,
                tai.tahun_ajaran,
                (SELECT COUNT(*) 
                 FROM anggota_kelompok_alquran ang 
                 INNER JOIN siswa s ON ang.siswa_id = s.id_siswa 
                 WHERE ang.kelompok_id = ka.id_kelompok AND s.status = 'aktif'
                ) AS jumlah_siswa
             FROM kelompok_alquran ka
             INNER JOIN user u ON ka.user_id = u.id_user
             INNER JOIN tahun_ajaran_induk tai ON ka.id_tahun_ajaran_induk = tai.id_tahun_ajaran_induk
             WHERE ka.id_kelompok = ? AND ka.user_id = ? AND ka.id_tahun_ajaran_induk = ?
             LIMIT 1`,
            [kelompokId, userId, tahunAjaranIndukId],
        );
        return rows[0] || null;
    }

    // Verifikasi guru pemilik kelompok
    static async verifyKepemilikan(kelompokId, userId, tahunAjaranIndukId) {
        const [rows] = await db.execute(
            `SELECT 1 FROM kelompok_alquran 
             WHERE id_kelompok = ? AND user_id = ? AND id_tahun_ajaran_induk = ?
             LIMIT 1`,
            [kelompokId, userId, tahunAjaranIndukId],
        );
        return rows.length > 0;
    }

    // Ambil daftar siswa aktif dalam kelompok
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