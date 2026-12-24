/**
 * Nama File: index.js
 * Fungsi: Export semua controller guru kelas.
 * Update: 20 Desember 2026 - Integrasi folder catatan_wali, absensi & kokurikuler (refactor)
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 */

module.exports = {
    ...require('./profilController'),
    ...require('./dashboardController'),
    ...require('./kelasController'),
    
    // === FITUR ABSENSI (REFACTOR - 20 Des 2026) ===
    // Dipisah jadi 3 file berdasarkan tanggung jawab:
    ...require('./absensi/absensiController'),  // ✅ GET daftar + POST input manual
    ...require('./absensi/excelImport'),        // ✅ Import massal dari Excel
    ...require('./absensi/excelTemplate'),      // ✅ Generate template Excel
    
    // === FITUR CATATAN WALI KELAS (REFACTOR - 20 Des 2026) ===
    // Dipisah jadi 3 file berdasarkan tanggung jawab:
    ...require('./catatan_wali/catatanWaliController'),  // ✅ GET daftar + PUT update manual
    ...require('./catatan_wali/excelImport'),            // ✅ Import massal dari Excel
    ...require('./catatan_wali/excelTemplate'),          // ✅ Generate template Excel
    
    ...require('./ekskulController'),
    
    // === FITUR INPUT NILAI AKADEMIK (REFACTOR - 18 Des 2026) ===
    ...require('./nilai/nilaiController'),       // ✅ Struktur sama dengan GBS
    
    // === FITUR INPUT NILAI KOKURIKULER (REFACTOR - 20 Des 2026) ===
    // Dipisah jadi 3 file berdasarkan tanggung jawab:
    ...require('./kokurikuler/kokurikulerController'),  // ✅ CRUD nilai manual + cek status kategori
    ...require('./kokurikuler/kokurikulerImport'),      // ✅ Download template & Import Excel
    ...require('./kokurikuler/kokurikulerProject'),     // ✅ Judul Proyek P5
    
    // === FITUR ATUR PENILAIAN ===
    ...require('./atur_penilaian/pendukungController'),
    ...require('./atur_penilaian/akademikController'),
    ...require('./atur_penilaian/kokurikulerController'),  // ⚠️ Ini untuk KATEGORI grade (beda dengan di atas)
    ...require('./atur_penilaian/deskripsiRaporController'),
    ...require('./atur_penilaian/bobotController'),

    ...require('./rekapanController'),
    ...require('./raporController'),
    ...require('./tahunAjaranController')
};