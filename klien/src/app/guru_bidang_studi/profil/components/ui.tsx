/**
 * Nama File: ui.tsx
 * Fungsi: GlobalStyles, types, helpers untuk Profil Guru Bidang Studi.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Desember 2026
 */

"use client";

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-bidang-studi`;
export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export interface ProfilUser {
    id: number;
    role: string;
    nama_lengkap: string;
    email_sekolah: string;
    niy: string | null;
    nuptk: string | null;
    jenis_kelamin: string | null;
    no_telepon: string | null;
    alamat: string | null;
    tempat_lahir: string | null;
    tanggal_lahir: string | null;
    profileImage: string | null;
}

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
        .scrollbar-thin::-webkit-scrollbar { width: 6px; height: 6px; }
        .scrollbar-thin::-webkit-scrollbar-track { background: transparent; }
        .scrollbar-thin::-webkit-scrollbar-thumb { background: #fdba74; border-radius: 10px; }
        .scrollbar-thin::-webkit-scrollbar-thumb:hover { background: #f97316; }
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

export const getInitials = (name: string) => name.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "?";

export const validateProfil = (d: { nama_lengkap: string; niy: string; nuptk: string; no_telepon: string }) => {
    const errors: string[] = [];
    if (!d.nama_lengkap.trim()) errors.push("• Nama lengkap wajib diisi");
    if (d.niy.trim() && !/^\d{4,20}$/.test(d.niy.trim())) errors.push("• NIY harus angka (4-20 digit)");
    if (d.nuptk.trim() && !/^\d{10,20}$/.test(d.nuptk.trim())) errors.push("• NUPTK harus angka (10-20 digit)");
    if (d.no_telepon.trim() && !/^0\d{9,14}$/.test(d.no_telepon.trim())) errors.push("• No. telepon harus diawali 0 (10-15 digit)");
    return errors;
};

// Helper: format role dari database jadi label yang enak dibaca
export const formatRole = (role: string | null | undefined): string => {
    if (!role) return "Guru";
    
    // Mapping untuk role khusus
    const roleMap: Record<string, string> = {
        admin: "Admin",
        guru_kelas: "Guru Kelas",
        guru_bidang_studi: "Guru Bidang Studi",
        guru_alquran: "Guru Al-Qur'an",
    };
    
    return roleMap[role] || role
        .split("_")
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
};

export const validatePassword = (oldPw: string, newPw: string, confirmPw: string): string | null => {
    if (!oldPw.trim()) return "Password lama wajib diisi";
    if (!newPw.trim()) return "Password baru wajib diisi";
    if (newPw.length < 8) return "Password baru minimal 8 karakter";
    if (newPw !== confirmPw) return "Konfirmasi password tidak cocok";
    return null;
};