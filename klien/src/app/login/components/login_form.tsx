/**
 * Nama File: login_form.tsx
 * Fungsi: Form login — struktur & gaya mengikuti SILAM Polibatam.
 */
"use client";

import { useState } from "react";
import { Mail, Lock, Eye, EyeOff, ChevronDown, Users } from "lucide-react";
import {
    API,
    DASHBOARD_PATHS,
    ROLE_LABELS,
    isSafeRedirect,
    validateLogin,
    fieldCls,
    labelCls,
    LoginFormState,
} from "./ui";
import { ModalConfig } from "./notif_modal";

interface LoginFormProps {
    onShowPopup: (cfg: ModalConfig) => void;
}

export default function LoginForm({ onShowPopup }: LoginFormProps) {
    const [form, setForm] = useState<LoginFormState>({
        email_sekolah: "",
        password: "",
        role: "",
    });
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    const setField = (k: keyof LoginFormState, v: string) =>
        setForm((p) => ({ ...p, [k]: k === "email_sekolah" ? v.trim() : v }));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const errors = validateLogin(form);
        if (errors.length > 0) {
            onShowPopup({
                type: "warning",
                title: "Data Tidak Valid",
                message: errors.join("\n"),
            });
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(`${API}/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            const data = await res.json();

            if (!res.ok) {
                setLoading(false);
                const roleLabel = ROLE_LABELS[form.role] || form.role;
                let title = "Login Gagal";
                let message =
                    "Email atau password yang Anda masukkan salah. Silakan periksa kembali.";
                if (data.code === "ROLE_NOT_ALLOWED") {
                    title = "Role Tidak Sesuai";
                    message = `Anda tidak memiliki akses sebagai ${roleLabel}. Pilih role lain atau hubungi administrator.`;
                } else if (data.code === "ACCOUNT_INACTIVE") {
                    title = "Akun Tidak Aktif";
                    message =
                        "Akun Anda tidak aktif. Silakan hubungi administrator untuk mengaktifkan akun.";
                }
                onShowPopup({ type: "error", title, message });
                return;
            }

            if (data.user) {
                const userData = {
                    ...data.user,
                    role: form.role,
                    profileImage: data.user.profileImage || null,
                };
                localStorage.setItem("currentUser", JSON.stringify(userData));
                localStorage.setItem("token", data.token);
                window.dispatchEvent(new Event("userDataUpdated"));
            }

            const roleLabel = ROLE_LABELS[form.role] || form.role;
            const redirectParam = new URLSearchParams(
                window.location.search,
            ).get("redirect");
            const redirectPath = isSafeRedirect(redirectParam)
                ? redirectParam!
                : DASHBOARD_PATHS[form.role] || "/";

            onShowPopup({
                type: "success",
                title: "Login Berhasil!",
                message: `Selamat datang, ${roleLabel}. Mengalihkan ke dashboard...`,
                autoClose: 1400,
                onConfirm: () => {
                    window.location.href = redirectPath;
                },
            });
        } catch {
            setLoading(false);
            onShowPopup({
                type: "network",
                title: "Koneksi Gagal",
                message:
                    "Tidak dapat terhubung ke server. Periksa koneksi internet Anda dan coba lagi.",
            });
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email */}
            <div>
                <label className={labelCls}>Email Sekolah</label>
                <div className="relative">
                    <Mail
                        size={18}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                        type="email"
                        value={form.email_sekolah}
                        onChange={(e) =>
                            setField("email_sekolah", e.target.value)
                        }
                        placeholder="Email"
                        className={fieldCls}
                        autoComplete="email"
                    />
                </div>
            </div>

            {/* Password */}
            <div>
                <label className={labelCls}>Password</label>
                <div className="relative">
                    <Lock
                        size={18}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                        type={showPassword ? "text" : "password"}
                        value={form.password}
                        onChange={(e) => setField("password", e.target.value)}
                        placeholder="Password"
                        className={`${fieldCls} pr-12`}
                        autoComplete="current-password"
                    />
                    <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? "Sembunyikan" : "Tampilkan"}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600"
                        tabIndex={-1}
                    >
                        {showPassword ? (
                            <EyeOff size={18} />
                        ) : (
                            <Eye size={18} />
                        )}
                    </button>
                </div>
            </div>

            {/* Role — tambahan khas E-Rapor, gaya disamakan */}
            <div>
                <label className={labelCls}>Masuk Sebagai</label>
                <div className="relative">
                    <Users
                        size={18}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 z-10"
                    />
                    <select
                        value={form.role}
                        onChange={(e) => setField("role", e.target.value)}
                        className={`${fieldCls} cursor-pointer appearance-none pr-12 ${form.role ? "text-gray-900" : "text-gray-400"}`}
                    >
                        <option value="" disabled>
                            Pilih role Anda
                        </option>
                        <option value="admin">Admin</option>
                        <option value="guru_kelas">Guru Kelas</option>
                        <option value="guru_bidang_studi">
                            Guru Bidang Studi
                        </option>
                        <option value="guru_alquran">Guru Al-Qur'an</option>
                    </select>
                    <ChevronDown
                        size={18}
                        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                </div>
            </div>

            {/* Button full-width solid (persis SILAM) */}
            <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 py-3.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-orange-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
                {loading ? (
                    <>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Memproses...
                    </>
                ) : (
                    "Login"
                )}
            </button>

            {/* Keterangan bantuan — rata tengah, di bawah button */}
            <p className="mt-6 text-center text-xs text-gray-400">
                Lupa password? Hubungi administrator sekolah.
            </p>
        </form>
    );
}
