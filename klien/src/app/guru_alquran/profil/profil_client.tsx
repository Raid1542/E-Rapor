/*
 * Nama File: profil_client.tsx
 * Fungsi: Halaman Profil Guru Al-Qur'an — seragam dengan Input Nilai.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
    UserCircle2,
    Mail,
    ShieldCheck,
    Camera,
    Save,
    Loader2,
    Check,
    X,
} from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal, { ModalConfig } from "./components/notif_modal";
import {
    GlobalStyles,
    API,
    API_BASE,
    getHeaders,
    parseBackendError,
    getInitials,
    validateProfil,
    ProfilUser,
} from "./components/ui";

const inputCls =
    "w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300";
const labelCls =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700";

export default function ProfilClient() {
    const { showSessionExpired, handleLogout } = useSession();
    const [user, setUser] = useState<ProfilUser | null>(null);
    const [loading, setLoading] = useState(true);

    const [form, setForm] = useState({
        nama_lengkap: "",
        niy: "",
        nuptk: "",
        jenis_kelamin: "",
        no_telepon: "",
        alamat: "",
        tempat_lahir: "",
        tanggal_lahir: "",
    });
    const [saving, setSaving] = useState(false);
    const [dirty, setDirty] = useState(false);

    const [fotoPreview, setFotoPreview] = useState<string | null>(null);
    const [fotoFile, setFotoFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    // Fetch profil
    useEffect(() => {
        const fetchProfil = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) {
                    showModal({
                        type: "warning",
                        title: "Sesi Tidak Valid",
                        message: "Silakan login terlebih dahulu.",
                    });
                    return;
                }
                const res = await fetch(`${API}/profil`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok) {
                    const data = await res.json();
                    throw new Error(data.message || "Gagal memuat profil");
                }
                const data = await res.json();
                const u: ProfilUser = data.user;
                setUser(u);
                setForm({
                    nama_lengkap: u.nama_lengkap || "",
                    niy: u.niy || "",
                    nuptk: u.nuptk || "",
                    jenis_kelamin: u.jenis_kelamin || "",
                    no_telepon: u.no_telepon || "",
                    alamat: u.alamat || "",
                    tempat_lahir: u.tempat_lahir || "",
                    tanggal_lahir: u.tanggal_lahir
                        ? String(u.tanggal_lahir).slice(0, 10)
                        : "",
                });
                setFotoPreview(
                    u.profileImage ? `${API_BASE}${u.profileImage}` : null,
                );
            } catch (err: any) {
                showModal({
                    type: "network",
                    title: "Koneksi Gagal",
                    message: err.message,
                });
            } finally {
                setLoading(false);
            }
        };
        fetchProfil();
    }, [showModal]);

    const setField = (k: keyof typeof form, v: string) => {
        setForm((p) => ({ ...p, [k]: v }));
        setDirty(true);
    };

    const handleFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!/\.(jpg|jpeg|png|webp)$/i.test(file.name)) {
            showModal({
                type: "warning",
                title: "Format Tidak Valid",
                message: "Gunakan file .jpg, .png, atau .webp",
            });
            e.target.value = "";
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            showModal({
                type: "warning",
                title: "File Terlalu Besar",
                message: "Ukuran foto maksimal 5MB",
            });
            e.target.value = "";
            return;
        }
        setFotoFile(file);
        setFotoPreview(URL.createObjectURL(file));
    };

    const executeUploadFoto = async () => {
        if (!fotoFile) return;
        setUploading(true);
        try {
            const token = localStorage.getItem("token");
            const fd = new FormData();
            fd.append("foto", fotoFile);
            const res = await fetch(`${API}/upload_foto`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}` },
                body: fd,
            });
            const data = await res.json();
            if (!res.ok)
                throw new Error(data.message || "Gagal mengupload foto");
            setUser((prev) =>
                prev ? { ...prev, profileImage: data.fotoPath } : prev,
            );
            setFotoFile(null);
            if (fileRef.current) fileRef.current.value = "";
            showModal({
                type: "success",
                title: "Foto Diperbarui!",
                message: "Foto profil berhasil diupload.",
            });
            window.dispatchEvent(
                new CustomEvent("profileImageUpdated", {
                    detail: { fotoPath: data.fotoPath },
                }),
            );
        } catch (err: any) {
            showModal({
                type: "error",
                title: "Gagal Upload",
                message: err.message,
            });
        } finally {
            setUploading(false);
        }
    };

    const openConfirmFoto = () => {
        if (!fotoFile) {
            showModal({
                type: "warning",
                title: "Belum Ada Foto",
                message: "Pilih file foto terlebih dahulu.",
            });
            return;
        }
        showModal({
            type: "confirm",
            title: "Konfirmasi Upload",
            message: "Ganti foto profil dengan foto baru ini?",
            onConfirm: executeUploadFoto,
        });
    };

    const executeSimpan = async () => {
        setSaving(true);
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API}/profil`, {
                method: "PUT",
                headers: getHeaders(),
                body: JSON.stringify(form),
            });
            const data = await res.json();
            if (!res.ok)
                throw new Error(data.message || "Gagal menyimpan profil");
            setUser(data.user);
            localStorage.setItem("currentUser", JSON.stringify(data.user));
            window.dispatchEvent(new CustomEvent("userDataUpdated"));
            setDirty(false);
            showModal({
                type: "success",
                title: "Profil Disimpan!",
                message: "Data profil berhasil diperbarui.",
            });
        } catch (err: any) {
            showModal({
                type: "error",
                title: "Gagal Menyimpan",
                message: err.message,
            });
        } finally {
            setSaving(false);
        }
    };

    const openConfirmSimpan = () => {
        if (!user) return;
        const hasChanged =
            form.nama_lengkap !== (user.nama_lengkap || "") ||
            form.niy !== (user.niy || "") ||
            form.nuptk !== (user.nuptk || "") ||
            form.jenis_kelamin !== (user.jenis_kelamin || "") ||
            form.no_telepon !== (user.no_telepon || "") ||
            form.alamat !== (user.alamat || "") ||
            form.tempat_lahir !== (user.tempat_lahir || "") ||
            form.tanggal_lahir !==
                (user.tanggal_lahir
                    ? String(user.tanggal_lahir).slice(0, 10)
                    : "");
        if (!hasChanged) {
            showModal({
                type: "warning",
                title: "Tidak Ada Perubahan",
                message: "Data yang Anda masukkan sama dengan data sebelumnya.",
            });
            return;
        }
        const errors = validateProfil(form);
        if (errors.length > 0) {
            showModal({
                type: "error",
                title: "Data Tidak Valid",
                message: errors.join("\n"),
            });
            return;
        }
        showModal({
            type: "confirm",
            title: "Konfirmasi Simpan",
            message: "Apakah Anda yakin ingin menyimpan perubahan profil ini?",
            onConfirm: executeSimpan,
        });
    };

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50">
                <GlobalStyles />
                <div className="text-center anim-scale-in">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 shadow-lg anim-float">
                        <svg
                            className="h-8 w-8 animate-spin text-white"
                            fill="none"
                            viewBox="0 0 24 24"
                        >
                            <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                            />
                            <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            />
                        </svg>
                    </div>
                    <p className="text-sm font-semibold text-orange-700">
                        Memuat profil...
                    </p>
                </div>
            </div>
        );
    }

    if (!user) return null;

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />
            {modal && <NotifModal modal={modal} onClose={closeModal} />}
            {showSessionExpired && (
                <SessionExpiredModal onConfirm={handleLogout} />
            )}

            <div className="p-3 sm:p-6">
                {/* Page Header */}
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        Profil{" "}
                        <span className="text-orange-600">Guru Al-Qur'an</span>
                    </h1>
                    <p className="mt-1 text-sm text-gray-600">
                        Kelola data pribadi dan foto profil Anda
                    </p>
                </div>

                {/* Banner Identitas + Upload Foto */}
                <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
                    <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
                        {/* Kolom 1: Avatar (display only) */}
                        <div className="flex-shrink-0">
                            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-orange-500 to-orange-600 text-2xl font-bold text-white ring-4 ring-orange-100">
                                {fotoPreview ? (
                                    <img
                                        src={fotoPreview}
                                        alt="Foto"
                                        className="h-full w-full object-cover"
                                        onError={() => setFotoPreview(null)}
                                    />
                                ) : (
                                    getInitials(form.nama_lengkap || "?")
                                )}
                            </div>
                        </div>

                        {/* Kolom 2: Info */}
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-lg font-bold text-gray-900">
                                {form.nama_lengkap || "Nama Guru"}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                                    <Mail size={12} />
                                    {user.email_sekolah}
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-700 ring-1 ring-orange-200">
                                    <ShieldCheck size={12} />
                                    {user.role}
                                </span>
                            </div>
                        </div>

                        {/* Kolom 3: Aksi Upload */}
                        <div className="flex-shrink-0 sm:text-right">
                            {fotoFile ? (
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={openConfirmFoto}
                                        disabled={uploading}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50"
                                    >
                                        {uploading ? (
                                            <>
                                                <Loader2
                                                    size={14}
                                                    className="animate-spin"
                                                />
                                                Mengupload...
                                            </>
                                        ) : (
                                            <>
                                                <Check size={14} />
                                                Simpan Foto
                                            </>
                                        )}
                                    </button>
                                    <button
                                        onClick={() => {
                                            setFotoFile(null);
                                            setFotoPreview(
                                                user.profileImage
                                                    ? `${API_BASE}${user.profileImage}`
                                                    : null,
                                            );
                                            if (fileRef.current)
                                                fileRef.current.value = "";
                                        }}
                                        className="rounded-xl border-2 border-gray-200 bg-white p-2 text-gray-500 transition-colors hover:bg-gray-50 active:scale-95"
                                    >
                                        <X size={14} />
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <button
                                        onClick={() => fileRef.current?.click()}
                                        className="inline-flex items-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 px-4 py-2 text-sm font-bold text-gray-600 transition-all duration-200 hover:border-orange-400 hover:bg-orange-50 hover:text-orange-700 active:scale-95"
                                    >
                                        <Camera size={14} /> Ganti Foto
                                    </button>
                                    <input
                                        ref={fileRef}
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.webp"
                                        onChange={handleFotoChange}
                                        className="hidden"
                                    />
                                </>
                            )}
                            <p className="mt-1.5 text-[11px] text-gray-400">
                                JPG/PNG/WebP · maks 5MB
                            </p>
                        </div>
                    </div>
                </div>

                {/* Main Card */}
                <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
                    {/* Card Header */}
                    <div className="flex items-center gap-3 border-b border-gray-100 bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-4 sm:px-6">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
                            <UserCircle2 size={20} className="text-white" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-white">
                                Data Diri
                            </h2>
                            <p className="mt-0.5 text-xs text-white/80">
                                Perbarui informasi pribadi Anda
                            </p>
                        </div>
                    </div>

                    <div className="space-y-6 p-4 sm:p-6">
                        {/* Informasi Utama */}
                        <div className="flex items-center gap-2">
                            <div className="h-5 w-1 rounded-full bg-orange-600" />
                            <p className="text-sm font-bold text-gray-900">
                                Informasi Utama
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label className={labelCls}>
                                    Nama Lengkap{" "}
                                    <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={form.nama_lengkap}
                                    onChange={(e) =>
                                        setField("nama_lengkap", e.target.value)
                                    }
                                    placeholder="Nama lengkap sesuai dokumen"
                                    className={inputCls}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Email Sekolah</label>
                                <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-500">
                                    <Mail size={14} className="text-gray-400" />
                                    <span>{user.email_sekolah}</span>
                                </div>
                                <p className="mt-1 text-[11px] text-gray-400">
                                    Email sekolah hanya dapat diubah oleh admin
                                </p>
                            </div>
                        </div>

                        {/* Identitas Guru */}
                        <div className="flex items-center gap-2">
                            <div className="h-5 w-1 rounded-full bg-orange-600" />
                            <p className="text-sm font-bold text-gray-900">
                                Identitas Guru
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label className={labelCls}>NIY</label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={form.niy}
                                    onChange={(e) =>
                                        setField(
                                            "niy",
                                            e.target.value.replace(/\D/g, ""),
                                        )
                                    }
                                    placeholder="Nomor Induk Yayasan"
                                    maxLength={20}
                                    className={inputCls}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>NUPTK</label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={form.nuptk}
                                    onChange={(e) =>
                                        setField(
                                            "nuptk",
                                            e.target.value.replace(/\D/g, ""),
                                        )
                                    }
                                    placeholder="Nomor Unik Pendidik"
                                    maxLength={20}
                                    className={inputCls}
                                />
                            </div>
                        </div>

                        {/* Kontak */}
                        <div className="flex items-center gap-2">
                            <div className="h-5 w-1 rounded-full bg-orange-600" />
                            <p className="text-sm font-bold text-gray-900">
                                Kontak
                            </p>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className={labelCls}>No. Telepon</label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    value={form.no_telepon}
                                    onChange={(e) =>
                                        setField(
                                            "no_telepon",
                                            e.target.value.replace(
                                                /[^\d]/g,
                                                "",
                                            ),
                                        )
                                    }
                                    placeholder="08xxxxxxxxxx"
                                    maxLength={15}
                                    className={inputCls}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Alamat</label>
                                <textarea
                                    rows={3}
                                    value={form.alamat}
                                    onChange={(e) =>
                                        setField("alamat", e.target.value)
                                    }
                                    placeholder="Alamat lengkap"
                                    className={`${inputCls} resize-none`}
                                />
                            </div>
                        </div>

                        {/* Biodata */}
                        <div className="flex items-center gap-2">
                            <div className="h-5 w-1 rounded-full bg-orange-600" />
                            <p className="text-sm font-bold text-gray-900">
                                Biodata
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div>
                                <label className={labelCls}>Tempat Lahir</label>
                                <input
                                    type="text"
                                    value={form.tempat_lahir}
                                    onChange={(e) =>
                                        setField("tempat_lahir", e.target.value)
                                    }
                                    placeholder="Kota kelahiran"
                                    className={inputCls}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Tanggal Lahir</label>
                                <input
                                    type="date"
                                    value={form.tanggal_lahir}
                                    onChange={(e) =>
                                        setField(
                                            "tanggal_lahir",
                                            e.target.value,
                                        )
                                    }
                                    className={inputCls}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Jenis Kelamin</label>
                                <select
                                    value={form.jenis_kelamin}
                                    onChange={(e) =>
                                        setField(
                                            "jenis_kelamin",
                                            e.target.value,
                                        )
                                    }
                                    className={inputCls}
                                >
                                    <option value="">-- Pilih --</option>
                                    <option value="Laki-laki">Laki-laki</option>
                                    <option value="Perempuan">Perempuan</option>
                                </select>
                            </div>
                        </div>

                        {/* Action Bar */}
                        <div className="flex items-center justify-end gap-2 border-t border-gray-100 pt-4">
                            {dirty && (
                                <button
                                    onClick={() => {
                                        setForm({
                                            nama_lengkap:
                                                user.nama_lengkap || "",
                                            niy: user.niy || "",
                                            nuptk: user.nuptk || "",
                                            jenis_kelamin:
                                                user.jenis_kelamin || "",
                                            no_telepon:
                                                user.no_telepon || "",
                                            alamat: user.alamat || "",
                                            tempat_lahir:
                                                user.tempat_lahir || "",
                                            tanggal_lahir:
                                                user.tanggal_lahir
                                                    ? String(
                                                          user.tanggal_lahir,
                                                      ).slice(0, 10)
                                                    : "",
                                        });
                                        setDirty(false);
                                    }}
                                    className="rounded-xl border-2 border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition-all duration-200 hover:bg-gray-50 active:scale-95"
                                >
                                    Batal
                                </button>
                            )}
                            <button
                                onClick={openConfirmSimpan}
                                disabled={saving}
                                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50"
                            >
                                {saving ? (
                                    <>
                                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                        Menyimpan...
                                    </>
                                ) : (
                                    <>
                                        <Save size={16} />
                                        Simpan Perubahan
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}