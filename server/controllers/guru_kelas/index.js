/**
 * Nama File: index.js
 * Fungsi: Export semua controller guru kelas.
 * Update: 18 Desember 2026 - Integrasi folder nilai (refactor input nilai)
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 */

module.exports = {
    ...require('./profilController'),
    ...require('./dashboardController'),
    ...require('./kelasController'),
    ...require('./absensiController'),
    ...require('./catatanWaliController'),
    ...require('./ekskulController'),
    
    // === FITUR INPUT NILAI (REFACTOR - 18 Des 2026) ===
    ...require('./nilai/nilaiController'),       // ✅ BARU (struktur sama dengan GBS)
    // ...require('./nilaiAkademikController'),  // ⚠️ BACKUP: nilaiAkademikController.js.bak
    
    // === FITUR ATUR PENILAIAN ===
    ...require('./atur_penilaian/pendukungController'),
    ...require('./atur_penilaian/akademikController'),
    ...require('./atur_penilaian/kokurikulerController'),
    ...require('./atur_penilaian/deskripsiRaporController'),
    ...require('./atur_penilaian/bobotController'),

    ...require('./rekapanController'),
    ...require('./raporController'),
    ...require('./tahunAjaranController')
};