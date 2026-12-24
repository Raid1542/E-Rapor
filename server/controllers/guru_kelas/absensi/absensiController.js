/**
 * Nama File: absensiController.js
 * Fungsi: Controller untuk input absensi manual (GET daftar + POST per siswa).
 *         Logic Excel dipisah ke excelImport.js & excelTemplate.js.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 * Update: 20 Des 2026 - Refactor ke folder absensi/ + fix human error
 */

const absensiModel = require('../../../models/guru_kelas/absensiModel');
const db = require('../../../config/db');

// ====== KONSTANTA ======
const MAX_ABSEN = 90;

// ====== HELPER FUNCTIONS ======

/**
 * Helper: Ambil tahun ajaran aktif dari database.
 */
const getTahunAjaranAktif = async () => {
    const [rows] = await db.execute(
        `SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, status_pts, status_pas 
         FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`
    );
    return rows.length > 0 ? rows[0] : null;
};

/**
 * Helper: Tentukan jenis penilaian aktif berdasarkan status PTS/PAS.
 */
const getJenisPenilaian = (statusPts, statusPas) => {
    if (statusPts === 'aktif') return 'PTS';
    if (statusPas === 'aktif') return 'PAS';
    return null;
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
 * GET /absensi/:jenis/:semester
 * Ambil data absensi siswa di kelas untuk periode tertentu (PTS/PAS).
 */
exports.getAbsensiSiswa = async (req, res) => {
    try {
        const userId = req.user?.id;
        const { jenis, semester } = req.penilaianContext || {};

        if (!userId) {
            return res.status(401).json({ success: false, message: 'User tidak terautentikasi' });
        }

        // ✅ FIX: Validasi akses guru di awal (fail-fast)
        const infoKelas = req.infoKelasWali;
        if (!infoKelas || !infoKelas.kelas_id) {
            return res.status(403).json({ 
                success: false, 
                message: 'Anda belum ditugaskan sebagai wali kelas',
                code: 'NOT_ASSIGNED'
            });
        }

        const kelasId = infoKelas.kelas_id;
        const namaKelas = infoKelas.nama_kelas;
        const tahunAjaranId = req.idSemesterAktif;
        const indukId = req.idTahunAjaranInduk;

        if (!tahunAjaranId || !kelasId || !indukId) {
            return res.status(500).json({ success: false, message: 'Data tahun ajaran atau kelas tidak valid' });
        }

        const absensiList = await absensiModel.getAbsensiByKelas(kelasId, tahunAjaranId, indukId);

        const formattedData = absensiList.map(row => {
            if (jenis === 'PTS') {
                return {
                    id_siswa: row.id_siswa,
                    nama: row.nama_lengkap,
                    nis: row.nis || '',
                    nisn: row.nisn || '',
                    sakit: row.sakit_pts,
                    izin: row.izin_pts,
                    alpha: row.alpha_pts,
                    sudah_diinput: row.sudah_diinput === 1
                };
            } else {
                return {
                    id_siswa: row.id_siswa,
                    nama: row.nama_lengkap,
                    nis: row.nis || '',
                    nisn: row.nisn || '',
                    sakit: row.sakit_total,
                    izin: row.izin_total,
                    alpha: row.alpha_total,
                    sudah_diinput: row.sudah_diinput === 1,
                    pts_sakit: row.sakit_pts,
                    pts_izin: row.izin_pts,
                    pts_alpha: row.alpha_pts
                };
            }
        });

        res.json({
            success: true,
            data: {
                kelas_id: kelasId,
                kelas: namaKelas,
                jenis_penilaian: jenis,
                semester,
                absensi: formattedData,
                total: formattedData.length
            }
        });
    } catch (err) {
        console.error('Error getAbsensiSiswa:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil data absensi' });
    }
};

/**
 * POST /absensi
 * Simpan atau update data absensi 1 siswa (manual input).
 */
exports.upsertAbsensi = async (req, res) => {
    try {
        const userId = req.user?.id;
        const jenis = req.body.jenis?.toUpperCase() || req.penilaianContext?.jenis;
        const { siswa_id, sakit, izin, alpha } = req.body;

        if (!userId) {
            return res.status(401).json({ success: false, message: 'User tidak terautentikasi' });
        }
        if (!jenis || !['PTS', 'PAS'].includes(jenis)) {
            return res.status(400).json({ success: false, message: 'Jenis harus PTS atau PAS' });
        }
        if (!siswa_id) {
            return res.status(400).json({ success: false, message: 'ID siswa wajib diisi' });
        }

        // ✅ FIX: Pindahkan validasi akses guru ke awal (fail-fast)
        const infoKelas = req.infoKelasWali;
        if (!infoKelas || !infoKelas.kelas_id) {
            return res.status(403).json({ 
                success: false, 
                message: 'Anda belum ditugaskan sebagai wali kelas' 
            });
        }

        const kelasId = infoKelas.kelas_id;
        const tahunAjaranId = req.idSemesterAktif;

        if (!tahunAjaranId || !kelasId) {
            return res.status(500).json({ success: false, message: 'Data tahun ajaran atau kelas tidak valid' });
        }

        const nilaiSakit = parseInt(sakit) || 0;
        const nilaiIzin = parseInt(izin) || 0;
        const nilaiAlpha = parseInt(alpha) || 0;

        if (nilaiSakit < 0 || nilaiIzin < 0 || nilaiAlpha < 0) {
            return res.status(400).json({ success: false, message: 'Nilai absensi tidak boleh negatif' });
        }

        if (nilaiSakit > MAX_ABSEN || nilaiIzin > MAX_ABSEN || nilaiAlpha > MAX_ABSEN) {
            return res.status(400).json({ success: false, message: `Nilai absensi tidak boleh lebih dari ${MAX_ABSEN} hari` });
        }

        const totalHari = nilaiSakit + nilaiIzin + nilaiAlpha;
        if (totalHari > MAX_ABSEN) {
            return res.status(400).json({ success: false, message: `Total absensi (${totalHari} hari) tidak boleh lebih dari ${MAX_ABSEN} hari` });
        }

        // Validasi PAS tidak boleh kurang dari PTS
        if (jenis === 'PAS') {
            const ptsData = await absensiModel.checkPTSExists(siswa_id, tahunAjaranId);
            if (ptsData) {
                if (nilaiSakit < ptsData.sakit_pts) {
                    return res.status(400).json({ success: false, message: `Total sakit (${nilaiSakit}) tidak boleh kurang dari data PTS yang sudah tercatat (${ptsData.sakit_pts})` });
                }
                if (nilaiIzin < ptsData.izin_pts) {
                    return res.status(400).json({ success: false, message: `Total izin (${nilaiIzin}) tidak boleh kurang dari data PTS yang sudah tercatat (${ptsData.izin_pts})` });
                }
                if (nilaiAlpha < ptsData.alpha_pts) {
                    return res.status(400).json({ success: false, message: `Total alpha (${nilaiAlpha}) tidak boleh kurang dari data PTS yang sudah tercatat (${ptsData.alpha_pts})` });
                }
            }
        }

        const [siswaCheck] = await db.execute(
            'SELECT 1 FROM siswa_kelas sk WHERE sk.siswa_id = ? AND sk.kelas_id = ? AND sk.id_tahun_ajaran_induk = ?',
            [siswa_id, kelasId, req.idTahunAjaranInduk]
        );

        if (siswaCheck.length === 0) {
            return res.status(400).json({ success: false, message: 'Siswa tidak terdaftar di kelas Anda' });
        }

        // Simpan data
        if (jenis === 'PTS') {
            await absensiModel.upsertAbsensiPTS(siswa_id, kelasId, tahunAjaranId, nilaiSakit, nilaiIzin, nilaiAlpha);
        } else {
            await absensiModel.upsertAbsensiPAS(siswa_id, kelasId, tahunAjaranId, nilaiSakit, nilaiIzin, nilaiAlpha);
        }

        // ✅ FIX: Tambah audit log
        console.log(`[AUDIT] User ${userId} update absensi siswa ${siswa_id} (S:${nilaiSakit}, I:${nilaiIzin}, A:${nilaiAlpha}) untuk periode ${jenis}`);

        res.json({ success: true, message: `Absensi ${jenis} berhasil disimpan` });
    } catch (err) {
        console.error('Error upsertAbsensi:', err);
        res.status(500).json({ success: false, message: 'Gagal menyimpan absensi' });
    }
};