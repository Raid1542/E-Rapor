/**
 * Nama File: guruBidangStudiRoutes.js
 * Fungsi: Route API guru bidang studi (profil, dashboard, atur penilaian, input nilai, import nilai).
 * Update: 20 Des 2026 - Tambah route batch upsert kategori akademik
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 */

const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');

const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const cekPenilaianStatus = require('../middleware/cekPenilaianStatus');
const cekAksesMapelDanKelas = require('../middleware/cekAksesMapelDanKelas');
const cekAksesMapelGuruBidangStudi = require('../middleware/cekAksesMapelGuruBidangStudi');

const controller = require('../controllers/guru_bidang_studi');

const router = express.Router();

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
    },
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
    },
});

const uploadExcelNilai = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: LIMIT_EXCEL },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (!EXT_EXCEL.includes(ext)) {
            return cb(new Error('Hanya file .xlsx atau .xls yang diizinkan'), false);
        }
        cb(null, true);
    },
});

// ==========================================================================
// MIDDLEWARE LOKAL
// ==========================================================================

router.use(authenticate);

const guruBidangStudiOnly = authorize(['guru_bidang_studi']);

const safeHandler = (fn) => {
    if (typeof fn !== 'function') {
        return (req, res) => res.status(501).json({
            success: false,
            message: 'Endpoint belum tersedia (handler tidak ditemukan)',
        });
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

// ==========================================================================
// ROUTE: PROFIL GURU
// ==========================================================================

router.get('/profil', guruBidangStudiOnly, safeHandler(controller.getProfil));
router.put('/profil', guruBidangStudiOnly, safeHandler(controller.editProfil));
router.put('/ganti-password', guruBidangStudiOnly, safeHandler(controller.gantiPassword));
router.put('/upload_foto', guruBidangStudiOnly, uploadFoto.single('foto'), safeHandler(controller.uploadFotoProfil));

// ==========================================================================
// ROUTE: DASHBOARD
// ==========================================================================

router.get('/dashboard', guruBidangStudiOnly, safeHandler(controller.getDashboardData));
router.get('/tahun-ajaran/aktif', guruBidangStudiOnly, safeHandler(controller.getTahunAjaranAktif));

// ==========================================================================
// ROUTE: DATA PENDUKUNG ATUR PENILAIAN
// ==========================================================================

router.get('/atur-penilaian/mapel', guruBidangStudiOnly, safeHandler(controller.getDaftarMapel));
router.get('/atur-penilaian/kelas', guruBidangStudiOnly, safeHandler(controller.getDaftarKelas));
router.get('/atur-penilaian/komponen', guruBidangStudiOnly, safeHandler(controller.getKomponenPenilaian));
router.get('/atur-penilaian/kelas-by-mapel', guruBidangStudiOnly, cekPenilaianStatus, safeHandler(controller.getKelasByMapel));

// ==========================================================================
// ROUTE: BOBOT PENILAIAN (GET/PUT PER MAPEL)
// ==========================================================================

router.get('/atur-penilaian/bobot/:mapelId', guruBidangStudiOnly, validateIdParam('mapelId'), cekPenilaianStatus, cekAksesMapelGuruBidangStudi, safeHandler(controller.getBobotPenilaian));
router.put('/atur-penilaian/bobot/:mapelId', guruBidangStudiOnly, validateIdParam('mapelId'), cekPenilaianStatus, cekAksesMapelGuruBidangStudi, safeHandler(controller.updateBobotPenilaian));

// ==========================================================================
// ROUTE: KATEGORI AKADEMIK (CRUD + BATCH PER MAPEL)
// ==========================================================================

router.get('/atur-penilaian/kategori', guruBidangStudiOnly, cekPenilaianStatus, cekAksesMapelGuruBidangStudi, safeHandler(controller.getKategoriAkademik));
router.post('/atur-penilaian/kategori', guruBidangStudiOnly, cekPenilaianStatus, cekAksesMapelGuruBidangStudi, safeHandler(controller.createKategoriAkademik));
router.put('/atur-penilaian/kategori/:id', guruBidangStudiOnly, validateIdParam('id'), cekPenilaianStatus, cekAksesMapelGuruBidangStudi, safeHandler(controller.updateKategoriAkademik));
router.delete('/atur-penilaian/kategori/:id', guruBidangStudiOnly, validateIdParam('id'), cekPenilaianStatus, cekAksesMapelGuruBidangStudi, safeHandler(controller.deleteKategoriAkademik));

// ✅ TAMBAH: Batch upsert kategori (hapus semua existing, insert baru)
router.post('/atur-penilaian/kategori/batch', guruBidangStudiOnly, cekPenilaianStatus, cekAksesMapelGuruBidangStudi, safeHandler(controller.batchUpsertKategoriAkademik));

// ==========================================================================
// ROUTE: INPUT NILAI & IMPORT EXCEL
// ==========================================================================

router.get('/nilai/import-template', guruBidangStudiOnly, cekPenilaianStatus, safeHandler(controller.downloadTemplateNilaiGBS));
router.post('/nilai/import', guruBidangStudiOnly, cekPenilaianStatus, uploadExcelNilai.single('file'), safeHandler(controller.importNilaiExcelGBS));
router.get('/nilai/cek-status-kategori', guruBidangStudiOnly, cekPenilaianStatus, safeHandler(controller.cekStatusKategoriAkademikGBS));
router.get('/nilai/:mapelId/:kelasId', guruBidangStudiOnly, validateIdParam('mapelId'), validateIdParam('kelasId'), cekPenilaianStatus, cekAksesMapelDanKelas, safeHandler(controller.getNilaiByMapelAndKelas));
router.put('/nilai-komponen/:mapelId/:siswaId', guruBidangStudiOnly, validateIdParam('mapelId'), validateIdParam('siswaId'), cekPenilaianStatus, cekAksesMapelGuruBidangStudi, safeHandler(controller.simpanNilaiKomponenBanyak));

module.exports = router;