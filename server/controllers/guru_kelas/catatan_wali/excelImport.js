/**
 * Nama File: excelImport.js
 * Fungsi: Import Catatan Wali Kelas dari Excel (massal).
 * Update: 20 Des 2026 - Catatan boleh kosong (opsional), hanya dibatasi max 300 karakter jika diisi
 */

const ExcelJS = require('exceljs');
const catatanWaliModel = require('../../../models/guru_kelas/catatanWaliModel');
const db = require('../../../config/db');

// ====== KONSTANTA ======
const MAX_CHAR_WALI = 300;
const MAX_EXCEL_ROWS = 500;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const SIMILARITY_THRESHOLD = 0.7;

const isNaikTingkatActive = (jenis, semester) => jenis === 'PAS' && semester === 'Genap';

// ====== HELPER ======

const calculateSimilarity = (str1, str2) => {
    if (!str1 || !str2) return 0;
    if (str1 === str2) return 1;
    const len1 = str1.length, len2 = str2.length;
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
    return 1 - matrix[len1][len2] / Math.max(len1, len2);
};

const sanitizeInput = (text) => {
    if (!text) return '';
    return text
        .replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
};

// ====== ENDPOINT ======

exports.importCatatanWaliExcel = async (req, res) => {
    const connection = await db.getConnection();
    try {
        // ====== VALIDASI AWAL ======
        if (!req.file) return res.status(400).json({ success: false, message: 'File Excel wajib diupload' });

        if (req.file.size > MAX_FILE_SIZE) {
            return res.status(400).json({
                success: false,
                message: `Ukuran file maksimal 10MB. File Anda: ${(req.file.size / 1024 / 1024).toFixed(2)}MB`,
            });
        }

        const userId = req.user.id;
        const { jenis, semester } = req.query;
        if (!jenis || !['PTS', 'PAS'].includes(jenis.toUpperCase())) {
            return res.status(400).json({ success: false, message: 'Parameter jenis (PTS/PAS) wajib diisi' });
        }
        if (!semester || !['Ganjil', 'Genap'].includes(semester)) {
            return res.status(400).json({ success: false, message: 'Parameter semester (Ganjil/Genap) wajib diisi' });
        }

        const jenisPenilaian = jenis.toUpperCase();
        const semesterName = semester.charAt(0).toUpperCase() + semester.slice(1).toLowerCase();

        const [taRows] = await db.execute(
            "SELECT id_tahun_ajaran, id_tahun_ajaran_induk, status_pts, status_pas FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1"
        );
        if (taRows.length === 0) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        const semesterId = taRows[0].id_tahun_ajaran;
        const indukId = taRows[0].id_tahun_ajaran_induk;
        const { status_pts, status_pas } = taRows[0];

        if ((jenisPenilaian === 'PTS' && status_pts !== 'aktif') || (jenisPenilaian === 'PAS' && status_pas !== 'aktif')) {
            return res.status(403).json({ success: false, message: `Periode ${jenisPenilaian} sudah dikunci atau belum dibuka.` });
        }

        const kelas = await catatanWaliModel.getKelasByGuru(userId, semesterId);
        if (!kelas) return res.status(403).json({ success: false, message: 'Anda tidak memiliki kelas aktif' });
        const kelasId = kelas.kelas_id;

        // ====== PARSE EXCEL ======
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(req.file.buffer);
        const worksheet = workbook.worksheets[0];
        if (!worksheet) return res.status(400).json({ success: false, message: 'File Excel tidak valid atau sheet kosong.' });

        const data = [];
        for (let r = 1; r <= worksheet.rowCount; r++) {
            const row = worksheet.getRow(r);
            const rowData = [];
            const maxCol = worksheet.columnCount > 0 ? worksheet.columnCount : 10;
            for (let c = 1; c <= maxCol; c++) {
                let val = row.getCell(c).value;
                if (val && typeof val === 'object' && val.result !== undefined) val = val.result;
                if (val && typeof val === 'object' && val.richText) val = val.richText.map(rt => rt.text).join('');
                rowData.push(val === null || val === undefined ? '' : val);
            }
            data.push(rowData);
        }

        if (data.length < 2) return res.status(400).json({ success: false, message: 'File Excel tidak valid. Minimal harus ada header dan 1 baris data.' });

        if (data.length > MAX_EXCEL_ROWS + 1) {
            return res.status(400).json({
                success: false,
                message: `File Excel terlalu besar. Maksimal ${MAX_EXCEL_ROWS} baris data.`,
            });
        }

        // ====== DETEKSI HEADER ======
        let headerRowIndex = -1;
        for (let i = 0; i < Math.min(10, data.length); i++) {
            const row = data[i].map(c => String(c).trim().toLowerCase());
            if (row.includes('nis') && row.some(c => c.includes('nama'))) { headerRowIndex = i; break; }
        }
        if (headerRowIndex === -1) return res.status(400).json({ success: false, message: 'Header tidak ditemukan.' });

        const headers = data[headerRowIndex].map(h => String(h).trim());
        const dataStartIndex = headerRowIndex + 1;
        const findColIndex = name => {
            const exact = headers.findIndex(h => h.toLowerCase() === name.toLowerCase());
            if (exact !== -1) return exact;
            return headers.findIndex(h => h.toLowerCase().includes(name.toLowerCase()));
        };

        const idxNIS = findColIndex('NIS');
        const idxNISN = findColIndex('NISN');
        const idxNama = findColIndex('Nama Siswa');
        const idxCatatan = findColIndex('Catatan Wali Kelas');
        const idxNaikTingkat = findColIndex('Naik Tingkat');

        const requiredColumns = ['NIS', 'Nama Siswa', 'Catatan Wali Kelas'];
        const missingColumns = requiredColumns.filter(col => !headers.some(h => h.toLowerCase() === col.toLowerCase()));
        if (missingColumns.length > 0) return res.status(400).json({ success: false, message: `Kolom wajib tidak ditemukan: ${missingColumns.join(', ')}` });

        // ====== LOAD DATA SISWA ======
        const siswaRows = await catatanWaliModel.getSiswaByKelas(kelasId, indukId);
        const siswaMapByNIS = {};
        siswaRows.forEach(s => { if (s.nis) siswaMapByNIS[String(s.nis).trim()] = s; });

        // ====== PROSES BARIS ======
        await connection.beginTransaction();

        const errors = [];
        const warnings = [];
        let successCount = 0;
        let skippedCount = 0;
        const nisDiproses = new Set();
        const nisDuplikat = [];
        const nisnDiproses = new Set();
        const nisnDuplikat = [];
        let naikTingkatDiabaikanCount = 0;
        const showNaikTingkat = isNaikTingkatActive(jenisPenilaian, semesterName);

        for (let i = dataStartIndex; i < data.length; i++) {
            const row = data[i];
            if (!row || row.length === 0) continue;

            const nis = String(row[idxNIS] || '').trim();
            const namaSiswa = String(row[idxNama] || '').trim();
            const catatanRaw = String(row[idxCatatan] || '').trim();
            const naikTingkatRaw = idxNaikTingkat >= 0 ? String(row[idxNaikTingkat] || '').trim() : '';

            // Validasi NIS kosong
            if (!nis) {
                if (namaSiswa) {
                    warnings.push({ row: i + 1, nis: '-', nama: namaSiswa, alasan: 'NIS kosong' });
                }
                skippedCount++; continue;
            }
            if (nisDiproses.has(nis)) {
                nisDuplikat.push({ row: i + 1, nis, nama: namaSiswa });
                warnings.push({ row: i + 1, nis, nama: namaSiswa, alasan: 'NIS duplikat di file Excel' });
                skippedCount++; continue;
            }
            nisDiproses.add(nis);

            // Validasi NISN duplikat
            if (idxNISN >= 0) {
                const nisnExcel = String(row[idxNISN] || '').trim();
                if (nisnExcel) {
                    if (nisnDiproses.has(nisnExcel)) {
                        nisnDuplikat.push({ row: i + 1, nisn: nisnExcel, nama: namaSiswa });
                        warnings.push({ row: i + 1, nis, nama: namaSiswa, alasan: `NISN "${nisnExcel}" duplikat di file Excel` });
                        skippedCount++; continue;
                    }
                    nisnDiproses.add(nisnExcel);
                }
            }

            // Validasi siswa ada di DB
            const siswa = siswaMapByNIS[nis];
            if (!siswa) {
                errors.push({
                    row: i + 1, nis, nama: namaSiswa, catatan: catatanRaw,
                    alasan: 'NIS tidak ditemukan di kelas ini'
                });
                skippedCount++; continue;
            }
            const siswaId = siswa.id_siswa;

            // Validasi NISN cocok
            if (idxNISN >= 0) {
                const nisnExcel = String(row[idxNISN] || '').trim();
                const nisnDB = String(siswa.nisn || '').trim();
                if (nisnExcel && nisnDB && nisnExcel !== nisnDB) {
                    errors.push({
                        row: i + 1, nis, nama: namaSiswa, catatan: catatanRaw,
                        alasan: `NISN tidak cocok (Excel: "${nisnExcel}", DB: "${nisnDB}")`
                    });
                    skippedCount++; continue;
                }
            }

            // Validasi Nama (Levenshtein)
            if (idxNama >= 0) {
                const namaExcel = String(row[idxNama] || '').trim().toLowerCase();
                const namaDB = String(siswa.nama_lengkap || '').trim().toLowerCase();
                if (namaExcel && namaDB && namaExcel !== namaDB) {
                    const sim = calculateSimilarity(namaExcel, namaDB);
                    if (sim < SIMILARITY_THRESHOLD) {
                        errors.push({
                            row: i + 1, nis, nama: namaSiswa, catatan: catatanRaw,
                            alasan: `Nama tidak cocok (Excel: "${namaSiswa}", DB: "${siswa.nama_lengkap}")`
                        });
                        skippedCount++; continue;
                    } else {
                        warnings.push({ row: i + 1, nis, nama: namaSiswa, alasan: 'Nama sedikit berbeda (typo), data tetap diimport' });
                    }
                }
            }

            // ✅ VALIDASI CATATAN (DIPERBARUI: BOLEH KOSONG)
            // ❌ SEBELUM: Tolak jika kosong atau < 20 karakter
            // if (!catatanRaw || catatanRaw === '-') {
            //     errors.push({ row: i + 1, nis, nama: namaSiswa, catatan: '', alasan: 'Catatan wali kelas kosong' });
            //     skippedCount++; continue;
            // }
            // if (catatanRaw.length < 20) {
            //     errors.push({ row: i + 1, nis, nama: namaSiswa, catatan: catatanRaw, alasan: `Catatan terlalu pendek (${catatanRaw.length} karakter, minimal 20)` });
            //     skippedCount++; continue;
            // }
            
            // ✅ SESUDAH: Hanya validasi maksimal jika user mengisi
            if (catatanRaw && catatanRaw !== '-' && catatanRaw.length > MAX_CHAR_WALI) {
                errors.push({
                    row: i + 1, nis, nama: namaSiswa, catatan: catatanRaw,
                    alasan: `Catatan terlalu panjang (${catatanRaw.length} karakter, maksimal ${MAX_CHAR_WALI})`
                });
                skippedCount++; continue;
            }

            // Jika catatan kosong atau '-', simpan sebagai string kosong
            const finalCatatan = (catatanRaw && catatanRaw !== '-') ? sanitizeInput(catatanRaw) : '';

            let naikTingkatValue = null;

            // Validasi Naik Tingkat
            if (showNaikTingkat) {
                if (idxNaikTingkat >= 0) {
                    const nt = naikTingkatRaw.toLowerCase();
                    if (nt === 'ya' || nt === 'tidak') {
                        naikTingkatValue = nt;
                    } else {
                        errors.push({
                            row: i + 1, nis, nama: namaSiswa, catatan: finalCatatan,
                            alasan: `Naik tingkat harus "ya" atau "tidak" (diterima: "${naikTingkatRaw}")`
                        });
                        skippedCount++; continue;
                    }
                } else {
                    errors.push({
                        row: i + 1, nis, nama: namaSiswa, catatan: finalCatatan,
                        alasan: 'Kolom "Naik Tingkat" tidak ditemukan di file Excel'
                    });
                    skippedCount++; continue;
                }
            } else if (idxNaikTingkat >= 0) {
                const nt = naikTingkatRaw;
                if (nt && nt !== '-') naikTingkatDiabaikanCount++;
            }

            // Simpan ke DB
            await catatanWaliModel.upsertCatatan({
                siswaId, kelasId, tahunAjaranId: semesterId, semester: semesterName,
                jenisPenilaian, catatan: finalCatatan, naikTingkat: naikTingkatValue,
            }, connection);

            successCount++;
        }

        await connection.commit();
        console.log(`[AUDIT] User ${userId} import catatan wali massal periode ${jenisPenilaian} ${semesterName}. Berhasil: ${successCount}, Gagal: ${errors.length}`);

        // ====== BUILD RESPONSE ======
        let message = '';
        let success = true;
        if (errors.length > 0) {
            success = false;
            message = successCount > 0
                ? `Import sebagian berhasil: ${successCount} catatan disimpan, tetapi ada ${errors.length} error.`
                : `Import gagal: ${errors.length} error ditemukan. Tidak ada data yang disimpan.`;
        } else if (successCount > 0) {
            message = `Import berhasil! ${successCount} catatan wali kelas berhasil disimpan.`;
        } else {
            message = 'Tidak ada data yang berhasil diimport.';
        }

        if (nisDuplikat.length > 0) message += `\n\nPERHATIAN: ${nisDuplikat.length} NIS duplikat ditemukan dan diabaikan.`;
        if (nisnDuplikat.length > 0) message += `\n\nPERHATIAN: ${nisnDuplikat.length} NISN duplikat ditemukan dan diabaikan.`;
        if (!showNaikTingkat && naikTingkatDiabaikanCount > 0) {
            message += `\n\nINFO: Kolom "Naik Tingkat" DIABAIKAN karena hanya berlaku untuk PAS Semester Genap.`;
        }

        res.json({
            success,
            message,
            data: {
                total_baris: data.length - dataStartIndex,
                berhasil: successCount,
                gagal: errors.length,
                dilewati: skippedCount,
                errors: errors.length > 0 ? errors.slice(0, 50) : null,
                warnings: warnings.length > 0 ? warnings.slice(0, 10) : null,
                periode: `${jenisPenilaian} ${semesterName}`,
                nis_duplikat_count: nisDuplikat.length,
                nisn_duplikat_count: nisnDuplikat.length,
                naik_tingkat_diabaikan_count: naikTingkatDiabaikanCount,
                pesan_penting: (nisDuplikat.length > 0 || nisnDuplikat.length > 0)
                    ? `${nisDuplikat.length + nisnDuplikat.length} duplikasi ditemukan. Hanya data pertama yang diproses.` : null,
            },
        });
    } catch (err) {
        await connection.rollback();
        console.error('Error importCatatanWaliExcel:', err);
        res.status(500).json({ success: false, message: 'Gagal mengimport catatan wali kelas' });
    } finally {
        connection.release();
    }
};