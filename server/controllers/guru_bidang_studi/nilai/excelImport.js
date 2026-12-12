/**
 * Nama File: excelImport.js
 * Fungsi: Parsing & import nilai dari Excel untuk GBS.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 * Update: 11 Desember 2026 - Fix fallback bobot PTS di hitungDanSimpanRapor
 */

const ExcelJS = require('exceljs');
const db = require('../../../config/db');
const model = require('../../../models/guru_bidang_studi/penilaianNilaiModel');

// ====== HELPERS ======

// Parse Excel jadi array 2D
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

// Cari baris header (yang ada NIS + Nama)
const findHeaderRow = (data) => {
    for (let i = 0; i < Math.min(10, data.length); i++) {
        const row = data[i].map(c => String(c).trim().toLowerCase());
        if (row.includes('nis') && row.some(c => c.includes('nama'))) return i;
    }
    return -1;
};

// Cek file punya minimal 1 nilai yang diisi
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

// Validasi 1 nilai cell
const validateNilaiCell = (nilaiStr, namaKomponen, rowIndex) => {
    const nilai = parseFloat(nilaiStr);
    if (isNaN(nilai)) return { error: `Baris ${rowIndex}, Kolom "${namaKomponen}": bukan angka valid.` };
    if (nilai < 0 || nilai > 100) return { error: `Baris ${rowIndex}, Kolom "${namaKomponen}": Nilai ${nilai} di luar rentang 0-100.` };
    return { nilaiBulat: Math.round(nilai) };
};

// Proses 1 baris siswa
const processRow = async ({ row, rowIndex, headers, idxNIS, idxNama, komponenBolehUpdate, siswaMapByNIS, connection, mapelIdNum, semesterId, userId, nisDiproses }) => {
    const nis = String(row[idxNIS] || '').trim();
    const namaSiswa = String(row[idxNama] || '').trim();

    if (!nis) return { skipped: true, warning: `Baris ${rowIndex}: NIS kosong untuk "${namaSiswa}".` };
    if (nisDiproses.has(nis)) return { skipped: true, warning: `Baris ${rowIndex}: NIS "${nis}" DUPLIKAT.` };
    nisDiproses.add(nis);

    const siswa = siswaMapByNIS[nis];
    if (!siswa) return { skipped: true, error: `Baris ${rowIndex}: Siswa dengan NIS "${nis}" tidak ditemukan.` };

    const siswaId = siswa.id_siswa;
    let rowSavedCount = 0, updatedCount = 0;

    for (const k of komponenBolehUpdate) {
        const headerIdx = headers.indexOf(k.nama_komponen);
        if (headerIdx < 0) continue;
        const nilaiStr = String(row[headerIdx] || '').trim();
        if (nilaiStr === '' || nilaiStr === '-') continue;

        const validasi = validateNilaiCell(nilaiStr, k.nama_komponen, rowIndex);
        if (validasi.error) return { skipped: true, error: validasi.error };

        const [checkExisting] = await connection.execute(
            `SELECT 1 FROM nilai_detail WHERE siswa_id = ? AND mapel_id = ? AND komponen_id = ? AND tahun_ajaran_id = ?`,
            [siswaId, mapelIdNum, k.id_komponen, semesterId]
        );
        if (checkExisting.length > 0) updatedCount++;

        await model.upsertNilaiDetail(connection, siswaId, mapelIdNum, semesterId, k.id_komponen, validasi.nilaiBulat, userId);
        rowSavedCount++;
    }

    return { saved: rowSavedCount > 0, skipped: rowSavedCount === 0, updatedCount, rowSavedCount };
};

// Hitung ulang rapor & simpan untuk semua siswa yang diproses
const hitungDanSimpanRapor = async ({ processedSiswaIds, connection, mapelIdNum, semesterId, kelasIdNum, jenis, semester, userId }) => {
    if (processedSiswaIds.length === 0) return;

    const placeholders = processedSiswaIds.map(() => '?').join(',');
    const [nilaiRows] = await connection.execute(
        `SELECT siswa_id, komponen_id, nilai FROM nilai_detail WHERE mapel_id = ? AND tahun_ajaran_id = ? AND siswa_id IN (${placeholders})`,
        [mapelIdNum, semesterId, ...processedSiswaIds]
    );

    // 🔧 FIX: Ambil bobot + fallback PTS = 100% jika DB kosong (sama pola GAQ)
    let bobotMap = await model.getBobotLengkap(mapelIdNum, semesterId, kelasIdNum);
    if (jenis === 'PTS' && bobotMap.size === 0) {
        const komponenList = await model.getKomponenPenilaian();
        const ptsKomponen = komponenList.find((k) => /^PTS$/i.test(k.nama_komponen));
        if (ptsKomponen) bobotMap = new Map([[ptsKomponen.id_komponen, 100]]);
    }

    const komponenRows = await model.getKomponenPenilaian();
    const katRows = await model.getKategoriUntukDeskripsi(mapelIdNum, semesterId, kelasIdNum, jenis);

    const nilaiBySiswa = {};
    nilaiRows.forEach(row => {
        if (!nilaiBySiswa[row.siswa_id]) nilaiBySiswa[row.siswa_id] = {};
        nilaiBySiswa[row.siswa_id][row.komponen_id] = row.nilai || 0;
    });

    for (const siswaId of processedSiswaIds) {
        const nilaiSiswa = nilaiBySiswa[siswaId] || {};
        const nilaiRapor = model.hitungRapor(nilaiSiswa, bobotMap, komponenRows, jenis);
        if (nilaiRapor === null) continue;

        const deskripsi = model.cariDeskripsi(nilaiRapor, katRows);
        await model.upsertRapor(connection, {
            siswaId, mapelId: mapelIdNum, kelasId: kelasIdNum, semesterId, semester, jenis, nilaiRapor, deskripsi, userId,
        });
    }
};

// ====== MAIN ======

// Import nilai dari Excel (entry point)
exports.importNilaiFromExcel = async ({ fileBuffer, mapelIdNum, kelasIdNum, semesterId, semester, indukId, userId, jenis }) => {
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
                komponenBolehUpdate, siswaMapByNIS, connection, mapelIdNum, semesterId, userId, nisDiproses,
            });

            if (result.error) { errors.push({ row: i + 1, message: result.error }); skippedCount++; }
            else if (result.warning) { warnings.push({ row: i + 1, message: result.warning }); skippedCount++; }
            else if (result.saved) { successCount++; totalNilaiDisimpan += result.rowSavedCount; totalNilaiDiupdate += result.updatedCount || 0; }
            else { skippedCount++; }
        }

        const processedSiswaIds = Array.from(nisDiproses).map(nis => siswaMapByNIS[nis]?.id_siswa).filter(Boolean);
        await hitungDanSimpanRapor({ processedSiswaIds, connection, mapelIdNum, semesterId, kelasIdNum, jenis, semester, userId });

        await connection.commit();

        let message = '';
        if (successCount > 0) {
            message = `✅ Import berhasil! ${successCount} siswa diproses.\n`;
            message += `📊 Detail: ${totalNilaiDisimpan} nilai disimpan/diperbarui (${totalNilaiDiupdate} nilai lama DITIMPA).\n\n`;
            message += `ℹ️ CATATAN:\n- Kolom kosong TIDAK mengubah nilai lama.\n- Hanya kolom terisi yang diperbarui.`;
        } else {
            message = '⚠️ Tidak ada data nilai yang berhasil diimport.';
        }
        if (errors.length > 0) message += `\n\n❌ Ada ${errors.length} error.`;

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
                errors: errors.length > 0 ? errors.slice(0, 20) : null,
                warnings: warnings.length > 0 ? warnings : null,
            },
        };
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};