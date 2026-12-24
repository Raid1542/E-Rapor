/**
 * Nama File: kokurikulerProject.js
 * Fungsi: Controller untuk manajemen Judul Proyek Kokurikuler (P5).
 *         Hanya mengizinkan edit saat periode PAS aktif.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

const db = require('../../../config/db');
const kokurikulerModel = require('../../../models/guru_kelas/kokurikulerModel');

// ====== HELPER FUNCTIONS ======

/**
 * Helper: Ambil tahun ajaran aktif.
 */
const getTahunAjaranAktif = async () => {
    const [rows] = await db.execute(
        `SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, status_pts, status_pas 
         FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`
    );
    return rows.length > 0 ? rows[0] : null;
};

/**
 * Helper: Ambil kelas_id dari guru yang sedang login.
 */
const getKelasIdByGuru = async (userId, semesterId) => {
    const [rows] = await db.execute(
        'SELECT kelas_id FROM guru_kelas WHERE user_id = ? AND tahun_ajaran_id = ? LIMIT 1',
        [userId, semesterId]
    );
    return rows[0]?.kelas_id || null;
};

// ====== ENDPOINTS ======

/**
 * GET /kokurikuler/judul-proyek
 * Mengambil judul proyek kokurikuler untuk kelas guru tersebut.
 */
exports.getJudulProyek = async (req, res) => {
    try {
        const userId = req.user.id;

        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) {
            return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        }

        const kelasId = await getKelasIdByGuru(userId, taAktif.id_tahun_ajaran);
        if (!kelasId) {
            return res.status(400).json({ success: false, message: 'Kelas tidak ditemukan' });
        }

        // Ambil data dari model
        const proyek = await kokurikulerModel.getJudulProyekByKelas(kelasId, taAktif.id_tahun_ajaran);
        
        // Jika belum ada, kembalikan format kosong agar frontend tidak error
        const responseData = proyek || { id_judul_proyek: null, judul: '' };

        res.json({ success: true, data: responseData });
    } catch (err) {
        console.error('Error getJudulProyek:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil judul proyek' });
    }
};

/**
 * POST /kokurikuler/judul-proyek
 * Menyimpan atau mengupdate judul proyek kokurikuler.
 * ATURAN: Hanya bisa dilakukan saat periode PAS aktif.
 */
exports.saveJudulProyek = async (req, res) => {
    try {
        const { judul } = req.body;
        const userId = req.user.id;

        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) {
            return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        }

        // 🛡️ VALIDASI PERIODE: Hanya PAS yang boleh edit judul proyek
        if (taAktif.status_pas !== 'aktif') {
            return res.status(403).json({
                success: false,
                message: 'Judul proyek hanya dapat diatur saat periode PAS aktif.'
            });
        }

        const kelasId = await getKelasIdByGuru(userId, taAktif.id_tahun_ajaran);
        if (!kelasId) {
            return res.status(400).json({ success: false, message: 'Kelas tidak ditemukan' });
        }

        // Validasi Input
        if (!judul || typeof judul !== 'string' || judul.trim().length === 0) {
            return res.status(400).json({ success: false, message: 'Judul proyek tidak boleh kosong' });
        }
        if (judul.trim().length > 255) {
            return res.status(400).json({ success: false, message: 'Judul proyek maksimal 255 karakter' });
        }

        // Simpan ke Database (Upsert: Insert jika belum ada, Update jika sudah ada)
        const result = await kokurikulerModel.saveJudulProyek(kelasId, taAktif.id_tahun_ajaran, judul.trim());

        res.json({
            success: true,
            message: result.action === 'created' ? 'Judul proyek berhasil disimpan' : 'Judul proyek berhasil diperbarui',
            data: result
        });
    } catch (err) {
        console.error('Error saveJudulProyek:', err);
        
        // Handle error duplikasi (jika ada unique constraint di DB)
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ success: false, message: 'Judul proyek sudah ada untuk kelas ini' });
        }
        
        res.status(500).json({ success: false, message: 'Gagal menyimpan judul proyek' });
    }
};