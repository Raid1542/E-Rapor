/**
 * Nama File: catatanWaliController.js
 * Fungsi: Controller GET daftar + PUT update manual Catatan Wali Kelas.
 * Update: 20 Des 2026 - Catatan boleh kosong (opsional), hanya dibatasi max 300 karakter jika diisi
 */

const catatanWaliModel = require('../../../models/guru_kelas/catatanWaliModel');
const db = require('../../../config/db');

// ====== KONSTANTA ======
const MAX_CHAR_WALI = 300;

// ====== HELPER ======

/** Sanitasi input untuk mencegah XSS. */
const sanitizeInput = (text) => {
    if (!text) return '';
    return text
        .replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
};

/** Tentukan apakah periode ini menampilkan kolom "Naik Tingkat". HANYA PAS Semester Genap. */
const isNaikTingkatActive = (jenis, semester) => jenis === 'PAS' && semester === 'Genap';

// ====== ENDPOINTS ======

/**
 * GET /catatan-wali-kelas/:jenis/:semester
 * Ambil catatan wali untuk semua siswa di kelas.
 */
exports.getCatatanWaliKelas = async (req, res) => {
    try {
        const userId = req.user.id;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const semesterId = req.idSemesterAktif;
        const { semester, jenis: jenisPenilaian } = req.penilaianContext || {};

        if (!tahunAjaranIndukId || !semesterId || !semester || !jenisPenilaian) {
            return res.status(400).json({ success: false, message: 'Data tahun ajaran atau semester tidak ditemukan' });
        }

        const kelas = await catatanWaliModel.getKelasByGuru(userId, semesterId);
        if (!kelas) {
            return res.status(403).json({
                success: false,
                message: 'Anda belum ditugaskan sebagai wali kelas',
                code: 'NOT_ASSIGNED',
            });
        }

        const data = await catatanWaliModel.getCatatanByKelas(
            kelas.kelas_id, semesterId, tahunAjaranIndukId, semester, jenisPenilaian
        );

        res.json({
            success: true,
            data,
            kelas: kelas.nama_kelas,
            semester,
            jenis_penilaian: jenisPenilaian,
        });
    } catch (err) {
        console.error('Error getCatatanWaliKelas:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil data catatan' });
    }
};

/**
 * PUT /catatan-wali-kelas/:siswa_id/:jenis/:semester
 * Update catatan wali untuk satu siswa.
 * ✅ UPDATE: Catatan boleh kosong (opsional), hanya dibatasi max 300 karakter jika diisi
 */
exports.updateCatatanWaliKelas = async (req, res) => {
    try {
        const siswaId = parseInt(req.params.siswa_id);
        const { catatan_wali_kelas, naik_tingkat } = req.body;
        const userId = req.user.id;
        const tahunAjaranIndukId = req.idTahunAjaranInduk;
        const semesterId = req.idSemesterAktif;
        const { semester, jenis: reqJenis } = req.penilaianContext || {};
        const { status_pts, status_pas } = req.tahunAjaranAktif || {};

        // ====== VALIDASI DASAR ======
        if (isNaN(siswaId) || siswaId <= 0) {
            return res.status(400).json({ success: false, message: 'ID siswa tidak valid' });
        }
        if (!tahunAjaranIndukId || !semesterId || !semester || !reqJenis) {
            return res.status(400).json({ success: false, message: 'Data tahun ajaran atau semester tidak ditemukan' });
        }
        if (!['PTS', 'PAS'].includes(reqJenis)) {
            return res.status(400).json({ success: false, message: 'Jenis penilaian harus PTS atau PAS' });
        }

        // ====== VALIDASI ISI CATATAN (DIPERBARUI: BOLEH KOSONG) ======
        const trimmedCatatan = catatan_wali_kelas?.trim() || '';
        
        // ✅ HAPUS: Validasi "wajib isi" dan "minimal 20 karakter"
        // ❌ SEBELUM:
        // if (!trimmedCatatan) return res.status(400).json({ ... 'Catatan wali kelas wajib diisi' });
        // if (trimmedCatatan.length < 20) return res.status(400).json({ ... 'Catatan minimal 20 karakter' });
        
        // ✅ SESUDAH: Hanya validasi maksimal jika user mengisi
        if (trimmedCatatan.length > MAX_CHAR_WALI) {
            return res.status(400).json({ 
                success: false, 
                message: `Catatan maksimal ${MAX_CHAR_WALI} karakter (saat ini ${trimmedCatatan.length})` 
            });
        }

        // ====== VALIDASI PERIODE ======
        if ((reqJenis === 'PTS' && status_pts !== 'aktif') || (reqJenis === 'PAS' && status_pas !== 'aktif')) {
            return res.status(403).json({ success: false, message: `Rapor ${reqJenis} sudah dikunci. Catatan tidak dapat diubah.` });
        }

        // ====== VALIDASI AKSES GURU ======
        const kelas = await catatanWaliModel.getKelasByGuru(userId, semesterId);
        if (!kelas) {
            return res.status(403).json({ success: false, message: 'Anda belum ditugaskan sebagai wali kelas' });
        }
        const kelasId = kelas.kelas_id;

        const siswaAda = await catatanWaliModel.validateSiswaInKelas(siswaId, kelasId, tahunAjaranIndukId);
        if (!siswaAda) {
            return res.status(403).json({ success: false, message: 'Siswa tidak terdaftar di kelas Anda' });
        }

        // ====== PROSES NAIK TINGKAT ======
        const naikTingkatActive = isNaikTingkatActive(reqJenis, semester);
        let naikTingkatValue = null;
        let naikTingkatDiabaikan = false;

        if (naikTingkatActive) {
            if (naik_tingkat !== 'ya' && naik_tingkat !== 'tidak') {
                return res.status(400).json({ success: false, message: 'Keputusan naik tingkat wajib diisi (ya/tidak) untuk PAS Genap.' });
            }
            naikTingkatValue = naik_tingkat;
        } else if (naik_tingkat) {
            naikTingkatDiabaikan = true;
        }

        // Sanitasi (aman untuk string kosong)
        const sanitizedCatatan = sanitizeInput(trimmedCatatan);

        await catatanWaliModel.upsertCatatan({
            siswaId, kelasId, tahunAjaranId: semesterId, semester,
            jenisPenilaian: reqJenis, catatan: sanitizedCatatan, naikTingkat: naikTingkatValue,
        });

        console.log(`[AUDIT] User ${userId} update catatan wali siswa ${siswaId} (periode ${reqJenis} ${semester})`);

        let message = `Catatan wali kelas (${reqJenis} ${semester}) berhasil diperbarui`;
        if (naikTingkatDiabaikan) {
            message += '\n\nINFO: Kolom "Naik Tingkat" diabaikan karena hanya berlaku untuk PAS Semester Genap.';
        }

        res.json({ success: true, message });
    } catch (err) {
        console.error('Error updateCatatanWaliKelas:', err);
        res.status(500).json({ success: false, message: 'Gagal memperbarui catatan wali kelas' });
    }
};