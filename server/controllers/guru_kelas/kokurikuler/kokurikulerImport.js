/**
 * Nama File: kokurikulerImport.js
 * Fungsi: Controller untuk Import/Export Excel nilai Kokurikuler.
 *         Menangani download template dan import massal dari Excel.
 *         Return structured errors untuk memudahkan generate CSV di frontend.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 * Update: 20 Des 2026 - Tambah validasi ukuran file, fix query filter tahun ajaran induk,
 *                       fix parameter checkExistingNilai (tambah indukId)
 */

const db = require('../../../config/db');
const ExcelJS = require('exceljs');
const kokurikulerModel = require('../../../models/guru_kelas/kokurikulerModel');

// ====== KONSTANTA ======

const ASPEK_ID = {
    BPI: 2,
    PROYEK: 3,
    LITERASI: 4,
    MUTABAAH: 5
};

const DAFTAR_ASPEK = [
    { id: ASPEK_ID.MUTABAAH, nama: "Mutaba'ah", kode: 'MUTABAAH' },
    { id: ASPEK_ID.BPI, nama: 'BPI', kode: 'BPI' },
    { id: ASPEK_ID.LITERASI, nama: 'Literasi', kode: 'LITERASI' },
    { id: ASPEK_ID.PROYEK, nama: 'Proyek', kode: 'PROYEK' }
];

const ERROR_MESSAGES = {
    KATEGORI_BELUM_DIATUR: 'KATEGORI_BELUM_DIATUR',
    FILE_TOO_LARGE: 'FILE_TOO_LARGE',
    FILE_SIZE_EXCEEDED: 'FILE_SIZE_EXCEEDED'
};

const MAX_EXCEL_ROWS = 500;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

// ====== HELPER FUNCTIONS ======

const getTahunAjaranAktif = async () => {
    const [rows] = await db.execute(
        `SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, status_pts, status_pas, tahun_ajaran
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

        const aspekDenganKategori = new Set(kategoriRows.map(r => r.id_aspek_kokurikuler));
        const aspekYangDicek = jenisPenilaian === 'PTS' 
            ? aspekRows.filter(a => a.id_aspek_kokurikuler === ASPEK_ID.MUTABAAH) 
            : aspekRows;

        const aspekTanpaKategori = [];
        const aspekDenganCelah = [];

        aspekYangDicek.forEach(aspek => {
            if (!aspekDenganKategori.has(aspek.id_aspek_kokurikuler)) {
                aspekTanpaKategori.push({ id: aspek.id_aspek_kokurikuler, nama: aspek.nama });
            } else {
                const kategoriAspek = kategoriRows.filter(k => k.id_aspek_kokurikuler === aspek.id_aspek_kokurikuler);
                const celah = cekCelahRentang(kategoriAspek);
                if (celah.length > 0) aspekDenganCelah.push({ id: aspek.id_aspek_kokurikuler, nama: aspek.nama, celah: celah });
            }
        });

        return {
            exists: aspekTanpaKategori.length === 0 && aspekDenganCelah.length === 0,
            aspekTanpaKategori,
            aspekDenganCelah
        };
    } catch (err) {
        return { exists: false, aspekTanpaKategori: [{ id: 0, nama: 'Error checking' }], aspekDenganCelah: [] };
    }
};

const cekCelahRentang = (kategoriArray) => {
    const celah = [];
    if (kategoriArray.length === 0) return ['0-100'];
    const sorted = [...kategoriArray].sort((a, b) => parseFloat(a.rentang_min) - parseFloat(b.rentang_min));
    const firstMin = parseFloat(sorted[0].rentang_min);
    if (firstMin > 0) celah.push(`0-${Math.floor(firstMin - 1)}`);
    for (let i = 0; i < sorted.length - 1; i++) {
        const currentMax = parseFloat(sorted[i].rentang_max);
        const nextMin = parseFloat(sorted[i + 1].rentang_min);
        if (currentMax + 1 < nextMin) celah.push(`${Math.floor(currentMax + 1)}-${Math.floor(nextMin - 1)}`);
    }
    const lastMax = parseFloat(sorted[sorted.length - 1].rentang_max);
    if (lastMax < 100) celah.push(`${Math.floor(lastMax + 1)}-100`);
    return celah;
};

const calculateSimilarity = (str1, str2) => {
    if (!str1 || !str2) return 0;
    if (str1 === str2) return 1;
    const len1 = str1.length;
    const len2 = str2.length;
    const matrix = [];
    for (let i = 0; i <= len1; i++) matrix[i] = [i];
    for (let j = 0; j <= len2; j++) matrix[0][j] = j;
    for (let i = 1; i <= len1; i++) {
        for (let j = 1; j <= len2; j++) {
            const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
            matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
        }
    }
    const maxLen = Math.max(len1, len2);
    return 1 - (matrix[len1][len2] / maxLen);
};

// ====== ENDPOINTS ======

/**
 * GET /kokurikuler/import-template
 * Download template Excel untuk import nilai kokurikuler.
 */
exports.downloadTemplateKokurikuler = async (req, res) => {
    try {
        const userId = req.user.id;
        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });

        const semesterId = taAktif.id_tahun_ajaran;
        const indukId = taAktif.id_tahun_ajaran_induk;
        const semester = taAktif.semester;
        const tahunAjaran = taAktif.tahun_ajaran || `${taAktif.id_tahun_ajaran}`;
        const jenisPenilaian = getJenisPenilaian(taAktif.status_pts, taAktif.status_pas);

        if (!jenisPenilaian) return res.status(403).json({ success: false, message: 'Periode penilaian belum aktif' });

        const kelasId = await getKelasIdByGuru(userId, semesterId);
        if (!kelasId) return res.status(400).json({ success: false, message: 'Kelas tidak ditemukan' });

        const kategoriCheck = await cekKategoriGradeKokurikuler(kelasId, semesterId, semester, jenisPenilaian);
        if (!kategoriCheck.exists) {
            return res.status(400).json({
                success: false,
                message: `Kategori Penilaian Belum Lengkap\n\n` +
                         `Aspek bermasalah:\n` +
                         `${kategoriCheck.aspekTanpaKategori.map(n => `- ${n.nama} (Belum ada kategori)`).join('\n')}` +
                         `${kategoriCheck.aspekDenganCelah.map(n => `- ${n.nama} (Ada celah: ${n.celah.join(', ')})`).join('\n')}\n\n` +
                         `Silakan lengkapi konfigurasi di menu "Atur Penilaian" sebelum mendownload template.`,
                code: ERROR_MESSAGES.KATEGORI_BELUM_DIATUR
            });
        }

        const [kelasInfo] = await db.execute('SELECT nama_kelas FROM kelas WHERE id_kelas = ?', [kelasId]);
        const kelasNama = kelasInfo[0]?.nama_kelas || 'Kelas';

        // ✅ FIX: Ambil siswa dengan filter tahun ajaran induk
        const [siswaRows] = await db.execute(
            `SELECT s.id_siswa, s.nis, s.nisn, s.nama_lengkap
             FROM siswa s INNER JOIN siswa_kelas sk ON s.id_siswa = sk.siswa_id
             WHERE sk.kelas_id = ? AND sk.id_tahun_ajaran_induk = ? AND s.status = 'aktif'
             ORDER BY s.nama_lengkap ASC`,
            [kelasId, indukId]
        );

        // ✅ FIX: Query nilai dengan filter tahun ajaran induk via JOIN siswa_kelas
        const [nilaiRows] = await db.execute(
            `SELECT nk.id_siswa, nk.id_aspek_kokurikuler, nk.nilai 
             FROM nilai_kokurikuler nk
             INNER JOIN siswa_kelas sk ON nk.id_siswa = sk.siswa_id AND sk.kelas_id = ?
             WHERE nk.id_kelas = ? AND nk.id_tahun_ajaran = ? AND nk.semester = ? AND nk.jenis_penilaian = ?
             AND sk.id_tahun_ajaran_induk = ?`,
            [kelasId, kelasId, semesterId, semester, jenisPenilaian, indukId]
        );

        const nilaiMap = {};
        nilaiRows.forEach(row => {
            if (!nilaiMap[row.id_siswa]) nilaiMap[row.id_siswa] = {};
            nilaiMap[row.id_siswa][row.id_aspek_kokurikuler] = row.nilai;
        });

        const { generateTemplateBuffer, filterAspekPerPeriode } = require('./excelTemplate');
        const { aspek: aspekUntukTemplate } = filterAspekPerPeriode(DAFTAR_ASPEK, taAktif.status_pts, taAktif.status_pas);

        if (aspekUntukTemplate.length === 0) {
            return res.status(400).json({ success: false, message: 'Tidak ada aspek yang bisa diimport untuk periode ini.' });
        }

        const { buffer, fileName } = await generateTemplateBuffer({
            namaKelas: kelasNama,
            semester,
            tahunAjaran,
            siswaRows,
            aspekUntukTemplate,
            existingNilaiMap: nilaiMap,
            jenisPenilaian
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.send(buffer);
    } catch (err) {
        console.error('Error downloadTemplateKokurikuler:', err);
        res.status(500).json({ success: false, message: 'Gagal membuat template' });
    }
};

/**
 * POST /kokurikuler/import
 * Import nilai kokurikuler dari file Excel.
 * ✅ UPDATE: Return structured errors untuk CSV error report
 */
exports.importNilaiKokurikuler = async (req, res) => {
    const connection = await db.getConnection();
    try {
        if (!req.file) return res.status(400).json({ success: false, message: 'File Excel wajib diupload' });

        // ✅ FIX: Validasi ukuran file
        if (req.file.size > MAX_FILE_SIZE) {
            return res.status(400).json({
                success: false,
                message: `Ukuran file terlalu besar. Maksimal ${(MAX_FILE_SIZE / 1024 / 1024).toFixed(0)}MB. File Anda: ${(req.file.size / 1024 / 1024).toFixed(2)}MB.`,
                code: ERROR_MESSAGES.FILE_SIZE_EXCEEDED
            });
        }

        const userId = req.user.id;
        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });

        const semesterId = taAktif.id_tahun_ajaran;
        const indukId = taAktif.id_tahun_ajaran_induk;
        const semester = taAktif.semester;
        const jenisPenilaian = getJenisPenilaian(taAktif.status_pts, taAktif.status_pas);

        if (!jenisPenilaian) return res.status(403).json({ success: false, message: 'Periode penilaian belum aktif' });

        const kelasId = await getKelasIdByGuru(userId, semesterId);
        if (!kelasId) return res.status(400).json({ success: false, message: 'Kelas tidak ditemukan' });

        const kategoriCheck = await cekKategoriGradeKokurikuler(kelasId, semesterId, semester, jenisPenilaian);
        if (!kategoriCheck.exists) {
            return res.status(400).json({
                success: false,
                message: `Kategori Penilaian Belum Diatur\n\nAspek bermasalah:\n${kategoriCheck.aspekTanpaKategori.map(n => `- ${n.nama}`).join('\n')}\n\nSilakan atur di menu "Atur Penilaian" terlebih dahulu.`,
                code: ERROR_MESSAGES.KATEGORI_BELUM_DIATUR
            });
        }

        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(req.file.buffer);
        const worksheet = workbook.worksheets[0];
        if (!worksheet) return res.status(400).json({ success: false, message: 'File Excel tidak valid atau sheet kosong.' });

        const data = [];
        const maxRow = worksheet.rowCount;
        const maxCol = worksheet.columnCount > 0 ? worksheet.columnCount : 10;
        
        for (let r = 1; r <= maxRow; r++) {
            const row = worksheet.getRow(r);
            const rowData = [];
            for (let c = 1; c <= maxCol; c++) {
                const cell = row.getCell(c);
                let val = cell.value;
                if (val && typeof val === 'object' && val.result !== undefined) val = val.result;
                if (val && typeof val === 'object' && val.richText) val = val.richText.map(rt => rt.text).join('');
                rowData.push(val === null || val === undefined ? '' : val);
            }
            data.push(rowData);
        }

        if (data.length < 2) return res.status(400).json({ success: false, message: 'File Excel tidak valid. Minimal harus ada header dan 1 baris data.' });

        // ✅ FIX: Validasi jumlah baris
        if (data.length > MAX_EXCEL_ROWS + 1) {
            return res.status(400).json({
                success: false,
                message: `File Excel terlalu besar. Maksimal ${MAX_EXCEL_ROWS} baris data.\n\nFile Anda memiliki ${data.length - 1} baris.\n\nSolusi: Bagi file menjadi beberapa bagian dan import secara bertahap.`,
                code: ERROR_MESSAGES.FILE_TOO_LARGE
            });
        }

        let headerRowIndex = -1;
        for (let i = 0; i < Math.min(10, data.length); i++) {
            const row = data[i].map(c => String(c).trim().toLowerCase());
            if (row.includes('nis') && row.some(c => c.includes('nama'))) {
                headerRowIndex = i;
                break;
            }
        }
        if (headerRowIndex === -1) return res.status(400).json({ success: false, message: 'Header tidak ditemukan. Pastikan ada kolom "NIS" dan "Nama Siswa".' });

        const headers = data[headerRowIndex].map(h => String(h).trim());
        const dataStartIndex = headerRowIndex + 1;
        const findColIndex = (name) => headers.findIndex(h => h.toLowerCase() === name.toLowerCase());
        
        const idxNIS = findColIndex('NIS');
        const idxNama = findColIndex('Nama Siswa');

        const aspekKolomMap = DAFTAR_ASPEK.map(asp => ({ ...asp, idx: findColIndex(asp.nama) }));
        const aspekBolehImport = aspekKolomMap.filter(asp => {
            if (asp.idx < 0) return false;
            return jenisPenilaian === 'PTS' ? asp.id === ASPEK_ID.MUTABAAH : true;
        });
        const aspekDilarangImport = aspekKolomMap.filter(asp => asp.idx >= 0 && !aspekBolehImport.find(a => a.id === asp.id));

        if (aspekBolehImport.length === 0) return res.status(400).json({ success: false, message: `Tidak ada kolom aspek yang valid untuk periode ${jenisPenilaian}.` });

        let adaBarisDataValid = false;
        for (let i = dataStartIndex; i < data.length; i++) {
            if (data[i] && data[i].length > 0 && data[i].some(cell => String(cell).trim() !== '')) { adaBarisDataValid = true; break; }
        }
        if (!adaBarisDataValid) return res.status(400).json({ success: false, message: 'File Excel kosong - tidak ada data sama sekali.' });

        // ✅ FIX: Query siswa dengan filter tahun ajaran induk
        const [siswaRows] = await db.execute(
            `SELECT s.id_siswa, s.nis, s.nisn, s.nama_lengkap, s.status
             FROM siswa s INNER JOIN siswa_kelas sk ON s.id_siswa = sk.siswa_id
             WHERE sk.kelas_id = ? AND sk.id_tahun_ajaran_induk = ? AND s.status = 'aktif'`,
            [kelasId, indukId]
        );
        const siswaMapByNIS = {};
        siswaRows.forEach(s => { if (s.nis) siswaMapByNIS[String(s.nis).trim()] = s; });

        const [gradeConfigRows] = await db.execute(
            `SELECT id_aspek_kokurikuler, rentang_min, rentang_max, grade, deskripsi
             FROM kategori_grade_kokurikuler
             WHERE kelas_id = ? AND tahun_ajaran_id = ? AND semester = ? AND jenis_penilaian = ?`,
            [kelasId, semesterId, semester, jenisPenilaian]
        );

        const findGradeByNilai = (aspekId, nilai) => {
            if (nilai === null || nilai === undefined) return { grade: null, deskripsi: null };
            const config = gradeConfigRows.find(c => c.id_aspek_kokurikuler === aspekId && nilai >= parseFloat(c.rentang_min) && nilai <= parseFloat(c.rentang_max));
            return config ? { grade: config.grade, deskripsi: config.deskripsi } : { grade: null, deskripsi: null };
        };

        await connection.beginTransaction();
        
        const errors = [];
        const warnings = [];
        let successCount = 0;
        let skippedCount = 0;
        let totalNilaiDisimpan = 0;
        const nisDiproses = new Set();
        const nisDuplikat = [];
        let kolomDiabaikanCount = 0;
        const kolomDiabaikanSet = new Set();

        for (let i = dataStartIndex; i < data.length; i++) {
            const row = data[i];
            if (!row || row.length === 0) continue;

            const nis = String(row[idxNIS] || '').trim();
            const namaSiswa = String(row[idxNama] || '').trim();

            if (!nis) {
                if (namaSiswa) warnings.push({ row: i + 1, nis: '-', nama: namaSiswa, aspek: '-', nilai: null, alasan: 'NIS kosong' });
                skippedCount++; continue;
            }
            if (nisDiproses.has(nis)) {
                nisDuplikat.push({ row: i + 1, nis, nama: namaSiswa });
                warnings.push({ row: i + 1, nis, nama: namaSiswa, aspek: '-', nilai: null, alasan: 'NIS duplikat di file Excel' });
                skippedCount++; continue;
            }
            nisDiproses.add(nis);

            const siswa = siswaMapByNIS[nis];
            if (!siswa) {
                errors.push({ 
                    row: i + 1, nis, nama: namaSiswa, aspek: '-', nilai: null,
                    alasan: 'NIS tidak ditemukan di kelas ini' 
                });
                skippedCount++; continue;
            }

            // Cek Nama (Levenshtein)
            if (idxNama >= 0) {
                const namaExcel = String(row[idxNama] || '').trim().toLowerCase();
                const namaDB = String(siswa.nama_lengkap || '').trim().toLowerCase();
                if (namaExcel && namaDB && namaExcel !== namaDB) {
                    const similarity = calculateSimilarity(namaExcel, namaDB);
                    if (similarity < 0.7) {
                        errors.push({ 
                            row: i + 1, nis, nama: namaSiswa, aspek: '-', nilai: null,
                            alasan: `Nama tidak cocok (Excel: "${namaSiswa}", DB: "${siswa.nama_lengkap}")` 
                        });
                        skippedCount++; continue;
                    } else {
                        warnings.push({ row: i + 1, nis, nama: namaSiswa, aspek: '-', nilai: null, alasan: 'Nama sedikit berbeda (typo), data tetap diimport' });
                    }
                }
            }

            // Cek kolom yang diabaikan
            if (jenisPenilaian === 'PTS' && aspekDilarangImport.length > 0) {
                for (const aspek of aspekDilarangImport) {
                    const nilaiStr = String(row[aspek.idx] || '').trim();
                    if (nilaiStr && nilaiStr !== 'Terkunci' && nilaiStr !== '-' && nilaiStr !== '') {
                        kolomDiabaikanCount++;
                        kolomDiabaikanSet.add(aspek.nama);
                    }
                }
            }

            const nilaiAspek = {};
            let rowSavedCount = 0;

            for (const aspek of aspekBolehImport) {
                const nilaiStr = String(row[aspek.idx] || '').trim();
                if (nilaiStr === '' || nilaiStr === '-' || nilaiStr === 'Terkunci') continue;

                const nilai = parseFloat(nilaiStr);
                if (isNaN(nilai)) { 
                    errors.push({ 
                        row: i + 1, nis, nama: namaSiswa, aspek: aspek.nama, nilai: nilaiStr,
                        alasan: `"${nilaiStr}" bukan angka valid` 
                    }); 
                    continue; 
                }
                if (!Number.isInteger(nilai)) { 
                    errors.push({ 
                        row: i + 1, nis, nama: namaSiswa, aspek: aspek.nama, nilai: nilai,
                        alasan: 'Nilai harus bilangan bulat' 
                    }); 
                    continue; 
                }
                if (nilai < 0 || nilai > 100) { 
                    errors.push({ 
                        row: i + 1, nis, nama: namaSiswa, aspek: aspek.nama, nilai: nilai,
                        alasan: `Nilai ${nilai} di luar rentang 0-100` 
                    }); 
                    continue; 
                }

                const { grade, deskripsi } = findGradeByNilai(aspek.id, nilai);
                if (!grade || !deskripsi) {
                    errors.push({ 
                        row: i + 1, nis, nama: namaSiswa, aspek: aspek.nama, nilai: nilai,
                        alasan: `Nilai ${nilai} tidak masuk rentang kategori grade yang diatur` 
                    });
                    continue;
                }

                nilaiAspek[aspek.id] = { nilai, grade, deskripsi };
                rowSavedCount++;
                totalNilaiDisimpan++;
            }

            if (rowSavedCount > 0) {
                for (const [aspekId, dataAspek] of Object.entries(nilaiAspek)) {
                    const aspekIdNum = parseInt(aspekId);
                    // ✅ FIX: Tambah parameter indukId (parameter ke-7)
                    const existing = await kokurikulerModel.checkExistingNilai(
                        siswa.id_siswa, aspekIdNum, kelasId, semesterId, semester, jenisPenilaian, indukId
                    );
                    if (existing) {
                        await kokurikulerModel.updateNilai(
                            existing.id_nilai_kokurikuler, dataAspek.nilai, dataAspek.grade, dataAspek.deskripsi, null
                        );
                    } else {
                        await kokurikulerModel.insertNilai(
                            siswa.id_siswa, aspekIdNum, kelasId, semesterId, semester, jenisPenilaian,
                            dataAspek.nilai, dataAspek.grade, dataAspek.deskripsi, null
                        );
                    }
                }
                successCount++;
            } else {
                skippedCount++;
            }
        }

        await connection.commit();

        let message = successCount > 0 
            ? `Import berhasil! ${successCount} siswa berhasil diimport dengan ${totalNilaiDisimpan} nilai disimpan.` 
            : 'Tidak ada data yang berhasil diimport.';
        
        if (jenisPenilaian === 'PTS' && kolomDiabaikanCount > 0) {
            const namaKolom = Array.from(kolomDiabaikanSet).join(', ');
            warnings.unshift({ row: 0, message: `PERHATIAN: Kolom [${namaKolom}] DIABAIKAN karena periode PTS sedang aktif. Hanya kolom Mutaba'ah yang diimport.` });
            message += `\n\nINFO: Kolom [${namaKolom}] tidak diimport karena hanya Mutaba'ah yang aktif saat PTS.`;
        }

        if (errors.length > 0) message += `\n\nAda ${errors.length} error yang perlu diperbaiki.`;
        if (nisDuplikat.length > 0) message += `\n\nPERHATIAN: ${nisDuplikat.length} NIS duplikat ditemukan dan diabaikan.`;

        res.json({
            success: errors.length === 0,
            message: message,
            data: {
                total_baris: data.length - dataStartIndex,
                berhasil: successCount,
                gagal: errors.length,
                dilewati: skippedCount,
                total_nilai_disimpan: totalNilaiDisimpan,
                errors: errors.length > 0 ? errors.slice(0, 50) : null,
                warnings: warnings.length > 0 ? warnings.slice(0, 10) : null,
                periode_aktif: jenisPenilaian,
                aspek_diimport: aspekBolehImport.map(a => a.nama),
                aspek_diabaikan: jenisPenilaian === 'PTS' ? aspekDilarangImport.map(a => a.nama) : [],
                kolom_diabaikan_count: kolomDiabaikanCount,
                nis_duplikat_count: nisDuplikat.length
            }
        });
    } catch (err) {
        await connection.rollback();
        console.error('Error importNilaiKokurikuler:', err);
        res.status(500).json({ success: false, message: 'Gagal mengimport nilai' });
    } finally {
        connection.release();
    }
};