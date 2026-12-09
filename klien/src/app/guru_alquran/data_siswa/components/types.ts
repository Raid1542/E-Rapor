/*
 * Nama File: types.ts
 * Fungsi: Tipe data + helper format untuk halaman Data Siswa.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 6 Desember 2026
 */

export interface KelompokItem {
    id_kelompok: number;
    nama_kelompok: string;
    sesi?: string | null;
    kapasitas?: number | null;
    jumlah_siswa?: number | null;
}

export interface SiswaItem {
    id_siswa: number;
    nis: string | null;
    nisn: string | null;
    nama_lengkap: string | null;
    jenis_kelamin: string | null;
    tempat_lahir: string | null;
    tanggal_lahir: string | null;
    kelas_asal: string | null;
    rombel: string | null;
    fase: string | null;
}

export type SortKey = "nama_asc" | "nama_desc" | "nis_asc";

export const formatTanggalIndo = (dateString: string | null | undefined): string => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "-";
    const bulan = [
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember",
    ][date.getMonth()];
    return `${date.getDate()} ${bulan} ${date.getFullYear()}`;
};

export const formatJenisKelamin = (jk: string | null | undefined): string => {
    if (!jk) return "";
    const s = jk.trim().toLowerCase();
    if (s === "l" || s.includes("laki")) return "Laki-laki";
    if (s === "p" || s.includes("peremp")) return "Perempuan";
    return jk;
};