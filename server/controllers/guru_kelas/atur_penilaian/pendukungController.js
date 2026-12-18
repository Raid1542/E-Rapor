/**
 * Nama File: pendukungController.js
 * Fungsi: Controller untuk data pendukung (Dropdown Mapel, Aspek, Komponen).
 *         Memisahkan logika pengambilan data referensi agar controller lain tetap bersih.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 */

const model = require('../../../models/guru_kelas/atur_penilaian/model');

// ====== ENDPOINTS ======

/**
 * GET /tahun-ajaran/aktif
 * Ambil info tahun ajaran yang sedang aktif (untuk status PTS/PAS di frontend).
 */
exports.getTahunAjaranAktif = async (req, res) => {
    try {
        const ta = await model.getTahunAjaranAktif();
        if (!ta) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur.' });
        
        res.json({ success: true, data: ta });
    } catch (err) {
        console.error('Error getTahunAjaranAktif:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil tahun ajaran.' });
    }
};

/**
 * GET /mapel-wajib
 * Ambil daftar Mata Pelajaran WAJIB untuk tahun ajaran aktif.
 * Logic: Guru Kelas otomatis mengajar semua mapel wajib, jadi tidak perlu cek tabel pembelajaran.
 */
exports.getMapelWajib = async (req, res) => {
    try {
        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur.' });

        // Validasi user adalah guru kelas (opsional tapi bagus untuk keamanan)
        const kelasInfo = await model.getKelasWali(req.user.id, taAktif.id_tahun_ajaran);
        if (!kelasInfo) return res.status(403).json({ success: false, message: 'Anda belum ditugaskan sebagai guru kelas.' });

        const mapelList = await model.getMapelWajib(taAktif.id_tahun_ajaran);
        
        res.json({ success: true, data: mapelList });
    } catch (err) {
        console.error('Error getMapelWajib:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil daftar mata pelajaran.' });
    }
};

/**
 * GET /aspek-kokurikuler
 * Ambil daftar Aspek Kokurikuler (Mutaba'ah, BPI, dll).
 */
exports.getAspekKokurikuler = async (req, res) => {
    try {
        const aspekList = await model.getAspekKokurikuler();
        res.json({ success: true, data: aspekList });
    } catch (err) {
        console.error('Error getAspekKokurikuler:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil aspek kokurikuler.' });
    }
};

/**
 * GET /komponen-penilaian
 * Ambil daftar Komponen Penilaian (UH, PTS, PAS).
 */
exports.getKomponenPenilaian = async (req, res) => {
    try {
        const komponenList = await model.getKomponenPenilaian();
        res.json({ success: true, data: komponenList });
    } catch (err) {
        console.error('Error getKomponenPenilaian:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil komponen penilaian.' });
    }
};