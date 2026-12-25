/*
 * Nama File: excelImport.js
 * Fungsi: Parsing & import nilai dari Excel untuk Al-Qur'an.
 *         FIX: Return structured errors untuk generate CSV di frontend.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 4 Desember 2026
 * Update: 20 Des 2026 - Errors return structured data (row, nis, nama, komponen, nilai, alasan)
 */

const ExcelJS = require("exceljs");
const model = require("../../../models/guru_alquran/nilaiAlquranModel");

// Parse Excel jadi array 2D
const parseExcelToData = async (fileBuffer) => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(fileBuffer);
    const worksheet = workbook.worksheets[0];
    if (!worksheet)
        throw new Error("File Excel tidak valid atau sheet kosong.");

    const data = [];
    const maxRow = worksheet.rowCount;
    const maxCol = worksheet.columnCount > 0 ? worksheet.columnCount : 10;

    for (let r = 1; r <= maxRow; r++) {
        const row = worksheet.getRow(r);
        const rowData = [];
        for (let c = 1; c <= maxCol; c++) {
            const cell = row.getCell(c);
            let val = cell.value;
            if (val && typeof val === "object" && val.result !== undefined)
                val = val.result;
            if (val && typeof val === "object" && val.richText)
                val = val.richText.map((rt) => rt.text).join("");
            rowData.push(val === null || val === undefined ? "" : val);
        }
        data.push(rowData);
    }
    return data;
};

// Cari baris header (yang ada NIS + Nama)
const findHeaderRow = (data) => {
    for (let i = 0; i < Math.min(10, data.length); i++) {
        const row = data[i].map((c) => String(c).trim().toLowerCase());
        if (row.includes("nis") && row.some((c) => c.includes("nama")))
            return i;
    }
    return -1;
};

// Filter komponen yang boleh diupdate sesuai periode
const getKomponenBolehUpdate = (komponenList, jenis) => {
    if (jenis === "PTS")
        return komponenList.filter((k) => /^PTS$/i.test(k.nama_komponen));
    return komponenList.filter(
        (k) =>
            /^UH[\s\-_]*\d+$/i.test(k.nama_komponen) ||
            /^PAS$/i.test(k.nama_komponen),
    );
};

// Cek apakah file punya minimal 1 nilai yang diisi
const adaNilaiDiFile = (data, dataStartIndex, headers, komponenBolehUpdate) => {
    for (let i = dataStartIndex; i < data.length; i++) {
        const row = data[i];
        if (!row || row.length === 0) continue;
        for (const k of komponenBolehUpdate) {
            const headerIdx = headers.indexOf(k.nama_komponen);
            if (headerIdx < 0) continue;
            const nilaiStr = String(row[headerIdx] || "").trim();
            if (nilaiStr && nilaiStr !== "-" && nilaiStr !== "") return true;
        }
    }
    return false;
};

// ✅ VALIDASI NILAI CELL — Return structured (seragam dengan GBS)
const validateNilaiCell = (nilaiStr, namaKomponen) => {
    const nilai = parseFloat(nilaiStr);
    if (isNaN(nilai))
        return {
            error: true,
            alasan: "Bukan angka valid",
            nilaiRaw: nilaiStr,
            komponen: namaKomponen,
        };
    if (nilai < 0 || nilai > 100)
        return {
            error: true,
            alasan: `Nilai ${nilai} di luar rentang 0-100`,
            nilaiRaw: nilaiStr,
            komponen: namaKomponen,
        };
    return { error: false, nilaiBulat: Math.floor(nilai), komponen: namaKomponen };
};

// ✅ PROSES 1 BARIS — Return structured error/warning (seragam dengan GBS)
const processRow = async ({
    row,
    rowIndex,
    headers,
    idxNIS,
    idxNISN,
    idxNama,
    komponenBolehUpdate,
    siswaMapByNIS,
    connection,
    mapelIdNum,
    semesterId,
    userId,
    nisDiproses,
}) => {
    const nis = String(row[idxNIS] || "").trim();
    const namaSiswa = String(row[idxNama] || "").trim();

    if (!nis)
        return {
            skipped: true,
            warning: {
                row: rowIndex,
                nis: "-",
                nama: namaSiswa,
                komponen: "-",
                nilai: null,
                alasan: "NIS kosong",
            },
        };
    if (nisDiproses.has(nis))
        return {
            skipped: true,
            warning: {
                row: rowIndex,
                nis,
                nama: namaSiswa,
                komponen: "-",
                nilai: null,
                alasan: "NIS duplikat di file Excel",
            },
        };
    nisDiproses.add(nis);

    const siswa = siswaMapByNIS[nis];
    if (!siswa)
        return {
            skipped: true,
            error: {
                row: rowIndex,
                nis,
                nama: namaSiswa,
                komponen: "-",
                nilai: null,
                alasan: "NIS tidak ditemukan di kelompok ini",
            },
        };

    const siswaId = siswa.id_siswa;
    let rowSavedCount = 0;
    let updatedCount = 0;

    for (const k of komponenBolehUpdate) {
        const headerIdx = headers.indexOf(k.nama_komponen);
        if (headerIdx < 0) continue;

        const nilaiStr = String(row[headerIdx] || "").trim();
        if (nilaiStr === "" || nilaiStr === "-") continue;

        // ✅ Gunakan validateNilaiCell (structured)
        const validasi = validateNilaiCell(nilaiStr, k.nama_komponen);
        if (validasi.error) {
            return {
                skipped: true,
                error: {
                    row: rowIndex,
                    nis,
                    nama: namaSiswa,
                    komponen: validasi.komponen,
                    nilai: validasi.nilaiRaw,
                    alasan: validasi.alasan,
                },
            };
        }

        const nilaiBulat = validasi.nilaiBulat;
        const [checkExisting] = await connection.execute(
            `SELECT 1 FROM nilai_detail WHERE siswa_id = ? AND mapel_id = ? AND komponen_id = ? AND tahun_ajaran_id = ?`,
            [siswaId, mapelIdNum, k.id_komponen, semesterId],
        );
        if (checkExisting.length > 0) updatedCount++;

        await connection.execute(
            `INSERT INTO nilai_detail (siswa_id, mapel_id, komponen_id, nilai, tahun_ajaran_id, created_by_user_id)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE nilai = VALUES(nilai), updated_at = NOW()`,
            [
                siswaId,
                mapelIdNum,
                k.id_komponen,
                nilaiBulat,
                semesterId,
                userId,
            ],
        );
        rowSavedCount++;
    }

    return {
        saved: rowSavedCount > 0,
        skipped: rowSavedCount === 0,
        updatedCount,
        rowSavedCount,
    };
};

// Hitung ulang rapor & simpan ke DB
const hitungDanSimpanRapor = async ({
    processedSiswaIds,
    connection,
    mapelIdNum,
    semesterId,
    kelompokIdNum,
    jenis,
    semester,
    userId,
}) => {
    if (processedSiswaIds.length === 0) return;

    const placeholders = processedSiswaIds.map(() => "?").join(",");
    const [nilaiRows] = await connection.execute(
        `SELECT siswa_id, komponen_id, nilai FROM nilai_detail WHERE mapel_id = ? AND tahun_ajaran_id = ? AND siswa_id IN (${placeholders})`,
        [mapelIdNum, semesterId, ...processedSiswaIds],
    );

    let bobotRows = await model.getBobotLengkap(
        kelompokIdNum,
        mapelIdNum,
        semesterId,
        connection,
    );

    // 🔧 FIX: Fallback bobot PTS = 100% jika DB kosong
    if (jenis === "PTS" && bobotRows.length === 0) {
        const komponenList = await model.getKomponenPenilaian();
        const ptsKomponen = komponenList.find((k) =>
            /^PTS$/i.test(k.nama_komponen),
        );
        if (ptsKomponen) {
            bobotRows = [
                {
                    komponen_id: ptsKomponen.id_komponen,
                    jenis_penilaian: "PTS",
                    bobot: 100,
                },
            ];
        }
    }

    const nilaiBySiswa = {};
    nilaiRows.forEach((row) => {
        if (!nilaiBySiswa[row.siswa_id]) nilaiBySiswa[row.siswa_id] = {};
        nilaiBySiswa[row.siswa_id][row.komponen_id] = row.nilai || 0;
    });

    const [katRows] = await connection.execute(
        `SELECT min_nilai, max_nilai, deskripsi FROM konfigurasi_alquran_kategori
         WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ?
           AND jenis_penilaian = ? AND is_active = 1 ORDER BY urutan ASC`,
        [kelompokIdNum, mapelIdNum, semesterId, jenis],
    );

    for (const siswaId of processedSiswaIds) {
        const nilaiSiswa = nilaiBySiswa[siswaId] || {};
        const nilaiRapor = model.hitungRapor(nilaiSiswa, bobotRows, jenis);

        const deskripsi =
            nilaiRapor !== null ? model.cariDeskripsi(nilaiRapor, katRows) : "";

        await connection.execute(
            `INSERT INTO nilai_rapor_alquran 
         (siswa_id, mapel_id, kelompok_id, tahun_ajaran_id, semester, jenis_penilaian, nilai_rapor, deskripsi, created_by_user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE 
            nilai_rapor = VALUES(nilai_rapor), 
            deskripsi = VALUES(deskripsi), 
            updated_at = NOW()`,
            [
                siswaId,
                mapelIdNum,
                kelompokIdNum,
                semesterId,
                semester,
                jenis,
                nilaiRapor,
                deskripsi,
                userId,
            ],
        );
    }
};

// Main: import nilai dari Excel dengan transaction
exports.importNilaiFromExcel = async ({
    fileBuffer,
    mapelIdNum,
    kelompokIdNum,
    semesterId,
    semester,
    tahunAjaranIndukId,
    userId,
    jenis,
}) => {
    const data = await parseExcelToData(fileBuffer);
    if (data.length < 2)
        throw new Error("File Excel kosong atau format tidak valid.");

    const headerRowIndex = findHeaderRow(data);
    if (headerRowIndex === -1)
        throw new Error(
            'Header tidak ditemukan. Pastikan ada kolom "NIS" dan "Nama Siswa".',
        );

    const headers = data[headerRowIndex].map((h) => String(h).trim());
    const dataStartIndex = headerRowIndex + 1;

    const findColIndex = (name) =>
        headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());
    const idxNIS = findColIndex("NIS");
    const idxNISN = findColIndex("NISN");
    const idxNama = findColIndex("Nama Siswa");

    const komponenList = await model.getKomponenPenilaian();
    const komponenBolehUpdate = getKomponenBolehUpdate(komponenList, jenis);

    if (!adaNilaiDiFile(data, dataStartIndex, headers, komponenBolehUpdate)) {
        throw new Error(
            "File tidak valid: Tidak ada nilai yang diisi.\n\nPastikan Anda mengisi minimal 1 kolom nilai (0-100) sebelum mengupload.",
        );
    }

    const siswaRows = await model.getSiswaKelompok(
        kelompokIdNum,
        tahunAjaranIndukId,
    );
    const siswaMapByNIS = {};
    siswaRows.forEach((s) => {
        if (s.nis) siswaMapByNIS[String(s.nis).trim()] = s;
    });

    const connection = await require("../../../config/db").getConnection();
    await connection.beginTransaction();

    try {
        const errors = [];
        const warnings = [];
        let successCount = 0;
        let skippedCount = 0;
        let totalNilaiDisimpan = 0;
        let totalNilaiDiupdate = 0;
        const nisDiproses = new Set();

        for (let i = dataStartIndex; i < data.length; i++) {
            const row = data[i];
            if (!row || row.length === 0) continue;

            const result = await processRow({
                row,
                rowIndex: i + 1,
                headers,
                idxNIS,
                idxNISN,
                idxNama,
                komponenBolehUpdate,
                siswaMapByNIS,
                connection,
                mapelIdNum,
                semesterId,
                userId,
                nisDiproses,
            });

            // ✅ IDENTIK dengan GBS — langsung push structured object
            if (result.error) {
                errors.push(result.error);
                skippedCount++;
            } else if (result.warning) {
                warnings.push(result.warning);
                skippedCount++;
            } else if (result.saved) {
                successCount++;
                totalNilaiDisimpan += result.rowSavedCount;
                totalNilaiDiupdate += result.updatedCount || 0;
            } else {
                skippedCount++;
            }
        }

        const processedSiswaIds = Array.from(nisDiproses)
            .map((nis) => siswaMapByNIS[nis]?.id_siswa)
            .filter(Boolean);
        await hitungDanSimpanRapor({
            processedSiswaIds,
            connection,
            mapelIdNum,
            semesterId,
            kelompokIdNum,
            jenis,
            semester,
            userId,
        });

        await connection.commit();

        let message = "";
        if (successCount > 0) {
            message = `✅ Import berhasil! ${successCount} siswa diproses.\n`;
            message += `📊 Detail: ${totalNilaiDisimpan} nilai disimpan/diperbarui (${totalNilaiDiupdate} nilai lama DITIMPA).\n\n`;
            message += `ℹ️ CATATAN:\n- Kolom kosong TIDAK mengubah nilai lama.\n- Hanya kolom terisi yang diperbarui.`;
        } else {
            message = "⚠️ Tidak ada data nilai yang berhasil diimport.";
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
                // ✅ IDENTIK dengan GBS — structured errors + periode
                errors: errors.length > 0 ? errors.slice(0, 50) : null,
                warnings: warnings.length > 0 ? warnings.slice(0, 10) : null,
                periode: jenis,  // ✅ TAMBAH: untuk nama file CSV di frontend
            },
        };
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};