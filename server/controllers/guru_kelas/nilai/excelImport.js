/**
 * Nama File: excelImport.js
 * Fungsi: Parsing & import nilai dari Excel untuk Guru Kelas.
 *         Return structured errors untuk memudahkan generate CSV di frontend.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 * Update: 20 Des 2026 - Errors return structured data (row, nis, nama, komponen, nilai, alasan)
 */

const ExcelJS = require('exceljs');
const db = require('../../../config/db');
const model = require('../../../models/guru_kelas/nilaiModel');

// ====== HELPERS ======

const parseExcelToData = async (fileBuffer) => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(fileBuffer);
    const worksheet = workbook.worksheets[0];
    if (!worksheet) throw new Error('File Excel tidak valid atau sheet kosong.');

    const data = [];
    const maxRow = worksheet.rowCount;
    const maxCol = worksheet.columnCount > 0 ? worksheet.columnCount : 10;

    for (let r = 1; r <= maxRow; r++) {
        const row = worksheet.getRow(r);
        const rowData = [];
        for (let c = 1; c <= maxCol; c++) {
            let val = row.getCell(c).value;
            if (val && typeof val === 'object') {
                if (val.result !== undefined) val = val.result;
                else if (val.richText) val = val.richText.map(rt => rt.text).join('');
            }
            rowData.push(val === null || val === undefined ? '' : val);
        }
        data.push(rowData);
    }
    return data;
};

const findHeaderRow = (data) => {
    for (let i = 0; i < Math.min(10, data.length); i++) {
        const row = data[i].map(c => String(c).trim().toLowerCase());
        if (row.includes('nis') && row.some(c => c.includes('nama'))) return i;
    }
    return -1;
};

const adaNilaiDiFile = (data, dataStartIndex, headers, komponenBolehUpdate) => {
    for (let i = dataStartIndex; i < data.length; i++) {
        const row = data[i];
        if (!row || row.length === 0) continue;
        for (const k of komponenBolehUpdate) {
            const headerIdx = headers.indexOf(k.nama_komponen);
            if (headerIdx < 0) continue;
            const nilaiStr = String(row[headerIdx] || '').trim();
            if (nilaiStr && nilaiStr !== '-') return true;
        }
    }
    return false;
};

// ✅ UPDATE: Return structured validation result
const validateNilaiCell = (nilaiStr, namaKomponen, rowIndex) => {
    const nilai = parseFloat(nilaiStr);
    if (isNaN(nilai)) return { error: true, alasan: 'Bukan angka valid', nilaiRaw: nilaiStr, komponen: namaKomponen };
    if (nilai < 0 || nilai > 100) return { error: true, alasan: `Nilai ${nilai} di luar rentang 0-100`, nilaiRaw: nilaiStr, komponen: namaKomponen };
    return { error: false, nilaiBulat: Math.floor(nilai), komponen: namaKomponen };
};

// ✅ UPDATE: processRow return structured errors
const processRow = async ({ row, rowIndex, headers, idxNIS, idxNama, komponenBolehUpdate, siswaMapByNIS, connection, mapelIdNum, tahunAjaranId, userId, nisDiproses }) => {
    const nis = String(row[idxNIS] || '').trim();
    const namaSiswa = String(row[idxNama] || '').trim();

    if (!nis) return { skipped: true, warning: { row: rowIndex, nis: '-', nama: namaSiswa, komponen: '-', nilai: null, alasan: 'NIS kosong' } };
    if (nisDiproses.has(nis)) return { skipped: true, warning: { row: rowIndex, nis, nama: namaSiswa, komponen: '-', nilai: null, alasan: 'NIS duplikat di file Excel' } };
    nisDiproses.add(nis);

    const siswa = siswaMapByNIS[nis];
    if (!siswa) return { skipped: true, error: { row: rowIndex, nis, nama: namaSiswa, komponen: '-', nilai: null, alasan: 'NIS tidak ditemukan di kelas ini' } };

    const siswaId = siswa.id_siswa;
    let rowSavedCount = 0, updatedCount = 0;

    for (const k of komponenBolehUpdate) {
        const headerIdx = headers.indexOf(k.nama_komponen);
        if (headerIdx < 0) continue;
        const nilaiStr = String(row[headerIdx] || '').trim();
        if (nilaiStr === '' || nilaiStr === '-') continue;

        const validasi = validateNilaiCell(nilaiStr, k.nama_komponen, rowIndex);
        if (validasi.error) {
            return { skipped: true, error: { row: rowIndex, nis, nama: namaSiswa, komponen: validasi.komponen, nilai: validasi.nilaiRaw, alasan: validasi.alasan } };
        }

        const [checkExisting] = await connection.execute(
            `SELECT 1 FROM nilai_detail WHERE siswa_id = ? AND mapel_id = ? AND komponen_id = ? AND tahun_ajaran_id = ?`,
            [siswaId, mapelIdNum, k.id_komponen, tahunAjaranId]
        );
        if (checkExisting.length > 0) updatedCount++;

        await model.upsertNilaiDetail(connection, siswaId, mapelIdNum, tahunAjaranId, k.id_komponen, validasi.nilaiBulat, userId);
        rowSavedCount++;
    }

    return { saved: rowSavedCount > 0, skipped: rowSavedCount === 0, updatedCount, rowSavedCount };
};

const hitungDanSimpanRapor = async ({ processedSiswaIds, connection, mapelIdNum, tahunAjaranId, kelasIdNum, jenis, semester, userId }) => {
    if (processedSiswaIds.length === 0) return;

    const placeholders = processedSiswaIds.map(() => '?').join(',');
    const [nilaiRows] = await connection.execute(
        `SELECT siswa_id, komponen_id, nilai FROM nilai_detail WHERE mapel_id = ? AND tahun_ajaran_id = ? AND siswa_id IN (${placeholders})`,
        [mapelIdNum, tahunAjaranId, ...processedSiswaIds]
    );

    let bobotMap = await model.getBobotLengkap(mapelIdNum, tahunAjaranId, kelasIdNum);
    if (jenis === 'PTS' && bobotMap.size === 0) {
        const komponenList = await model.getKomponenPenilaian();
        const ptsKomponen = komponenList.find((k) => /^PTS$/i.test(k.nama_komponen));
        if (ptsKomponen) bobotMap = new Map([[ptsKomponen.id_komponen, 100]]);
    }

    const komponenRows = await model.getKomponenPenilaian();
    const katRows = await model.getKategoriUntukDeskripsi(mapelIdNum, tahunAjaranId, kelasIdNum, jenis);

    const nilaiBySiswa = {};
    nilaiRows.forEach(row => {
        if (!nilaiBySiswa[row.siswa_id]) nilaiBySiswa[row.siswa_id] = {};
        nilaiBySiswa[row.siswa_id][row.komponen_id] = row.nilai || 0;
    });

    for (const siswaId of processedSiswaIds) {
        const nilaiSiswa = nilaiBySiswa[siswaId] || {};
        const nilaiRapor = model.hitungRapor(nilaiSiswa, bobotMap, komponenRows, jenis);
        
        const deskripsi = nilaiRapor !== null ? model.cariDeskripsi(nilaiRapor, katRows) : '';
        
        await model.upsertRapor(connection, {
            siswaId, mapelId: mapelIdNum, kelasId: kelasIdNum, tahunAjaranId,
            semester, jenis, nilaiRapor, deskripsi, userId,
        });
    }
};

// ====== MAIN ======

exports.importNilaiFromExcel = async ({ fileBuffer, mapelIdNum, kelasIdNum, tahunAjaranId, semester, indukId, userId, jenis }) => {
    const data = await parseExcelToData(fileBuffer);
    if (data.length < 2) throw new Error('File Excel kosong atau format tidak valid.');

    const headerRowIndex = findHeaderRow(data);
    if (headerRowIndex === -1) throw new Error('Header tidak ditemukan. Pastikan ada kolom "NIS" dan "Nama Siswa".');

    const headers = data[headerRowIndex].map(h => String(h).trim());
    const dataStartIndex = headerRowIndex + 1;

    const findColIndex = name => headers.findIndex(h => h.toLowerCase() === name.toLowerCase());
    const idxNIS = findColIndex('NIS');
    const idxNISN = findColIndex('NISN');
    const idxNama = findColIndex('Nama Siswa');

    const komponenList = await model.getKomponenPenilaian();
    const komponenBolehUpdate = model.getKomponenBolehUpdate(komponenList, jenis);

    if (!adaNilaiDiFile(data, dataStartIndex, headers, komponenBolehUpdate)) {
        throw new Error('File tidak valid: Tidak ada nilai yang diisi.\n\nPastikan Anda mengisi minimal 1 kolom nilai (0-100) sebelum mengupload.');
    }

    const siswaRows = await model.getSiswaByKelas(kelasIdNum, indukId);
    const siswaMapByNIS = {};
    siswaRows.forEach(s => { if (s.nis) siswaMapByNIS[String(s.nis).trim()] = s; });

    const connection = await db.getConnection();
    await connection.beginTransaction();

    try {
        const errors = [], warnings = [];
        let successCount = 0, skippedCount = 0, totalNilaiDisimpan = 0, totalNilaiDiupdate = 0;
        const nisDiproses = new Set();

        for (let i = dataStartIndex; i < data.length; i++) {
            const row = data[i];
            if (!row || row.length === 0) continue;

            const result = await processRow({
                row, rowIndex: i + 1, headers, idxNIS, idxNISN, idxNama,
                komponenBolehUpdate, siswaMapByNIS, connection, mapelIdNum, tahunAjaranId, userId, nisDiproses,
            });

            // ✅ FIX: errors & warnings sekarang structured data
            if (result.error) { errors.push(result.error); skippedCount++; }
            else if (result.warning) { warnings.push(result.warning); skippedCount++; }
            else if (result.saved) { successCount++; totalNilaiDisimpan += result.rowSavedCount; totalNilaiDiupdate += result.updatedCount || 0; }
            else { skippedCount++; }
        }

        const processedSiswaIds = Array.from(nisDiproses).map(nis => siswaMapByNIS[nis]?.id_siswa).filter(Boolean);
        await hitungDanSimpanRapor({ processedSiswaIds, connection, mapelIdNum, tahunAjaranId, kelasIdNum, jenis, semester, userId });

        await connection.commit();

        let message = '';
        if (successCount > 0) {
            message = `Import berhasil! ${successCount} siswa diproses dengan ${totalNilaiDisimpan} nilai disimpan/diperbarui.`;
            message += `\n\nCATATAN:\n- Kolom kosong TIDAK mengubah nilai lama.\n- Hanya kolom terisi yang diperbarui.`;
        } else {
            message = 'Tidak ada data nilai yang berhasil diimport.';
        }
        if (errors.length > 0) message += `\n\nAda ${errors.length} error yang perlu diperbaiki.`;

        return {
            success: errors.length === 0 && successCount > 0,
            message,
            data: {
                total_baris: data.length - dataStartIndex,
                berhasil: successCount,
                gagal: errors.length,
                dilewati: skippedCount,
                total_nilai_disimpan: totalNilaiDisimpan,
                total_nilai_diupdate: totalNilaiDiupdate,
                // ✅ STRUCTURED ERRORS (untuk generate CSV di frontend)
                errors: errors.length > 0 ? errors.slice(0, 50) : null,
                warnings: warnings.length > 0 ? warnings.slice(0, 10) : null,
                periode: jenis,
            },
        };
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};