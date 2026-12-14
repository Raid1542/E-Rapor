/**
 * Nama File: dataPendukungController.js
 * Fungsi: Controller data pendukung GBS (TA, mapel, kelas, komponen).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 */

const db = require('../../config/db');

const Q = {
    TAHUN_AJARAN_AKTIF: `
        SELECT id_tahun_ajaran, id_tahun_ajaran_induk, tahun_ajaran, semester, status_pts, status_pas
        FROM tahun_ajaran
        WHERE status = 'aktif'
        LIMIT 1
    `,
    DAFTAR_MAPEL_GURU: `
        SELECT DISTINCT mp.id_mata_pelajaran, mp.nama_mapel, mp.jenis
        FROM pembelajaran p
        JOIN mata_pelajaran mp ON p.mapel_id = mp.id_mata_pelajaran
        WHERE p.user_id = ? AND p.tahun_ajaran_id = ? AND mp.jenis = 'pilihan'
        ORDER BY mp.nama_mapel ASC
    `,
    DAFTAR_KELAS_GURU: `
        SELECT DISTINCT k.id_kelas, k.nama_kelas
        FROM pembelajaran p
        JOIN kelas k ON p.kelas_id = k.id_kelas
        WHERE p.user_id = ? AND p.tahun_ajaran_id = ?
        ORDER BY k.nama_kelas ASC
    `,
    KELAS_BY_MAPEL: `
        SELECT DISTINCT k.id_kelas, k.nama_kelas
        FROM pembelajaran p
        JOIN kelas k ON p.kelas_id = k.id_kelas
        WHERE p.user_id = ? AND p.mapel_id = ? AND p.tahun_ajaran_id = ?
        ORDER BY k.nama_kelas ASC
    `,
    KOMPONEN_PENILAIAN: `
        SELECT id_komponen, nama_komponen, urutan
        FROM komponen_penilaian
        ORDER BY urutan ASC
    `,
};

// Ambil TA aktif
const getTahunAjaranAktif = async () => {
    const [rows] = await db.execute(Q.TAHUN_AJARAN_AKTIF);
    return rows[0] || null;
};

// GET /atur-penilaian/mapel
exports.getDaftarMapel = async (req, res) => {
    try {
        const userId = req.user.id;
        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) return res.status(404).json({ success: false, message: 'Tahun ajaran aktif tidak ditemukan.' });

        const [rows] = await db.execute(Q.DAFTAR_MAPEL_GURU, [userId, taAktif.id_tahun_ajaran]);

        res.json({ success: true, data: rows, total: rows.length });
    } catch (err) {
        console.error('Error getDaftarMapel:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil daftar mata pelajaran' });
    }
};

// GET /atur-penilaian/kelas
exports.getDaftarKelas = async (req, res) => {
    try {
        const userId = req.user.id;
        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) return res.status(404).json({ success: false, message: 'Tahun ajaran aktif tidak ditemukan.' });

        const [rows] = await db.execute(Q.DAFTAR_KELAS_GURU, [userId, taAktif.id_tahun_ajaran]);
        res.json({ success: true, data: rows });
    } catch (err) {
        console.error('Error getDaftarKelas:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil daftar kelas' });
    }
};

// GET /atur-penilaian/kelas-by-mapel
exports.getKelasByMapel = async (req, res) => {
    try {
        const { mapel_id } = req.query;
        const userId = req.user.id;
        const semesterId = req.idSemesterAktif;

        if (!mapel_id) return res.status(400).json({ success: false, message: 'Parameter mapel_id wajib diisi' });

        const mapelIdNum = parseInt(mapel_id, 10);
        if (isNaN(mapelIdNum) || mapelIdNum <= 0) return res.status(400).json({ success: false, message: 'mapel_id tidak valid' });
        if (!semesterId) return res.status(400).json({ success: false, message: 'Konteks tahun ajaran tidak ditemukan' });

        const [rows] = await db.execute(Q.KELAS_BY_MAPEL, [userId, mapelIdNum, semesterId]);
        if (rows.length === 0) return res.status(403).json({ success: false, message: 'Anda tidak mengajar mapel ini di kelas manapun' });

        res.json({ success: true, data: rows });
    } catch (err) {
        console.error('Error getKelasByMapel:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil daftar kelas' });
    }
};

// GET /atur-penilaian/komponen
exports.getKomponenPenilaian = async (req, res) => {
    try {
        const [rows] = await db.execute(Q.KOMPONEN_PENILAIAN);
        res.json({ success: true, data: rows });
    } catch (err) {
        console.error('Error getKomponenPenilaian:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil komponen' });
    }
};

// GET /tahun-ajaran/aktif
exports.getTahunAjaranAktif = async (req, res) => {
    try {
        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) return res.status(404).json({ success: false, message: 'Tahun ajaran aktif belum diatur oleh admin.' });

        res.json({ success: true, data: taAktif });
    } catch (err) {
        console.error('Error getTahunAjaranAktif:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil tahun ajaran aktif' });
    }
};