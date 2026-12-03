/**
 * Nama File: dashboardController.js
 * Fungsi: Controller dashboard guru Al-Qur'an.
 *         Menampilkan ringkasan: tahun ajaran, daftar kelompok,
 *         jumlah siswa, mapel yang diampu, progress penilaian,
 *         dan status konfigurasi bobot/kategori.
 *         Pakai field dari middleware global cekTahunAjaranAktif.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 27 November 2026
 */

const db = require('../../config/db');

// ==========================================================================
// GET /dashboard - Ringkasan data guru Al-Qur'an
// ==========================================================================
exports.getDashboardData = async (req, res) => {
    try {
        const userId = req.user.id;
        const taId = req.idSemesterAktif;   
        const semester = req.semesterAktif; 

        // Query kecil untuk 3 field yang TIDAK di-inject middleware global
        const [taRows] = await db.execute(
            `SELECT tahun_ajaran, status_pts, status_pas
             FROM tahun_ajaran WHERE id_tahun_ajaran = ?`,
            [taId]
        );
        const ta = taRows[0];

        // Tentukan jenis penilaian aktif
        let jenisPenilaianAktif = null;
        if (ta.status_pts === 'aktif') jenisPenilaianAktif = 'PTS';
        else if (ta.status_pas === 'aktif') jenisPenilaianAktif = 'PAS';
        else if (ta.status_pts === 'selesai') jenisPenilaianAktif = 'PTS';
        else if (ta.status_pas === 'selesai') jenisPenilaianAktif = 'PAS';

        // 1. Ambil daftar kelompok yang diampu guru ini di TA aktif
        const [kelompokRows] = await db.execute(
            `SELECT k.id_kelompok, k.nama_kelompok, k.sesi, k.kapasitas
             FROM kelompok_alquran k
             WHERE k.user_id = ? AND k.tahun_ajaran_id = ?
             ORDER BY k.nama_kelompok`,
            [userId, taId]
        );

        // 2. Hitung jumlah siswa per kelompok + total
        const kelompokDenganSiswa = [];
        let totalSiswa = 0;

        for (const k of kelompokRows) {
            const [countRows] = await db.execute(
                `SELECT COUNT(*) AS jumlah 
                 FROM anggota_kelompok_alquran 
                 WHERE kelompok_id = ?`,
                [k.id_kelompok]
            );
            const jumlah = countRows[0].jumlah;
            kelompokDenganSiswa.push({
                id_kelompok: k.id_kelompok,
                nama_kelompok: k.nama_kelompok,
                sesi: k.sesi,
                kapasitas: k.kapasitas,
                jumlah_siswa: jumlah
            });
            totalSiswa += jumlah;
        }

        // 3. Ambil mapel Al-Qur'an yang aktif (jenis = pilihan_alquran)
        const [mapelRows] = await db.execute(
            `SELECT id_mata_pelajaran, nama_mapel, kode_mapel, jenis
             FROM mata_pelajaran
             WHERE jenis = 'pilihan_alquran'
             ORDER BY nama_mapel`
        );

        // 4. Hitung progress penilaian per mapel × kelompok
        const progressPerMapel = [];

        for (const mapel of mapelRows) {
            for (const kelompok of kelompokDenganSiswa) {
                // Ambil daftar siswa di kelompok ini
                const [siswaRows] = await db.execute(
                    `SELECT s.id_siswa
                     FROM anggota_kelompok_alquran ang
                     JOIN siswa s ON ang.siswa_id = s.id_siswa
                     WHERE ang.kelompok_id = ? AND s.status = 'aktif'`,
                    [kelompok.id_kelompok]
                );

                const totalSiswaKelompok = siswaRows.length;
                let sudahDinilai = 0;

                if (totalSiswaKelompok > 0) {
                    // Hitung siswa yang sudah punya nilai_rapor_alquran
                    const siswaIds = siswaRows.map(s => s.id_siswa);
                    const placeholders = siswaIds.map(() => '?').join(',');
                    const [nilaiRows] = await db.execute(
                        `SELECT COUNT(DISTINCT siswa_id) AS sudah
                         FROM nilai_rapor_alquran
                         WHERE siswa_id IN (${placeholders})
                           AND mapel_id = ?
                           AND tahun_ajaran_id = ?
                           AND nilai_rapor IS NOT NULL`,
                        [...siswaIds, mapel.id_mata_pelajaran, taId]
                    );
                    sudahDinilai = nilaiRows[0].sudah;
                }

                const persentase = totalSiswaKelompok > 0
                    ? Math.round((sudahDinilai / totalSiswaKelompok) * 100)
                    : 0;

                progressPerMapel.push({
                    id_mapel: mapel.id_mata_pelajaran,
                    nama_mapel: mapel.nama_mapel,
                    id_kelompok: kelompok.id_kelompok,
                    nama_kelompok: kelompok.nama_kelompok,
                    total_siswa: totalSiswaKelompok,
                    sudah_dinilai: sudahDinilai,
                    belum_dinilai: totalSiswaKelompok - sudahDinilai,
                    persentase: persentase
                });
            }
        }

        // 5. Cek status konfigurasi bobot & kategori per mapel × kelompok
        const konfigurasiSummary = [];
        const jenisCek = jenisPenilaianAktif || 'PTS';

        for (const mapel of mapelRows) {
            for (const kelompok of kelompokDenganSiswa) {
                // Cek bobot
                const [bobotRows] = await db.execute(
                    `SELECT komponen_id, bobot FROM konfigurasi_alquran_bobot
                     WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? AND is_active = 1`,
                    [kelompok.id_kelompok, mapel.id_mata_pelajaran, taId]
                );
                const totalBobot = bobotRows.reduce((sum, b) => sum + parseFloat(b.bobot), 0);

                if (Math.abs(totalBobot - 100) >= 0.01) {
                    konfigurasiSummary.push({
                        type: 'missing',
                        title: `Bobot ${mapel.nama_mapel} - ${kelompok.nama_kelompok}`,
                        message: `Total bobot penilaian ${mapel.nama_mapel} untuk ${kelompok.nama_kelompok} belum lengkap (${totalBobot}%). Harap atur bobot agar total = 100%.`,
                        id_mapel: mapel.id_mata_pelajaran
                    });
                }

                // Cek kategori
                const [kategoriRows] = await db.execute(
                    `SELECT min_nilai, max_nilai FROM konfigurasi_alquran_kategori
                     WHERE kelompok_id = ? AND mapel_id = ? AND tahun_ajaran_id = ? 
                       AND jenis_penilaian = ? AND is_active = 1
                     ORDER BY min_nilai ASC`,
                    [kelompok.id_kelompok, mapel.id_mata_pelajaran, taId, jenisCek]
                );

                if (kategoriRows.length === 0) {
                    konfigurasiSummary.push({
                        type: 'missing',
                        title: `Kategori ${mapel.nama_mapel} - ${kelompok.nama_kelompok}`,
                        message: `Kategori nilai ${mapel.nama_mapel} untuk ${kelompok.nama_kelompok} belum dikonfigurasi.`,
                        id_mapel: mapel.id_mata_pelajaran
                    });
                } else {
                    // Cek celah range
                    const sorted = [...kategoriRows].sort((a, b) => parseFloat(a.min_nilai) - parseFloat(b.min_nilai));
                    const celah = [];
                    const firstMin = parseFloat(sorted[0].min_nilai);
                    if (firstMin > 0) celah.push(`0-${Math.floor(firstMin - 1)}`);
                    for (let i = 0; i < sorted.length - 1; i++) {
                        const currentMax = parseFloat(sorted[i].max_nilai);
                        const nextMin = parseFloat(sorted[i + 1].min_nilai);
                        if (nextMin > currentMax + 1) {
                            celah.push(`${Math.floor(currentMax + 1)}-${Math.floor(nextMin - 1)}`);
                        }
                    }
                    const lastMax = parseFloat(sorted[sorted.length - 1].max_nilai);
                    if (lastMax < 100) celah.push(`${Math.floor(lastMax + 1)}-100`);

                    if (celah.length > 0) {
                        konfigurasiSummary.push({
                            type: 'gap',
                            title: `Kategori ${mapel.nama_mapel} - ${kelompok.nama_kelompok}`,
                            message: `Range kategori belum lengkap: ${celah.join(', ')}. Harap lengkapi agar mencakup 0-100.`,
                            id_mapel: mapel.id_mata_pelajaran
                        });
                    }
                }
            }
        }

        const konfigurasiLengkap = konfigurasiSummary.length === 0;

        // 6. Return response
        return res.json({
            success: true,
            data: {
                tahun_ajaran: ta.tahun_ajaran,
                semester: semester,
                status_pts: ta.status_pts,
                status_pas: ta.status_pas,
                jenis_penilaian_aktif: jenisPenilaianAktif,
                jadwal: { pts: null, pas: null },
                total_mapel: mapelRows.length,
                total_kelompok: kelompokDenganSiswa.length,
                total_siswa: totalSiswa,
                kelompok: kelompokDenganSiswa,
                mapel: mapelRows,
                progress_per_mapel: progressPerMapel,
                konfigurasi_lengkap: konfigurasiLengkap,
                konfigurasi_detail: { summary: konfigurasiSummary }
            }
        });
    } catch (err) {
        console.error('Error getDashboardData guru_alquran:', err);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil data dashboard'
        });
    }
};

// ==========================================================================
// GET /tahun-ajaran/aktif - Info singkat tahun ajaran (untuk header)
// ==========================================================================
exports.getTahunAjaranAktif = async (req, res) => {
    try {
        const [taRows] = await db.execute(
            `SELECT id_tahun_ajaran, tahun_ajaran, semester, 
                    status_pts, status_pas 
             FROM tahun_ajaran 
             WHERE status = 'aktif' 
             LIMIT 1`
        );

        if (taRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Tidak ada tahun ajaran aktif'
            });
        }

        return res.json({
            success: true,
            data: taRows[0]
        });
    } catch (err) {
        console.error('Error getTahunAjaranAktif guru_alquran:', err);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil tahun ajaran'
        });
    }
};
