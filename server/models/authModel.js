/**
 * Nama File: authModel.js
 * Fungsi: Model operasi database autentikasi (role).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 */

const db = require('../config/db');

// Konstanta untuk query SQL
const QUERY_GET_ROLES = 'SELECT role FROM user_role WHERE id_user = ?';

const authModel = {
    /**
     * Ambil daftar role user berdasarkan ID untuk proses authorization.
     */
    async getRolesByUserId(idUser) {
        if (!idUser) {
            throw new Error('ID user wajib diisi');
        }

        try {
            const [rows] = await db.execute(QUERY_GET_ROLES, [idUser]);
            return rows.map(row => row.role);
        } catch (err) {
            throw new Error('Gagal mengambil role user');
        }
    }
};

module.exports = authModel;