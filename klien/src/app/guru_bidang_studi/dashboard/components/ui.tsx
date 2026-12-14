/**
 * Nama File: ui.tsx
 * Fungsi: GlobalStyles, types, helpers untuk Dashboard GBS.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-bidang-studi`;

export interface MapelProgress {
    id: number;
    nama: string;
    total_kelas: number;
    total_siswa: number;
    sudah_dinilai: number;
    belum_dinilai: number;
    persentase: number;
    konfigurasi: {
        bobot: boolean;
        kategori: boolean;
        lengkap: boolean;
    };
}

export interface DashboardData {
    tahun_ajaran: string;
    semester: string;
    status_pts: string;
    status_pas: string;
    jenis_penilaian_aktif: "PTS" | "PAS" | null;
    jadwal: {
        pts: string | null;
        pas: string | null;
    };
    total_kelas: number;
    total_siswa: number;
    total_mapel: number;
    total_penilaian_dibutuhkan: number;
    total_penilaian_ada: number;
    overall_progress: number;
    mata_pelajaran_list: MapelProgress[];
    konfigurasi_lengkap: boolean;
    konfigurasi_detail?: {
        summary?: Array<{
            type: "missing" | "gap";
            title: string;
            message: string;
            id_mapel?: number;
        }>;
    };
}

export const GlobalStyles = () => (
    <style jsx global>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        @keyframes float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        .anim-fade-up { animation: fadeUp 0.4s cubic-bezier(0.4,0,0.2,1) forwards; opacity: 0; }
        .anim-scale-in { animation: scaleIn 0.3s cubic-bezier(0.4,0,0.2,1) forwards; opacity: 0; }
        .anim-float { animation: float 3s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
            .anim-fade-up, .anim-scale-in, .anim-float { animation: none !important; opacity: 1 !important; }
        }
    `}</style>
);

export const getHeaders = () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

export const parseBackendError = async (res: Response): Promise<{ message: string }> => {
    try { const data = await res.json(); return { message: data.message || "Terjadi kesalahan" }; }
    catch { return { message: "Gagal memproses response dari server" }; }
};