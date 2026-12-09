/*
 * Nama File: ui.tsx
 * Fungsi: GlobalStyles, types, helpers untuk Data Siswa.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-al-quran`;

export interface KelompokItem {
    id_kelompok: number;
    nama_kelompok: string;
    jumlah_siswa: number;
}
export interface SiswaItem {
    id_siswa: number;
    nis: string;
    nisn: string;
    nama_lengkap: string;
    jenis_kelamin: string;
    tempat_lahir: string;
    tanggal_lahir: string;
    fase: string;
    kelas_id: number;
    kelas_asal: string;
    rombel: string | null;
}

export const GlobalStyles = () => (
    <style jsx global>{`
        @keyframes fadeUp {
            from {
                opacity: 0;
                transform: translateY(16px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        @keyframes fadeIn {
            from {
                opacity: 0;
            }
            to {
                opacity: 1;
            }
        }
        @keyframes scaleIn {
            from {
                opacity: 0;
                transform: scale(0.95);
            }
            to {
                opacity: 1;
                transform: scale(1);
            }
        }
        @keyframes slideRight {
            from {
                opacity: 0;
                transform: translateX(20px);
            }
            to {
                opacity: 1;
                transform: translateX(0);
            }
        }
        @keyframes float {
            0%,
            100% {
                transform: translateY(0);
            }
            50% {
                transform: translateY(-8px);
            }
        }
        @keyframes pop {
            0% {
                transform: scale(1);
            }
            50% {
                transform: scale(1.1);
            }
            100% {
                transform: scale(1);
            }
        }
        .anim-fade-up {
            animation: fadeUp 0.4s cubic-bezier(0.4, 0, 0.2, 1) forwards;
            opacity: 0;
        }
        .anim-fade-in {
            animation: fadeIn 0.3s ease forwards;
            opacity: 0;
        }
        .anim-scale-in {
            animation: scaleIn 0.3s cubic-bezier(0.4, 0, 0.2, 1) forwards;
            opacity: 0;
        }
        .anim-slide-right {
            animation: slideRight 0.3s ease forwards;
            opacity: 0;
        }
        .anim-float {
            animation: float 3s ease-in-out infinite;
        }
        .anim-pop {
            animation: pop 0.3s ease;
        }
        .scrollbar-thin::-webkit-scrollbar {
            width: 6px;
            height: 6px;
        }
        .scrollbar-thin::-webkit-scrollbar-track {
            background: transparent;
        }
        .scrollbar-thin::-webkit-scrollbar-thumb {
            background: #fdba74;
            border-radius: 10px;
        }
        .scrollbar-thin::-webkit-scrollbar-thumb:hover {
            background: #f97316;
        }
        @media (prefers-reduced-motion: reduce) {
            .anim-fade-up,
            .anim-fade-in,
            .anim-scale-in,
            .anim-slide-right,
            .anim-float,
            .anim-pop {
                animation: none !important;
                opacity: 1 !important;
            }
        }
    `}</style>
);

export const getHeaders = () => {
    const token =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
};

export const parseBackendError = async (
    res: Response,
): Promise<{ message: string }> => {
    try {
        const data = await res.json();
        return { message: data.message || "Terjadi kesalahan" };
    } catch {
        return { message: "Gagal memproses response dari server" };
    }
};

// Format tanggal lahir ke DD/MM/YYYY
export const formatTanggal = (tanggal: string): string => {
    if (!tanggal) return "-";
    const d = new Date(tanggal);
    if (isNaN(d.getTime())) return tanggal;
    return d.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    });
};

// Badge jenis kelamin
export const GenderBadge = ({ jk }: { jk: string }) => {
    const val = String(jk || "")
        .trim()
        .toLowerCase();
    const isL = val === "laki-laki";
    const isP = val === "perempuan";

    if (!isL && !isP) return <span className="text-xs text-gray-400">—</span>;

    return (
        <span
            className={`inline-flex min-w-[90px] items-center justify-center rounded-full border px-2.5 py-1 text-xs font-bold ${
                isL
                    ? "border-blue-300 bg-blue-100 text-blue-800"
                    : "border-pink-300 bg-pink-100 text-pink-800"
            }`}
        >
            {isL ? "Laki-laki" : "Perempuan"}
        </span>
    );
};
