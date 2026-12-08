/**
 * Nama File: index.js
 * Fungsi: Export semua controller guru Al-Qur'an.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 27 November 2026
 */

module.exports = {
    ...require("./profilPasswordController"),
    ...require("./dashboardController"),
    ...require('./kelompokController'),
    ...require('./aturPenilaianController'),
    ...require('./nilai/nilaiAlquranController'),
};