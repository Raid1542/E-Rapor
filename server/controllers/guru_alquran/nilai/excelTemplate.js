/*
 * Nama File: excelTemplate.js
 * Fungsi: Generate template Excel untuk input nilai Al-Qur'an.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 4 Desember 2026
 * Update: 20 Des 2026 - Tambah worksheet protection agar kolom identitas terkunci
 */

const ExcelJS = require('exceljs');

// Warna & styling template
const colors = {
    primary: 'FFEA580C',
    primaryDark: 'FF9A3412',
    white: 'FFFFFFFF',
    black: 'FF000000',
    gray: 'FF6B7280',
    lightOrange: 'FFFFF7ED',
    lightGray: 'FFF9FAFB',
    border: 'FFE5E7EB',
    green: 'FF16A34A',
    red: 'FFDC2626',
};

const thinBorder = {
    top: { style: 'thin', color: { argb: colors.border } },
    left: { style: 'thin', color: { argb: colors.border } },
    bottom: { style: 'thin', color: { argb: colors.border } },
    right: { style: 'thin', color: { argb: colors.border } },
};

// Filter komponen sesuai periode aktif (PTS/PAS)
const filterKomponenPerPeriode = (komponenList, statusPTS, statusPAS) => {
    if (statusPTS === 'aktif') {
        return {
            komponen: komponenList.filter((k) => /^PTS$/i.test(k.nama_komponen)),
            jenis: 'PTS',
        };
    }
    if (statusPAS === 'aktif') {
        return {
            komponen: komponenList.filter((k) => {
                const namaUpper = k.nama_komponen.toUpperCase();
                return /^UH[\s\-_]*\d+$/i.test(namaUpper) || namaUpper === 'PAS';
            }),
            jenis: 'PAS',
        };
    }
    return { komponen: [], jenis: '' };
};

// Build sheet data nilai (header + baris siswa + validasi)
const buildDataSheet = (wb, { headers, siswaRows, komponenUntukTemplate, existingNilaiMap }) => {
    const worksheet = wb.addWorksheet('Data Nilai', {
        views: [{ state: 'frozen', ySplit: 1 }],
        properties: { tabColor: { argb: colors.primary } },
    });

    const headerRow = worksheet.getRow(1);
    headerRow.height = 30;
    headers.forEach((header, colIdx) => {
        const cell = headerRow.getCell(colIdx + 1);
        cell.value = header;
        cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: colors.white } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = thinBorder;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colIdx < 5 ? colors.primaryDark : colors.primary } };
        cell.protection = { locked: true }; // ✅ Header terkunci
    });

    siswaRows.forEach((siswa, index) => {
        const rowNum = 2 + index;
        const dataRow = worksheet.getRow(rowNum);
        dataRow.height = 24;
        const isEvenRow = index % 2 === 0;

        const identitasData = [index + 1, siswa.nis || '', siswa.nisn || '', siswa.nama_lengkap || '', siswa.nama_kelas || '-'];
        identitasData.forEach((val, colIdx) => {
            const cell = dataRow.getCell(colIdx + 1);
            cell.value = val;
            cell.font = { name: 'Calibri', size: 11, bold: colIdx === 3, color: { argb: colors.black } };
            cell.alignment = { vertical: 'middle', horizontal: colIdx === 3 ? 'left' : 'center' };
            cell.border = thinBorder;
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isEvenRow ? colors.lightOrange : colors.white } };
            cell.protection = { locked: true }; // ✅ Kolom identitas terkunci
        });

        komponenUntukTemplate.forEach((komp, kompIdx) => {
            const cell = dataRow.getCell(5 + kompIdx + 1);
            const existingNilai = existingNilaiMap[siswa.id_siswa]?.[komp.id_komponen];
            cell.value = existingNilai !== undefined && existingNilai !== null ? existingNilai : '';
            cell.font = { name: 'Calibri', size: 11, color: { argb: colors.black } };
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
            cell.border = thinBorder;
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isEvenRow ? colors.lightGray : colors.white } };
            cell.numFmt = '0';
            cell.dataValidation = {
                type: 'whole', operator: 'between', formulae: [0, 100],
                showErrorMessage: true, errorTitle: '❌ Nilai Tidak Valid',
                error: 'Nilai harus bilangan bulat 0–100.',
                showInputMessage: false, promptTitle: '', prompt: '',
            };
            cell.protection = { locked: false }; // ✅ Kolom nilai BISA diedit
        });
    });

    if (siswaRows.length === 0) {
        const lastCol = String.fromCharCode(65 + 4 + komponenUntukTemplate.length);
        worksheet.mergeCells(`A2:${lastCol}2`);
        const emptyCell = worksheet.getCell('A2');
        emptyCell.value = 'Belum ada siswa di kelompok ini. Silakan hubungi Admin.';
        emptyCell.font = { name: 'Calibri', size: 11, italic: true, color: { argb: colors.gray } };
        emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
        emptyCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colors.lightOrange } };
        emptyCell.border = thinBorder;
    }

    worksheet.columns = [
        { width: 6 }, { width: 15 }, { width: 15 }, { width: 30 }, { width: 10 },
        ...komponenUntukTemplate.map(() => ({ width: 12 })),
    ];

    // ✅ TAMBAH: Aktifkan worksheet protection agar cell.protection berfungsi
    worksheet.protect('ERapor2026', {
        selectLockedCells: true,
        selectUnlockedCells: true,
        formatCells: false,
        formatColumns: false,
        formatRows: false,
        insertColumns: false,
        insertRows: false,
        deleteColumns: false,
        deleteRows: false,
        sort: false,
        autoFilter: false,
        pivotTables: false,
    });
};

// Build sheet panduan pengisian
const buildPanduanSheet = (wb, { mapelInfo, namaKelompok, jenisPenilaian, semester, tahunAjaran, jumlahSiswa }) => {
    const petunjukSheet = wb.addWorksheet('Panduan', { properties: { tabColor: { argb: colors.primaryDark } } });
    petunjukSheet.columns = [{ width: 100 }];

    const petunjukContent = [
        { text: `⚠️ PETUNJUK PENGISIAN TEMPLATE - PERIODE ${jenisPenilaian}`, bold: true, size: 14, color: colors.primary },
        { text: '' },
        { text: `${mapelInfo.nama_mapel}  |  Kelompok: ${namaKelompok}  |  ${jenisPenilaian} ${semester} ${tahunAjaran}  |  ${jumlahSiswa} siswa`, size: 11, color: colors.primaryDark },
        { text: '' },
        { text: 'ATURAN WAJIB:', bold: true, size: 12, color: colors.primaryDark },
        { text: '1. JANGAN mengubah kolom No, NIS, NISN, Nama Siswa, dan Kelas.', bold: true },
        { text: '2. Data angka yang sudah ada di template adalah nilai saat ini di database.', bold: true, color: colors.green },
        { text: '3. Ubah nilai sesuai kebutuhan. KOLOM KOSONG = TIDAK MENGUBAH NILAI LAMA.', bold: true, color: colors.green },
        { text: '4. NILAI BARU AKAN MENIMPA (OVERWRITE) nilai yang sudah ada di database.', bold: true, color: colors.red },
        { text: '5. Pastikan minimal ada 1 nilai yang diubah/diisi di seluruh file.', bold: true },
        { text: '' },
        { text: 'CARA IMPORT:', bold: true, size: 12, color: colors.primaryDark },
        { text: '1. Ubah nilai pada template ini sesuai kebutuhan.', size: 11 },
        { text: '2. Simpan file (jangan ubah format .xlsx atau nama sheet).', size: 11 },
        { text: '3. Upload kembali melalui menu "Import Nilai" di aplikasi.', size: 11 },
        { text: '' },
        { text: 'E-Rapor SDIT Ulil Albab Batam © 2026', size: 9, color: colors.gray },
    ];

    petunjukContent.forEach((item, idx) => {
        const cell = petunjukSheet.getCell(`A${idx + 1}`);
        cell.value = item.text;
        cell.font = { name: 'Calibri', size: item.size || 11, bold: item.bold || false, color: { argb: item.color || colors.black } };
        cell.alignment = { vertical: 'middle', wrapText: true };
        petunjukSheet.getRow(idx + 1).height = item.bold ? 24 : 18;
    });
};

// Generate buffer Excel + nama file
exports.generateTemplateBuffer = async ({
    mapelInfo, namaKelompok, semester, tahunAjaran,
    siswaRows, komponenUntukTemplate, existingNilaiMap, jenisPenilaian,
}) => {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'E-Rapor SDIT Ulil Albab Batam';
    wb.created = new Date();

    const headers = ['No', 'NIS', 'NISN', 'Nama Siswa', 'Kelas', ...komponenUntukTemplate.map((k) => k.nama_komponen)];

    buildDataSheet(wb, { headers, siswaRows, komponenUntukTemplate, existingNilaiMap });
    buildPanduanSheet(wb, { mapelInfo, namaKelompok, jenisPenilaian, semester, tahunAjaran, jumlahSiswa: siswaRows.length });

    const buffer = await wb.xlsx.writeBuffer();
    const fileName = `Template_Nilai_${mapelInfo.nama_mapel.replace(/[^a-z0-9]/gi, '_')}_${namaKelompok.replace(/[^a-z0-9]/gi, '_')}_${jenisPenilaian}_${semester}_${tahunAjaran.replace(/[^a-z0-9]/gi, '_')}.xlsx`;

    return { buffer, fileName };
};

exports.filterKomponenPerPeriode = filterKomponenPerPeriode;