/**
 * Nama File: helpers.js
 * Fungsi: Logika perhitungan ulang (recompute) nilai siswa.
 *         Dipanggil setelah data konfigurasi (kategori/bobot) berubah.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 */

const db = require('../../../config/db');

// ====== HELPER: RECOMPUTE NILAI AKADEMIK ======

/**
 * Hitung ulang nilai rapor akademik untuk SEMUA siswa di kelas tertentu.
 * Logic:
 * 1. Ambil semua nilai komponen (UH, PTS, PAS) siswa.
 * 2. Kalikan dengan bobot.
 * 3. Jumlahkan jadi nilai akhir.
 * 4. Cocokkan dengan kategori (Mumtaz, Jayyid, dll).
 * 5. Update tabel nilai_rapor.
 */
exports.recomputeNilaiAkademik = async (mapelId, kelasId, tahunAjaranId, jenis) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Ambil Bobot
        const [bobotRows] = await connection.execute(
            `SELECT komponen_id, bobot FROM konfigurasi_mapel_komponen 
             WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ?`,
            [mapelId, tahunAjaranId, kelasId]
        );
        
        // Jika belum ada bobot, skip (nanti diurus pas bobot diset)
        if (bobotRows.length === 0) return;

        const bobotMap = new Map();
        bobotRows.forEach(b => bobotMap.set(b.komponen_id, parseFloat(b.bobot) / 100));

        // 2. Ambil Semua Nilai Siswa (Batch)
        const [nilaiRows] = await connection.execute(
            `SELECT siswa_id, komponen_id, nilai 
             FROM nilai_detail 
             WHERE mapel_id = ? AND kelas_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = ?`,
            [mapelId, kelasId, tahunAjaranId, jenis]
        );

        // Group by siswa
        const siswaNilai = {};
        nilaiRows.forEach(n => {
            if (!siswaNilai[n.siswa_id]) siswaNilai[n.siswa_id] = {};
            siswaNilai[n.siswa_id][n.komponen_id] = parseFloat(n.nilai);
        });

        // 3. Hitung & Update
        for (const [siswaId, nilaiMap] of Object.entries(siswaNilai)) {
            let totalNilai = 0;
            let totalBobotTerpakai = 0;

            for (const [komponenId, nilai] of Object.entries(nilaiMap)) {
                const bobot = bobotMap.get(parseInt(komponenId)) || 0;
                // Skip jika nilai NULL/undefined
                if (nilai !== null && nilai !== undefined) {
                    totalNilai += nilai * bobot;
                    totalBobotTerpakai += bobot;
                }
            }

            // Normalisasi jika bobot tidak 100% (jarang terjadi tapi aman)
            const nilaiAkhir = totalBobotTerpakai > 0 ? (totalNilai / totalBobotTerpakai) * 100 : 0;

            // 4. Cari Kategori
            const [kategoriRows] = await connection.execute(
                `SELECT id_config, deskripsi FROM konfigurasi_nilai_rapor 
                 WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ? AND jenis_penilaian = ? 
                 AND ? BETWEEN min_nilai AND max_nilai`,
                [mapelId, tahunAjaranId, kelasId, jenis, nilaiAkhir]
            );

            const deskripsi = kategoriRows.length > 0 ? kategoriRows[0].deskripsi : null;

            // 5. Upsert ke nilai_rapor
            await connection.execute(
                `INSERT INTO nilai_rapor (siswa_id, mapel_id, kelas_id, tahun_ajaran_id, jenis_penilaian, nilai_rapor, deskripsi, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
                 ON DUPLICATE KEY UPDATE nilai_rapor = ?, deskripsi = ?, updated_at = NOW()`,
                [siswaId, mapelId, kelasId, tahunAjaranId, jenis, nilaiAkhir, deskripsi, nilaiAkhir, deskripsi]
            );
        }

        await connection.commit();
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};


// ====== HELPER: RECOMPUTE KOKURIKULER ======

/**
 * Hitung ulang grade kokurikuler untuk SEMUA siswa di kelas.
 * Logic: Cocokkan nilai mentah dengan range grade (A-E).
 */
exports.recomputeNilaiKokurikuler = async (aspekId, kelasId, tahunAjaranId, semester, jenis) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Ambil Semua Grade Config
        const [gradeRows] = await connection.execute(
            `SELECT rentang_min, rentang_max, grade, deskripsi 
             FROM kategori_grade_kokurikuler 
             WHERE id_aspek_kokurikuler = ? AND tahun_ajaran_id = ? AND semester = ? AND kelas_id = ? AND jenis_penilaian = ?`,
            [aspekId, tahunAjaranId, semester, kelasId, jenis]
        );

        // 2. Ambil Nilai Siswa
        const [nilaiRows] = await connection.execute(
            `SELECT siswa_id, nilai FROM nilai_kokurikuler 
             WHERE id_aspek_kokurikuler = ? AND id_kelas = ? AND tahun_ajaran_id = ? AND semester = ? AND jenis_penilaian = ?`,
            [aspekId, kelasId, tahunAjaranId, semester, jenis]
        );

        // 3. Loop & Update
        for (const row of nilaiRows) {
            const nilai = parseFloat(row.nilai);
            if (isNaN(nilai)) continue;

            // Cari grade yang cocok
            const cocok = gradeRows.find(g => nilai >= g.rentang_min && nilai <= g.rentang_max);
            const grade = cocok ? cocok.grade : null;
            const deskripsi = cocok ? cocok.deskripsi : null;

            await connection.execute(
                `INSERT INTO nilai_kokurikuler_rapor (siswa_id, aspek_id, kelas_id, tahun_ajaran_id, semester, jenis_penilaian, grade, deskripsi, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
                 ON DUPLICATE KEY UPDATE grade = ?, deskripsi = ?, updated_at = NOW()`,
                [row.siswa_id, aspekId, kelasId, tahunAjaranId, semester, jenis, grade, deskripsi, grade, deskripsi]
            );
        }

        await connection.commit();
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};


// ====== HELPER: RECOMPUTE DESKRIPSI RAPOR PTS ======

/**
 * Hitung ulang deskripsi otomatis berdasarkan RATA-RATA nilai PTS semua mapel.
 * Logic:
 * 1. Hitung rata-rata nilai rapor PTS siswa (sum nilai / count mapel).
 * 2. Cocokkan dengan kategori deskripsi rata-rata.
 * 3. Simpan ke kolom deskripsi_rata_rata di tabel rapor (atau tabel terpisah).
 */
exports.recomputeDeskripsiRaporPTS = async (kelasId, tahunAjaranId, semester) => {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        // 1. Ambil Config Deskripsi Rata-rata
        const [configRows] = await connection.execute(
            `SELECT rentang_min, rentang_max, deskripsi 
             FROM kategori_deskripsi_rata_rata 
             WHERE tahun_ajaran_id = ? AND semester = ? AND kelas_id = ?`,
            [tahunAjaranId, semester, kelasId]
        );

        // 2. Hitung Rata-rata PTS per Siswa (Query Aggregation)
        // Asumsi: nilai_rapor sudah terisi dari recompute akademik
        const [rataRataRows] = await connection.execute(
            `SELECT siswa_id, AVG(nilai_rapor) as rata2 
             FROM nilai_rapor 
             WHERE kelas_id = ? AND tahun_ajaran_id = ? AND jenis_penilaian = 'PTS' 
             GROUP BY siswa_id`,
            [kelasId, tahunAjaranId]
        );

        // 3. Update Deskripsi
        for (const row of rataRataRows) {
            const rata2 = parseFloat(row.rata2);
            if (isNaN(rata2)) continue;

            const cocok = configRows.find(c => rata2 >= c.rentang_min && rata2 <= c.rentang_max);
            const deskripsi = cocok ? cocok.deskripsi : null;

            // Update ke tabel siswa_kelas atau rapor (sesuaikan dengan skema DB kamu)
            // Contoh: update kolom deskripsi_rata_rata_pts di tabel siswa_kelas
            await connection.execute(
                `UPDATE siswa_kelas SET deskripsi_rata_rata_pts = ?, updated_at = NOW() 
                 WHERE siswa_id = ? AND kelas_id = ? AND tahun_ajaran_id = ?`,
                [deskripsi, row.siswa_id, kelasId, tahunAjaranId]
            );
        }

        await connection.commit();
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};