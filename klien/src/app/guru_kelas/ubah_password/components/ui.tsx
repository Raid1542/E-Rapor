/*
 * Nama File: ui.tsx
 * Fungsi: GlobalStyles, helpers, validasi untuk Ubah Password Guru Kelas.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 14 Desember 2026
 */

"use client";

// API endpoint untuk Guru Kelas
export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-kelas`;

export const GlobalStyles = () => (
    <style jsx global>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        @keyframes slideRight { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        @keyframes pop { 0% { transform: scale(1); } 50% { transform: scale(1.1); } 100% { transform: scale(1); } }
        .anim-fade-up { animation: fadeUp 0.4s cubic-bezier(0.4,0,0.2,1) forwards; opacity: 0; }
        .anim-fade-in { animation: fadeIn 0.3s ease forwards; opacity: 0; }
        .anim-scale-in { animation: scaleIn 0.3s cubic-bezier(0.4,0,0.2,1) forwards; opacity: 0; }
        .anim-slide-right { animation: slideRight 0.3s ease forwards; opacity: 0; }
        .anim-float { animation: float 3s ease-in-out infinite; }
        .anim-pop { animation: pop 0.3s ease; }
        @media (prefers-reduced-motion: reduce) {
            .anim-fade-up, .anim-fade-in, .anim-scale-in, .anim-slide-right, .anim-float, .anim-pop {
                animation: none !important; opacity: 1 !important;
            }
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

// Validasi form password — return pesan error atau null
export const validatePassword = (oldPw: string, newPw: string, confirmPw: string): string | null => {
    if (!oldPw) return "Password lama wajib diisi.";
    if (!newPw) return "Password baru wajib diisi.";
    if (newPw.length < 8) return "Password baru minimal 8 karakter.";
    if (newPw === oldPw) return "Password baru tidak boleh sama dengan password lama.";
    if (newPw !== confirmPw) return "Konfirmasi password tidak cocok dengan password baru.";
    return null;
};

// Hitung kekuatan password → label + warna + persentase bar
export const getPasswordStrength = (pw: string): { label: string; color: string; bar: string; pct: number } => {
    if (!pw) return { label: "", color: "text-gray-400", bar: "bg-gray-200", pct: 0 };
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[^a-zA-Z0-9]/.test(pw)) score++;
    if (score <= 2) return { label: "Lemah", color: "text-red-600", bar: "bg-red-500", pct: 33 };
    if (score === 3) return { label: "Sedang", color: "text-amber-600", bar: "bg-amber-500", pct: 66 };
    return { label: "Kuat", color: "text-green-600", bar: "bg-green-500", pct: 100 };
};