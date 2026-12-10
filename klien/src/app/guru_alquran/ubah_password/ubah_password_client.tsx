/*
 * Nama File: ubah_password_client.tsx
 * Fungsi: Halaman Ubah Kata Sandi
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    KeyRound, Lock, Eye, EyeOff, ShieldCheck, Info, Loader2, Check,
} from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal, { ModalConfig } from "./components/notif_modal";
import {
    GlobalStyles, API, getHeaders, parseBackendError,
    validatePassword, getPasswordStrength,
} from "./components/ui";

const inputCls =
    "w-full border rounded-xl px-3.5 py-2.5 pr-11 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300";
const labelCls =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700";

export default function UbahPasswordClient() {
    const router = useRouter();
    const { showSessionExpired, handleLogout } = useSession();

    const [form, setForm] = useState({
        oldPassword: "", newPassword: "", confirmPassword: "",
    });
    const [show, setShow] = useState({ old: false, new: false, confirm: false });
    const [saving, setSaving] = useState(false);

    // 🔧 State untuk track apakah password baru saja diganti
    const [justChangedPassword, setJustChangedPassword] = useState(false);

    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);

    // 🔧 Logout hanya saat modal ditutup DAN password baru saja diganti
    const closeModal = useCallback(() => {
        if (justChangedPassword) {
            setJustChangedPassword(false);
            localStorage.removeItem("token");
            localStorage.removeItem("currentUser");
            router.replace("/");
            return;
        }
        setModal(null);
    }, [justChangedPassword, router]);

    const setField = (k: keyof typeof form, v: string) => setForm((p) => ({ ...p, [k]: v }));
    const toggleShow = (k: "old" | "new" | "confirm") => setShow((p) => ({ ...p, [k]: !p[k] }));

    const strength = getPasswordStrength(form.newPassword);

    // Ganti password → sukses → tampilkan modal (logout di closeModal)
    const executeGanti = async () => {
        setSaving(true);
        try {
            const res = await fetch(`${API}/ganti-password`, {
                method: "PUT",
                headers: getHeaders(),
                body: JSON.stringify({
                    oldPassword: form.oldPassword,
                    newPassword: form.newPassword,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Gagal mengubah kata sandi");

            // 🔧 Tandai bahwa password baru saja diganti
            setJustChangedPassword(true);

            // Tampilkan modal success dengan jeda natural
            setTimeout(() => {
                showModal({
                    type: "success",
                    title: "Kata Sandi Berubah!",
                    message: "Silakan login kembali dengan kata sandi baru Anda.",
                });
            }, 250);
        } catch (err: any) {
            showModal({
                type: "error",
                title: "Gagal Mengubah",
                message: err.message,
            });
        } finally {
            setSaving(false);
        }
    };

    // Klik tombol → validasi dulu → baru confirm
    const openConfirm = () => {
        const error = validatePassword(form.oldPassword, form.newPassword, form.confirmPassword);
        if (error) {
            showModal({ type: "warning", title: "Data Tidak Valid", message: error });
            return;
        }
        showModal({
            type: "confirm",
            title: "Konfirmasi Ganti Password",
            message: "Ubah kata sandi Anda?\n\nSetelah berhasil, Anda akan logout otomatis dan perlu login kembali.",
            onConfirm: executeGanti,
        });
    };

    // Reset form
    const handleReset = () => {
        setForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
        setShow({ old: false, new: false, confirm: false });
    };

    const hasInput = form.oldPassword || form.newPassword || form.confirmPassword;

    // Render 1 field password dengan toggle show/hide
    const renderField = (
        key: keyof typeof form,
        label: string,
        placeholder: string,
        visible: boolean,
        toggleKey: "old" | "new" | "confirm",
        withStrength = false,
    ) => (
        <div>
            <label className={labelCls}>{label}</label>
            <div className="relative">
                <input
                    type={visible ? "text" : "password"}
                    value={form[key]}
                    onChange={(e) => setField(key, e.target.value)}
                    placeholder={placeholder}
                    className={inputCls}
                    autoComplete={key === "oldPassword" ? "current-password" : "new-password"}
                />
                <button
                    type="button"
                    onClick={() => toggleShow(toggleKey)}
                    aria-label={visible ? "Sembunyikan" : "Tampilkan"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-orange-600"
                >
                    {visible ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
            </div>
            {withStrength && form.newPassword && (
                <div className="mt-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span className={strength.color}>Kekuatan: {strength.label}</span>
                        <span className="text-gray-400">{form.newPassword.length} karakter</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100">
                        <div className={`h-full rounded-full transition-all duration-300 ${strength.bar}`} style={{ width: `${strength.pct}%` }} />
                    </div>
                </div>
            )}
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />
            {modal && <NotifModal modal={modal} onClose={closeModal} />}
            {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}

            <div className="p-3 sm:p-6">
                {/* Page Header */}
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        Ubah <span className="text-orange-600">Kata Sandi</span>
                    </h1>
                    <p className="mt-1 text-sm text-gray-600">Ganti password akun Anda secara berkala untuk keamanan</p>
                </div>

                {/* Banner Keamanan */}
                <div className="mb-6 flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm anim-fade-up">
                    <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 shadow-sm">
                        <ShieldCheck className="h-5 w-5 text-white" />
                    </div>
                    <div className="flex-1">
                        <p className="text-sm font-bold text-gray-900">Keamanan Akun</p>
                        <p className="mt-0.5 text-xs text-gray-500">Gunakan password kuat dan jangan bagikan ke orang lain</p>
                    </div>
                </div>

                {/* Main Card */}
                <div className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
                    {/* Card Header */}
                    <div className="flex items-center gap-3 border-b border-gray-100 bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-4 sm:px-6">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
                            <KeyRound size={20} className="text-white" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-white">Ganti Kata Sandi</h2>
                            <p className="mt-0.5 text-xs text-white/80">Masukkan password lama dan password baru Anda</p>
                        </div>
                    </div>

                    <div className="space-y-6 p-4 sm:p-6">
                        {/* Info Ketentuan */}
                        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
                            <Info size={18} className="mt-0.5 flex-shrink-0 text-blue-700" />
                            <div className="text-xs text-blue-800">
                                <p className="mb-1 font-bold">Ketentuan password baru:</p>
                                <ul className="list-inside list-disc space-y-0.5">
                                    <li>Minimal <strong>8 karakter</strong></li>
                                    <li>Tidak boleh sama dengan password lama</li>
                                    <li>Setelah berhasil, Anda akan <strong>logout otomatis</strong></li>
                                </ul>
                            </div>
                        </div>

                        {/* Section: Password Lama */}
                        <div className="flex items-center gap-2">
                            <div className="h-5 w-1 rounded-full bg-orange-600" />
                            <p className="text-sm font-bold text-gray-900">Password Saat Ini</p>
                        </div>

                        {renderField("oldPassword", "Password Lama", "Masukkan password saat ini", show.old, "old")}

                        {/* Section: Password Baru */}
                        <div className="flex items-center gap-2">
                            <div className="h-5 w-1 rounded-full bg-orange-600" />
                            <p className="text-sm font-bold text-gray-900">Password Baru</p>
                        </div>

                        <div className="space-y-4">
                            {renderField("newPassword", "Password Baru", "Minimal 8 karakter", show.new, "new", true)}
                            {renderField("confirmPassword", "Konfirmasi Password Baru", "Ulangi password baru", show.confirm, "confirm")}

                            {/* Cocok / Tidak cocok indicator */}
                            {form.confirmPassword && (
                                <div className={`flex items-center gap-1.5 text-xs font-semibold ${form.newPassword === form.confirmPassword ? "text-green-600" : "text-red-600"}`}>
                                    {form.newPassword === form.confirmPassword ? (
                                        <><Check size={14} /> Password cocok</>
                                    ) : (
                                        <>✕ Password tidak cocok</>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Action Bar */}
                        <div className="flex items-center justify-end gap-2 border-t border-gray-100 pt-4">
                            {hasInput && (
                                <button
                                    onClick={handleReset}
                                    disabled={saving}
                                    className="rounded-xl border-2 border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition-all duration-200 hover:bg-gray-50 active:scale-95 disabled:opacity-50"
                                >
                                    Reset
                                </button>
                            )}
                            <button
                                onClick={openConfirm}
                                disabled={saving}
                                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50"
                            >
                                {saving ? (
                                    <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Menyimpan...</>
                                ) : (
                                    <><Lock size={16} />Ganti Password</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}