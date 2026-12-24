/**
 * Nama File: kokurikulerController.js
 * Fungsi: Controller untuk input nilai kokurikuler manual per siswa.
 *         Menangani GET nilai, PUT update nilai, dan cek status kategori.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 * Update: 20 Des 2026 - Tambah parameter idInduk di 3 call model function
 *                       untuk cegah data cross-year contamination
 */

const db = require('../../../config/db');
const kokurikulerModel = require('../../../models/guru_kelas/kokurikulerModel');

// ====== KONSTANTA ======

const ASPEK_ID = {
    BPI: 2,
    PROYEK: 3,
    LITERASI: 4,
    MUTABAAH: 5
};

const ERROR_MESSAGES = {
    NOT_ASSIGNED: 'NOT_ASSIGNED',
    KATEGORI_BELUM_DIATUR: 'KATEGORI_BELUM_DIATUR',
    GRADE_TIDAK_DITEMUKAN: 'GRADE_TIDAK_DITEMUKAN'
};

// ====== HELPER FUNCTIONS ======

const getTahunAjaranAktif = async () => {
    const [rows] = await db.execute(
        `SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, status_pts, status_pas 
         FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`
    );
    return rows.length > 0 ? rows[0] : null;
};

const getJenisPenilaian = (statusPts, statusPas) => {
    if (statusPts === 'aktif') return 'PTS';
    if (statusPas === 'aktif') return 'PAS';
    return null;
};

const getKelasIdByGuru = async (userId, semesterId) => {
    const [rows] = await db.execute(
        'SELECT kelas_id FROM guru_kelas WHERE user_id = ? AND tahun_ajaran_id = ? LIMIT 1',
        [userId, semesterId]
    );
    return rows[0]?.kelas_id || null;
};

const cekKategoriGradeKokurikuler = async (kelasId, semesterId, semester, jenisPenilaian) => {
    try {
        const [aspekRows] = await db.execute(
            'SELECT id_aspek_kokurikuler, nama FROM aspek_kokurikuler ORDER BY urutan ASC'
        );

        const [kategoriRows] = await db.execute(
            `SELECT id_aspek_kokurikuler, rentang_min, rentang_max, grade, deskripsi
             FROM kategori_grade_kokurikuler 
             WHERE kelas_id = ? AND tahun_ajaran_id = ? AND semester = ? AND jenis_penilaian = ?
             ORDER BY rentang_min ASC`,
            [kelasId, semesterId, semester, jenisPenilaian]
        );

        const aspekDenganKategori = new Set(
            kategoriRows.map(r => r.id_aspek_kokurikuler)
        );

        const aspekYangDicek = jenisPenilaian === 'PTS'
            ? aspekRows.filter(a => a.id_aspek_kokurikuler === ASPEK_ID.MUTABAAH)
            : aspekRows;

        const aspekTanpaKategori = [];
        const aspekDenganCelah = [];

        aspekYangDicek.forEach(aspek => {
            if (!aspekDenganKategori.has(aspek.id_aspek_kokurikuler)) {
                aspekTanpaKategori.push({
                    id: aspek.id_aspek_kokurikuler,
                    nama: aspek.nama
                });
            } else {
                const kategoriAspek = kategoriRows.filter(
                    k => k.id_aspek_kokurikuler === aspek.id_aspek_kokurikuler
                );

                const celah = cekCelahRentang(kategoriAspek);
                if (celah.length > 0) {
                    aspekDenganCelah.push({
                        id: aspek.id_aspek_kokurikuler,
                        nama: aspek.nama,
                        celah: celah
                    });
                }
            }
        });

        return {
            exists: aspekTanpaKategori.length === 0 && aspekDenganCelah.length === 0,
            aspekTanpaKategori: aspekTanpaKategori,
            aspekDenganCelah: aspekDenganCelah
        };
    } catch (err) {
        return {
            exists: false,
            aspekTanpaKategori: [{ id: 0, nama: 'Error checking' }],
            aspekDenganCelah: []
        };
    }
};

const cekCelahRentang = (kategoriArray) => {
    const celah = [];
    if (kategoriArray.length === 0) {
        return ['0-100'];
    }

    const sorted = [...kategoriArray].sort((a, b) =>
        parseFloat(a.rentang_min) - parseFloat(b.rentang_min)
    );

    const firstMin = parseFloat(sorted[0].rentang_min);
    if (firstMin > 0) {
        celah.push(`0-${Math.floor(firstMin - 1)}`);
    }

    for (let i = 0; i < sorted.length - 1; i++) {
        const currentMax = parseFloat(sorted[i].rentang_max);
        const nextMin = parseFloat(sorted[i + 1].rentang_min);

        if (currentMax + 1 < nextMin) {
            celah.push(`${Math.floor(currentMax + 1)}-${Math.floor(nextMin - 1)}`);
        }
    }

    const lastMax = parseFloat(sorted[sorted.length - 1].rentang_max);
    if (lastMax < 100) {
        celah.push(`${Math.floor(lastMax + 1)}-100`);
    }

    return celah;
};

// ====== ENDPOINTS ======

/**
 * GET /kokurikuler
 * Ambil nilai kokurikuler untuk semua siswa di kelas.
 */
exports.getNilaiKokurikuler = async (req, res) => {
    try {
        const userId = req.user.id;

        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) {
            return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        }

        const semesterId = taAktif.id_tahun_ajaran;
        const idInduk = taAktif.id_tahun_ajaran_induk;
        const semester = taAktif.semester;
        const jenisPenilaian = getJenisPenilaian(taAktif.status_pts, taAktif.status_pas);

        const kelasId = await getKelasIdByGuru(userId, semesterId);
        if (!kelasId) {
            return res.status(403).json({ 
                success: false, 
                message: 'Anda belum ditugaskan sebagai wali kelas',
                code: ERROR_MESSAGES.NOT_ASSIGNED
            });
        }

        const [kelasInfo] = await db.execute(`SELECT nama_kelas FROM kelas WHERE id_kelas = ?`, [kelasId]);
        const kelasNama = kelasInfo[0]?.nama_kelas || 'Kelas Anda';

        const siswaRows = await kokurikulerModel.getSiswaByKelas(kelasId, idInduk);
        if (siswaRows.length === 0) {
            return res.json({
                success: true,
                data: [],
                kelas: kelasNama,
                semester,
                tahunAjaranId: semesterId,
                message: 'Tidak ada siswa di kelas ini'
            });
        }

        // ✅ FIX 1: Tambah parameter idInduk
        const nilaiRows = await kokurikulerModel.getNilaiByKelas(
            kelasId, semesterId, semester, jenisPenilaian, idInduk
        );

        const [gradeConfigRows] = await db.execute(
            `SELECT id_aspek_kokurikuler, rentang_min, rentang_max, grade, deskripsi
             FROM kategori_grade_kokurikuler
             WHERE kelas_id = ? AND tahun_ajaran_id = ? AND semester = ? AND jenis_penilaian = ?`,
            [kelasId, semesterId, semester, jenisPenilaian]
        );

        const findGradeByNilai = (aspekId, nilai) => {
            if (nilai === null || nilai === undefined) return { grade: null, deskripsi: null };
            const config = gradeConfigRows.find(c =>
                c.id_aspek_kokurikuler === aspekId &&
                nilai >= parseFloat(c.rentang_min) &&
                nilai <= parseFloat(c.rentang_max)
            );
            return config ? { grade: config.grade, deskripsi: config.deskripsi } : { grade: null, deskripsi: null };
        };

        const nilaiBySiswa = {};
        nilaiRows.forEach(row => {
            if (!nilaiBySiswa[row.id_siswa]) nilaiBySiswa[row.id_siswa] = {};

            let grade = row.grade;
            let deskripsi = row.deskripsi;

            if ((!grade || !deskripsi) && row.nilai !== null) {
                const calculated = findGradeByNilai(row.id_aspek_kokurikuler, row.nilai);
                grade = calculated.grade;
                deskripsi = calculated.deskripsi;
            }

            nilaiBySiswa[row.id_siswa][row.id_aspek_kokurikuler] = {
                nilai: row.nilai,
                grade,
                deskripsi,
                id_judul_proyek: row.id_judul_proyek
            };
        });

        const result = siswaRows.map(siswa => ({
            id: siswa.id_siswa,
            nama: siswa.nama_lengkap,
            nis: siswa.nis,
            nisn: siswa.nisn,
            nilai: nilaiBySiswa[siswa.id_siswa] || {}
        }));

        res.json({
            success: true,
            data: result,
            kelas: kelasNama,
            semester,
            jenis_penilaian: jenisPenilaian,
            tahunAjaranId: semesterId
        });
    } catch (error) {
        console.error('Error getNilaiKokurikuler:', error);
        res.status(500).json({ success: false, message: 'Gagal mengambil nilai kokurikuler' });
    }
};

/**
 * GET /kokurikuler/:siswaId
 * Ambil nilai kokurikuler untuk satu siswa tertentu.
 */
exports.getNilaiKokurikulerBySiswa = async (req, res) => {
    try {
        const { siswaId } = req.params;
        const userId = req.user.id;

        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) {
            return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        }

        const semesterId = taAktif.id_tahun_ajaran;
        const idInduk = taAktif.id_tahun_ajaran_induk; // ✅ FIX 2: Tambah deklarasi idInduk
        const semester = taAktif.semester;
        const jenisPenilaian = getJenisPenilaian(taAktif.status_pts, taAktif.status_pas);

        const kelasId = await getKelasIdByGuru(userId, semesterId);
        if (!kelasId) {
            return res.status(404).json({ 
                success: false, 
                message: 'Kelas aktif tidak ditemukan.' 
            });
        }

        // ✅ FIX 2: Tambah parameter idInduk
        const rows = await kokurikulerModel.getNilaiBySiswa(
            siswaId, kelasId, semesterId, semester, jenisPenilaian, idInduk
        );

        res.json({ success: true, data: rows });
    } catch (err) {
        console.error('Error getNilaiKokurikulerBySiswa:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil data kokurikuler.' });
    }
};

/**
 * PUT /kokurikuler/:siswaId
 * Update nilai kokurikuler siswa.
 */
exports.updateNilaiKokurikuler = async (req, res) => {
    try {
        const { siswaId } = req.params;
        const { aspek_id, nilai, grade, deskripsi, id_judul_proyek } = req.body;
        const userId = req.user.id;

        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) {
            return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        }

        const semesterId = taAktif.id_tahun_ajaran;
        const idInduk = taAktif.id_tahun_ajaran_induk;
        const semester = taAktif.semester;
        const statusPts = taAktif.status_pts;
        const statusPas = taAktif.status_pas;

        const kelasId = await getKelasIdByGuru(userId, semesterId);
        if (!kelasId) {
            return res.status(403).json({ 
                success: false, 
                message: 'Anda belum ditugaskan sebagai wali kelas' 
            });
        }

        if (!aspek_id || nilai === undefined) {
            return res.status(400).json({ success: false, message: 'aspek_id dan nilai wajib diisi' });
        }
        if (typeof nilai !== 'number' || isNaN(nilai) || !Number.isInteger(nilai)) {
            return res.status(400).json({ success: false, message: 'Nilai harus berupa bilangan bulat' });
        }
        if (nilai < 0 || nilai > 100) {
            return res.status(400).json({ success: false, message: 'Nilai harus antara 0 dan 100' });
        }

        const [aspekCheck] = await db.execute(
            `SELECT id_aspek_kokurikuler FROM aspek_kokurikuler WHERE id_aspek_kokurikuler = ?`,
            [aspek_id]
        );
        if (aspekCheck.length === 0) {
            return res.status(400).json({ success: false, message: 'Aspek kokurikuler tidak valid' });
        }

        const jenisPenilaian = getJenisPenilaian(statusPts, statusPas);
        if (!jenisPenilaian) {
            return res.status(403).json({ success: false, message: 'Periode penilaian belum aktif.' });
        }

        if (jenisPenilaian === 'PTS' && aspek_id !== ASPEK_ID.MUTABAAH) {
            return res.status(403).json({
                success: false,
                message: "Saat PTS aktif, hanya aspek Mutaba'ah yang dapat diisi."
            });
        }

        const [siswaCheck] = await db.execute(
            `SELECT s.id_siswa FROM siswa s 
             INNER JOIN siswa_kelas sk ON s.id_siswa = sk.siswa_id 
             WHERE s.id_siswa = ? AND sk.kelas_id = ? AND sk.id_tahun_ajaran_induk = ?`,
            [siswaId, kelasId, idInduk]
        );
        if (siswaCheck.length === 0) {
            return res.status(403).json({ success: false, message: 'Siswa tidak ditemukan di kelas Anda' });
        }

        const kategoriCheck = await cekKategoriGradeKokurikuler(
            kelasId, semesterId, semester, jenisPenilaian
        );

        if (!kategoriCheck.exists) {
            return res.status(400).json({
                success: false,
                message:
                    `Kategori Penilaian Belum Diatur\n\n` +
                    `Aspek berikut belum memiliki konfigurasi grade untuk periode ${jenisPenilaian}:\n` +
                    `${kategoriCheck.aspekTanpaKategori.map(n => `- ${n.nama}`).join('\n')}\n\n` +
                    `Solusi:\n` +
                    `1. Buka menu "Atur Penilaian" > "Kategori Kokurikuler"\n` +
                    `2. Pilih aspek yang belum diatur\n` +
                    `3. Atur rentang nilai dan grade (minimal 1 kategori)\n` +
                    `4. Setelah selesai, Anda dapat menginput nilai siswa`,
                code: ERROR_MESSAGES.KATEGORI_BELUM_DIATUR,
                data: {
                    aspek_tanpa_kategori: kategoriCheck.aspekTanpaKategori,
                    jenis_penilaian: jenisPenilaian
                }
            });
        }

        let finalGrade = grade;
        let finalDeskripsi = deskripsi;

        if ((!finalGrade || !finalDeskripsi) && nilai !== null) {
            const [gradeConfig] = await db.execute(
                `SELECT grade, deskripsi FROM kategori_grade_kokurikuler
                 WHERE id_aspek_kokurikuler = ? AND kelas_id = ? AND tahun_ajaran_id = ? 
                 AND semester = ? AND jenis_penilaian = ? AND ? >= rentang_min AND ? <= rentang_max 
                 LIMIT 1`,
                [aspek_id, kelasId, semesterId, semester, jenisPenilaian, nilai, nilai]
            );

            if (gradeConfig.length > 0) {
                finalGrade = gradeConfig[0].grade;
                finalDeskripsi = gradeConfig[0].deskripsi;
            } else {
                return res.status(400).json({
                    success: false,
                    message:
                        `Konfigurasi Grade Tidak Lengkap\n\n` +
                        `Nilai ${nilai} tidak masuk dalam rentang kategori grade yang telah diatur.\n\n` +
                        `Solusi:\n` +
                        `1. Periksa kembali rentang nilai di "Kategori Kokurikuler"\n` +
                        `2. Pastikan rentang mencakup semua kemungkinan nilai (0-100)\n` +
                        `3. Tambahkan kategori grade jika diperlukan`,
                    code: ERROR_MESSAGES.GRADE_TIDAK_DITEMUKAN
                });
            }
        }

        // ✅ FIX 3: Tambah parameter idInduk
        const existing = await kokurikulerModel.checkExistingNilai(
            siswaId, aspek_id, kelasId, semesterId, semester, jenisPenilaian, idInduk
        );

        if (existing) {
            await kokurikulerModel.updateNilai(
                existing.id_nilai_kokurikuler,
                nilai, finalGrade, finalDeskripsi, id_judul_proyek || null
            );
        } else {
            await kokurikulerModel.insertNilai(
                siswaId, aspek_id, kelasId, semesterId, semester, jenisPenilaian,
                nilai, finalGrade, finalDeskripsi, id_judul_proyek || null
            );
        }

        res.json({
            success: true,
            message: 'Nilai berhasil disimpan',
            data: {
                id_siswa: parseInt(siswaId),
                aspek_id, nilai,
                grade: finalGrade,
                deskripsi: finalDeskripsi,
                jenis_penilaian: jenisPenilaian
            }
        });
    } catch (err) {
        console.error('Error updateNilaiKokurikuler:', err);
        res.status(500).json({ success: false, message: 'Gagal menyimpan nilai' });
    }
};

/**
 * GET /kokurikuler/cek-status-kategori
 * Cek status konfigurasi kategori kokurikuler (untuk frontend).
 */
exports.cekStatusKategoriKokurikuler = async (req, res) => {
    try {
        const userId = req.user.id;

        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) {
            return res.status(400).json({
                success: false,
                message: 'Tahun ajaran aktif belum diatur'
            });
        }

        const semesterId = taAktif.id_tahun_ajaran;
        const semester = taAktif.semester;
        const jenisPenilaian = getJenisPenilaian(taAktif.status_pts, taAktif.status_pas);

        if (!jenisPenilaian) {
            return res.json({
                success: true,
                data: {
                    configured: false,
                    aspek_tanpa_kategori: [],
                    aspek_dengan_celah: [],
                    jenis_penilaian: null,
                    message: 'Periode penilaian belum aktif'
                }
            });
        }

        const kelasId = await getKelasIdByGuru(userId, semesterId);
        if (!kelasId) {
            return res.status(400).json({
                success: false,
                message: 'Kelas tidak ditemukan'
            });
        }

        const kategoriCheck = await cekKategoriGradeKokurikuler(
            kelasId, semesterId, semester, jenisPenilaian
        );

        let message = '';
        if (kategoriCheck.exists) {
            message = 'Semua kategori sudah diatur dengan lengkap';
        } else {
            const totalMasalah = kategoriCheck.aspekTanpaKategori.length + 
                (kategoriCheck.aspekDenganCelah ? kategoriCheck.aspekDenganCelah.length : 0);
            message = `Ditemukan ${totalMasalah} masalah pada kategori grade`;
        }

        res.json({
            success: true,
            data: {
                configured: kategoriCheck.exists,
                aspek_tanpa_kategori: kategoriCheck.aspekTanpaKategori,
                aspek_dengan_celah: kategoriCheck.aspekDenganCelah || [],
                jenis_penilaian: jenisPenilaian,
                semester,
                message: message
            }
        });
    } catch (err) {
        console.error('Error cekStatusKategoriKokurikuler:', err);
        res.status(500).json({
            success: false,
            message: 'Gagal mengecek status kategori'
        });
    }
};