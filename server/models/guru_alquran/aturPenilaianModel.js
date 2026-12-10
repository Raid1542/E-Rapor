/*
 * Nama File: aturPenilaianModel.js
 * Fungsi: Model konfigurasi penilaian Guru Al-Qur'an (bobot & kategori).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 1 Desember 2026
 */

const db = require('../../config/db');

// ====== QUERIES ======

const QUERIES = {
    GET_ALL_KOMPONEN: `SELECT id_komponen, nama_komponen, urutan FROM komponen_penilaian ORDER BY urutan ASC`,
    GET_KOMPONEN_BY_IDS: `SELECT id_komponen, nama_komponen FROM komponen_penilaian WHERE id_komponen IN (?)`,
    GET_BOBOT: `SELECT komponen_id, bobot FROM konfigurasi_alquran_bobot WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1`,
    DELETE_ALL_BOBOT: `DELETE FROM konfigurasi_alquran_bobot WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ?`,
    INSERT_BOBOT: `INSERT INTO konfigurasi_alquran_bobot (kelompok_id, mapel_id, tahun_ajaran_id, jenis_penilaian, komponen_id, bobot, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`,
    GET_KATEGORI: `SELECT id_kategori, min_nilai, max_nilai, deskripsi, urutan FROM konfigurasi_alquran_kategori WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1 ORDER BY urutan ASC, min_nilai DESC`,
    GET_KATEGORI_COVERAGE: `SELECT min_nilai, max_nilai FROM konfigurasi_alquran_kategori WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1 ORDER BY min_nilai ASC`,
    CEK_OVERLAP: `SELECT id_kategori, min_nilai, max_nilai, deskripsi FROM konfigurasi_alquran_kategori WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1 AND (? <= max_nilai AND ? >= min_nilai)`,
    CREATE_KATEGORI: `INSERT INTO konfigurasi_alquran_kategori (kelompok_id, mapel_id, tahun_ajaran_id, jenis_penilaian, min_nilai, max_nilai, deskripsi, urutan, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    UPDATE_KATEGORI: `UPDATE konfigurasi_alquran_kategori SET min_nilai = ?, max_nilai = ?, deskripsi = ?, updated_at = NOW() WHERE id_kategori = ?`,
    DELETE_KATEGORI: `DELETE FROM konfigurasi_alquran_kategori WHERE id_kategori = ?`,
    DELETE_KATEGORI_BY_JENIS: `DELETE FROM konfigurasi_alquran_kategori WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ?`,
    GET_PERIODE_AKTIF: `SELECT id_tahun_ajaran, id_tahun_ajaran_induk, semester, status_pts, status_pas FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`
};

// ====== KOMPONEN ======

exports.getKomponenPenilaian = async () => {
    const [rows] = await db.execute(QUERIES.GET_ALL_KOMPONEN);
    return rows;
};

exports.getKomponenByIds = async (ids) => {
    const [rows] = await db.execute(QUERIES.GET_KOMPONEN_BY_IDS, [ids]);
    return rows;
};

// ====== BOBOT ======

exports.getBobot = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    const [rows] = await db.execute(QUERIES.GET_BOBOT, [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]);
    return rows;
};

// Simpan bobot: hapus semua bobot lama, insert baru (UH ngikut jenisPenilaian aktif)
exports.saveBobot = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian, bobotList) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // Hapus SEMUA bobot lama (tanpa filter jenis) untuk cegah duplikat
        await connection.execute(QUERIES.DELETE_ALL_BOBOT, [kelompokId, mapelId, tahunAjaranId]);

        // Ambil nama komponen
        const komponenIds = bobotList.map(b => b.komponen_id);
        const komponenRows = await this.getKomponenByIds(komponenIds);
        const komponenMap = new Map();
        komponenRows.forEach(k => komponenMap.set(k.id_komponen, k.nama_komponen));

        // Insert bobot baru
        for (const bobot of bobotList) {
            const namaKomponen = komponenMap.get(bobot.komponen_id) || '';
            let jenisKomponen;

            if (/^PTS$/i.test(namaKomponen)) jenisKomponen = 'PTS';
            else if (/^PAS$/i.test(namaKomponen)) jenisKomponen = 'PAS';
            else jenisKomponen = jenisPenilaian; // UH ngikut yang aktif

            await connection.execute(QUERIES.INSERT_BOBOT, [
                kelompokId, mapelId, tahunAjaranId, jenisKomponen, bobot.komponen_id, parseFloat(bobot.bobot)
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

// ====== KATEGORI ======

exports.getKategori = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    const [rows] = await db.execute(QUERIES.GET_KATEGORI, [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]);
    return rows;
};

exports.createKategori = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian, minNilai, maxNilai, deskripsi, urutan) => {
    const [result] = await db.execute(QUERIES.CREATE_KATEGORI, [
        kelompokId, mapelId, tahunAjaranId, jenisPenilaian,
        Math.round(minNilai), Math.round(maxNilai), deskripsi, urutan
    ]);
    return result.insertId;
};

exports.updateKategori = async (id, minNilai, maxNilai, deskripsi) => {
    await db.execute(QUERIES.UPDATE_KATEGORI, [Math.round(minNilai), Math.round(maxNilai), deskripsi, id]);
};

exports.deleteKategori = async (id) => {
    await db.execute(QUERIES.DELETE_KATEGORI, [id]);
};

exports.deleteKategoriByJenis = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    await db.execute(QUERIES.DELETE_KATEGORI_BY_JENIS, [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]);
};

// Cek overlap (excludeId opsional untuk update)
exports.cekOverlapKategori = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian, minNilai, maxNilai, excludeId = null) => {
    let query = QUERIES.CEK_OVERLAP;
    const params = [kelompokId, mapelId, tahunAjaranId, jenisPenilaian, minNilai, maxNilai];
    if (excludeId) {
        query += ' AND id_kategori != ?';
        params.push(excludeId);
    }
    const [rows] = await db.execute(query, params);
    return rows;
};

// Cek coverage 0-100, return gaps
exports.cekCoverage0to100 = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    const [rows] = await db.execute(QUERIES.GET_KATEGORI_COVERAGE, [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]);
    const gaps = [];

    if (rows.length === 0) return { covered: false, gaps: ['0-100'] };

    const ranges = rows.map(r => ({
        min: Math.round(parseFloat(r.min_nilai)),
        max: Math.round(parseFloat(r.max_nilai))
    }));

    if (ranges[0].min > 0) gaps.push(`0-${ranges[0].min - 1}`);
    for (let i = 0; i < ranges.length - 1; i++) {
        if (ranges[i + 1].min > ranges[i].max + 1) {
            gaps.push(`${ranges[i].max + 1}-${ranges[i + 1].min - 1}`);
        }
    }
    if (ranges[ranges.length - 1].max < 100) {
        gaps.push(`${ranges[ranges.length - 1].max + 1}-100`);
    }

    return { covered: gaps.length === 0, gaps };
};

// ====== PERIODE ======

exports.getPeriodeAktif = async () => {
    const [rows] = await db.execute(QUERIES.GET_PERIODE_AKTIF);
    if (rows.length === 0) return null;

    const ta = rows[0];
    let jenis = null, status = 'nonaktif';

    if (ta.status_pts === 'aktif') { jenis = 'PTS'; status = 'aktif'; }
    else if (ta.status_pas === 'aktif') { jenis = 'PAS'; status = 'aktif'; }
    else if (ta.status_pts === 'selesai') { jenis = 'PTS'; status = 'selesai'; }
    else if (ta.status_pas === 'selesai') { jenis = 'PAS'; status = 'selesai'; }

    return { ...ta, jenis_penilaian_aktif: jenis, status_penilaian: status };
};