/**
 * Nama File: kokurikulerModel.js
 * Fungsi: Model untuk manajemen nilai kokurikuler siswa, kategori grade, dan judul proyek.
 *         Berisi semua query database yang dibutuhkan oleh controller kokurikuler.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 * Update: 20 Des 2026 - Fix JOIN query + tambah filter id_tahun_ajaran_induk
 *                       untuk cegah data cross-year contamination
 */

const db = require('../../config/db');

const kokurikulerModel = {
    // ========================================================================
    // BAGIAN 1: DAFTAR SISWA
    // ========================================================================

    /**
     * Mengambil daftar siswa aktif di kelas tertentu.
     * @param {number} kelasId - ID kelas
     * @param {number} idInduk - ID tahun ajaran induk
     * @returns {Promise<Array>} Daftar siswa
     */
    async getSiswaByKelas(kelasId, idInduk) {
        try {
            const query = `
                SELECT s.id_siswa, s.nama_lengkap, s.nis, s.nisn 
                FROM siswa s 
                INNER JOIN siswa_kelas sk ON s.id_siswa = sk.siswa_id 
                WHERE sk.kelas_id = ? AND sk.id_tahun_ajaran_induk = ? AND s.status = 'aktif'
                ORDER BY s.nama_lengkap ASC
            `;
            const [rows] = await db.execute(query, [kelasId, idInduk]);
            return rows;
        } catch (err) {
            console.error('Error getSiswaByKelas:', err);
            throw new Error('Gagal mengambil daftar siswa');
        }
    },

    // ========================================================================
    // BAGIAN 2: NILAI KOKURIKULER
    // ========================================================================

    /**
     * Mengambil data nilai kokurikuler untuk SEMUA siswa di kelas tertentu.
     * ✅ FIX: Tambah filter id_tahun_ajaran_induk via JOIN siswa_kelas
     * @param {number} kelasId - ID kelas
     * @param {number} semesterId - ID tahun ajaran (semester)
     * @param {string} semester - Nama semester (Ganjil/Genap)
     * @param {string} jenisPenilaian - PTS atau PAS
     * @param {number} idInduk - ID tahun ajaran induk
     * @returns {Promise<Array>} Daftar nilai kokurikuler
     */
    async getNilaiByKelas(kelasId, semesterId, semester, jenisPenilaian, idInduk) {
        try {
            const query = `
                SELECT nk.id_siswa, nk.id_aspek_kokurikuler, nk.nilai, nk.grade, nk.deskripsi, nk.id_judul_proyek
                FROM nilai_kokurikuler nk
                INNER JOIN siswa_kelas sk ON nk.id_siswa = sk.siswa_id AND sk.kelas_id = ?
                WHERE nk.id_tahun_ajaran = ? AND nk.semester = ? AND nk.jenis_penilaian = ?
                AND sk.id_tahun_ajaran_induk = ?
            `;
            const [rows] = await db.execute(query, [kelasId, semesterId, semester, jenisPenilaian, idInduk]);
            return rows;
        } catch (err) {
            console.error('Error getNilaiByKelas:', err);
            throw new Error('Gagal mengambil data nilai kokurikuler kelas');
        }
    },

    /**
     * Mengambil data nilai kokurikuler untuk SATU siswa tertentu.
     * ✅ FIX: Tambah filter id_tahun_ajaran_induk via JOIN siswa_kelas
     * @param {number} siswaId - ID siswa
     * @param {number} kelasId - ID kelas (untuk validasi akses)
     * @param {number} semesterId - ID tahun ajaran (semester)
     * @param {string} semester - Nama semester
     * @param {string} jenisPenilaian - PTS atau PAS
     * @param {number} idInduk - ID tahun ajaran induk
     * @returns {Promise<Array>} Daftar nilai kokurikuler siswa
     */
    async getNilaiBySiswa(siswaId, kelasId, semesterId, semester, jenisPenilaian, idInduk) {
        try {
            const query = `
                SELECT nk.id_aspek_kokurikuler, nk.nilai, nk.grade, nk.deskripsi, nk.id_judul_proyek
                FROM nilai_kokurikuler nk
                INNER JOIN siswa_kelas sk ON nk.id_siswa = sk.siswa_id AND sk.kelas_id = ?
                WHERE nk.id_siswa = ? AND nk.id_tahun_ajaran = ? AND nk.semester = ? AND nk.jenis_penilaian = ?
                AND sk.id_tahun_ajaran_induk = ?
            `;
            const [rows] = await db.execute(query, [kelasId, siswaId, semesterId, semester, jenisPenilaian, idInduk]);
            return rows;
        } catch (err) {
            console.error('Error getNilaiBySiswa:', err);
            throw new Error('Gagal mengambil data nilai kokurikuler siswa');
        }
    },

    /**
     * Mengecek apakah data nilai kokurikuler sudah ada untuk siswa & aspek tertentu.
     * ✅ FIX: Tambah filter id_tahun_ajaran_induk via JOIN siswa_kelas
     * @param {number} siswaId - ID siswa
     * @param {number} aspekId - ID aspek kokurikuler
     * @param {number} kelasId - ID kelas
     * @param {number} semesterId - ID tahun ajaran
     * @param {string} semester - Nama semester
     * @param {string} jenisPenilaian - PTS atau PAS
     * @param {number} idInduk - ID tahun ajaran induk
     * @returns {Promise<Object|null>} Data nilai yang ada, atau null
     */
    async checkExistingNilai(siswaId, aspekId, kelasId, semesterId, semester, jenisPenilaian, idInduk) {
        try {
            const query = `
                SELECT nk.id_nilai_kokurikuler 
                FROM nilai_kokurikuler nk
                INNER JOIN siswa_kelas sk ON nk.id_siswa = sk.siswa_id AND sk.kelas_id = ?
                WHERE nk.id_siswa = ? AND nk.id_aspek_kokurikuler = ? AND nk.id_kelas = ? 
                  AND nk.id_tahun_ajaran = ? AND nk.semester = ? AND nk.jenis_penilaian = ?
                  AND sk.id_tahun_ajaran_induk = ?
            `;
            const [rows] = await db.execute(query, [kelasId, siswaId, aspekId, kelasId, semesterId, semester, jenisPenilaian, idInduk]);
            return rows.length > 0 ? rows[0] : null;
        } catch (err) {
            console.error('Error checkExistingNilai:', err);
            throw new Error('Gagal mengecek data nilai yang sudah ada');
        }
    },

    /**
     * Mengupdate data nilai kokurikuler yang sudah ada.
     * @param {number} idNilaiKokurikuler - ID record nilai
     * @param {number} nilai - Nilai (0-100)
     * @param {string} grade - Grade (A/B/C/D/E)
     * @param {string} deskripsi - Deskripsi penilaian
     * @param {number|null} idJudulProyek - ID judul proyek (opsional)
     */
    async updateNilai(idNilaiKokurikuler, nilai, grade, deskripsi, idJudulProyek) {
        try {
            const query = `
                UPDATE nilai_kokurikuler 
                SET nilai = ?, grade = ?, deskripsi = ?, id_judul_proyek = ?, updated_at = NOW() 
                WHERE id_nilai_kokurikuler = ?
            `;
            await db.execute(query, [nilai, grade, deskripsi, idJudulProyek, idNilaiKokurikuler]);
        } catch (err) {
            console.error('Error updateNilai:', err);
            throw new Error('Gagal mengupdate data nilai kokurikuler');
        }
    },

    /**
     * Menyisipkan data nilai kokurikuler baru.
     * @param {number} siswaId - ID siswa
     * @param {number} aspekId - ID aspek kokurikuler
     * @param {number} kelasId - ID kelas
     * @param {number} semesterId - ID tahun ajaran
     * @param {string} semester - Nama semester
     * @param {string} jenisPenilaian - PTS atau PAS
     * @param {number} nilai - Nilai (0-100)
     * @param {string} grade - Grade (A/B/C/D/E)
     * @param {string} deskripsi - Deskripsi penilaian
     * @param {number|null} idJudulProyek - ID judul proyek (opsional)
     */
    async insertNilai(siswaId, aspekId, kelasId, semesterId, semester, jenisPenilaian, nilai, grade, deskripsi, idJudulProyek) {
        try {
            const query = `
                INSERT INTO nilai_kokurikuler 
                (id_siswa, id_aspek_kokurikuler, id_kelas, id_tahun_ajaran, semester, jenis_penilaian, nilai, grade, deskripsi, id_judul_proyek, created_at, updated_at) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
            `;
            await db.execute(query, [siswaId, aspekId, kelasId, semesterId, semester, jenisPenilaian, nilai, grade, deskripsi, idJudulProyek]);
        } catch (err) {
            console.error('Error insertNilai:', err);
            throw new Error('Gagal menyisipkan data nilai kokurikuler baru');
        }
    },

    // ========================================================================
    // BAGIAN 3: JUDUL PROYEK (P5)
    // ========================================================================

    /**
     * Mengambil judul proyek kokurikuler untuk kelas tertentu.
     * @param {number} kelasId - ID kelas
     * @param {number} tahunAjaranId - ID tahun ajaran
     * @returns {Promise<Object|null>} Data judul proyek, atau null jika belum ada
     */
    async getJudulProyekByKelas(kelasId, tahunAjaranId) {
        try {
            const query = `
                SELECT id_judul_proyek, judul, deskripsi
                FROM judul_proyek_kokurikuler
                WHERE id_kelas = ? AND id_tahun_ajaran = ?
                LIMIT 1
            `;
            const [rows] = await db.execute(query, [kelasId, tahunAjaranId]);
            return rows.length > 0 ? rows[0] : null;
        } catch (err) {
            console.error('Error getJudulProyekByKelas:', err);
            throw new Error('Gagal mengambil judul proyek');
        }
    },

    /**
     * Menyimpan atau mengupdate judul proyek kokurikuler (Upsert).
     * Jika belum ada → INSERT. Jika sudah ada → UPDATE.
     * @param {number} kelasId - ID kelas
     * @param {number} tahunAjaranId - ID tahun ajaran
     * @param {string} judul - Judul proyek
     * @returns {Promise<Object>} { action: 'created' | 'updated', id: number }
     */
    async saveJudulProyek(kelasId, tahunAjaranId, judul) {
        try {
            // Cek apakah sudah ada
            const [existing] = await db.execute(
                `SELECT id_judul_proyek FROM judul_proyek_kokurikuler 
                 WHERE id_kelas = ? AND id_tahun_ajaran = ? LIMIT 1`,
                [kelasId, tahunAjaranId]
            );

            if (existing.length > 0) {
                // UPDATE
                await db.execute(
                    `UPDATE judul_proyek_kokurikuler 
                     SET judul = ?, updated_at = NOW() 
                     WHERE id_kelas = ? AND id_tahun_ajaran = ?`,
                    [judul, kelasId, tahunAjaranId]
                );
                return { action: 'updated', id: existing[0].id_judul_proyek };
            } else {
                // INSERT
                const [result] = await db.execute(
                    `INSERT INTO judul_proyek_kokurikuler 
                     (id_kelas, id_tahun_ajaran, judul, created_at, updated_at) 
                     VALUES (?, ?, ?, NOW(), NOW())`,
                    [kelasId, tahunAjaranId, judul]
                );
                return { action: 'created', id: result.insertId };
            }
        } catch (err) {
            console.error('Error saveJudulProyek:', err);
            throw new Error('Gagal menyimpan judul proyek');
        }
    }
};

module.exports = kokurikulerModel;