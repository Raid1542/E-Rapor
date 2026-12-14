/**
 * Nama File: ui.tsx
 * Fungsi: Konstanta, tipe, helpers, GlobalStyles Login — MENGIKUTI POLA PROFIL.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 14 Desember 2026
 */

"use client";

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/auth`;
export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export const DASHBOARD_PATHS: Record<string, string> = {
    admin: "/admin/dashboard",
    guru_kelas: "/guru_kelas/dashboard",
    guru_bidang_studi: "/guru_bidang_studi/dashboard",
    guru_alquran: "/guru_alquran/dashboard",
};

export const ROLE_LABELS: Record<string, string> = {
    admin: "Admin",
    guru_kelas: "Guru Kelas",
    guru_bidang_studi: "Guru Bidang Studi",
    guru_alquran: "Guru Al-Qur'an",
};

export interface LoginFormState {
    email_sekolah: string;
    password: string;
    role: string;
}

// 🔵 Gaya input SILAM: rounded besar, bg abu-abu muda, padding lega
export const fieldCls =
    "w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-sm text-gray-900 placeholder:text-gray-400 outline-none transition-all duration-200 focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10";

// 🔵 Label SILAM: normal case, bukan uppercase
export const labelCls = "mb-2 block text-sm font-medium text-gray-700";

export const isSafeRedirect = (url: string | null): boolean => {
    if (!url) return false;
    if (!url.startsWith("/")) return false;
    if (url.startsWith("//") || url.startsWith("/\\")) return false;
    if (url.includes("\n") || url.includes("\r")) return false;
    return true;
};

export const validateLogin = (d: LoginFormState): string[] => {
    const errors: string[] = [];
    if (!d.email_sekolah.trim()) errors.push("• Email wajib diisi");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email_sekolah.trim()))
        errors.push("• Format email tidak valid");
    if (!d.password) errors.push("• Password wajib diisi");
    if (!d.role) errors.push("• Role wajib dipilih");
    return errors;
};

export const GlobalStyles = () => (
    <style jsx global>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes pop { 0% { transform: scale(0.6); opacity: 0; } 60% { transform: scale(1.1); } 100% { transform: scale(1); opacity: 1; } }
        @keyframes drawCheck { to { stroke-dashoffset: 0; } }
        .anim-fade-up { animation: fadeUp 0.4s cubic-bezier(0.4,0,0.2,1) forwards; opacity: 0; }
        .anim-fade-in { animation: fadeIn 0.3s ease forwards; opacity: 0; }
        .anim-pop { animation: pop 0.4s cubic-bezier(0.34,1.56,0.64,1) forwards; opacity: 0; }
        @media (prefers-reduced-motion: reduce) {
            .anim-fade-up, .anim-fade-in, .anim-pop { animation: none !important; opacity: 1 !important; }
            .check-path { stroke-dashoffset: 0; }
        }
    `}</style>
);