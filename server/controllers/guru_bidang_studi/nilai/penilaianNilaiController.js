/*
 * Nama File: penilaianNilaiController.js
 * Fungsi: Controller input nilai GBS (tipis, delegasi ke model + helper).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 */

const db = require('../../../config/db');
const model = require('../../../models/guru_bidang_studi/penilaianNilaiModel');
const { generateTemplateBuffer, filterKomponenPerPeriode } = require('./excelTemplate');
const { importNilaiFromExcel } = require('./excelImport');

// Helper: ambil context dari request
const getContext = (req) => ({
    userId: req.user.id,
    semesterId: req.idSemesterAktif,
    indukId: req.idTahunAjaranInduk,
    semester: req.penilaianContext?.semester,
    jenis: req.penilaianContext?.jenis || 'PTS',
    statusPTS: req.penilaianContext?.status_pts,
    statusPAS: req.penilaianContext?.status_pas,
});

// GET /nilai/:mapelId/:kelasId
exports.getNilaiByMapelAndKelas = async (req, res) => {
    try {
        const { mapelId, kelasId } = req.params;
        const { userId, semesterId, indukId } = getContext(req);
        const mapelIdNum = parseInt(mapelId, 10), kelasIdNum = parseInt(kelasId, 10);

        if (isNaN(mapelIdNum) || isNaN(kelasIdNum)) return res.status(400).json({ success: false, message: 'ID tidak valid' });

        const ta = await model.getTahunAjaranAktif();
        if (!ta) return res.status(500).json({ success: false, message: 'Tahun ajaran aktif tidak ditemukan' });

        const jenisAktif = ta.status_pts === 'aktif' ? 'PTS' : ta.status_pas === 'aktif' ? 'PAS' : null;

        const hasAccess = await model.validateAkses(userId, mapelIdNum, kelasIdNum, semesterId);
        if (!hasAccess) return res.status(403).json({ success: false, message: 'Anda tidak mengajar mata pelajaran ini di kelas ini' });

        const kelasNama = await model.getNamaKelas(kelasIdNum);
        const siswaRows = await model.getSiswaByKelas(kelasIdNum, indukId);
        const komponenList = await model.getKomponenPenilaian();

        if (siswaRows.length === 0) {
            return res.json({ success: true, siswaList: [], komponen: komponenList, kelas: kelasNama, jenis_penilaian_aktif: jenisAktif, bobot_sudah_diatur: false });
        }

        const siswaIds = siswaRows.map(s => s.id_siswa);
        const nilaiRows = await model.getNilaiBySiswaMapel(siswaIds, mapelIdNum, semesterId);
        const raporRows = await model.getRapor(mapelIdNum, semesterId, ta.semester);

        const nilaiMap = {};
        nilaiRows.forEach(n => {
            if (!nilaiMap[n.siswa_id]) nilaiMap[n.siswa_id] = {};
            nilaiMap[n.siswa_id][n.komponen_id] = n.nilai !== null ? Math.round(parseFloat(n.nilai)) : null;
        });

        const raporPTSMap = new Map(), raporPASMap = new Map();
        raporRows.forEach(r => {
            const rounded = r.nilai_rapor !== null ? Math.round(parseFloat(r.nilai_rapor)) : null;
            const data = { nilai_rapor: rounded, deskripsi: r.deskripsi, is_locked: r.is_locked || false };
            if (r.jenis_penilaian === 'PTS') raporPTSMap.set(r.siswa_id, data);
            else if (r.jenis_penilaian === 'PAS') raporPASMap.set(r.siswa_id, data);
        });

        const siswaList = siswaRows.map(s => {
            const nilai = nilaiMap[s.id_siswa] || {};
            const raporPTS = raporPTSMap.get(s.id_siswa) || { nilai_rapor: null, deskripsi: '', is_locked: false };
            const raporPAS = raporPASMap.get(s.id_siswa) || { nilai_rapor: null, deskripsi: '', is_locked: false };
            return {
                id: s.id_siswa, nama: s.nama_lengkap, nis: s.nis || '-', nisn: s.nisn || '-', kelas: s.nama_kelas || '-',
                nilai: { ...nilai },
                nilai_rapor_pts: raporPTS.nilai_rapor, deskripsi_pts: raporPTS.deskripsi, is_locked_pts: raporPTS.is_locked,
                nilai_rapor_pas: raporPAS.nilai_rapor, deskripsi_pas: raporPAS.deskripsi, is_locked_pas: raporPAS.is_locked,
            };
        });

        res.json({ success: true, siswaList, komponen: komponenList, kelas: kelasNama, jenis_penilaian_aktif: jenisAktif, bobot_sudah_diatur: true });
    } catch (err) {
        console.error('Error getNilaiByMapelAndKelas:', err);
        res.status(500).json({ success: false, message: 'Gagal mengambil data nilai' });
    }
};

// PUT /nilai-komponen/:mapelId/:siswaId
exports.simpanNilaiKomponenBanyak = async (req, res) => {
    try {
        const { mapelId, siswaId } = req.params;
        const { nilai, kelas_id: kelasId } = req.body;
        const { userId, semesterId, semester, jenis } = getContext(req);
        const mapelIdNum = parseInt(mapelId, 10), siswaIdNum = parseInt(siswaId, 10), kelasIdNum = parseInt(kelasId, 10);

        if (isNaN(mapelIdNum) || isNaN(siswaIdNum) || isNaN(kelasIdNum)) return res.status(400).json({ success: false, message: 'ID tidak valid' });
        if (!nilai || typeof nilai !== 'object') return res.status(400).json({ success: false, message: 'Data nilai tidak valid' });

        const hasAccess = await model.validateAkses(userId, mapelIdNum, kelasIdNum, semesterId);
        if (!hasAccess) return res.status(403).json({ success: false, message: 'Akses ditolak.' });

        const locked = await model.isLocked(siswaIdNum, mapelIdNum, semesterId, semester, jenis);
        if (locked) return res.status(403).json({ success: false, message: `Nilai ${jenis} sudah dikunci.` });

        const statusCheck = await model.cekStatusKonfigurasi(mapelIdNum, kelasIdNum, semesterId, jenis);
        if (!statusCheck.configured) {
            return res.status(400).json({ success: false, message: `Konfigurasi ${jenis} Belum Lengkap. Bobot: ${statusCheck.bobot.total}%`, code: 'KONFIGURASI_BELUM_LENGKAP' });
        }

        const komponenList = await model.getKomponenPenilaian();
        const validIds = new Set(komponenList.map(k => k.id_komponen));

        // Filter nilai sesuai periode
        const filteredNilai = {};
        if (jenis === 'PTS') {
            const ptsKomponen = komponenList.find(k => /^PTS$/i.test(k.nama_komponen));
            if (ptsKomponen && nilai[ptsKomponen.id_komponen] !== undefined) filteredNilai[ptsKomponen.id_komponen] = nilai[ptsKomponen.id_komponen];
        } else if (jenis === 'PAS') {
            const uhIds = komponenList.filter(k => /^UH[\s\-_]*\d+$/i.test(k.nama_komponen)).map(k => k.id_komponen);
            const pasKomponen = komponenList.find(k => /^PAS$/i.test(k.nama_komponen));
            for (const [idStr, val] of Object.entries(nilai)) {
                const idNum = parseInt(idStr, 10);
                if (uhIds.includes(idNum) || (pasKomponen && idNum === pasKomponen.id_komponen)) filteredNilai[idStr] = val;
            }
        }

        // Simpan nilai
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();

            for (const [kIdStr, val] of Object.entries(filteredNilai)) {
                const kId = parseInt(kIdStr, 10);
                if (!validIds.has(kId)) { await connection.rollback(); return res.status(400).json({ success: false, message: `Komponen ${kId} tidak valid.` }); }
                if (val === null || val === undefined || val === '') {
                    await model.deleteNilaiDetail(connection, siswaIdNum, mapelIdNum, semesterId, kId);
                    continue;
                }
                const parsed = parseFloat(val);
                if (isNaN(parsed)) { await connection.rollback(); return res.status(400).json({ success: false, message: 'Nilai harus angka.' }); }
                let numVal = Math.round(parsed);
                if (numVal < 0) numVal = 0;
                if (numVal > 100) numVal = 100;
                await model.upsertNilaiDetail(connection, siswaIdNum, mapelIdNum, semesterId, kId, numVal, userId);
            }

            // Hitung rapor
            const [detailRows] = await connection.execute(`SELECT komponen_id, nilai FROM nilai_detail WHERE siswa_id = ? AND mapel_id = ? AND tahun_ajaran_id = ?`, [siswaIdNum, mapelIdNum, semesterId]);
            const nilaiFromDB = {};
            detailRows.forEach(r => { if (r.nilai != null) nilaiFromDB[r.komponen_id] = parseFloat(r.nilai); });

            const bobotMap = await model.getBobotLengkap(mapelIdNum, semesterId, kelasIdNum);
            const komponenRows = await model.getKomponenPenilaian();
            const nilaiRapor = model.hitungRapor(nilaiFromDB, bobotMap, komponenRows, jenis);

            let deskripsi = '';
            if (nilaiRapor !== null) {
                const katRows = await model.getKategoriUntukDeskripsi(mapelIdNum, semesterId, kelasIdNum, jenis);
                deskripsi = model.cariDeskripsi(nilaiRapor, katRows);
                await model.upsertRapor(connection, { siswaId: siswaIdNum, mapelId: mapelIdNum, kelasId: kelasIdNum, semesterId, semester, jenis, nilaiRapor, deskripsi, userId });
            }

            await connection.commit();

            const response = { success: true, message: `Nilai ${jenis} berhasil disimpan` };
            if (jenis === 'PTS') { response.nilai_rapor_pts = nilaiRapor; response.deskripsi_pts = deskripsi; }
            else if (jenis === 'PAS') { response.nilai_rapor_pas = nilaiRapor; response.deskripsi_pas = deskripsi; }
            return res.json(response);
        } catch (err) {
            await connection.rollback();
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error('Error simpanNilaiKomponenBanyak:', err);
        res.status(500).json({ success: false, message: 'Gagal menyimpan nilai' });
    }
};

// GET /nilai/import-template
exports.downloadTemplateNilaiGBS = async (req, res) => {
    try {
        const { mapel_id: mapelId, kelas_id: kelasId } = req.query;
        const { userId, semesterId, indukId } = getContext(req);
        const mapelIdNum = Number(mapelId), kelasIdNum = Number(kelasId);

        if (!mapelIdNum || !kelasIdNum) return res.status(400).json({ success: false, message: 'mapel_id dan kelas_id wajib diisi' });

        const ta = await model.getTahunAjaranAktif();
        if (!ta) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });

        const hasAccess = await model.validateAkses(userId, mapelIdNum, kelasIdNum, semesterId);
        if (!hasAccess) return res.status(403).json({ success: false, message: 'Akses ditolak.' });

        const komponenList = await model.getKomponenPenilaian();
        const { komponen: komponenUntukTemplate, jenis: jenisPenilaian } = filterKomponenPerPeriode(komponenList, ta.status_pts || 'nonaktif', ta.status_pas || 'nonaktif');
        if (!jenisPenilaian) return res.status(400).json({ success: false, message: 'Periode penilaian belum aktif' });

        const namaKelas = await model.getNamaKelas(kelasIdNum);
        const siswaRows = await model.getSiswaByKelas(kelasIdNum, indukId);
        const siswaIds = siswaRows.map(s => s.id_siswa);

        let existingNilaiMap = {};
        if (siswaIds.length > 0) {
            const nilaiRows = await model.getNilaiBySiswaMapel(siswaIds, mapelIdNum, semesterId);
            nilaiRows.forEach(row => {
                if (!existingNilaiMap[row.siswa_id]) existingNilaiMap[row.siswa_id] = {};
                existingNilaiMap[row.siswa_id][row.komponen_id] = row.nilai;
            });
        }

        const { buffer, fileName } = await generateTemplateBuffer({
            mapelNama: 'Mata Pelajaran', namaKelas, semester: ta.semester, tahunAjaran: ta.tahun_ajaran || '-',
            siswaRows, komponenUntukTemplate, existingNilaiMap, jenisPenilaian,
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        return res.send(buffer);
    } catch (err) {
        console.error('Error downloadTemplateNilaiGBS:', err);
        res.status(500).json({ success: false, message: 'Gagal membuat template' });
    }
};

// POST /nilai/import
exports.importNilaiExcelGBS = async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ success: false, message: 'File Excel wajib diupload' });

        const { mapel_id: mapelId, kelas_id: kelasId } = req.body;
        const { userId, semesterId, indukId, semester, jenis } = getContext(req);
        const mapelIdNum = Number(mapelId), kelasIdNum = Number(kelasId);

        if (!mapelIdNum || !kelasIdNum) return res.status(400).json({ success: false, message: 'mapel_id dan kelas_id wajib diisi' });

        const ta = await model.getTahunAjaranAktif();
        if (!ta) return res.status(400).json({ success: false, message: 'Tahun ajaran aktif belum diatur' });

        const hasAccess = await model.validateAkses(userId, mapelIdNum, kelasIdNum, semesterId);
        if (!hasAccess) return res.status(403).json({ success: false, message: 'Akses ditolak.' });

        const statusCheck = await model.cekStatusKonfigurasi(mapelIdNum, kelasIdNum, semesterId, jenis);
        if (!statusCheck.configured) {
            return res.status(400).json({ success: false, message: `Konfigurasi ${jenis} Belum Lengkap. Bobot: ${statusCheck.bobot.total}%`, code: 'KONFIGURASI_BELUM_LENGKAP' });
        }

        const result = await importNilaiFromExcel({ fileBuffer: req.file.buffer, mapelIdNum, kelasIdNum, semesterId, semester, indukId, userId, jenis });
        return res.json(result);
    } catch (err) {
        console.error('Error importNilaiExcelGBS:', err);
        res.status(500).json({ success: false, message: err.message || 'Gagal mengimport nilai' });
    }
};

// GET /nilai/cek-status-kategori
exports.cekStatusKategoriAkademikGBS = async (req, res) => {
    try {
        const { mapel_id, kelas_id } = req.query;
        const { userId, semesterId } = getContext(req);
        const mapelIdNum = Number(mapel_id), kelasIdNum = Number(kelas_id);

        if (!mapelIdNum || !kelasIdNum) return res.status(400).json({ success: false, message: 'mapel_id dan kelas_id wajib diisi' });

        const hasAccess = await model.validateAkses(userId, mapelIdNum, kelasIdNum, semesterId);
        if (!hasAccess) return res.status(403).json({ success: false, message: 'Akses ditolak.' });

        const statusCheck = await model.cekStatusKonfigurasi(mapelIdNum, kelasIdNum, semesterId, getContext(req).jenis);
        res.json({ success: true, data: statusCheck });
    } catch (err) {
        console.error('Error cekStatusKategoriAkademikGBS:', err);
        res.status(500).json({ success: false, message: 'Gagal mengecek status konfigurasi' });
    }
};