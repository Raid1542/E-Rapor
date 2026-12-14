/**
 * Nama File: dashboardController.js
 * Fungsi: Controller dashboard guru bidang studi — ringkas, batch processing, payload minim.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 */

const db = require('../../config/db');

// GET /dashboard — ringkasan on-the-point untuk guru bidang studi
exports.getDashboardData = async (req, res) => {
    try {
        const userId = req.user.id;

        // 1. Info tahun ajaran aktif
        const [taRows] = await db.execute(`
            SELECT id_tahun_ajaran, id_tahun_ajaran_induk, tahun_ajaran, semester,
                   status_pts, status_pas, tanggal_pembagian_pts, tanggal_pembagian_pas
            FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1
        `);

        if (taRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Tahun ajaran aktif tidak ditemukan.',
                code: 'NO_ACTIVE_YEAR'
            });
        }

        const ta = taRows[0];
        const semesterId = ta.id_tahun_ajaran;
        const indukId = ta.id_tahun_ajaran_induk;

        // 2. Tentukan jenis penilaian aktif
        let jenisPenilaianAktif = null;
        if (ta.status_pts === 'aktif') jenisPenilaianAktif = 'PTS';
        else if (ta.status_pas === 'aktif') jenisPenilaianAktif = 'PAS';
        else if (ta.status_pts === 'selesai') jenisPenilaianAktif = 'PTS';
        else if (ta.status_pas === 'selesai') jenisPenilaianAktif = 'PAS';

        // 3. Mapel yang diajar + total kelas + total siswa (1 query, bukan loop)
        const [mapelRows] = await db.execute(`
            SELECT 
                mp.id_mata_pelajaran, mp.nama_mapel,
                COUNT(DISTINCT p.kelas_id) AS total_kelas,
                COUNT(DISTINCT sk.siswa_id) AS total_siswa
            FROM pembelajaran p
            JOIN mata_pelajaran mp ON p.mapel_id = mp.id_mata_pelajaran
            LEFT JOIN siswa_kelas sk ON sk.kelas_id = p.kelas_id 
                AND sk.id_tahun_ajaran_induk = ?
            WHERE p.user_id = ? AND p.tahun_ajaran_id = ? AND mp.jenis = 'pilihan'
            GROUP BY mp.id_mata_pelajaran, mp.nama_mapel
            ORDER BY mp.nama_mapel
        `, [indukId, userId, semesterId]);

        if (mapelRows.length === 0) {
            return res.status(403).json({
                success: false,
                message: 'Anda belum ditugaskan mengajar mapel apapun.',
                code: 'NOT_ASSIGNED'
            });
        }

        const totalKelas = mapelRows.reduce((sum, m) => sum + Number(m.total_kelas), 0);
        const totalSiswa = mapelRows.reduce((sum, m) => sum + Number(m.total_siswa), 0);
        const mapelIds = mapelRows.map(m => m.id_mata_pelajaran);

        // 4. Progress per mapel (1 query, bukan loop)
        let progressMap = new Map();
        
        if (jenisPenilaianAktif === 'PTS') {
            const [ptsRows] = await db.execute(`
                SELECT nd.mapel_id, COUNT(DISTINCT nd.siswa_id) AS sudah_dinilai
                FROM nilai_detail nd
                JOIN komponen_penilaian kp ON nd.komponen_id = kp.id_komponen
                WHERE nd.mapel_id IN (${mapelIds.map(() => '?').join(',')}) 
                    AND nd.tahun_ajaran_id = ? 
                    AND kp.nama_komponen = 'PTS' 
                    AND nd.nilai IS NOT NULL
                GROUP BY nd.mapel_id
            `, [...mapelIds, semesterId]);
            
            ptsRows.forEach(r => progressMap.set(r.mapel_id, Number(r.sudah_dinilai)));
        } else if (jenisPenilaianAktif === 'PAS') {
            // Untuk PAS: hitung siswa yang sudah punya semua komponen
            const [totalKomponenRows] = await db.execute(
                'SELECT COUNT(*) AS total FROM komponen_penilaian'
            );
            const totalKomponen = totalKomponenRows[0]?.total || 0;
            
            const [pasRows] = await db.execute(`
                SELECT nd.mapel_id, COUNT(DISTINCT nd.siswa_id) AS sudah_dinilai
                FROM (
                    SELECT nd2.mapel_id, nd2.siswa_id, COUNT(DISTINCT nd2.komponen_id) AS jumlah
                    FROM nilai_detail nd2
                    WHERE nd2.mapel_id IN (${mapelIds.map(() => '?').join(',')})
                        AND nd2.tahun_ajaran_id = ?
                        AND nd2.nilai IS NOT NULL
                    GROUP BY nd2.mapel_id, nd2.siswa_id
                    HAVING COUNT(DISTINCT nd2.komponen_id) = ?
                ) nd
                GROUP BY nd.mapel_id
            `, [...mapelIds, semesterId, totalKomponen]);
            
            pasRows.forEach(r => progressMap.set(r.mapel_id, Number(r.sudah_dinilai)));
        }

        // 5. Konfigurasi — batch processing (2 query, bukan loop)
        const placeholders = mapelIds.map(() => '?').join(',');
        const jenisCek = jenisPenilaianAktif || 'PTS';

        // 5a. Bobot per mapel
        const bobotMap = new Map();
        if (jenisCek !== 'PTS') {
            const [bobotRows] = await db.execute(`
                SELECT mapel_id, SUM(bobot) AS total_bobot
                FROM konfigurasi_mapel_komponen
                WHERE mapel_id IN (${placeholders}) AND tahun_ajaran_id = ? AND is_active = 1
                GROUP BY mapel_id
            `, [...mapelIds, semesterId]);
            
            bobotRows.forEach(b => bobotMap.set(b.mapel_id, parseFloat(b.total_bobot) || 0));
        }

        // 5b. Kategori per mapel
        const kategoriMap = new Map();
        const [kategoriRows] = await db.execute(`
            SELECT mapel_id, min_nilai, max_nilai
            FROM konfigurasi_nilai_rapor
            WHERE mapel_id IN (${placeholders}) AND tahun_ajaran_id = ? AND jenis_penilaian = ?
            ORDER BY mapel_id, min_nilai
        `, [...mapelIds, semesterId, jenisCek]);
        
        kategoriRows.forEach(k => {
            if (!kategoriMap.has(k.mapel_id)) kategoriMap.set(k.mapel_id, []);
            kategoriMap.get(k.mapel_id).push(k);
        });

        // 6. Build response + cek konfigurasi
        const mataPelajaranList = [];
        const konfigurasiSummary = [];

        for (const mapel of mapelRows) {
            const sudahDinilai = progressMap.get(mapel.id_mata_pelajaran) || 0;
            const belumDinilai = Number(mapel.total_siswa) - sudahDinilai;

            // Cek bobot (hanya PAS)
            let bobotLengkap = true;
            if (jenisCek !== 'PTS') {
                const totalBobot = bobotMap.get(mapel.id_mata_pelajaran);
                if (totalBobot === undefined || Math.abs(totalBobot - 100) >= 0.01) {
                    bobotLengkap = false;
                    konfigurasiSummary.push({
                        type: 'missing',
                        title: `Bobot ${mapel.nama_mapel}`,
                        message: `Total bobot ${mapel.nama_mapel} belum lengkap (${totalBobot ?? 0}%). Atur agar total = 100%.`,
                        id_mapel: mapel.id_mata_pelajaran,
                    });
                }
            }

            // Cek kategori
            let kategoriLengkap = true;
            const kategoriForMapel = kategoriMap.get(mapel.id_mata_pelajaran) || [];
            
            if (kategoriForMapel.length === 0) {
                kategoriLengkap = false;
                konfigurasiSummary.push({
                    type: 'missing',
                    title: `Kategori ${mapel.nama_mapel}`,
                    message: `Kategori nilai ${mapel.nama_mapel} belum dikonfigurasi.`,
                    id_mapel: mapel.id_mata_pelajaran,
                });
            } else {
                // Cek gap range 0-100
                const sorted = [...kategoriForMapel].sort((a, b) => parseFloat(a.min_nilai) - parseFloat(b.min_nilai));
                const celah = [];
                const firstMin = parseFloat(sorted[0].min_nilai);
                if (firstMin > 0) celah.push(`0-${Math.floor(firstMin - 1)}`);
                for (let i = 0; i < sorted.length - 1; i++) {
                    const curMax = parseFloat(sorted[i].max_nilai);
                    const nextMin = parseFloat(sorted[i + 1].min_nilai);
                    if (nextMin > curMax + 1) celah.push(`${Math.floor(curMax + 1)}-${Math.floor(nextMin - 1)}`);
                }
                const lastMax = parseFloat(sorted[sorted.length - 1].max_nilai);
                if (lastMax < 100) celah.push(`${Math.floor(lastMax + 1)}-100`);

                if (celah.length > 0) {
                    kategoriLengkap = false;
                    konfigurasiSummary.push({
                        type: 'gap',
                        title: `Kategori ${mapel.nama_mapel}`,
                        message: `Range kategori belum lengkap: ${celah.join(', ')}. Lengkapi agar mencakup 0-100.`,
                        id_mapel: mapel.id_mata_pelajaran,
                    });
                }
            }

            mataPelajaranList.push({
                id: mapel.id_mata_pelajaran,
                nama: mapel.nama_mapel,
                total_kelas: Number(mapel.total_kelas),
                total_siswa: Number(mapel.total_siswa),
                sudah_dinilai: sudahDinilai,
                belum_dinilai: belumDinilai,
                persentase: Number(mapel.total_siswa) > 0 ? Math.round((sudahDinilai / Number(mapel.total_siswa)) * 100) : 0,
                konfigurasi: {
                    bobot: bobotLengkap,
                    kategori: kategoriLengkap,
                    lengkap: bobotLengkap && kategoriLengkap
                }
            });
        }

        // 7. Hitung overall progress
        const totalSudahDinilai = mataPelajaranList.reduce((sum, m) => sum + m.sudah_dinilai, 0);
        const overallProgress = totalSiswa > 0 ? Math.round((totalSudahDinilai / totalSiswa) * 100) : 0;

        // 8. Format jadwal
        const jadwal = {
            pts: ta.tanggal_pembagian_pts
                ? new Date(ta.tanggal_pembagian_pts).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
                : null,
            pas: ta.tanggal_pembagian_pas
                ? new Date(ta.tanggal_pembagian_pas).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
                : null
        };

        // 9. Response — hanya field yang dipakai dashboard
        return res.json({
            success: true,
            data: {
                tahun_ajaran: ta.tahun_ajaran,
                semester: ta.semester,
                status_pts: ta.status_pts || 'nonaktif',
                status_pas: ta.status_pas || 'nonaktif',
                jenis_penilaian_aktif: jenisPenilaianAktif,
                jadwal,
                total_kelas: totalKelas,
                total_siswa: totalSiswa,
                total_mapel: mapelRows.length,
                total_penilaian_dibutuhkan: totalSiswa,
                total_penilaian_ada: totalSudahDinilai,
                overall_progress: overallProgress,
                mata_pelajaran_list: mataPelajaranList,
                konfigurasi_lengkap: konfigurasiSummary.length === 0,
                konfigurasi_detail: { summary: konfigurasiSummary }
            }
        });
    } catch (err) {
        console.error('Error getDashboardData:', err);
        res.status(500).json({ success: false, message: 'Gagal memuat data dashboard' });
    }
};

// GET /tahun-ajaran/aktif — info singkat untuk header global
exports.getTahunAjaranAktif = async (req, res) => {
    try {
        const [taRows] = await db.execute(`
            SELECT id_tahun_ajaran, id_tahun_ajaran_induk, tahun_ajaran, semester, status_pts, status_pas
            FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1
        `);
        if (taRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Tidak ada tahun ajaran aktif' });
        }
        return res.json({ success: true, data: taRows[0] });
    } catch (err) {
        console.error('Error getTahunAjaranAktif:', err);
        return res.status(500).json({ success: false, message: 'Gagal mengambil tahun ajaran' });
    }
};