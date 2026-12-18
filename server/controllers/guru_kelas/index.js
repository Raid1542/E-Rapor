/**
 * Nama File: index.js
 * Fungsi: Export semua controller guru kelas.
 * Update: 16 Desember 2026 - Integrasi folder atur_penilaian
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 */

module.exports = {
    ...require('./profilController'),
    ...require('./dashboardController'),
    ...require('./kelasController'),
    ...require('./absensiController'),
    ...require('./catatanWaliController'),
    ...require('./ekskulController'),
    
    // === FITUR INPUT NILAI (JANGAN DIHAPUS) ===
    ...require('./kokurikulerController'),     
    ...require('./nilaiAkademikController'),    
    
    // === FITUR ATUR PENILAIAN (FOLDER BARU) ===
    ...require('./atur_penilaian/pendukungController'),
    ...require('./atur_penilaian/akademikController'),
    ...require('./atur_penilaian/kokurikulerController'),
    ...require('./atur_penilaian/deskripsiRaporController'),
    ...require('./atur_penilaian/bobotController'),

    ...require('./rekapanController'),
    ...require('./raporController'),
    ...require('./tahunAjaranController')
};