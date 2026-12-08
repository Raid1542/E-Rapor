/*
 * Nama File: aturPenilaianModel.js
 * Fungsi: Model konfigurasi penilaian Guru Al-Qur'an (bobot & kategori).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 1 Desember 2026
 */

const db = require('../../config/db');

// Query: ambil semua komponen penilaian
const QUERY_GET_KOMPONEN = `
    SELECT id_komponen, nama_komponen, urutan 
    FROM komponen_penilaian 
    ORDER BY urutan ASC
`;

// Query: ambil bobot per mapel/kelompok/jenis
const QUERY_GET_BOBOT = `
    SELECT komponen_id, bobot 
    FROM konfigurasi_alquran_bobot 
    WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1
`;

// Query: hapus bobot lama sebelum save baru
const QUERY_DELETE_BOBOT = `
    DELETE FROM konfigurasi_alquran_bobot 
    WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ?
`;

// Query: cari nama komponen by IDs
const QUERY_GET_KOMPONEN_BY_IDS = `
    SELECT id_komponen, nama_komponen FROM komponen_penilaian WHERE id_komponen IN (?)
`;

// Query: insert bobot baru
const QUERY_INSERT_BOBOT = `
    INSERT INTO konfigurasi_alquran_bobot 
    (kelompok_id, mapel_id, tahun_ajaran_id, jenis_penilaian, komponen_id, bobot, is_active) 
    VALUES (?, ?, ?, ?, ?, ?, 1)
`;

// Query: ambil kategori per mapel/kelompok/jenis
const QUERY_GET_KATEGORI = `
    SELECT id_kategori, min_nilai, max_nilai, deskripsi, urutan 
    FROM konfigurasi_alquran_kategori 
    WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1 
    ORDER BY urutan ASC, min_nilai DESC
`;

// Query: ambil range kategori untuk cek coverage 0-100
const QUERY_GET_KATEGORI_COVERAGE = `
    SELECT min_nilai, max_nilai 
    FROM konfigurasi_alquran_kategori 
    WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1 
    ORDER BY min_nilai ASC
`;

// Query: cek overlap range kategori
const QUERY_CEK_OVERLAP = `
    SELECT id_kategori, min_nilai, max_nilai, deskripsi 
    FROM konfigurasi_alquran_kategori 
    WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1 
    AND (? <= max_nilai AND ? >= min_nilai)
`;

// Query: insert kategori baru
const QUERY_CREATE_KATEGORI = `
    INSERT INTO konfigurasi_alquran_kategori 
    (kelompok_id, mapel_id, tahun_ajaran_id, jenis_penilaian, min_nilai, max_nilai, deskripsi, urutan, is_active) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
`;

// Query: update kategori
const QUERY_UPDATE_KATEGORI = `
    UPDATE konfigurasi_alquran_kategori 
    SET min_nilai = ?, max_nilai = ?, deskripsi = ?, updated_at = NOW() 
    WHERE id_kategori = ?
`;

// Query: delete kategori by ID
const QUERY_DELETE_KATEGORI = `DELETE FROM konfigurasi_alquran_kategori WHERE id_kategori = ?`;

// Query: ambil periode tahun ajaran aktif
const QUERY_GET_PERIODE_AKTIF = `
    SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, status_pts, status_pas
    FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1
`;

// Ambil semua komponen penilaian (UH1-5, PTS, PAS)
exports.getKomponenPenilaian = async () => {
    try {
        const [rows] = await db.execute(QUERY_GET_KOMPONEN);
        return rows;
    } catch (err) {
        throw new Error('Gagal mengambil komponen penilaian');
    }
};

// Ambil bobot per mapel/kelompok/jenis
exports.getBobot = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    try {
        const [rows] = await db.execute(QUERY_GET_BOBOT, [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]);
        return rows;
    } catch (err) {
        throw new Error('Gagal mengambil bobot');
    }
};

// Simpan bobot dengan transaksi (UH ikut jenis yang di-set, PTS/PAS tetap)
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
            let jenisKomponen;
            if (/^PTS$/i.test(namaKomponen)) jenisKomponen = 'PTS';
            else if (/^PAS$/i.test(namaKomponen)) jenisKomponen = 'PAS';
            else jenisKomponen = jenisPenilaian || 'PTS'; // UH ikut jenis yang di-set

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

// Ambil kategori per mapel/kelompok/jenis
exports.getKategori = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    try {
        const [rows] = await db.execute(QUERY_GET_KATEGORI, [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]);
        return rows;
    } catch (err) {
        throw new Error('Gagal mengambil kategori');
    }
};

// Insert kategori baru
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

// Update kategori by ID
exports.updateKategori = async (id, minNilai, maxNilai, deskripsi) => {
    try {
        await db.execute(QUERY_UPDATE_KATEGORI, [Math.round(minNilai), Math.round(maxNilai), deskripsi, id]);
    } catch (err) {
        throw new Error('Gagal mengupdate kategori');
    }
};

// Delete kategori by ID
exports.deleteKategori = async (id) => {
    try {
        await db.execute(QUERY_DELETE_KATEGORI, [id]);
    } catch (err) {
        throw new Error('Gagal menghapus kategori');
    }
};

// Cek overlap range kategori (excludeId opsional untuk update)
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

// Cek coverage range 0-100 (return gaps yang belum tercover)
exports.cekCoverage0to100 = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    try {
        const [rows] = await db.execute(QUERY_GET_KATEGORI_COVERAGE, [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]);
        const gaps = [];

        if (rows.length === 0) return { covered: false, gaps: ['0-100'] };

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

// Ambil periode tahun ajaran aktif + jenis penilaian aktif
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