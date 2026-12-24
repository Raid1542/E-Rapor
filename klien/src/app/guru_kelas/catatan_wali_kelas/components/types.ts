/**
 * Nama File: types.ts
 * Fungsi: Konstanta, tipe data, dan helper untuk Catatan Wali GK.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 * Update: 20 Des 2026 - Catatan BOLEH KOSONG (opsional), hanya dibatasi max 300 karakter
 */

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-kelas`;

// ====== KONSTANTA ======
export const MAX_CHAR_WALI = 300;
// ❌ HAPUS: export const MIN_CHAR_WALI = 20;  (catatan boleh kosong)

export type JenisPenilaian = "PTS" | "PAS";
export type StatusPeriode = "aktif" | "nonaktif" | "selesai";
export type KeputusanNaik = "ya" | "tidak" | null;

// ====== TIPE DATA ======
export interface SiswaCatatan {
    id_siswa: number;
    nama: string;
    nis: string;
    nisn: string;
    jenis_kelamin: string;
    catatan_wali_kelas: string;
    naik_tingkat: KeputusanNaik;
}

export interface CatatanData {
    kelas_id: number;
    kelas: string;
    jenis_penilaian: JenisPenilaian;
    semester: string;
    data: SiswaCatatan[];
    total: number;
}

// ====== TIPE DATA UNTUK IMPORT ERROR REPORT (STRUCTURED) ======
export interface ImportError {
    row: number;
    nis: string;
    nama: string;
    catatan: string;
    alasan: string;
}

export interface ImportWarning {
    row: number;
    nis?: string;
    nama?: string;
    alasan: string;
}

export interface ImportResponseData {
    total_baris: number;
    berhasil: number;
    gagal: number;
    dilewati: number;
    errors: ImportError[] | null;
    warnings: ImportWarning[] | null;
    periode: string;
    nis_duplikat_count: number;
    nisn_duplikat_count: number;
    naik_tingkat_diabaikan_count: number;
    pesan_penting: string | null;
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

/** Cek apakah periode ini menampilkan kolom "Naik Tingkat". HANYA PAS Semester Genap. */
export const isNaikTingkatActive = (jenis: JenisPenilaian, semester: string): boolean => {
    return jenis === "PAS" && semester === "Genap";
};

/** 
 * Validasi catatan wali kelas.
 * ✅ UPDATE: Catatan BOLEH KOSONG (opsional). Hanya dibatasi maksimal 300 karakter jika diisi.
 */
export const validateCatatan = (catatan: string): string | null => {
    const trimmed = catatan.trim();
    // ✅ HAPUS: Validasi "wajib isi" dan "minimal 20 karakter"
    // if (!trimmed) return "Catatan wali kelas wajib diisi";
    // if (trimmed.length < MIN_CHAR_WALI) return `Catatan minimal ${MIN_CHAR_WALI} karakter (saat ini ${trimmed.length})`;
    
    // ✅ SESUDAH: Hanya validasi maksimal jika user mengisi
    if (trimmed.length > MAX_CHAR_WALI) {
        return `Catatan maksimal ${MAX_CHAR_WALI} karakter (saat ini ${trimmed.length})`;
    }
    return null;
};

/** Validasi keputusan naik tingkat (hanya untuk PAS Genap). */
export const validateNaikTingkat = (naikTingkat: KeputusanNaik, isPASGenap: boolean): string | null => {
    if (!isPASGenap) return null;
    if (naikTingkat !== "ya" && naikTingkat !== "tidak") return "Keputusan naik tingkat wajib diisi (Ya/Tidak) untuk PAS Genap";
    return null;
};