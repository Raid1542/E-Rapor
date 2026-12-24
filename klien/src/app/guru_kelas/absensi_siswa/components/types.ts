/**
 * Nama File: types.ts
 * Fungsi: Konstanta, tipe data, dan helper untuk Absensi Siswa GK.
 *         Seragam dengan types.ts catatan wali kelas.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-kelas`;

// ====== KONSTANTA ======
export const MAX_ABSEN = 90;

export type JenisPenilaian = "PTS" | "PAS";
export type StatusPeriode = "aktif" | "nonaktif" | "selesai";

// ====== TIPE DATA ======
export interface SiswaAbsensi {
    id_siswa: number;
    nama: string;
    nis: string;
    nisn: string;
    sakit: number;
    izin: number;
    alpha: number;
    sudah_diinput: boolean;
    pts_sakit?: number;
    pts_izin?: number;
    pts_alpha?: number;
}

export interface AbsensiData {
    kelas_id: number;
    kelas: string;
    jenis_penilaian: JenisPenilaian;
    semester: string;
    absensi: SiswaAbsensi[];
    total: number;
}

// ====== TIPE DATA UNTUK IMPORT ERROR REPORT (STRUCTURED) ======
export interface ImportErrorAbsensi {
    row: number;
    nis: string;
    nama: string;
    sakit: number;
    izin: number;
    alpha: number;
    alasan: string;
}

export interface ImportResponseDataAbsensi {
    total_baris: number;
    berhasil: number;
    gagal: number;
    dilewati: number;
    errors: ImportErrorAbsensi[] | null;
    warnings: any[] | null;
    periode: string;
    nis_duplikat_count: number;
    nisn_duplikat_count: number;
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

export const validateAbsensi = (sakit: number, izin: number, alpha: number): string | null => {
    if (sakit < 0 || izin < 0 || alpha < 0) return "Nilai absensi tidak boleh negatif";
    if (sakit > MAX_ABSEN || izin > MAX_ABSEN || alpha > MAX_ABSEN) {
        return `Nilai absensi tidak boleh lebih dari ${MAX_ABSEN} hari`;
    }
    const total = sakit + izin + alpha;
    if (total > MAX_ABSEN) {
        return `Total absensi (${total} hari) tidak boleh lebih dari ${MAX_ABSEN} hari`;
    }
    return null;
};

export const validatePASvsPTS = (
    sakit: number, izin: number, alpha: number,
    ptsSakit: number, ptsIzin: number, ptsAlpha: number
): string | null => {
    if (sakit < ptsSakit) return `Total sakit (${sakit}) tidak boleh kurang dari data PTS (${ptsSakit})`;
    if (izin < ptsIzin) return `Total izin (${izin}) tidak boleh kurang dari data PTS (${ptsIzin})`;
    if (alpha < ptsAlpha) return `Total alpha (${alpha}) tidak boleh kurang dari data PTS (${ptsAlpha})`;
    return null;
};