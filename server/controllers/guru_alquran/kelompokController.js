/*
 * Nama File: kelompokController.js
 * Fungsi: Controller untuk daftar kelompok dan siswa (read-only).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 4 Desember 2026
 */

const KelompokModel = require('../../models/guru_alquran/kelompokModel');

// GET /kelompok — daftar kelompok yang diampu guru
exports.getDaftarKelompok = async (req, res) => {
    try {
        const userId = req.user.id;
        const taIndukId = req.idTahunAjaranInduk;
        const kelompokRows = await KelompokModel.getDaftarByUserId(userId, taIndukId);
        return res.json({ success: true, data: kelompokRows });
    } catch (err) {
        console.error('Error getDaftarKelompok guru_alquran:', err);
        return res.status(500).json({ success: false, message: 'Gagal mengambil daftar kelompok' });
    }
};

// GET /kelompok/:kelompokId — detail 1 kelompok
exports.getDetailKelompok = async (req, res) => {
    try {
        const userId = req.user.id;
        const kelompokId = req.params.kelompokId;
        const taIndukId = req.idTahunAjaranInduk;
        const kelompok = await KelompokModel.getDetailById(kelompokId, userId, taIndukId);
        if (!kelompok) {
            return res.status(404).json({ success: false, message: 'Kelompok tidak ditemukan atau bukan milik Anda' });
        }
        return res.json({ success: true, data: kelompok });
    } catch (err) {
        console.error('Error getDetailKelompok guru_alquran:', err);
        return res.status(500).json({ success: false, message: 'Gagal mengambil detail kelompok' });
    }
};

// GET /kelompok/:kelompokId/siswa — daftar siswa dalam kelompok
exports.getDaftarSiswaKelompok = async (req, res) => {
    try {
        const userId = req.user.id;
        const kelompokId = req.params.kelompokId;
        const taIndukId = req.idTahunAjaranInduk;

        const isValid = await KelompokModel.verifyKepemilikan(kelompokId, userId, taIndukId);
        if (!isValid) {
            return res.status(403).json({ success: false, message: 'Akses ditolak. Kelompok tidak ditemukan atau bukan milik Anda.' });
        }

        const siswaRows = await KelompokModel.getDaftarSiswa(kelompokId, taIndukId);
        return res.json({ success: true, data: siswaRows });
    } catch (err) {
        console.error('Error getDaftarSiswaKelompok guru_alquran:', err);
        return res.status(500).json({ success: false, message: 'Gagal mengambil daftar siswa' });
    }
};