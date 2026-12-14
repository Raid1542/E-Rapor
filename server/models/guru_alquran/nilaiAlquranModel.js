/**
 * Nama File: nilaiAlquranModel.js
 * Fungsi: Model input nilai Al-Qur'an.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 1 Desember 2026
 */

const db = require('../../config/db');

// Ambil daftar siswa aktif dalam kelompok Al-Qur'an
exports.getSiswaKelompok = async (kelompokId, tahunAjaranIndukId) => {
    const [rows] = await db.execute(
        `SELECT s.id_siswa, s.nis, s.nisn, s.nama_lengkap, s.status,
                k.nama_kelas
         FROM anggota_kelompok_alquran ang
         JOIN siswa s ON ang.siswa_id = s.id_siswa
         LEFT JOIN siswa_kelas sk ON s.id_siswa = sk.siswa_id 
                                     AND sk.id_tahun_ajaran_induk = ang.id_tahun_ajaran_induk
         LEFT JOIN kelas k ON sk.kelas_id = k.id_kelas
         WHERE ang.kelompok_id = ? AND ang.id_tahun_ajaran_induk = ? AND s.status = 'aktif'
         ORDER BY s.nama_lengkap ASC`,
        [kelompokId, tahunAjaranIndukId]
    );
    return rows;
};

// Ambil nilai komponen per siswa untuk mapel tertentu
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

// Ambil data rapor Al-Qur'an (PTS & PAS)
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

// Ambil bobot komponen (support transaction connection)
exports.getBobotLengkap = async (kelompokId, mapelId, tahunAjaranId, connection = db) => {
    const [rows] = await connection.execute(
        `SELECT komponen_id, jenis_penilaian, bobot
         FROM konfigurasi_alquran_bobot
         WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND is_active = 1`,
        [kelompokId, mapelId, tahunAjaranId]
    );
    return rows;
};

// Ambil kategori rapor untuk deskripsi
exports.getKategoriUntukDeskripsi = async (kelompokId, mapelId, tahunAjaranId, jenis, connection = db) => {
    const [rows] = await connection.execute(
        `SELECT min_nilai, max_nilai, deskripsi
         FROM konfigurasi_alquran_kategori
         WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ?
           AND jenis_penilaian = ? AND is_active = 1
         ORDER BY urutan ASC`,
        [kelompokId, mapelId, tahunAjaranId, jenis]
    );
    return rows;
};

exports.upsertNilaiDetail = async (siswaId, mapelId, tahunAjaranId, komponenId, nilai, userId, connection = db) => {
    const [existing] = await connection.execute(
        `SELECT id_nilai_detail FROM nilai_detail
         WHERE siswa_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND komponen_id = ?`,
        [siswaId, mapelId, tahunAjaranId, komponenId]
    );
    if (existing.length > 0) {
        await connection.execute(
            'UPDATE nilai_detail SET nilai = ?, updated_at = NOW() WHERE id_nilai_detail = ?',
            [nilai, existing[0].id_nilai_detail]
        );
    } else {
        await connection.execute(
            `INSERT INTO nilai_detail (siswa_id, mapel_id, tahun_ajaran_id, komponen_id, nilai, created_by_user_id)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [siswaId, mapelId, tahunAjaranId, komponenId, nilai, userId]
        );
    }
};

// Insert atau update rapor Al-Qur'an (support transaction connection)
exports.upsertRaporAlquran = async (siswaId, mapelId, kelompokId, tahunAjaranId, semester, jenisPenilaian, nilaiRapor, deskripsi, userId, connection = db) => {
    await connection.execute(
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

// Validasi mapel adalah Al-Qur'an
exports.cekMapelAlquran = async (mapelId) => {
    const [rows] = await db.execute(
        `SELECT id_mata_pelajaran, nama_mapel FROM mata_pelajaran
         WHERE id_mata_pelajaran = ? AND jenis = 'pilihan_alquran'`,
        [mapelId]
    );
    return rows[0] || null;
};

// Hitung rapor berdasarkan bobot per jenis penilaian
exports.hitungRapor = (nilaiMap, bobotRows, jenisPenilaian) => {
    let totalBobot = 0, totalSkor = 0;
    for (const b of bobotRows) {
        if (b.jenis_penilaian !== jenisPenilaian) continue;
        const v = nilaiMap[b.komponen_id];
        if (v === null || v === undefined) continue;
        totalBobot += parseFloat(b.bobot);
        totalSkor += v * parseFloat(b.bobot);
    }
    if (totalBobot === 0) return null;
    return Math.floor(totalSkor / totalBobot);
};

// Cari deskripsi rapor berdasarkan rentang nilai
exports.cariDeskripsi = (rapor, kategoriRows) => {
    if (rapor === null) return '';
    for (const k of kategoriRows) {
        if (rapor >= parseFloat(k.min_nilai) && rapor <= parseFloat(k.max_nilai)) {
            return k.deskripsi;
        }
    }
    return '';
};

// Cek kelengkapan konfigurasi (PTS auto-pass, PAS cek DB)
exports.cekStatusKonfigurasi = async (kelompokId, mapelId, tahunAjaranId, jenisPenilaian) => {
    const jenisUpper = String(jenisPenilaian || '').toUpperCase().trim();
    let bobotStatus;

    // PTS: 1 komponen → otomatis 100%
    if (jenisUpper === 'PTS') {
        bobotStatus = { total: 100, status: 'lengkap' };
    } else {
        // PAS: cek bobot dari DB
        const [bobotRows] = await db.execute(
            `SELECT komponen_id, bobot FROM konfigurasi_alquran_bobot
             WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? 
               AND jenis_penilaian = ? AND is_active = 1`,
            [kelompokId, mapelId, tahunAjaranId, jenisPenilaian]
        );
        const totalBobot = bobotRows.reduce((sum, b) => sum + parseFloat(b.bobot), 0);
        bobotStatus = {
            total: totalBobot,
            status: Math.abs(totalBobot - 100) < 0.01 ? 'lengkap' : 'belum_100'
        };
    }

    // Cek kategori rapor (0-100 tercover)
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

// Ambil semua komponen penilaian
exports.getKomponenPenilaian = async () => {
    const [rows] = await db.execute(
        `SELECT id_komponen, nama_komponen, urutan FROM komponen_penilaian ORDER BY urutan ASC`
    );
    return rows;
};

// Ambil daftar mapel Al-Qur'an (dinamis)
exports.getDaftarMapelAlquran = async () => {
    const [rows] = await db.execute(
        `SELECT id_mata_pelajaran, nama_mapel 
         FROM mata_pelajaran 
         WHERE jenis = 'pilihan_alquran' 
         ORDER BY nama_mapel ASC`
    );
    return rows;
};