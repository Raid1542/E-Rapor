/*
 * Nama File: nilaiAlquranController.js
 * Fungsi: Controller input nilai Al-Qur'an.
 *         Menggunakan req.idSemesterAktif (30009) untuk query siswa & rapor.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 1 Desember 2026
 */

const model = require('../../models/guru_alquran/nilaiAlquranModel');
const db = require('../../config/db');

// ==========================================================================
// HELPER
// ==========================================================================
const getTahunAjaranId = (req) => req.idSemesterAktif || req.tahunAjaranAktif?.id_tahun_ajaran;
const getSemester = (req) => req.penilaianContext?.semester || req.tahunAjaranAktif?.semester;

const cekAksesKelompok = async (userId, kelompokId, tahunAjaranId) => {
    const [rows] = await db.execute(
        `SELECT id_kelompok FROM kelompok_alquran 
         WHERE id_kelompok = ? AND user_id = ? AND tahun_ajaran_id = ?`,
        [kelompokId, userId, tahunAjaranId]
    );
    return rows.length > 0;
};

// ==========================================================================
// 1. GET /nilai/cek-status-kategori
// ==========================================================================
exports.cekStatusKategoriAlquran = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelompok_id: kelompokId } = req.query;
        const tahunAjaranId = getTahunAjaranId(req);
        const userId = req.user.id;
        const jenis = req.penilaianContext?.jenis || 'PTS';

        const hasAccess = await cekAksesKelompok(userId, kelompokId, tahunAjaranId);
        if (!hasAccess) return res.status(403).json({ success: false, message: 'Akses ditolak.' });

        const mapelInfo = await model.cekMapelAlquran(mapelId);
        if (!mapelInfo) return res.status(400).json({ success: false, message: 'Mapel bukan Al-Qur\'an.' });

        // Cek status HANYA untuk jenis penilaian aktif
        const status = await model.cekStatusKonfigurasi(kelompokId, mapelId, tahunAjaranId, jenis);

        return res.json({
            success: true,
            data: {
                configured: status.configured,
                bobot: status.bobot,
                kategori: status.kategori,
                jenis_penilaian: jenis,
                message: status.configured ? 'Konfigurasi lengkap' : 'Konfigurasi belum lengkap'
            }
        });
    } catch (err) {
        console.error('Error cekStatusKategoriAlquran:', err);
        return res.status(500).json({ success: false, message: 'Gagal mengecek status' });
    }
};

// ==========================================================================
// 2. GET /nilai/:kelompokId/:mapelId
// ==========================================================================
exports.getNilaiByKelompokAndMapel = async (req, res) => {
    try {
        const { kelompokId, mapelId } = req.params;
        const tahunAjaranId = getTahunAjaranId(req);
        const userId = req.user.id;

        const [taRows] = await db.execute(
            `SELECT semester, status_pts, status_pas FROM tahun_ajaran WHERE status = 'aktif' LIMIT 1`
        );
        let jenisAktif = req.penilaianContext?.jenis || null;
        let semester = req.penilaianContext?.semester || null;

        if (taRows.length > 0) {
            const ta = taRows[0];
            if (!jenisAktif) {
                if (ta.status_pts === 'aktif') jenisAktif = 'PTS';
                else if (ta.status_pas === 'aktif') jenisAktif = 'PAS';
                else if (ta.status_pts === 'selesai') jenisAktif = 'PTS';
                else if (ta.status_pas === 'selesai') jenisAktif = 'PAS';
            }
            if (!semester) semester = ta.semester;
        }
        if (!jenisAktif) jenisAktif = 'PTS'; // fallback terakhir

        const hasAccess = await cekAksesKelompok(userId, kelompokId, tahunAjaranId);
        if (!hasAccess) return res.status(403).json({ success: false, message: 'Akses ditolak.' });

        const mapelInfo = await model.cekMapelAlquran(mapelId);
        if (!mapelInfo) return res.status(400).json({ success: false, message: 'Mapel bukan Al-Qur\'an.' });

        const siswaRows = await model.getSiswaKelompok(kelompokId, tahunAjaranId);
        const komponenList = await model.getKomponenPenilaian();

        if (siswaRows.length === 0) {
            return res.json({
                success: true, kelompok: kelompokId, nama_mapel: mapelInfo.nama_mapel,
                komponen: komponenList, siswaList: [],
                jenis_penilaian_aktif: jenisAktif,
                semester: semester
            });
        }

        const siswaIds = siswaRows.map(s => s.id_siswa);
        const nilaiRows = await model.getNilaiBySiswaMapel(siswaIds, mapelId, tahunAjaranId);
        const raporRows = await model.getRaporAlquran(siswaIds, mapelId, tahunAjaranId);
        const bobotRows = await model.getBobotLengkap(kelompokId, mapelId, tahunAjaranId);

        const nilaiMap = {};
        nilaiRows.forEach(n => {
            if (!nilaiMap[n.siswa_id]) nilaiMap[n.siswa_id] = {};
            nilaiMap[n.siswa_id][n.komponen_id] = n.nilai;
        });

        const raporPTSMap = new Map();
        const raporPASMap = new Map();
        raporRows.forEach(r => {
            const data = { nilai_rapor: r.nilai_rapor, deskripsi: r.deskripsi, is_locked: r.is_locked || false };
            if (r.jenis_penilaian === 'PTS') raporPTSMap.set(r.siswa_id, data);
            else if (r.jenis_penilaian === 'PAS') raporPASMap.set(r.siswa_id, data);
        });

        const siswaList = siswaRows.map(s => {
            const nilai = nilaiMap[s.id_siswa] || {};
            const raporPTS = raporPTSMap.get(s.id_siswa) || { nilai_rapor: null, deskripsi: '', is_locked: false };
            const raporPAS = raporPASMap.get(s.id_siswa) || { nilai_rapor: null, deskripsi: '', is_locked: false };
            
            return {
                id: s.id_siswa, nama: s.nama_lengkap, nis: s.nis || '-', nisn: s.nisn || '-',
                nilai: { ...nilai },
                nilai_rapor_pts: raporPTS.nilai_rapor, deskripsi_pts: raporPTS.deskripsi, is_locked_pts: raporPTS.is_locked,
                nilai_rapor_pas: raporPAS.nilai_rapor, deskripsi_pas: raporPAS.deskripsi, is_locked_pas: raporPAS.is_locked
            };
        });

        return res.json({
            success: true,
            kelompok: kelompokId,
            nama_mapel: mapelInfo.nama_mapel,
            bobotSudahDiatur: bobotRows.length > 0,
            komponen: komponenList,
            siswaList,
            jenis_penilaian_aktif: jenisAktif, 
            semester: semester                    
        });
    } catch (err) {
        console.error('Error getNilaiByKelompokAndMapel:', err);
        return res.status(500).json({ success: false, message: 'Gagal mengambil data nilai' });
    }
};

// ==========================================================================
// 3. PUT /nilai-komponen/:mapelId/:siswaId
// ==========================================================================
exports.simpanNilaiKomponenBanyak = async (req, res) => {
    try {
        const { mapelId, siswaId } = req.params;
        const { nilai, kelompok_id: kelompokId } = req.body;
        const userId = req.user.id;
        const tahunAjaranId = getTahunAjaranId(req); // 30009
        const semester = getSemester(req);
        const jenis = req.penilaianContext?.jenis || 'PTS';

        if (!nilai || typeof nilai !== 'object') return res.status(400).json({ success: false, message: 'Data nilai tidak valid' });

        const hasAccess = await cekAksesKelompok(userId, kelompokId, tahunAjaranId);
        if (!hasAccess) return res.status(403).json({ success: false, message: 'Akses ditolak.' });

        const mapelInfo = await model.cekMapelAlquran(mapelId);
        if (!mapelInfo) return res.status(400).json({ success: false, message: 'Mapel bukan Al-Qur\'an.' });

        // Cek Status (Hanya jenis aktif)
        const statusCheck = await model.cekStatusKonfigurasi(kelompokId, mapelId, tahunAjaranId, jenis);
        if (!statusCheck.configured) {
            return res.status(400).json({
                success: false,
                message: `Konfigurasi ${jenis} Belum Lengkap. Bobot: ${statusCheck.bobot.total}%, Celah: ${statusCheck.kategori.celah.join(', ')}`,
                code: 'KONFIGURASI_BELUM_LENGKAP'
            });
        }

        // Validasi & Simpan Nilai
        const komponenList = await model.getKomponenPenilaian();
        const validIds = new Set(komponenList.map(k => k.id_komponen));

        for (const [kIdStr, val] of Object.entries(nilai)) {
            const kId = parseInt(kIdStr, 10);
            if (!validIds.has(kId)) return res.status(400).json({ success: false, message: `Komponen ${kId} tidak valid.` });
            if (val === null || val === undefined || val === '') continue;

            const numVal = parseInt(val, 10);
            if (isNaN(numVal) || numVal < 0 || numVal > 100) return res.status(400).json({ success: false, message: `Nilai harus 0-100.` });

            await model.upsertNilaiDetail(siswaId, mapelId, tahunAjaranId, kId, numVal, userId);
        }

        // Hitung Rapor (Hanya untuk jenis aktif)
        const [detailRows] = await db.execute(
            `SELECT komponen_id, nilai FROM nilai_detail WHERE siswa_id = ? AND mapel_id = ? AND tahun_ajaran_id = ?`,
            [siswaId, mapelId, tahunAjaranId]
        );
        const nilaiFromDB = {};
        detailRows.forEach(r => { if (r.nilai != null) nilaiFromDB[r.komponen_id] = parseFloat(r.nilai); });

        const bobotRows = await model.getBobotLengkap(kelompokId, mapelId, tahunAjaranId);
        
        // PENTING: hitungRapor sekarang filter berdasarkan 'jenis'
        const nilaiRapor = model.hitungRapor(nilaiFromDB, bobotRows, jenis);

        if (nilaiRapor !== null) {
            const katRows = await model.getKategoriUntukDeskripsi(kelompokId, mapelId, tahunAjaranId, jenis);
            const deskripsi = model.cariDeskripsi(nilaiRapor, katRows);
            
            // Simpan Rapor (UNIQUE KEY akan handle update/insert)
            await model.upsertRaporAlquran(siswaId, mapelId, kelompokId, tahunAjaranId, semester, jenis, nilaiRapor, deskripsi, userId);
        }

        return res.json({ success: true, message: 'Nilai disimpan', nilai_rapor: nilaiRapor });
    } catch (err) {
        console.error('Error simpanNilaiKomponenBanyak:', err);
        return res.status(500).json({ success: false, message: 'Gagal menyimpan nilai' });
    }
};