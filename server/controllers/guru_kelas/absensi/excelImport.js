/**
 * Nama File: excelImport.js
 * Fungsi: Controller untuk import absensi dari Excel.
 *         Menangani parsing, validasi, dan simpan massal.
 *         Return structured errors untuk memudahkan generate CSV di frontend.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 * Update: 20 Des 2026 - Errors return structured data (row, nis, nama, sakit, izin, alpha, alasan)
 */

const ExcelJS = require('exceljs');
const absensiModel = require('../../../models/guru_kelas/absensiModel');
const db = require('../../../config/db');

// ====== KONSTANTA ======
const MAX_ABSEN = 90;
const MAX_EXCEL_ROWS = 500;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const SIMILARITY_THRESHOLD = 0.7;

// ====== HELPER FUNCTIONS ======

/**
 * Hitung kesamaan string menggunakan Levenshtein Distance.
 */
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
            matrix[i][j] = Math.min(
                matrix[i - 1][j] + 1,
                matrix[i][j - 1] + 1,
                matrix[i - 1][j - 1] + cost
            );
        }
    }

    const maxLen = Math.max(len1, len2);
    return 1 - matrix[len1][len2] / maxLen;
};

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
 * POST /absensi/import
 * Import data absensi dari file Excel.
 */
exports.importAbsensiExcel = async (req, res) => {
    const connection = await db.getConnection();

    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'File Excel wajib diupload' });
        }

        if (req.file.size > MAX_FILE_SIZE) {
            return res.status(400).json({
                success: false,
                message: `Ukuran file maksimal 10MB. File Anda: ${(req.file.size / 1024 / 1024).toFixed(2)}MB`
            });
        }

        const userId = req.user.id;
        const { jenis } = req.query;

        if (!jenis || !['PTS', 'PAS'].includes(jenis.toUpperCase())) {
            return res.status(400).json({ success: false, message: 'Parameter jenis (PTS/PAS) wajib diisi' });
        }

        const jenisPenilaian = jenis.toUpperCase();

        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) {
            return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        }

        const semesterId = taAktif.id_tahun_ajaran;
        const indukId = taAktif.id_tahun_ajaran_induk;

        const kelasId = await getKelasIdByGuru(userId, semesterId);
        if (!kelasId) {
            return res.status(403).json({ success: false, message: 'Anda tidak memiliki kelas aktif' });
        }

        // Parse Excel
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(req.file.buffer);
        const worksheet = workbook.worksheets[0];

        if (!worksheet) {
            return res.status(400).json({ success: false, message: 'File Excel tidak valid atau sheet kosong.' });
        }

        // Konversi ke array 2D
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

        if (data.length < 2) {
            return res.status(400).json({ success: false, message: 'File Excel tidak valid. Minimal harus ada header dan 1 baris data.' });
        }

        if (data.length > MAX_EXCEL_ROWS + 1) {
            return res.status(400).json({
                success: false,
                message: `File Excel terlalu besar. Maksimal ${MAX_EXCEL_ROWS} baris data.\n\nFile Anda memiliki ${data.length - 1} baris.\n\nSolusi: Bagi file menjadi beberapa bagian dan import secara bertahap.`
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

        if (headerRowIndex === -1) {
            return res.status(400).json({ success: false, message: 'Header tidak ditemukan. Pastikan ada kolom "NIS" dan "Nama Siswa".' });
        }

        const headers = data[headerRowIndex].map(h => String(h).trim());
        const dataStartIndex = headerRowIndex + 1;

        const requiredColumns = ['NIS', 'Nama Siswa', 'Sakit', 'Izin', 'Alpha'];
        const missingColumns = requiredColumns.filter(col => !headers.some(h => h.toLowerCase() === col.toLowerCase()));

        if (missingColumns.length > 0) {
            return res.status(400).json({ success: false, message: `Kolom wajib tidak ditemukan: ${missingColumns.join(', ')}` });
        }

        const findColIndex = name => headers.findIndex(h => h.toLowerCase() === name.toLowerCase());
        const idxNIS = findColIndex('NIS');
        const idxNISN = findColIndex('NISN');
        const idxNama = findColIndex('Nama Siswa');
        const idxSakit = findColIndex('Sakit');
        const idxIzin = findColIndex('Izin');
        const idxAlpha = findColIndex('Alpha');

        // Cek apakah ada data siswa
        let adaDataSiswa = false;
        for (let i = dataStartIndex; i < data.length; i++) {
            const row = data[i];
            if (row && row.length > 0 && (String(row[idxNIS] || '').trim() || String(row[idxNama] || '').trim())) {
                adaDataSiswa = true;
                break;
            }
        }

        if (!adaDataSiswa) {
            return res.status(400).json({
                success: false,
                message: 'File Excel tidak valid - tidak ada data siswa.',
                data: { 
                    total_baris: 0, 
                    berhasil: 0, 
                    gagal: 0, 
                    dilewati: 0, 
                    total_records_saved: 0, 
                    errors: null, 
                    warnings: [{ row: 0, message: 'File Excel tidak berisi data siswa.' }], 
                    periode: jenisPenilaian 
                }
            });
        }

        // Ambil data siswa dari database
        const [siswaRows] = await db.execute(
            `SELECT s.id_siswa, s.nis, s.nisn, s.nama_lengkap, s.status 
             FROM siswa s 
             INNER JOIN siswa_kelas sk ON s.id_siswa = sk.siswa_id 
             WHERE sk.kelas_id = ? AND sk.id_tahun_ajaran_induk = ? AND s.status = 'aktif'`,
            [kelasId, indukId]
        );

        const siswaMapByNIS = {};
        siswaRows.forEach(s => { 
            if (s.nis) siswaMapByNIS[String(s.nis).trim()] = s; 
        });

        // Ambil data absensi existing untuk validasi PAS >= PTS
        const [existingAbsensiRows] = await db.execute(
            `SELECT siswa_id, MAX(sakit_pts) as sakit_pts, MAX(izin_pts) as izin_pts, MAX(alpha_pts) as alpha_pts 
             FROM absensi 
             WHERE kelas_id = ? AND id_tahun_ajaran = ? 
             GROUP BY siswa_id`,
            [kelasId, semesterId]
        );

        const existingAbsensiMap = {};
        existingAbsensiRows.forEach(row => {
            existingAbsensiMap[row.siswa_id] = {
                sakit_pts: row.sakit_pts || 0,
                izin_pts: row.izin_pts || 0,
                alpha_pts: row.alpha_pts || 0
            };
        });

        // Mulai transaction
        await connection.beginTransaction();

        // ✅ FIX: errors sekarang structured data
        const errors = [];
        const warnings = [];
        let successCount = 0;
        let skippedCount = 0;
        let totalRecordsSaved = 0;

        const nisDiproses = new Set();
        const nisDuplikat = [];
        const nisnDiproses = new Set();
        const nisnDuplikat = [];

        // Proses setiap baris
        for (let i = dataStartIndex; i < data.length; i++) {
            const row = data[i];
            if (!row || row.length === 0) continue;

            const nis = String(row[idxNIS] || '').trim();
            const namaSiswa = String(row[idxNama] || '').trim();

            // Parse nilai absensi di awal (untuk dimasukkan ke structured error)
            const sakit = parseInt(String(row[idxSakit] || '0').trim()) || 0;
            const izin = parseInt(String(row[idxIzin] || '0').trim()) || 0;
            const alpha = parseInt(String(row[idxAlpha] || '0').trim()) || 0;

            // Validasi NIS
            if (!nis) {
                if (namaSiswa) {
                    warnings.push({ row: i + 1, nis: '-', nama: namaSiswa, sakit, izin, alpha, alasan: 'NIS kosong' });
                }
                skippedCount++;
                continue;
            }

            if (nisDiproses.has(nis)) {
                nisDuplikat.push({ row: i + 1, nis, nama: namaSiswa });
                warnings.push({ row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha, alasan: 'NIS duplikat di file Excel' });
                skippedCount++;
                continue;
            }
            nisDiproses.add(nis);

            // Validasi NISN
            if (idxNISN >= 0) {
                const nisnExcel = String(row[idxNISN] || '').trim();
                if (nisnExcel) {
                    if (nisnDiproses.has(nisnExcel)) {
                        nisnDuplikat.push({ row: i + 1, nisn: nisnExcel, nama: namaSiswa });
                        warnings.push({ row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha, alasan: `NISN "${nisnExcel}" duplikat di file Excel` });
                        skippedCount++;
                        continue;
                    }
                    nisnDiproses.add(nisnExcel);
                }
            }

            // Cari siswa di database
            const siswa = siswaMapByNIS[nis];
            if (!siswa) {
                errors.push({ 
                    row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha,
                    alasan: 'NIS tidak ditemukan di kelas ini' 
                });
                skippedCount++;
                continue;
            }

            const siswaId = siswa.id_siswa;

            // Validasi NISN cocok
            if (idxNISN >= 0) {
                const nisnExcel = String(row[idxNISN] || '').trim();
                const nisnDB = String(siswa.nisn || '').trim();
                if (nisnExcel && nisnDB && nisnExcel !== nisnDB) {
                    errors.push({ 
                        row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha,
                        alasan: `NISN tidak cocok (Excel: "${nisnExcel}", DB: "${nisnDB}")` 
                    });
                    skippedCount++;
                    continue;
                }
            }

            // Validasi Nama (Levenshtein)
            if (idxNama >= 0) {
                const namaExcel = String(row[idxNama] || '').trim().toLowerCase();
                const namaDB = String(siswa.nama_lengkap || '').trim().toLowerCase();
                if (namaExcel && namaDB && namaExcel !== namaDB) {
                    const similarity = calculateSimilarity(namaExcel, namaDB);
                    if (similarity < SIMILARITY_THRESHOLD) {
                        errors.push({ 
                            row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha,
                            alasan: `Nama tidak cocok (Excel: "${namaSiswa}", DB: "${siswa.nama_lengkap}")` 
                        });
                        skippedCount++;
                        continue;
                    } else {
                        warnings.push({ row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha, alasan: 'Nama sedikit berbeda (typo), data tetap diimport' });
                    }
                }
            }

            // Validasi nilai
            if (sakit < 0 || izin < 0 || alpha < 0) {
                errors.push({ 
                    row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha,
                    alasan: 'Nilai absensi tidak boleh negatif' 
                });
                skippedCount++;
                continue;
            }

            if (sakit > MAX_ABSEN || izin > MAX_ABSEN || alpha > MAX_ABSEN) {
                errors.push({ 
                    row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha,
                    alasan: `Nilai absensi tidak boleh lebih dari ${MAX_ABSEN} hari` 
                });
                skippedCount++;
                continue;
            }

            const totalHari = sakit + izin + alpha;
            if (totalHari > MAX_ABSEN) {
                errors.push({ 
                    row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha,
                    alasan: `Total absensi (${totalHari} hari) tidak boleh lebih dari ${MAX_ABSEN} hari` 
                });
                skippedCount++;
                continue;
            }

            // Validasi PAS >= PTS
            if (jenisPenilaian === 'PAS') {
                const existingData = existingAbsensiMap[siswaId];
                if (existingData) {
                    if (sakit < existingData.sakit_pts) {
                        errors.push({ 
                            row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha,
                            alasan: `Total sakit (${sakit}) tidak boleh kurang dari data PTS (${existingData.sakit_pts})` 
                        });
                        skippedCount++;
                        continue;
                    }
                    if (izin < existingData.izin_pts) {
                        errors.push({ 
                            row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha,
                            alasan: `Total izin (${izin}) tidak boleh kurang dari data PTS (${existingData.izin_pts})` 
                        });
                        skippedCount++;
                        continue;
                    }
                    if (alpha < existingData.alpha_pts) {
                        errors.push({ 
                            row: i + 1, nis, nama: namaSiswa, sakit, izin, alpha,
                            alasan: `Total alpha (${alpha}) tidak boleh kurang dari data PTS (${existingData.alpha_pts})` 
                        });
                        skippedCount++;
                        continue;
                    }
                }
            }

            // Simpan ke database
            if (jenisPenilaian === 'PTS') {
                await connection.execute(
                    `INSERT INTO absensi (siswa_id, kelas_id, id_tahun_ajaran, sakit_pts, izin_pts, alpha_pts, sakit_total, izin_total, alpha_total)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE
                     sakit_pts = VALUES(sakit_pts), izin_pts = VALUES(izin_pts), alpha_pts = VALUES(alpha_pts),
                     sakit_total = GREATEST(COALESCE(sakit_total, 0), VALUES(sakit_pts)),
                     izin_total = GREATEST(COALESCE(izin_total, 0), VALUES(izin_pts)),
                     alpha_total = GREATEST(COALESCE(alpha_total, 0), VALUES(alpha_pts)),
                     updated_at = NOW()`,
                    [siswaId, kelasId, semesterId, sakit, izin, alpha, sakit, izin, alpha]
                );
            } else {
                const existingData = existingAbsensiMap[siswaId];
                const ptsSakit = existingData?.sakit_pts || 0;
                const ptsIzin = existingData?.izin_pts || 0;
                const ptsAlpha = existingData?.alpha_pts || 0;

                await connection.execute(
                    `INSERT INTO absensi (siswa_id, kelas_id, id_tahun_ajaran, sakit_pts, izin_pts, alpha_pts, sakit_total, izin_total, alpha_total)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE
                     sakit_total = VALUES(sakit_total), izin_total = VALUES(izin_total), alpha_total = VALUES(alpha_total),
                     updated_at = NOW()`,
                    [siswaId, kelasId, semesterId, ptsSakit, ptsIzin, ptsAlpha, sakit, izin, alpha]
                );
            }

            successCount++;
            totalRecordsSaved++;
        }

        await connection.commit();

        console.log(`[AUDIT] User ${userId} import absensi massal periode ${jenisPenilaian}. Berhasil: ${successCount}, Gagal: ${errors.length}`);

        // Build response message
        let message = '';
        let success = true;

        if (errors.length > 0) {
            success = false;
            if (successCount > 0) {
                message = `Import sebagian berhasil: ${successCount} data absensi ${jenisPenilaian} disimpan, tetapi ada ${errors.length} error.`;
            } else {
                message = `Import gagal: ${errors.length} error ditemukan. Tidak ada data yang disimpan.`;
            }
        } else if (successCount > 0) {
            message = `Import berhasil! ${successCount} data absensi ${jenisPenilaian} berhasil disimpan.`;
        } else {
            message = 'Tidak ada data yang berhasil diimport.';
        }

        if (nisDuplikat.length > 0) {
            const duplikatInfo = nisDuplikat.map(d => `Baris ${d.row} (NIS: ${d.nis}, ${d.nama})`).join(', ');
            warnings.unshift({ row: 0, message: `DITEMUKAN ${nisDuplikat.length} NIS DUPLIKAT: ${duplikatInfo}. Hanya data pertama yang diproses, duplikat diabaikan.` });
            message += `\n\nPERHATIAN: ${nisDuplikat.length} NIS duplikat ditemukan dan diabaikan.`;
        }

        if (nisnDuplikat.length > 0) {
            const duplikatInfo = nisnDuplikat.map(d => `Baris ${d.row} (NISN: ${d.nisn}, ${d.nama})`).join(', ');
            warnings.unshift({ row: 0, message: `DITEMUKAN ${nisnDuplikat.length} NISN DUPLIKAT: ${duplikatInfo}. Hanya data pertama yang diproses, duplikat diabaikan.` });
            message += `\n\nPERHATIAN: ${nisnDuplikat.length} NISN duplikat ditemukan dan diabaikan.`;
        }

        message += `\nINFO: Pastikan setiap siswa memiliki NIS dan NISN yang unik di file Excel.`;

        res.json({
            success: success,
            message: message,
            data: {
                total_baris: data.length - dataStartIndex,
                berhasil: successCount,
                gagal: errors.length,
                dilewati: skippedCount,
                total_records_saved: totalRecordsSaved,
                // ✅ STRUCTURED ERRORS (untuk generate CSV di frontend)
                errors: errors.length > 0 ? errors.slice(0, 50) : null,
                warnings: warnings.length > 0 ? warnings.slice(0, 10) : null,
                periode: jenisPenilaian,
                nis_duplikat_count: nisDuplikat.length,
                nis_duplikat_detail: nisDuplikat,
                nisn_duplikat_count: nisnDuplikat.length,
                nisn_duplikat_detail: nisnDuplikat,
                pesan_penting: nisDuplikat.length > 0 || nisnDuplikat.length > 0 
                    ? `${nisDuplikat.length + nisnDuplikat.length} duplikasi ditemukan. Hanya data pertama yang diproses.` 
                    : null
            }
        });
    } catch (err) {
        await connection.rollback();
        console.error('Error importAbsensiExcel:', err);
        res.status(500).json({ success: false, message: 'Gagal mengimport absensi' });
    } finally {
        connection.release();
    }
};