/**
 * Nama File: kelompokController.js
 * Fungsi: Controller untuk daftar kelompok dan siswa (read-only untuk guru Al-Qur'an).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 27 November 2026
 */

const KelompokModel = require('../../models/guru_alquran/kelompokModel');

// ==========================================================================
// GET /kelompok - Daftar kelompok yang diampu guru
// ==========================================================================
exports.getDaftarKelompok = async (req, res) => {
    try {
        const userId = req.user.id;
        const taId = req.idSemesterAktif; 

        const kelompokRows = await KelompokModel.getDaftarByUserId(userId, taId);

        return res.json({
            success: true,
            data: kelompokRows
        });
    } catch (err) {
        console.error('Error getDaftarKelompok guru_alquran:', err);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil daftar kelompok'
        });
    }
};

// ==========================================================================
// GET /kelompok/:kelompokId - Detail satu kelompok
// ==========================================================================
exports.getDetailKelompok = async (req, res) => {
    try {
        const userId = req.user.id;
        const kelompokId = req.params.kelompokId;
        const taId = req.idSemesterAktif; 

        const kelompok = await KelompokModel.getDetailById(kelompokId, userId, taId);

        if (!kelompok) {
            return res.status(404).json({
                success: false,
                message: 'Kelompok tidak ditemukan atau bukan milik Anda'
            });
        }

        return res.json({
            success: true,
            data: kelompok
        });
    } catch (err) {
        console.error('Error getDetailKelompok guru_alquran:', err);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil detail kelompok'
        });
    }
};

// ==========================================================================
// GET /kelompok/:kelompokId/siswa - Daftar siswa dalam kelompok
// ==========================================================================
exports.getDaftarSiswaKelompok = async (req, res) => {
    try {
        const userId = req.user.id;
        const kelompokId = req.params.kelompokId;
        const taId = req.idSemesterAktif;        
        const taIndukId = req.idTahunAjaranInduk; 

        // Verifikasi kepemilikan
        const isValid = await KelompokModel.verifyKepemilikan(kelompokId, userId, taId);

        if (!isValid) {
            return res.status(403).json({
                success: false,
                message: 'Akses ditolak. Kelompok tidak ditemukan atau bukan milik Anda.'
            });
        }

        // Ambil siswa
        const siswaRows = await KelompokModel.getDaftarSiswa(kelompokId, taIndukId);

        return res.json({
            success: true,
            data: siswaRows
        });
    } catch (err) {
        console.error('Error getDaftarSiswaKelompok guru_alquran:', err);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil daftar siswa'
        });
    }
};