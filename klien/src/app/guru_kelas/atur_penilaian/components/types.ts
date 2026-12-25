/**
 * Nama File: types.ts
 * Fungsi: Tipe data untuk Atur Penilaian GK.
 *         Adaptasi dari GBS: 1 dropdown (Mapel) + 4 tabs.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-kelas`;

// ====== KONSTANTA ======
export type JenisPenilaian = "PTS" | "PAS";
export type StatusPeriode = "aktif" | "nonaktif" | "selesai";
export type TabType = "kategori" | "kokurikuler" | "deskripsi" | "bobot";

// ====== TIPE DATA ======
export interface MapelItem {
    id_mata_pelajaran: number;
    nama_mapel: string;
    kode_mapel?: string;
}

export interface AspekItem {
    id_aspek_kokurikuler: number;
    kode: string;
    nama: string;
}

export interface KomponenPenilaian {
    id_komponen: number;
    nama_komponen: string;
    urutan: number;
}

export interface KategoriItem {
    id: number;
    min_nilai: number;
    max_nilai: number;
    deskripsi: string;
    urutan?: number;
}

export interface KategoriKokurikulerItem {
    id: number;
    id_aspek_kokurikuler: number;
    min_nilai: number;
    max_nilai: number;
    grade: string;
    deskripsi: string;
    urutan?: number;
}

export interface KategoriDeskripsiItem {
    id: number;
    min_nilai: number;
    max_nilai: number;
    deskripsi: string;
    urutan?: number;
}

export interface BobotItem {
    komponen_id: number;
    bobot: number;
}

export interface CoverageInfo {
    covered: boolean;
    gaps: string[];
}

export interface CoverageAspekInfo {
    covered: boolean;
    gaps: { aspek: string; gap: string }[];
}

export interface BatchKategoriItem {
    id?: number;
    min_nilai: number;
    max_nilai: number;
    deskripsi: string;
    isNew?: boolean;
}

export interface BatchKokurikulerItem {
    id?: number;
    min_nilai: number;
    max_nilai: number;
    grade: string;
    deskripsi: string;
    isNew?: boolean;
}

export interface BatchDeskripsiItem {
    id?: number;
    min_nilai: number;
    max_nilai: number;
    deskripsi: string;
    isNew?: boolean;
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