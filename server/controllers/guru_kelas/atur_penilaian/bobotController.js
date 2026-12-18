/**
 * Nama File: bobotController.js
 * Fungsi: Controller untuk Tab Bobot Penilaian Akademik.
 *         Menangani Auto-Lock saat PTS aktif dan validasi total 100%.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 */

const model = require('../../../models/guru_kelas/atur_penilaian/model');
const { recomputeNilaiAkademik } = require('./helpers');
const db = require('../../../config/db');

// ====== KONSTANTA ======
const TOLERANSI_BOBOT = 0.01; // Toleransi pembulatan desimal

// ====== HELPER VALIDASI INTERNAL ======

/**
 * Validasi total bobot harus tepat 100%.
 */
const validateTotalBobot = (bobotList) => {
    const total = bobotList.reduce((sum, b) => sum + (parseFloat(b.bobot) || 0), 0);
    const valid = Math.abs(total - 100) <= TOLERANSI_BOBOT;
    return {
        valid,
        total,
        message: valid ? '' : `Total bobot harus tepat 100%. Saat ini: ${total.toFixed(2)}%`
    };
};

// ====== ENDPOINTS ======

/**
 * GET /bobot/:mapelId
 * Ambil konfigurasi bobot untuk mapel tertentu.
 * Logic: Jika PTS aktif, kunci bobot (PTS=100, lain=0).
 */
exports.getBobotAkademik = async (req, res) => {
    try {
        const mapelId = parseInt(req.params.mapelId);
        if (isNaN(mapelId) || mapelId <= 0) {
            return res.status(400).json({ success: false, message: 'ID Mapel tidak valid.' });
        }

        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur.' });

        const kelasInfo = await model.getKelasWali(req.user.id, taAktif.id_tahun_ajaran);
        if (!kelasInfo) return res.status(403).json({ success: false, message: 'Anda belum ditugaskan sebagai guru kelas.' });
        const kelasId = kelasInfo.kelas_id;

        // Ambil daftar komponen (UH, PTS, PAS)
        const komponenList = await model.getKomponenPenilaian();
        if (komponenList.length === 0) {
            return res.status(404).json({ success: false, message: 'Komponen penilaian belum diatur.' });
        }

        // 🔒 LOGIC AUTO-LOCK PTS
        if (taAktif.status_pts === 'aktif') {
            const result = komponenList.map(k => ({
                komponen_id: k.id_komponen,
                nama_komponen: k.nama_komponen,
                // Jika nama komponen mengandung "PTS", bobot 100. Selain itu 0.
                bobot: k.nama_komponen.toUpperCase().includes('PTS') ? 100 : 0,
                locked: true
            }));

            return res.json({
                success: true,
                data: result,
                is_locked: true,
                message: 'Bobot terkunci otomatis karena Periode PTS sedang aktif.'
            });
        }

        // Jika tidak terkunci (PAS atau Non-aktif), ambil dari DB
        const bobotRows = await model.getBobot(mapelId, taAktif.id_tahun_ajaran, kelasId);
        
        // Map bobot dari DB ke list komponen
        const bobotMap = new Map();
        bobotRows.forEach(b => bobotMap.set(b.komponen_id, parseFloat(b.bobot) || 0));

        const result = komponenList.map(k => ({
            komponen_id: k.id_komponen,
            nama_komponen: k.nama_komponen,
            bobot: bobotMap.get(k.id_komponen) || 0,
            locked: false
        }));

        res.json({
            success: true,
            data: result,
            is_locked: false
        });

    } catch (err) {
        console.error('Error getBobotAkademik:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil data bobot.' });
    }
};

/**
 * PUT /bobot/:mapelId
 * Update konfigurasi bobot.
 */
exports.updateBobotAkademik = async (req, res) => {
    try {
        const mapelId = parseInt(req.params.mapelId);
        const { bobot_list } = req.body;
        
        if (isNaN(mapelId)) return res.status(400).json({ success: false, message: 'ID Mapel tidak valid.' });
        if (!Array.isArray(bobot_list) || bobot_list.length === 0) {
            return res.status(400).json({ success: false, message: 'Data bobot tidak valid.' });
        }

        const taAktif = await model.getTahunAjaranAktif();
        if (!taAktif) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur.' });

        // 🔒 CEK PERIODE: Tidak boleh edit saat PTS aktif
        if (taAktif.status_pts === 'aktif') {
            return res.status(403).json({ 
                success: false, 
                message: 'Bobot tidak dapat diubah saat periode PTS aktif (Terkunci otomatis).' 
            });
        }

        const kelasInfo = await model.getKelasWali(req.user.id, taAktif.id_tahun_ajaran);
        if (!kelasInfo) return res.status(403).json({ success: false, message: 'Anda belum ditugaskan sebagai guru kelas.' });
        const kelasId = kelasInfo.kelas_id;

        // 1. Validasi Total Bobot
        const totalCheck = validateTotalBobot(bobot_list);
        if (!totalCheck.valid) {
            return res.status(400).json({ success: false, message: totalCheck.message });
        }

        // 2. Simpan (Transaction)
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            // Hapus bobot lama untuk mapel & kelas ini
            await connection.execute(
                `DELETE FROM konfigurasi_mapel_komponen 
                 WHERE mapel_id = ? AND tahun_ajaran_id = ? AND kelas_id = ?`,
                [mapelId, taAktif.id_tahun_ajaran, kelasId]
            );

            // Insert bobot baru
            // Asumsi: bobot disimpan untuk jenis 'PAS' atau umum. Sesuaikan dengan skema DB.
            // Di sini kita simpan dengan jenis 'PAS' sebagai default konfigurasi bobot akhir semester.
            for (const b of bobot_list) {
                await connection.execute(
                    `INSERT INTO konfigurasi_mapel_komponen 
                     (mapel_id, kelas_id, tahun_ajaran_id, komponen_id, bobot, is_active, jenis_penilaian, created_at, updated_at) 
                     VALUES (?, ?, ?, ?, ?, 1, 'PAS', NOW(), NOW())`,
                    [mapelId, kelasId, taAktif.id_tahun_ajaran, b.komponen_id, parseFloat(b.bobot)]
                );
            }

            await connection.commit();
        } catch (dbErr) {
            await connection.rollback();
            throw dbErr;
        } finally {
            connection.release();
        }

        // 3. Recompute Nilai Rapor (Karena bobot berubah, nilai akhir siswa berubah)
        try {
            // Recompute untuk PAS (karena bobot biasanya untuk perhitungan akhir/PAS)
            await recomputeNilaiAkademik(mapelId, kelasId, taAktif.id_tahun_ajaran, 'PAS');
        } catch (recomputeErr) {
            console.warn('Recompute bobot gagal:', recomputeErr.message);
        }

        res.json({
            success: true,
            message: 'Bobot penilaian berhasil disimpan.'
        });

    } catch (err) {
        console.error('Error updateBobotAkademik:', err);
        res.status(500).json({ success: false, message: 'Gagal menyimpan bobot.' });
    }
};