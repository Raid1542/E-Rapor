/*
 * Nama File: nilaiAlquranModel.js
 * Fungsi: Model input nilai Al-Qur'an.
 *         Logika disesuaikan dengan UNIQUE KEY (siswa, mapel, kelompok, tahun_ajaran, jenis).
 *         Bobot dihitung terpisah per Jenis Penilaian (PTS/PAS).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 1 Desember 2026
 */

const db = require('../../config/db');

// ==========================================================================
// 1. SISWA DALAM KELOMPOK
// ==========================================================================
// tahunAjaranId di sini adalah ID Semester (misal: 30009)
exports.getSiswaKelompok = async (kelompokId, tahunAjaranId) => {
    const [rows] = await db.execute(
        `SELECT s.id_siswa, s.nis, s.nisn, s.nama_lengkap, s.status
         FROM anggota_kelompok_alquran ang
         JOIN siswa s ON ang.siswa_id = s.id_siswa
         WHERE ang.kelompok_id = ? AND ang.tahun_ajaran_id = ? AND s.status = 'aktif'
         ORDER BY s.nama_lengkap ASC`,
        [kelompokId, tahunAjaranId]
    );
    return rows;
};

// ==========================================================================
// 2. NILAI KOMPONEN
// ==========================================================================
exports.getNilaiBySiswaMapel = async (siswaIds, mapelId, tahunAjaranId) => {
    if (!siswaIds || siswaIds.length === 0) return [];
    const placeholders = siswaIds.map(() => '?').join(',');
    const [rows] = await db.execute(
        `SELECT siswa_id, komponen_id, nilai
         FROM nilai_detail
         WHERE siswa_id IN (${placeholders})
           AND mapel_id = ? AND tahun_ajaran_id = ?`,
        [...siswaIds, mapelId, tahunAjaranId]
    );
    return rows;
};

// ==========================================================================
// 3. RAPOR AL-QUR'AN
// ==========================================================================
// Filter berdasarkan jenis_penilaian (PTS/PAS) karena itu bagian dari UNIQUE KEY
exports.getRaporAlquran = async (siswaIds, mapelId, tahunAjaranId) => {
    if (!siswaIds || siswaIds.length === 0) return [];
    const placeholders = siswaIds.map(() => '?').join(',');
    const [rows] = await db.execute(
        `SELECT siswa_id, nilai_rapor, deskripsi, jenis_penilaian, is_locked
         FROM nilai_rapor_alquran
         WHERE siswa_id IN (${placeholders})
           AND mapel_id = ? AND tahun_ajaran_id = ?`,
        [...siswaIds, mapelId, tahunAjaranId]
    );
    return rows;
};

// ==========================================================================
// 4. BOBOT LENGKAP
// ==========================================================================
exports.getBobotLengkap = async (kelompokId, mapelId, tahunAjaranId) => {
    const [rows] = await db.execute(
        `SELECT komponen_id, jenis_penilaian, bobot
         FROM konfigurasi_alquran_bobot
         WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND is_active = 1`,
        [kelompokId, mapelId, tahunAjaranId]
    );
    return rows;
};

// ==========================================================================
// 5. KATEGORI
// ==========================================================================
exports.getKategoriUntukDeskripsi = async (kelompokId, mapelId, tahunAjaranId, jenis) => {
    const [rows] = await db.execute(
        `SELECT min_nilai, max_nilai, deskripsi
         FROM konfigurasi_alquran_kategori
         WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ?
           AND jenis_penilaian = ? AND is_active = 1
         ORDER BY urutan ASC`,
        [kelompokId, mapelId, tahunAjaranId, jenis]
    );
    return rows;
};

// ==========================================================================
// 6. UPSERT NILAI DETAIL
// ==========================================================================
exports.upsertNilaiDetail = async (siswaId, mapelId, tahunAjaranId, komponenId, nilai, userId) => {
    const [existing] = await db.execute(
        `SELECT id_nilai_detail FROM nilai_detail
         WHERE siswa_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND komponen_id = ?`,
        [siswaId, mapelId, tahunAjaranId, komponenId]
    );
    if (existing.length > 0) {
        await db.execute(
            'UPDATE nilai_detail SET nilai = ?, updated_at = NOW() WHERE id_nilai_detail = ?',
            [nilai, existing[0].id_nilai_detail]
        );
    } else {
        await db.execute(
            `INSERT INTO nilai_detail (siswa_id, mapel_id, tahun_ajaran_id, komponen_id, nilai, created_by_user_id)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [siswaId, mapelId, tahunAjaranId, komponenId, nilai, userId]
        );
    }
};

// ==========================================================================
// 7. UPSERT RAPOR (Sesuai UNIQUE KEY: siswa, mapel, kelompok, tahun_ajaran, jenis)
// ==========================================================================
exports.upsertRaporAlquran = async (siswaId, mapelId, kelompokId, tahunAjaranId, semester, jenisPenilaian, nilaiRapor, deskripsi, userId) => {
    await db.execute(
        `INSERT INTO nilai_rapor_alquran 
         (siswa_id, mapel_id, kelompok_id, tahun_ajaran_id, semester, jenis_penilaian, nilai_rapor, deskripsi, created_by_user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE 
            nilai_rapor = VALUES(nilai_rapor), 
            deskripsi = VALUES(deskripsi), 
            updated_at = NOW()`,
        [siswaId, mapelId, kelompokId, tahunAjaranId, semester, jenisPenilaian, nilaiRapor, deskripsi, userId]
    );
};

// ==========================================================================
// 8. CEK MAPEL
// ==========================================================================
exports.cekMapelAlquran = async (mapelId) => {
    const [rows] = await db.execute(
        `SELECT id_mata_pelajaran, nama_mapel FROM mata_pelajaran
         WHERE id_mata_pelajaran = ? AND jenis = 'pilihan_alquran'`,
        [mapelId]
    );
    return rows[0] || null;
};

// ==========================================================================
// 9. HITUNG RAPOR (DIFILTER PER JENIS PENILAIAN)
// ==========================================================================
exports.hitungRapor = (nilaiMap, bobotRows, jenisPenilaian) => {
    let totalBobot = 0, totalSkor = 0;
    for (const b of bobotRows) {
        // PENTING: Hanya hitung bobot untuk jenis penilaian saat ini (PTS atau PAS)
        if (b.jenis_penilaian !== jenisPenilaian) continue;
        
        const v = nilaiMap[b.komponen_id];
        if (v === null || v === undefined) continue;
        totalBobot += parseFloat(b.bobot);
        totalSkor += v * parseFloat(b.bobot);
    }
    if (totalBobot === 0) return null;
    return Math.round(totalSkor / totalBobot);
};

// ==========================================================================
// 10. CARI DESKRIPSI
// ==========================================================================
exports.cariDeskripsi = (rapor, kategoriRows) => {
    if (rapor === null) return '';
    for (const k of kategoriRows) {
        if (rapor >= parseFloat(k.min_nilai) && rapor <= parseFloat(k.max_nilai)) {
            return k.deskripsi;
        }
    }
    return '';
};

// ==========================================================================
// 11. CEK STATUS KONFIGURASI (DIFILTER PER JENIS PENILAIAN)
// ==========================================================================
exports.cekStatusKonfigurasi = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    // 1. Cek Bobot (Hanya untuk jenis ini)
    const [bobotRows] = await db.execute(
        `SELECT komponen_id, bobot FROM konfigurasi_alquran_bobot
         WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? 
           AND jenis_penilaian = ? AND is_active = 1`,
        [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]
    );
    const totalBobot = bobotRows.reduce((sum, b) => sum + parseFloat(b.bobot), 0);
    const bobotStatus = {
        total: totalBobot,
        status: Math.abs(totalBobot - 100) < 0.01 ? 'lengkap' : 'belum_100'
    };

    // 2. Cek Kategori (Hanya untuk jenis ini)
    const [kategoriRows] = await db.execute(
        `SELECT min_nilai, max_nilai FROM konfigurasi_alquran_kategori
         WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? 
           AND jenis_penilaian = ? AND is_active = 1
         ORDER BY min_nilai ASC`,
        [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]
    );

    const celah = [];
    if (kategoriRows.length === 0) {
        celah.push('0-100 (belum ada kategori)');
    } else {
        const sorted = [...kategoriRows].sort((a, b) => parseFloat(a.min_nilai) - parseFloat(b.min_nilai));
        const firstMin = parseFloat(sorted[0].min_nilai);
        if (firstMin > 0) celah.push(`0-${Math.floor(firstMin - 1)}`);
        for (let i = 0; i < sorted.length - 1; i++) {
            const currentMax = parseFloat(sorted[i].max_nilai);
            const nextMin = parseFloat(sorted[i + 1].min_nilai);
            if (nextMin > currentMax + 1) celah.push(`${Math.floor(currentMax + 1)}-${Math.floor(nextMin - 1)}`);
        }
        const lastMax = parseFloat(sorted[sorted.length - 1].max_nilai);
        if (lastMax < 100) celah.push(`${Math.floor(lastMax + 1)}-100`);
    }

    const kategoriStatus = { covered: celah.length === 0, celah: celah };
    const configured = bobotStatus.status === 'lengkap' && kategoriStatus.covered;

    return { configured, bobot: bobotStatus, kategori: kategoriStatus };
};

// ==========================================================================
// 12. AMBIL KOMPONEN
// ==========================================================================
exports.getKomponenPenilaian = async () => {
    const [rows] = await db.execute(
        `SELECT id_komponen, nama_komponen, urutan FROM komponen_penilaian ORDER BY urutan ASC`
    );
    return rows;
};