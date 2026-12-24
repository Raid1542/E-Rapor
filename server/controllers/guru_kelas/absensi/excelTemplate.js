/**
 * Nama File: excelTemplate.js
 * Fungsi: Generate template Excel untuk import absensi Guru Kelas.
 *         Bentuk SERAGAM dengan excelTemplate.js input nilai GK:
 *         - Tanpa baris instruksi (header langsung row 1)
 *         - freeze ySplit: 1, header height 30
 *         - showInputMessage: false
 *         - Instruksi & aturan PAS dipindah ke sheet Panduan
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 * Update: 20 Des 2026 - Seragamkan bentuk dengan template input nilai GK
 */

const ExcelJS = require('exceljs');
const db = require('../../../config/db');

// ====== DESIGN TOKENS (identik input nilai) ======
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

// ====== HELPER DB ======
const getTahunAjaranAktif = async () => {
    const [rows] = await db.execute(
        `SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, tahun_ajaran, status_pts, status_pas 
         FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`
    );
    return rows.length > 0 ? rows[0] : null;
};

const getKelasIdByGuru = async (userId, semesterId) => {
    const [rows] = await db.execute(
        'SELECT kelas_id FROM guru_kelas WHERE user_id = ? AND tahun_ajaran_id = ? LIMIT 1',
        [userId, semesterId]
    );
    return rows[0]?.kelas_id || null;
};

// ====== BUILDERS ======

// Build sheet data absensi — POLA IDENTIK buildDataSheet input nilai
const buildDataSheet = (wb, { headers, siswaRows, existingAbsensiMap }) => {
    const worksheet = wb.addWorksheet('Data Absensi', {
        views: [{ state: 'frozen', ySplit: 1 }], // ✅ sama input nilai (1, bukan 2)
        properties: { tabColor: { argb: colors.primary } },
    });

    // Header LANGSUNG row 1 (tanpa baris instruksi)
    const headerRow = worksheet.getRow(1);
    headerRow.height = 30; // ✅ sama input nilai (30, bukan 28)
    headers.forEach((header, colIdx) => {
        const cell = headerRow.getCell(colIdx + 1);
        cell.value = header;
        cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: colors.white } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = thinBorder;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: colIdx < 4 ? colors.primaryDark : colors.primary } };
        cell.protection = { locked: true };
    });

    siswaRows.forEach((siswa, index) => {
        const rowNum = 2 + index; // ✅ data mulai row 2 (bukan 3)
        const dataRow = worksheet.getRow(rowNum);
        dataRow.height = 24;
        const isEvenRow = index % 2 === 0;

        const identitasData = [index + 1, siswa.nis || '', siswa.nisn || '', siswa.nama_lengkap || ''];
        identitasData.forEach((val, colIdx) => {
            const cell = dataRow.getCell(colIdx + 1);
            cell.value = val;
            cell.font = { name: 'Calibri', size: 11, bold: colIdx === 3, color: { argb: colors.black } };
            cell.alignment = { vertical: 'middle', horizontal: colIdx === 3 ? 'left' : 'center' };
            cell.border = thinBorder;
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isEvenRow ? colors.lightOrange : colors.white } };
            cell.protection = { locked: true };
        });

        ['sakit', 'izin', 'alpha'].forEach((field, fieldIdx) => {
            const cell = dataRow.getCell(5 + fieldIdx);
            const existing = existingAbsensiMap[siswa.id_siswa]?.[field];
            // Pre-fill nilai saat ini (0 = hadir penuh, valid untuk absensi)
            cell.value = existing !== undefined && existing !== null ? existing : 0;
            cell.font = { name: 'Calibri', size: 11, color: { argb: colors.black } };
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
            cell.border = thinBorder;
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isEvenRow ? colors.lightGray : colors.white } };
            cell.numFmt = '0';
            cell.dataValidation = {
                type: 'whole', operator: 'between', formulae: [0, 90],
                showErrorMessage: true, errorTitle: '❌ Nilai Tidak Valid',
                error: 'Nilai absensi harus bilangan bulat 0–90 hari.',
                showInputMessage: false, // ✅ sama input nilai
            };
            cell.protection = { locked: false };
        });
    });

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

    worksheet.columns = [{ width: 6 }, { width: 15 }, { width: 15 }, { width: 30 }, { width: 10 }, { width: 10 }, { width: 10 }];

    worksheet.protect('ERapor2026', {
        selectLockedCells: true, selectUnlockedCells: true,
        formatCells: false, formatColumns: false, formatRows: false,
        insertColumns: false, insertRows: false, deleteColumns: false, deleteRows: false,
        sort: false, autoFilter: false, pivotTables: false,
    });
};

// Build sheet panduan — POLA IDENTIK buildPanduanSheet input nilai
const buildPanduanSheet = (wb, { namaKelas, jenisPenilaian, semester, tahunAjaran, jumlahSiswa }) => {
    const petunjukSheet = wb.addWorksheet('Panduan', { properties: { tabColor: { argb: colors.primaryDark } } });
    petunjukSheet.columns = [{ width: 100 }];

    const isPAS = jenisPenilaian === 'PAS';

    const petunjukContent = [
        { text: `⚠️ PETUNJUK PENGISIAN TEMPLATE - PERIODE ${jenisPenilaian}`, bold: true, size: 14, color: colors.primary },
        { text: '' },
        { text: `Absensi Siswa  |  Kelas: ${namaKelas}  |  ${jenisPenilaian} ${semester} ${tahunAjaran}  |  ${jumlahSiswa} siswa`, size: 11, color: colors.primaryDark },
        { text: '' },
        { text: 'ATURAN WAJIB:', bold: true, size: 12, color: colors.primaryDark },
        { text: '1. JANGAN mengubah kolom No, NIS, NISN, dan Nama Siswa (Kolom terkunci).', bold: true },
        { text: '2. Data angka yang sudah ada di template adalah absensi saat ini di database.', bold: true, color: colors.green },
        { text: '3. Ubah nilai sesuai kebutuhan. KOLOM KOSONG/0 = TIDAK MENGUBAH NILAI LAMA.', bold: true, color: colors.green },
        { text: '4. NILAI BARU AKAN MENIMPA (OVERWRITE) nilai yang sudah ada di database.', bold: true, color: colors.red },
        { text: '5. Maksimal total absensi (Sakit+Izin+Alpha) adalah 90 hari.', bold: true },
        ...(isPAS ? [
            { text: '', },
            { text: '⚠️ KHUSUS PERIODE PAS:', bold: true, size: 12, color: colors.red },
            { text: 'Isi dengan JUMLAH TOTAL SEMESTER (bukan tambahan). Nilai TIDAK BOLEH lebih kecil dari data PTS yang sudah tercatat.', bold: true, color: colors.red },
            { text: 'Contoh: Jika PTS sakit 2 hari, dan ada tambahan 1 hari, isi dengan 3, bukan 1.', size: 11, color: colors.red },
        ] : []),
        { text: '' },
        { text: 'CARA IMPORT:', bold: true, size: 12, color: colors.primaryDark },
        { text: '1. Ubah nilai pada template ini sesuai kebutuhan.', size: 11 },
        { text: '2. Simpan file (jangan ubah format .xlsx atau nama sheet).', size: 11 },
        { text: '3. Upload kembali melalui menu "Import Absensi" di aplikasi.', size: 11 },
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

// ====== GENERATE BUFFER ======
exports.generateTemplateBuffer = async ({ namaKelas, jenisPenilaian, semester, tahunAjaran, siswaRows, existingAbsensiMap }) => {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'E-Rapor SDIT Ulil Albab Batam';
    wb.created = new Date();

    const headers = ['No', 'NIS', 'NISN', 'Nama Siswa', 'Sakit', 'Izin', 'Alpha'];
    buildDataSheet(wb, { headers, siswaRows, existingAbsensiMap });
    buildPanduanSheet(wb, { namaKelas, jenisPenilaian, semester, tahunAjaran, jumlahSiswa: siswaRows.length });

    const buffer = await wb.xlsx.writeBuffer();
    const fileName = `Template_Absensi_${namaKelas.replace(/[^a-z0-9]/gi, '_')}_${jenisPenilaian}_${semester}_${String(tahunAjaran).replace(/[^a-z0-9]/gi, '_')}.xlsx`;
    return { buffer, fileName };
};

// ====== ENDPOINT: DOWNLOAD TEMPLATE ======
exports.downloadTemplateAbsensi = async (req, res) => {
    try {
        const userId = req.user.id;
        const taAktif = await getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });

        const semesterId = taAktif.id_tahun_ajaran;
        const indukId = taAktif.id_tahun_ajaran_induk;
        const semester = taAktif.semester;
        const tahunAjaran = taAktif.tahun_ajaran || `${semesterId}`;

        const jenisPenilaian = (req.query.jenis || req.penilaianContext?.jenis || '').toUpperCase();
        if (!['PTS', 'PAS'].includes(jenisPenilaian)) {
            return res.status(400).json({ success: false, message: 'Parameter jenis (PTS/PAS) wajib diisi' });
        }

        const kelasId = await getKelasIdByGuru(userId, semesterId);
        if (!kelasId) return res.status(403).json({ success: false, message: 'Anda tidak memiliki kelas aktif' });

        const [namaKelasRow] = await db.execute('SELECT nama_kelas FROM kelas WHERE id_kelas = ?', [kelasId]);
        const namaKelas = namaKelasRow[0]?.nama_kelas || 'Kelas';

        const [siswaRows] = await db.execute(
            `SELECT s.id_siswa, s.nis, s.nisn, s.nama_lengkap
             FROM siswa s
             INNER JOIN siswa_kelas sk ON s.id_siswa = sk.siswa_id
             WHERE sk.kelas_id = ? AND sk.id_tahun_ajaran_induk = ? AND s.status = 'aktif'
             ORDER BY s.nama_lengkap ASC`,
            [kelasId, indukId]
        );

        const [nilaiRows] = await db.execute(
            `SELECT siswa_id, sakit_pts, izin_pts, alpha_pts, sakit_total, izin_total, alpha_total
             FROM absensi WHERE kelas_id = ? AND id_tahun_ajaran = ?`,
            [kelasId, semesterId]
        );

        const existingAbsensiMap = {};
        nilaiRows.forEach(row => {
            existingAbsensiMap[row.siswa_id] = {
                sakit: jenisPenilaian === 'PAS' ? (row.sakit_total || 0) : (row.sakit_pts || 0),
                izin: jenisPenilaian === 'PAS' ? (row.izin_total || 0) : (row.izin_pts || 0),
                alpha: jenisPenilaian === 'PAS' ? (row.alpha_total || 0) : (row.alpha_pts || 0),
            };
        });

        const { buffer, fileName } = await exports.generateTemplateBuffer({
            namaKelas, jenisPenilaian, semester, tahunAjaran, siswaRows, existingAbsensiMap
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.send(buffer);
    } catch (err) {
        console.error('Error downloadTemplateAbsensi:', err);
        res.status(500).json({ success: false, message: 'Gagal membuat template' });
    }
};