/**
 * Nama File: types.ts
 * Fungsi: Konstanta, tipe data, dan helper untuk Kokurikuler GK.
 *         Seragam dengan types.ts catatan wali kelas.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-kelas`;

// ====== KONSTANTA ======
export const MAX_NILAI = 100;

export const ASPEK_ID = {
    BPI: 2,
    PROYEK: 3,
    LITERASI: 4,
    MUTABAAH: 5
} as const;

export const DAFTAR_ASPEK = [
    { id: ASPEK_ID.MUTABAAH, nama: "Mutaba'ah", kode: 'MUTABAAH' },
    { id: ASPEK_ID.BPI, nama: 'BPI', kode: 'BPI' },
    { id: ASPEK_ID.LITERASI, nama: 'Literasi', kode: 'LITERASI' },
    { id: ASPEK_ID.PROYEK, nama: 'Proyek', kode: 'PROYEK' }
] as const;

export type JenisPenilaian = "PTS" | "PAS";
export type StatusPeriode = "aktif" | "nonaktif" | "selesai";

// ====== TIPE DATA ======
export interface AspekNilai {
    nilai: number | null;
    grade: string | null;
    deskripsi: string | null;
    id_judul_proyek: number | null;
}

export interface SiswaKokurikuler {
    id: number;
    nama: string;
    nis: string;
    nisn: string;
    nilai: Record<number, AspekNilai>;
}

export interface KokurikulerData {
    kelas: string;
    semester: string;
    jenis_penilaian: JenisPenilaian;
    tahunAjaranId: number;
    data: SiswaKokurikuler[];
}

export interface JudulProyek {
    id_judul_proyek: number | null;
    judul: string;
}

// ====== TIPE DATA UNTUK IMPORT ERROR REPORT (STRUCTURED) ======
export interface ImportErrorKokurikuler {
    row: number;
    nis: string;
    nama: string;
    aspek: string;
    nilai: number | string;
    alasan: string;
}

export interface ImportResponseDataKokurikuler {
    total_baris: number;
    berhasil: number;
    gagal: number;
    dilewati: number;
    total_nilai_disimpan: number;
    errors: ImportErrorKokurikuler[] | null;
    warnings: any[] | null;
    periode_aktif: string;
    aspek_diimport: string[];
    aspek_diabaikan: string[];
    kolom_diabaikan_count: number;
    nis_duplikat_count: number;
}

// ====== HELPERS ======
export const getHeaders = () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

export const parseBackendError = async (res: Response): Promise<{ message: string; code?: string }> => {
    try {
        const data = await res.json();
        return { message: data.message || "Terjadi kesalahan", code: data.code };
    } catch {
        return { message: "Gagal memproses response dari server" };
    }
};

export const validateNilai = (nilai: number): string | null => {
    if (nilai < 0 || nilai > MAX_NILAI) return `Nilai harus antara 0 dan ${MAX_NILAI}`;
    if (!Number.isInteger(nilai)) return "Nilai harus bilangan bulat";
    return null;
};

export const getAspekUntukPeriode = (jenis: JenisPenilaian) => {
    if (jenis === "PTS") return DAFTAR_ASPEK.filter(a => a.kode === 'MUTABAAH');
    return [...DAFTAR_ASPEK];
};