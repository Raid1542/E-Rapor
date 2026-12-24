/**
 * Nama File: excelTemplate.js
 * Fungsi: Generate template Excel Catatan Wali Kelas.
 * Update: 20 Des 2026 - Update panduan: catatan boleh kosong (opsional)
 */

const ExcelJS = require('exceljs');
const catatanWaliModel = require('../../../models/guru_kelas/catatanWaliModel');
const db = require('../../../config/db');

// ====== DESIGN TOKENS (identik input nilai GK) ======
const colors = {
    primary: 'FFEA580C', primaryDark: 'FF9A3412', white: 'FFFFFFFF',
    black: 'FF000000', gray: 'FF6B7280', lightOrange: 'FFFFF7ED',
    lightGray: 'FFF9FAFB', border: 'FFE5E7EB', green: 'FF16A34A', red: 'FFDC2626',
};

const thinBorder = {
    top: { style: 'thin', color: { argb: colors.border } },
    left: { style: 'thin', color: { argb: colors.border } },
    bottom: { style: 'thin', color: { argb: colors.border } },
    right: { style: 'thin', color: { argb: colors.border } },
};

const MAX_CHAR_WALI = 300;
const isNaikTingkatActive = (jenis, semester) => jenis === 'PAS' && semester === 'Genap';

// ====== BUILDERS ======

const buildDataSheet = (wb, { headers, siswaRows, showNaikTingkat }) => {
    const worksheet = wb.addWorksheet('Data Catatan', {
        views: [{ state: 'frozen', ySplit: 1 }],
        properties: { tabColor: { argb: colors.primary } },
    });

    // --- HEADER ---
    const headerRow = worksheet.getRow(1);
    headerRow.height = 30;
    headers.forEach((header, colIdx) => {
        const cell = headerRow.getCell(colIdx + 1);
        cell.value = header;
        cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: colors.white } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = thinBorder;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colIdx < 4 ? colors.primaryDark : colors.primary } };
        cell.protection = { locked: true };
    });

    // --- DATA SISWA ---
    siswaRows.forEach((siswa, index) => {
        const rowNum = 2 + index;
        const dataRow = worksheet.getRow(rowNum);
        dataRow.height = 80;
        const isEvenRow = index % 2 === 0;

        // 1. Kolom Identitas (Terkunci)
        const identitasData = [index + 1, siswa.nis || '', siswa.nisn || '', siswa.nama || ''];
        identitasData.forEach((val, colIdx) => {
            const cell = dataRow.getCell(colIdx + 1);
            cell.value = val;
            cell.font = { name: 'Calibri', size: 11, bold: colIdx === 3, color: { argb: colors.black } };
            cell.alignment = { vertical: 'middle', horizontal: colIdx === 3 ? 'left' : 'center' };
            cell.border = thinBorder;
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isEvenRow ? colors.lightOrange : colors.white } };
            cell.protection = { locked: true };
        });

        // 2. Kolom Catatan (Bisa Diedit, pre-fill dari DB)
        const catatanCell = dataRow.getCell(5);
        catatanCell.value = siswa.catatan_wali_kelas || '';
        catatanCell.font = { name: 'Calibri', size: 11, color: { argb: colors.black } };
        catatanCell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
        catatanCell.border = thinBorder;
        catatanCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isEvenRow ? colors.lightGray : colors.white } };
        catatanCell.protection = { locked: false };

        // 3. Kolom Naik Tingkat (HANYA PAS Genap)
        if (showNaikTingkat) {
            const naikCell = dataRow.getCell(6);
            naikCell.value = siswa.naik_tingkat || '';
            naikCell.font = { name: 'Calibri', size: 11, color: { argb: colors.black } };
            naikCell.alignment = { vertical: 'middle', horizontal: 'center' };
            naikCell.border = thinBorder;
            naikCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isEvenRow ? colors.lightGray : colors.white } };
            naikCell.dataValidation = {
                type: 'list',
                allowBlank: false,
                formulae: ['"ya,tidak"'],
                showErrorMessage: true,
                errorTitle: '❌ Pilihan Tidak Valid',
                error: 'Pilih "ya" atau "tidak"',
            };
            naikCell.protection = { locked: false };
        }
    });

    // --- EMPTY STATE ---
    if (siswaRows.length === 0) {
        const lastCol = String.fromCharCode(65 + headers.length - 1);
        worksheet.mergeCells(`A2:${lastCol}2`);
        const emptyCell = worksheet.getCell('A2');
        emptyCell.value = 'Belum ada siswa di kelas ini. Silakan hubungi Admin.';
        emptyCell.font = { name: 'Calibri', size: 11, italic: true, color: { argb: colors.gray } };
        emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
        emptyCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colors.lightOrange } };
        emptyCell.border = thinBorder;
    }

    // --- LEBAR KOLOM ---
    const columnDefinitions = [
        { width: 6 },   // No
        { width: 15 },  // NIS
        { width: 15 },  // NISN
        { width: 30 },  // Nama
        { width: 60 },  // Catatan
        ...(showNaikTingkat ? [{ width: 20 }] : []),
    ];
    worksheet.columns = columnDefinitions;

    // ✅ WORKSHEET PROTECTION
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

const buildPanduanSheet = (wb, { namaKelas, jenisPenilaian, semester, tahunAjaran, jumlahSiswa, showNaikTingkat }) => {
    const sheet = wb.addWorksheet('Panduan', { properties: { tabColor: { argb: colors.primaryDark } } });
    sheet.columns = [{ width: 100 }];

    const content = [
        { text: `⚠️ PETUNJUK PENGISIAN TEMPLATE - PERIODE ${jenisPenilaian}`, bold: true, size: 14, color: colors.primary },
        { text: '' },
        { text: `Catatan Wali Kelas  |  Kelas: ${namaKelas}  |  ${jenisPenilaian} ${semester} ${tahunAjaran}  |  ${jumlahSiswa} siswa`, size: 11, color: colors.primaryDark },
        { text: '' },
        { text: 'ATURAN WAJIB:', bold: true, size: 12, color: colors.primaryDark },
        { text: '1. JANGAN mengubah kolom No, NIS, NISN, dan Nama Siswa (Kolom terkunci).', bold: true },
        { text: '2. Data teks yang sudah ada di template adalah catatan saat ini di database.', bold: true, color: colors.green },
        { text: '3. Ubah catatan sesuai kebutuhan. KOLOM KOSONG = TIDAK MENGUBAH CATATAN LAMA.', bold: true, color: colors.green },
        { text: '4. CATATAN BARU AKAN MENIMPA (OVERWRITE) catatan lama di database.', bold: true, color: colors.red },
        { text: `5. Catatan BISA KOSONG (opsional). Jika diisi, maksimal ${MAX_CHAR_WALI} karakter.`, bold: true },
        ...(showNaikTingkat ? [
            { text: '6. Isi kolom "Naik Tingkat" dengan "ya" atau "tidak" (WAJIB untuk PAS Genap).', bold: true, color: colors.primary },
        ] : [
            { text: '6. Kolom "Naik Tingkat" TIDAK tersedia di periode ini (hanya PAS Genap).', bold: true, color: colors.gray },
        ]),
        { text: '' },
        { text: 'CARA IMPORT:', bold: true, size: 12, color: colors.primaryDark },
        { text: '1. Ubah catatan pada template ini sesuai kebutuhan.', size: 11 },
        { text: '2. Simpan file (jangan ubah format .xlsx atau nama sheet).', size: 11 },
        { text: '3. Upload kembali melalui menu "Import Catatan" di aplikasi.', size: 11 },
        { text: '' },
        { text: 'E-Rapor SDIT Ulil Albab Batam © 2026', size: 9, color: colors.gray },
    ];

    content.forEach((item, idx) => {
        const cell = sheet.getCell(`A${idx + 1}`);
        cell.value = item.text;
        cell.font = { name: 'Calibri', size: item.size || 11, bold: item.bold || false, color: { argb: item.color || colors.black } };
        cell.alignment = { vertical: 'middle', wrapText: true };
        sheet.getRow(idx + 1).height = item.bold ? 24 : 18;
    });
};

// ====== ENDPOINT ======

exports.downloadTemplateCatatanWali = async (req, res) => {
    try {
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
            "SELECT id_tahun_ajaran, id_tahun_ajaran_induk, tahun_ajaran FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1"
        );
        if (taRows.length === 0) {
            return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });
        }
        const semesterId = taRows[0].id_tahun_ajaran;
        const indukId = taRows[0].id_tahun_ajaran_induk;
        const tahunAjaran = taRows[0].tahun_ajaran || `${semesterId}`;

        const kelas = await catatanWaliModel.getKelasByGuru(userId, semesterId);
        if (!kelas) {
            return res.status(403).json({ success: false, message: 'Anda tidak memiliki kelas aktif' });
        }

        const siswaRows = await catatanWaliModel.getCatatanByKelas(
            kelas.kelas_id, semesterId, indukId, semesterName, jenisPenilaian
        );

        const showNaikTingkat = isNaikTingkatActive(jenisPenilaian, semesterName);
        const headers = ['No', 'NIS', 'NISN', 'Nama Siswa', 'Catatan Wali Kelas'];
        if (showNaikTingkat) headers.push('Naik Tingkat (ya/tidak)');

        const wb = new ExcelJS.Workbook();
        wb.creator = 'E-Rapor SDIT Ulil Albab Batam';
        wb.created = new Date();

        buildDataSheet(wb, { headers, siswaRows, showNaikTingkat });
        buildPanduanSheet(wb, {
            namaKelas: kelas.nama_kelas,
            jenisPenilaian,
            semester: semesterName,
            tahunAjaran,
            jumlahSiswa: siswaRows.length,
            showNaikTingkat,
        });

        const buffer = await wb.xlsx.writeBuffer();
        const fileName = `Template_Catatan_Wali_${kelas.nama_kelas.replace(/[^a-z0-9]/gi, '_')}_${jenisPenilaian}_${semesterName}_${tahunAjaran.replace(/[^a-z0-9]/gi, '_')}.xlsx`;

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.send(buffer);
    } catch (err) {
        console.error('Error downloadTemplateCatatanWali:', err);
        res.status(500).json({ success: false, message: 'Gagal membuat template' });
    }
};