/**
 * Nama File: types.ts
 * Fungsi: Tipe data untuk Atur Penilaian GBS.
 *         Seragam dengan types.ts Atur Penilaian GK.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-bidang-studi`;

// ====== KONSTANTA ======
export type JenisPenilaian = "PTS" | "PAS";
export type StatusPeriode = "aktif" | "nonaktif" | "selesai";
export type TabType = "kategori" | "bobot";

// ====== TIPE DATA ======
export interface MapelItem {
    id_mata_pelajaran: number;
    nama_mapel: string;
    kode_mapel?: string;
    jenis: string;
}

export interface KelasItem {
    id_kelas: number;
    nama_kelas: string;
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

export interface BobotItem {
    komponen_id: number;
    bobot: number;
}

export interface CoverageInfo {
    covered: boolean;
    gaps: string[];
}

export interface BatchKategoriItem {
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