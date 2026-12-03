/**
 * Nama File: aturPenilaianModel.js
 * Fungsi: Model konfigurasi penilaian Guru Al-Qur'an (bobot & kategori).
 *         Mengikuti pola guru_bidang_studi/penilaianKategoriModel.js
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 1 Desember 2026
 */

const db = require('../../config/db');

// ====== KONSTANTA QUERY SQL ======
const QUERY_GET_KOMPONEN = `
    SELECT id_komponen, nama_komponen, urutan 
    FROM komponen_penilaian 
    ORDER BY urutan ASC
`;

const QUERY_GET_BOBOT = `
    SELECT komponen_id, bobot 
    FROM konfigurasi_alquran_bobot 
    WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1
`;

const QUERY_DELETE_BOBOT = `
    DELETE FROM konfigurasi_alquran_bobot 
    WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ?
`;

const QUERY_GET_KOMPONEN_BY_IDS = `
    SELECT id_komponen, nama_komponen FROM komponen_penilaian WHERE id_komponen IN (?)
`;

const QUERY_INSERT_BOBOT = `
    INSERT INTO konfigurasi_alquran_bobot 
    (kelompok_id, mapel_id, tahun_ajaran_id, jenis_penilaian, komponen_id, bobot, is_active) 
    VALUES (?, ?, ?, ?, ?, ?, 1)
`;

const QUERY_GET_KATEGORI = `
    SELECT id_kategori, min_nilai, max_nilai, deskripsi, urutan 
    FROM konfigurasi_alquran_kategori 
    WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1 
    ORDER BY urutan ASC, min_nilai DESC
`;

const QUERY_GET_KATEGORI_COVERAGE = `
    SELECT min_nilai, max_nilai 
    FROM konfigurasi_alquran_kategori 
    WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1 
    ORDER BY min_nilai ASC
`;

const QUERY_CEK_OVERLAP = `
    SELECT id_kategori, min_nilai, max_nilai, deskripsi 
    FROM konfigurasi_alquran_kategori 
    WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1 
    AND (? <= max_nilai AND ? >= min_nilai)
`;

const QUERY_CREATE_KATEGORI = `
    INSERT INTO konfigurasi_alquran_kategori 
    (kelompok_id, mapel_id, tahun_ajaran_id, jenis_penilaian, min_nilai, max_nilai, deskripsi, urutan, is_active) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
`;

const QUERY_UPDATE_KATEGORI = `
    UPDATE konfigurasi_alquran_kategori 
    SET min_nilai = ?, max_nilai = ?, deskripsi = ?, updated_at = NOW() 
    WHERE id_kategori = ?
`;

const QUERY_DELETE_KATEGORI = `DELETE FROM konfigurasi_alquran_kategori WHERE id_kategori = ?`;

const QUERY_DELETE_BATCH_KATEGORI = `
    DELETE FROM konfigurasi_alquran_kategori 
    WHERE mapel_id = ? AND kelompok_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ?
`;

const QUERY_INSERT_BATCH_KATEGORI = `
    INSERT INTO konfigurasi_alquran_kategori 
    (mapel_id, kelompok_id, tahun_ajaran_id, jenis_penilaian, min_nilai, max_nilai, deskripsi, urutan, is_active) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
`;

const QUERY_GET_PERIODE_AKTIF = `
    SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, status_pts, status_pas
    FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1
`;

// ====== 1. KOMPONEN PENILAIAN ======
/**
 * Ambil semua komponen penilaian (UH1-5, PTS, PAS).
 * Mengikuti pola getAllKomponenPenilaian di GBS.
 */
exports.getKomponenPenilaian = async () => {
    try {
        const [rows] = await db.execute(QUERY_GET_KOMPONEN);
        return rows;
    } catch (err) {
        throw new Error('Gagal mengambil komponen penilaian');
    }
};

// ====== 2. BOBOT PENILAIAN ======
exports.getBobot = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    try {
        const [rows] = await db.execute(QUERY_GET_BOBOT, [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]);
        return rows;
    } catch (err) {
        throw new Error('Gagal mengambil bobot');
    }
};

/**
 * Simpan bobot dengan transaksi.
 * UH1-5 ikut jenis yang sedang di-set (PTS atau PAS).
 * PTS selalu jenis='PTS', PAS selalu jenis='PAS'.
 */
exports.saveBobot = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian, bobotList) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        await connection.execute(QUERY_DELETE_BOBOT, [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]);

        const komponenIds = bobotList.map(b => b.komponen_id);
        const placeholders = komponenIds.map(() => '?').join(',');
        const [komponenRows] = await connection.execute(
            QUERY_GET_KOMPONEN_BY_IDS.replace('(?)', `(${placeholders})`),
            komponenIds
        );
        const komponenMap = new Map();
        komponenRows.forEach(k => komponenMap.set(k.id_komponen, k.nama_komponen));

        for (const b of bobotList) {
            const namaKomponen = komponenMap.get(b.komponen_id) || '';
            
            // FIX: UH1-5 ikut jenis yang sedang di-set (mirip GBS)
            let jenisKomponen;
            if (/^PTS$/i.test(namaKomponen)) {
                jenisKomponen = 'PTS';
            } else if (/^PAS$/i.test(namaKomponen)) {
                jenisKomponen = 'PAS';
            } else {
                // UH1-5 → ikut jenis yang sedang di-set
                jenisKomponen = jenisPenilaian || 'PTS';
            }
            
            await connection.execute(QUERY_INSERT_BOBOT, [
                kelompokId, mapelId, tahunAjaranId, jenisKomponen, b.komponen_id, parseFloat(b.bobot)
            ]);
        }

        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};

// ====== 3. KATEGORI NILAI ======
exports.getKategori = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    try {
        const [rows] = await db.execute(QUERY_GET_KATEGORI, [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]);
        return rows;
    } catch (err) {
        throw new Error('Gagal mengambil kategori');
    }
};

exports.createKategori = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian, minNilai, maxNilai, deskripsi, urutan) => {
    try {
        const [result] = await db.execute(QUERY_CREATE_KATEGORI, [
            kelompokId, mapelId, tahunAjaranId, jenisPenilaian, Math.round(minNilai), Math.round(maxNilai), deskripsi, urutan
        ]);
        return result.insertId;
    } catch (err) {
        throw new Error('Gagal membuat kategori');
    }
};

exports.updateKategori = async (id, minNilai, maxNilai, deskripsi) => {
    try {
        await db.execute(QUERY_UPDATE_KATEGORI, [Math.round(minNilai), Math.round(maxNilai), deskripsi, id]);
    } catch (err) {
        throw new Error('Gagal mengupdate kategori');
    }
};

exports.deleteKategori = async (id) => {
    try {
        await db.execute(QUERY_DELETE_KATEGORI, [id]);
    } catch (err) {
        throw new Error('Gagal menghapus kategori');
    }
};

// ====== 4. VALIDASI ======
exports.cekOverlapKategori = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian, minNilai, maxNilai, excludeId = null) => {
    try {
        let query = QUERY_CEK_OVERLAP;
        const params = [kelompokId, mapelId, tahunAjaranId, jenisPenilaian, minNilai, maxNilai];
        if (excludeId) {
            query += ' AND id_kategori != ?';
            params.push(excludeId);
        }
        const [rows] = await db.execute(query, params);
        return rows;
    } catch (err) {
        throw new Error('Gagal mengecek overlap kategori');
    }
};

exports.cekCoverage0to100 = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    try {
        const [rows] = await db.execute(QUERY_GET_KATEGORI_COVERAGE, [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]);
        const gaps = [];

        if (rows.length === 0) {
            return { covered: false, gaps: ['0-100'] };
        }

        const nums = rows.map(r => ({
            min: Math.round(parseFloat(r.min_nilai)),
            max: Math.round(parseFloat(r.max_nilai))
        }));

        if (nums[0].min > 0) gaps.push(`0-${nums[0].min - 1}`);
        for (let i = 0; i < nums.length - 1; i++) {
            if (nums[i + 1].min > nums[i].max + 1) {
                gaps.push(`${nums[i].max + 1}-${nums[i + 1].min - 1}`);
            }
        }
        if (nums[nums.length - 1].max < 100) {
            gaps.push(`${nums[nums.length - 1].max + 1}-100`);
        }

        return { covered: gaps.length === 0, gaps };
    } catch (err) {
        throw new Error('Gagal mengecek coverage 0-100');
    }
};

// ====== 5. PERIODE AKTIF ======
exports.getPeriodeAktif = async () => {
    try {
        const [rows] = await db.execute(QUERY_GET_PERIODE_AKTIF);
        if (rows.length === 0) return null;
        const ta = rows[0];
        let jenis = null, status = 'nonaktif';
        if (ta.status_pts === 'aktif') { jenis = 'PTS'; status = 'aktif'; }
        else if (ta.status_pas === 'aktif') { jenis = 'PAS'; status = 'aktif'; }
        else if (ta.status_pts === 'selesai') { jenis = 'PTS'; status = 'selesai'; }
        else if (ta.status_pas === 'selesai') { jenis = 'PAS'; status = 'selesai'; }
        return { ...ta, jenis_penilaian_aktif: jenis, status_penilaian: status };
    } catch (err) {
        throw new Error('Gagal mengambil periode aktif');
    }
};