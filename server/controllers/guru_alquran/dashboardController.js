/*
 * Nama File: dashboardController.js
 * Fungsi: Controller dashboard guru Al-Qur'an — ringkas, 6 query, payload minim.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 4 Desember 2026
 */

const db = require('../../config/db');

// GET /dashboard — ringkasan on-the-point untuk guru Al-Qur'an
exports.getDashboardData = async (req, res) => {
    try {
        const userId = req.user.id;
        const taIndukId = req.idTahunAjaranInduk;
        const semesterId = req.idSemesterAktif;

        // 1. Info tahun ajaran + tentukan jenis penilaian aktif
        const [taRows] = await db.execute(
            `SELECT status_pts, status_pas FROM tahun_ajaran WHERE id_tahun_ajaran = ?`,
            [semesterId]
        );
        const ta = taRows[0];
        if (!ta) {
            return res.status(404).json({ success: false, message: 'Tahun ajaran aktif tidak ditemukan' });
        }

        let jenisPenilaianAktif = null;
        if (ta.status_pts === 'aktif') jenisPenilaianAktif = 'PTS';
        else if (ta.status_pas === 'aktif') jenisPenilaianAktif = 'PAS';
        else if (ta.status_pts === 'selesai') jenisPenilaianAktif = 'PTS';
        else if (ta.status_pas === 'selesai') jenisPenilaianAktif = 'PAS';

        // 2. Kelompok + jumlah siswa AKTIF per kelompok (1 query, bukan loop)
        const [kelompokRows] = await db.execute(
            `SELECT k.id_kelompok, k.nama_kelompok,
                    COUNT(s.id_siswa) AS jumlah_siswa
             FROM kelompok_alquran k
             LEFT JOIN anggota_kelompok_alquran a ON a.kelompok_id = k.id_kelompok
             LEFT JOIN siswa s ON s.id_siswa = a.siswa_id AND s.status = 'aktif'
             WHERE k.user_id = ? AND k.id_tahun_ajaran_induk = ?
             GROUP BY k.id_kelompok, k.nama_kelompok
             ORDER BY k.nama_kelompok`,
            [userId, taIndukId]
        );

        const totalKelompok = kelompokRows.length;
        const totalSiswa = kelompokRows.reduce((sum, k) => sum + Number(k.jumlah_siswa), 0);
        const kelompokIds = kelompokRows.map((k) => k.id_kelompok);

        // 3. Jumlah mapel Al-Qur'an aktif
        const [mapelRows] = await db.execute(
            `SELECT COUNT(*) AS total FROM mata_pelajaran WHERE jenis = 'pilihan_alquran'`
        );
        const totalMapel = mapelRows[0].total;

        // 4. Progress per mapel × kelompok (1 query CROSS JOIN, bukan loop N×M)
        const [progressRows] = await db.execute(
            `SELECT
                k.id_kelompok, k.nama_kelompok,
                m.id_mata_pelajaran AS id_mapel, m.nama_mapel,
                COUNT(DISTINCT s.id_siswa) AS total_siswa,
                COUNT(DISTINCT nr.siswa_id) AS sudah_dinilai
             FROM kelompok_alquran k
             CROSS JOIN mata_pelajaran m
             LEFT JOIN anggota_kelompok_alquran a ON a.kelompok_id = k.id_kelompok
             LEFT JOIN siswa s ON s.id_siswa = a.siswa_id AND s.status = 'aktif'
             LEFT JOIN nilai_rapor_alquran nr
                 ON nr.siswa_id = s.id_siswa
                 AND nr.mapel_id = m.id_mata_pelajaran
                 AND nr.tahun_ajaran_id = ?
                 AND nr.nilai_rapor IS NOT NULL
             WHERE k.user_id = ? AND k.id_tahun_ajaran_induk = ? AND m.jenis = 'pilihan_alquran'
             GROUP BY k.id_kelompok, m.id_mata_pelajaran
             ORDER BY m.nama_mapel, k.nama_kelompok`,
            [semesterId, userId, taIndukId]
        );

        const progressPerMapel = progressRows.map((r) => {
            const total = Number(r.total_siswa);
            const sudah = Number(r.sudah_dinilai);
            return {
                id_mapel: r.id_mapel,
                nama_mapel: r.nama_mapel,
                id_kelompok: r.id_kelompok,
                nama_kelompok: r.nama_kelompok,
                total_siswa: total,
                sudah_dinilai: sudah,
                belum_dinilai: total - sudah,
                persentase: total > 0 ? Math.round((sudah / total) * 100) : 0,
            };
        });

        // 5. Konfigurasi summary — ambil bobot & kategori sekali, proses di JS
        const konfigurasiSummary = [];
        const jenisCek = jenisPenilaianAktif || 'PTS';
        const placeholders = kelompokIds.map(() => '?').join(',');

        // 🔧 FIX: Peta total bobot per (kelompok, mapel) — filter jenis_penilaian
        const bobotMap = new Map();
        if (jenisCek !== 'PTS' && kelompokIds.length > 0) {
            const [bobotRows] = await db.execute(
                `SELECT kelompok_id, mapel_id, SUM(bobot) AS total_bobot
                 FROM konfigurasi_alquran_bobot
                 WHERE tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1 AND kelompok_id IN (${placeholders})
                 GROUP BY kelompok_id, mapel_id`,
                [semesterId, jenisCek, ...kelompokIds]
            );
            bobotRows.forEach((b) => bobotMap.set(`${b.kelompok_id}-${b.mapel_id}`, parseFloat(b.total_bobot) || 0));
        }

        // Peta kategori per (kelompok, mapel)
        const kategoriMap = new Map();
        if (kelompokIds.length > 0) {
            const [kategoriRows] = await db.execute(
                `SELECT kelompok_id, mapel_id, min_nilai, max_nilai
                 FROM konfigurasi_alquran_kategori
                 WHERE tahun_ajaran_id = ? AND jenis_penilaian = ? AND is_active = 1 AND kelompok_id IN (${placeholders})`,
                [semesterId, jenisCek, ...kelompokIds]
            );
            kategoriRows.forEach((k) => {
                const key = `${k.kelompok_id}-${k.mapel_id}`;
                if (!kategoriMap.has(key)) kategoriMap.set(key, []);
                kategoriMap.get(key).push(k);
            });
        }

        // Evaluasi tiap kombinasi dari progress (tanpa query tambahan)
        for (const item of progressPerMapel) {
            const key = `${item.id_kelompok}-${item.id_mapel}`;

            // Cek bobot (hanya saat PAS)
            if (jenisCek !== 'PTS') {
                const totalBobot = bobotMap.get(key);
                if (totalBobot === undefined || Math.abs(totalBobot - 100) >= 0.01) {
                    konfigurasiSummary.push({
                        type: 'missing',
                        title: `Bobot ${item.nama_mapel} - ${item.nama_kelompok}`,
                        message: `Total bobot ${item.nama_mapel} untuk ${item.nama_kelompok} belum lengkap (${totalBobot ?? 0}%). Atur agar total = 100%.`,
                        id_mapel: item.id_mapel,
                    });
                }
            }

            // Cek celah kategori 0-100
            const kategoriRows = kategoriMap.get(key) || [];
            if (kategoriRows.length === 0) {
                konfigurasiSummary.push({
                    type: 'missing',
                    title: `Kategori ${item.nama_mapel} - ${item.nama_kelompok}`,
                    message: `Kategori nilai ${item.nama_mapel} untuk ${item.nama_kelompok} belum dikonfigurasi.`,
                    id_mapel: item.id_mapel,
                });
            } else {
                const sorted = [...kategoriRows].sort((a, b) => parseFloat(a.min_nilai) - parseFloat(b.min_nilai));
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
                    konfigurasiSummary.push({
                        type: 'gap',
                        title: `Kategori ${item.nama_mapel} - ${item.nama_kelompok}`,
                        message: `Range kategori belum lengkap: ${celah.join(', ')}. Lengkapi agar mencakup 0-100.`,
                        id_mapel: item.id_mapel,
                    });
                }
            }
        }

        // 6. Response — hanya field yang dipakai dashboard (on the point)
        return res.json({
            success: true,
            data: {
                jenis_penilaian_aktif: jenisPenilaianAktif,
                total_mapel: totalMapel,
                total_kelompok: totalKelompok,
                total_siswa: totalSiswa,
                progress_per_mapel: progressPerMapel,
                konfigurasi_lengkap: konfigurasiSummary.length === 0,
                konfigurasi_detail: { summary: konfigurasiSummary },
            },
        });
    } catch (err) {
        console.error('Error getDashboardData guru_alquran:', err);
        return res.status(500).json({ success: false, message: 'Gagal mengambil data dashboard' });
    }
};

// GET /tahun-ajaran/aktif — info singkat untuk header global
exports.getTahunAjaranAktif = async (req, res) => {
    try {
        const [taRows] = await db.execute(
            `SELECT id_tahun_ajaran, tahun_ajaran, semester, status_pts, status_pas
             FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`
        );
        if (taRows.length === 0) {
            return res.status(404).json({ success: false, message: 'Tidak ada tahun ajaran aktif' });
        }
        return res.json({ success: true, data: taRows[0] });
    } catch (err) {
        console.error('Error getTahunAjaranAktif guru_alquran:', err);
        return res.status(500).json({ success: false, message: 'Gagal mengambil tahun ajaran' });
    }
};