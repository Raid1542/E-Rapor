/**
 * Nama File: guruAlQuranRoutes.js
 * Fungsi: Route API untuk role guru Al-Qur'an (profil, dashboard, kelompok, konfigurasi, nilai, import).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 27 November 2026
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../config/db');

const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const cekPenilaianStatus = require('../middleware/cekPenilaianStatus');
const cekTahunAjaranAktif = require('../middleware/cekTahunAjaranAktif');

const guruAlQuranControllers = require('../controllers/guru_alquran');

// ==========================================================================
// KONSTANTA
// ==========================================================================

const UPLOAD_DIR = path.join(__dirname, '..', 'public', 'uploads');
const LIMIT_FOTO = 5 * 1024 * 1024;
const LIMIT_EXCEL = 10 * 1024 * 1024;
const EXT_FOTO = ['.png', '.jpg', '.jpeg', '.webp'];
const EXT_EXCEL = ['.xlsx', '.xls'];

// ==========================================================================
// KONFIGURASI MULTER
// ==========================================================================

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const fotoProfilStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (!EXT_FOTO.includes(ext)) {
            return cb(new Error('Format file tidak didukung'));
        }
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        cb(null, `profil_${uniqueSuffix}${ext}`);
    }
});

const uploadFoto = multer({
    storage: fotoProfilStorage,
    limits: { fileSize: LIMIT_FOTO },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (!EXT_FOTO.includes(ext)) {
            return cb(new Error('Hanya file .png, .jpg, .jpeg, .webp yang diizinkan'), false);
        }
        cb(null, true);
    }
});

// ✅ TAMBAHAN: Multer untuk upload Excel (memory storage)
const uploadExcelNilai = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: LIMIT_EXCEL },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (!EXT_EXCEL.includes(ext)) {
            return cb(new Error('Hanya file .xlsx atau .xls yang diizinkan'), false);
        }
        cb(null, true);
    }
});

// ==========================================================================
// MIDDLEWARE LOKAL
// ==========================================================================

router.use(authenticate);

const guruAlQuranOnly = authorize(['guru_alquran']);

const safeHandler = (fn) => {
    if (typeof fn !== 'function') {
        return (req, res) => res.status(501).json({ success: false, message: 'Endpoint belum tersedia (handler tidak ditemukan)' });
    }
    return fn;
};

const validateIdParam = (paramName) => (req, res, next) => {
    const id = parseInt(req.params[paramName], 10);
    if (isNaN(id) || id <= 0) {
        return res.status(400).json({ success: false, message: `ID ${paramName} tidak valid` });
    }
    req.params[paramName] = id;
    next();
};

// Validasi jenis penilaian (PTS/PAS) dari query/body
const validateJenisPenilaian = (req, res, next) => {
    const jenis = req.query.jenis || req.body.jenis;
    if (!jenis || !['PTS', 'PAS'].includes(jenis.toUpperCase())) {
        return res.status(400).json({ success: false, message: 'Jenis penilaian harus PTS atau PAS' });
    }
    req.jenisPenilaian = jenis.toUpperCase();
    next();
};

// Validasi query parameter mapel_id & kelompok_id
const validateKonfigurasiQuery = (req, res, next) => {
    const mapelId = parseInt(req.query.mapel_id, 10);
    const kelompokId = parseInt(req.query.kelompok_id, 10);
    if (isNaN(mapelId) || mapelId <= 0) {
        return res.status(400).json({ success: false, message: 'mapel_id tidak valid' });
    }
    if (isNaN(kelompokId) || kelompokId <= 0) {
        return res.status(400).json({ success: false, message: 'kelompok_id tidak valid' });
    }
    req.query.mapel_id = mapelId;
    req.query.kelompok_id = kelompokId;
    next();
};

// Set konteks penilaian aktif (PTS/PAS)
const setPenilaianContextAktif = async (req, res, next) => {
    try {
        const query = 'SELECT status_pts, status_pas, semester FROM tahun_ajaran WHERE status = \'aktif\' LIMIT 1';
        const [taRows] = await db.execute(query);
        if (taRows.length === 0) {
            return next();
        }
        const { status_pts, status_pas, semester } = taRows[0];
        let jenisAktif = null;

        if (status_pts === 'aktif') jenisAktif = 'PTS';
        else if (status_pas === 'aktif') jenisAktif = 'PAS';
        else if (status_pts === 'selesai') jenisAktif = 'PTS';
        else if (status_pas === 'selesai') jenisAktif = 'PAS';

        req.penilaianContext = { jenis: jenisAktif, semester: semester, status_pts: status_pts, status_pas: status_pas };
        next();
    } catch (err) {
        next();
    }
};

// ==========================================================================
// ROUTE: PROFIL GURU
// ==========================================================================

router.get('/profil', guruAlQuranOnly, safeHandler(guruAlQuranControllers.getProfil));
router.put('/profil', guruAlQuranOnly, safeHandler(guruAlQuranControllers.editProfil));
router.put('/ganti-password', guruAlQuranOnly, safeHandler(guruAlQuranControllers.gantiPassword));
router.put('/upload_foto', guruAlQuranOnly, uploadFoto.single('foto'), safeHandler(guruAlQuranControllers.uploadFotoProfil));

// ==========================================================================
// ROUTE: DASHBOARD
// ==========================================================================

router.get('/dashboard', guruAlQuranOnly, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.getDashboardData));
router.get('/tahun-ajaran/aktif', guruAlQuranOnly, safeHandler(guruAlQuranControllers.getTahunAjaranAktif));

// ==========================================================================
// ROUTE: KELOMPOK AL-QUR'AN
// ==========================================================================

router.get('/kelompok', guruAlQuranOnly, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.getDaftarKelompok));
router.get('/kelompok/:kelompokId', guruAlQuranOnly, validateIdParam('kelompokId'), cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.getDetailKelompok));
router.get('/kelompok/:kelompokId/siswa', guruAlQuranOnly, validateIdParam('kelompokId'), cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.getDaftarSiswaKelompok));

// ==========================================================================
// ROUTE: KONFIGURASI PENILAIAN (READ-ONLY - untuk dashboard)
// ==========================================================================

router.get('/konfigurasi', guruAlQuranOnly, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.getKonfigurasiPenilaian));

// ==========================================================================
// ROUTE: ATUR PENILAIAN (CRUD Bobot & Kategori)
// ==========================================================================

router.get('/atur-penilaian/komponen', guruAlQuranOnly, safeHandler(guruAlQuranControllers.getKomponenPenilaian));

router.get('/atur-penilaian/bobot', guruAlQuranOnly, validateKonfigurasiQuery, validateJenisPenilaian, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.getBobot));
router.put('/atur-penilaian/bobot', guruAlQuranOnly, validateKonfigurasiQuery, validateJenisPenilaian, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.updateBobot));

router.get('/atur-penilaian/kategori', guruAlQuranOnly, validateKonfigurasiQuery, validateJenisPenilaian, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.getKategori));
router.post('/atur-penilaian/kategori', guruAlQuranOnly, validateKonfigurasiQuery, validateJenisPenilaian, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.createKategori));
router.put('/atur-penilaian/kategori/:id', guruAlQuranOnly, validateIdParam('id'), validateJenisPenilaian, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.updateKategori));
router.delete('/atur-penilaian/kategori/:id', guruAlQuranOnly, validateIdParam('id'), validateJenisPenilaian, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.deleteKategori));
router.post('/atur-penilaian/kategori-batch', guruAlQuranOnly, validateKonfigurasiQuery, validateJenisPenilaian, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.saveBatchKategori));

// Info tahun ajaran aktif + jenis penilaian aktif (PTS/PAS)
router.get('/periode-aktif', guruAlQuranOnly, safeHandler(guruAlQuranControllers.getPeriodeAktif));

// ==========================================================================
// ROUTE: INPUT NILAI AL-QUR'AN (LENGKAP: GET, PUT, IMPORT TEMPLATE, IMPORT EXCEL)
// ==========================================================================

// Cek status konfigurasi sebelum boleh input (bobot 100% + coverage 0-100)
router.get('/nilai/cek-status-kategori', guruAlQuranOnly, validateKonfigurasiQuery, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.cekStatusKategoriAlquran));

// Download template Excel untuk import nilai
router.get('/nilai/import-template', guruAlQuranOnly, validateKonfigurasiQuery, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.downloadTemplateNilaiAlquran));

// Import nilai dari file Excel
router.post('/nilai/import', guruAlQuranOnly, validateKonfigurasiQuery, cekTahunAjaranAktif, uploadExcelNilai.single('file'), safeHandler(guruAlQuranControllers.importNilaiExcelAlquran));

// Ambil daftar siswa dalam kelompok + nilai komponen + rapor (per mapel)
router.get('/nilai/:kelompokId/:mapelId', guruAlQuranOnly, validateIdParam('kelompokId'), validateIdParam('mapelId'), setPenilaianContextAktif, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.getNilaiByKelompokAndMapel));

// Simpan nilai komponen 1 siswa + auto hitung rapor
router.put('/nilai-komponen/:mapelId/:siswaId', guruAlQuranOnly, validateIdParam('mapelId'), validateIdParam('siswaId'), setPenilaianContextAktif, cekTahunAjaranAktif, safeHandler(guruAlQuranControllers.simpanNilaiKomponenBanyak));

module.exports = router;