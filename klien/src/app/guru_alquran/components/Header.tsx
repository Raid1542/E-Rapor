/*
 * Nama File: Header.tsx
 * Fungsi: Header dengan info user, tahun ajaran, dropdown profile, dan logout.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import {
    LogOut,
    ChevronDown,
    User,
    Lock,
    X,
    FileText,
    AlertCircle,
    Menu,
    Calendar,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";

interface UserData {
    id: number;
    nama_lengkap: string;
    email_sekolah: string;
    role: string;
    profileImage?: string;
}
interface TahunAjaranInfo {
    tahun_ajaran: string;
    semester: string;
    status_pts: "nonaktif" | "aktif" | "selesai";
    status_pas: "nonaktif" | "aktif" | "selesai";
}
interface HeaderProps {
    user: UserData;
    onMenuClick: () => void;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const getInitials = (name: string): string =>
    name
        .split(" ")
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("");

const HeaderStyles = () => (
    <style jsx global>{`
        @keyframes hd-dropdown-in {
            from { opacity: 0; transform: translateY(-8px) scale(0.96); }
            to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes hd-fade-in {
            from { opacity: 0; }
            to { opacity: 1; }
        }
        .hd-dropdown {
            animation: hd-dropdown-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
            transform-origin: top right;
        }
        .hd-fade { animation: hd-fade-in 0.15s ease-out; }
        @media (prefers-reduced-motion: reduce) {
            .hd-dropdown, .hd-fade { animation: none !important; }
        }
    `}</style>
);

const MobileStatusChip = ({
    jenis,
    status,
}: {
    jenis: string;
    status: string;
}) => {
    const style =
        status === "aktif"
            ? {
                  chip: "bg-orange-50 text-orange-800",
                  dot: "bg-orange-600",
                  ping: "bg-orange-400",
                  label: "Aktif",
              }
            : status === "selesai"
              ? {
                    chip: "bg-gray-100 text-gray-700",
                    dot: "bg-gray-500",
                    ping: "",
                    label: "Selesai",
                }
              : {
                    chip: "bg-amber-50 text-amber-800",
                    dot: "bg-amber-600",
                    ping: "",
                    label: "Belum Aktif",
                };

    return (
        <span
            className={`inline-flex flex-shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${style.chip}`}
        >
            <span className="relative flex h-1.5 w-1.5">
                {style.ping && (
                    <span
                        className={`absolute inline-flex h-full w-full animate-ping rounded-full ${style.ping} opacity-75`}
                    ></span>
                )}
                <span
                    className={`relative inline-flex h-1.5 w-1.5 rounded-full ${style.dot}`}
                ></span>
            </span>
            {jenis ? `${jenis} ${style.label}` : style.label}
        </span>
    );
};

const StatusBadge = ({ jenis, status }: { jenis: string; status: string }) => {
    if (status === "aktif") {
        return (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-800 ring-1 ring-orange-200 whitespace-nowrap">
                <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75"></span>
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-orange-600"></span>
                </span>
                <FileText className="h-3 w-3 text-orange-600" />
                {jenis} Aktif
            </span>
        );
    }
    if (status === "selesai") {
        return (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-bold text-gray-700 ring-1 ring-gray-200 whitespace-nowrap">
                <FileText className="h-3 w-3 text-gray-500" />
                {jenis} Selesai
            </span>
        );
    }
    return null;
};

const BelumAktifBadge = () => (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200 whitespace-nowrap">
        <AlertCircle className="h-3 w-3 text-amber-600" />
        Belum Aktif
    </span>
);

const ConfirmLogoutModal = ({
    onConfirm,
    onCancel,
}: {
    onConfirm: () => void;
    onCancel: () => void;
}) => (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 hd-fade">
        <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={onCancel}
        />
        <div className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl hd-dropdown">
            <div className="h-1 w-full bg-gradient-to-r from-orange-700 via-orange-600 to-orange-500" />
            <div className="p-8 text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-orange-50 ring-8 ring-orange-100">
                    <LogOut className="h-8 w-8 text-orange-600" />
                </div>
                <h3 className="mb-1 text-lg font-bold text-gray-900">
                    Konfirmasi Logout
                </h3>
                <p className="mb-6 text-sm leading-relaxed text-gray-500">
                    Apakah Anda yakin ingin keluar?
                    <br />
                    Sesi Anda akan diakhiri.
                </p>
                <div className="flex gap-3">
                    <button
                        onClick={onCancel}
                        className="flex-1 rounded-xl border-2 border-gray-200 bg-white py-2.5 text-sm font-bold text-gray-600 transition-colors hover:bg-gray-50"
                    >
                        Batal
                    </button>
                    <button
                        onClick={onConfirm}
                        className="flex-1 rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white shadow-md transition-colors hover:bg-orange-700"
                    >
                        Ya
                    </button>
                </div>
            </div>
        </div>
    </div>
);

export default function Header({
    user: initialUser,
    onMenuClick,
}: HeaderProps) {
    const router = useRouter();
    const [user, setUser] = useState<UserData | null>(initialUser || null);
    const [profileImage, setProfileImage] = useState<string | null>(null);
    const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const [tahunAjaranInfo, setTahunAjaranInfo] =
        useState<TahunAjaranInfo | null>(null);

    useEffect(() => {
        const loadUserData = () => {
            try {
                const stored = localStorage.getItem("currentUser");
                if (stored) {
                    const u: UserData = JSON.parse(stored);
                    setUser(u);
                    if (u.profileImage) {
                        const imgUrl = u.profileImage.startsWith("/")
                            ? `${API_BASE_URL}${u.profileImage}`
                            : `${API_BASE_URL}/${u.profileImage}`;
                        setProfileImage(imgUrl);
                    } else setProfileImage(null);
                }
            } catch {
                setUser(null);
                setProfileImage(null);
            }
        };
        loadUserData();
        window.addEventListener("userDataUpdated", loadUserData);
        window.addEventListener("profileImageUpdated", loadUserData);
        return () => {
            window.removeEventListener("userDataUpdated", loadUserData);
            window.removeEventListener("profileImageUpdated", loadUserData);
        };
    }, []);

    useEffect(() => {
        const fetchTA = async () => {
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(
                    `${API_BASE_URL}/api/guru-al-quran/tahun-ajaran/aktif`,
                    { headers: { Authorization: `Bearer ${token}` } },
                );
                const data = await res.json();
                if (res.ok && data.success && data.data) {
                    const ta = data.data;
                    setTahunAjaranInfo({
                        tahun_ajaran: ta.tahun_ajaran || "-",
                        semester: ta.semester || "-",
                        status_pts: ta.status_pts || "nonaktif",
                        status_pas: ta.status_pas || "nonaktif",
                    });
                }
            } catch {
                setTahunAjaranInfo(null);
            }
        };
        fetchTA();
        const interval = setInterval(fetchTA, 5 * 60 * 1000);
        const handler = () => fetchTA();
        window.addEventListener("tahunAjaranUpdated", handler);
        return () => {
            clearInterval(interval);
            window.removeEventListener("tahunAjaranUpdated", handler);
        };
    }, []);

    useEffect(() => {
        const onClickOutside = (e: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(e.target as Node)
            )
                setDropdownOpen(false);
        };
        document.addEventListener("mousedown", onClickOutside);
        return () => document.removeEventListener("mousedown", onClickOutside);
    }, []);

    const handleLogout = () => {
        setShowLogoutConfirm(false);
        localStorage.removeItem("token");
        localStorage.removeItem("currentUser");
        sessionStorage.clear();
        router.replace("/");
    };

    const activeJenis = (() => {
        if (!tahunAjaranInfo) return null;
        if (tahunAjaranInfo.status_pts === "aktif")
            return { jenis: "PTS", status: "aktif" };
        if (tahunAjaranInfo.status_pas === "aktif")
            return { jenis: "PAS", status: "aktif" };
        if (tahunAjaranInfo.status_pts === "selesai")
            return { jenis: "PTS", status: "selesai" };
        if (tahunAjaranInfo.status_pas === "selesai")
            return { jenis: "PAS", status: "selesai" };
        return null;
    })();

    const isBelumAktif =
        tahunAjaranInfo &&
        tahunAjaranInfo.status_pts === "nonaktif" &&
        tahunAjaranInfo.status_pas === "nonaktif";

    if (!user) return null;

    return (
        <>
            <HeaderStyles />
            {showLogoutConfirm && (
                <ConfirmLogoutModal
                    onConfirm={handleLogout}
                    onCancel={() => setShowLogoutConfirm(false)}
                />
            )}

            <header className="sticky top-0 z-30 bg-white shadow-sm">
                {/* Strip orange atas — SERAGAM dengan Sidebar */}
                <div className="h-1 w-full bg-gradient-to-r from-orange-700 via-orange-600 to-orange-500" />

                <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <button
                            onClick={onMenuClick}
                            aria-label="Buka menu"
                            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-orange-200 bg-orange-50 text-orange-700 transition-all hover:bg-orange-100 active:scale-95 lg:hidden"
                        >
                            <Menu className="h-4 w-4" />
                        </button>

                        <div className="min-w-0">
                            <h1 className="truncate text-base font-bold tracking-tight text-gray-900 sm:text-lg">
                                Modul Guru{" "}
                                <span className="text-orange-600">
                                    Al-Qur'an
                                </span>
                            </h1>

                            {tahunAjaranInfo && (
                                <div className="mt-1 flex items-center gap-1.5 overflow-hidden lg:hidden">
                                    <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-semibold text-gray-600">
                                        <Calendar className="h-3 w-3" />
                                        {tahunAjaranInfo.tahun_ajaran} ·{" "}
                                        {tahunAjaranInfo.semester}
                                    </span>
                                    {activeJenis && (
                                        <MobileStatusChip
                                            jenis={activeJenis.jenis}
                                            status={activeJenis.status}
                                        />
                                    )}
                                    {isBelumAktif && (
                                        <MobileStatusChip
                                            jenis=""
                                            status="nonaktif"
                                        />
                                    )}
                                </div>
                            )}
                        </div>

                        {tahunAjaranInfo && (
                            <div className="ml-4 hidden items-center gap-2 lg:flex">
                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700">
                                    <Calendar className="h-3 w-3 text-gray-400" />
                                    {tahunAjaranInfo.tahun_ajaran} ·{" "}
                                    {tahunAjaranInfo.semester}
                                </span>
                                {activeJenis ? (
                                    <StatusBadge
                                        jenis={activeJenis.jenis}
                                        status={activeJenis.status}
                                    />
                                ) : isBelumAktif ? (
                                    <BelumAktifBadge />
                                ) : null}
                            </div>
                        )}
                    </div>

                    <div
                        className="relative flex-shrink-0"
                        ref={dropdownRef}
                    >
                        <button
                            onClick={() => setDropdownOpen((v) => !v)}
                            className="flex items-center gap-2 rounded-xl border border-transparent px-2 py-1.5 transition-all hover:border-orange-200 hover:bg-orange-50 active:scale-95"
                        >
                            <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-orange-600 text-sm font-bold text-white ring-2 ring-orange-200 transition-transform hover:scale-105">
                                {profileImage ? (
                                    <img
                                        src={profileImage}
                                        alt="Foto"
                                        className="h-full w-full object-cover"
                                        onError={() => setProfileImage(null)}
                                    />
                                ) : (
                                    getInitials(user.nama_lengkap)
                                )}
                            </div>
                            <div className="hidden text-left md:block">
                                <p className="max-w-[10rem] truncate text-sm font-semibold text-gray-800 leading-tight">
                                    {user.nama_lengkap}
                                </p>
                                <p className="text-[11px] font-medium text-orange-600">
                                    Guru Al-Qur'an
                                </p>
                            </div>
                            <ChevronDown
                                className={`hidden h-4 w-4 text-gray-400 transition-transform duration-200 md:block ${
                                    dropdownOpen ? "rotate-180" : ""
                                }`}
                            />
                        </button>

                        {dropdownOpen && (
                            <div className="hd-dropdown absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
                                <div className="h-1 w-full bg-gradient-to-r from-orange-700 via-orange-600 to-orange-500" />
                                <div className="border-b border-gray-100 bg-orange-50 p-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-base font-bold text-orange-700 ring-2 ring-orange-200">
                                            {profileImage ? (
                                                <img
                                                    src={profileImage}
                                                    alt="Foto"
                                                    className="h-full w-full object-cover"
                                                    onError={() =>
                                                        setProfileImage(null)
                                                    }
                                                />
                                            ) : (
                                                getInitials(user.nama_lengkap)
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-bold text-gray-900">
                                                {user.nama_lengkap}
                                            </p>
                                            <p className="truncate text-xs text-gray-600">
                                                {user.email_sekolah}
                                            </p>
                                            <span className="mt-1.5 inline-block rounded-full bg-orange-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                                                Guru Al-Qur'an
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-2">
                                    <button
                                        onClick={() => {
                                            setDropdownOpen(false);
                                            router.push("/guru_alquran/profil");
                                        }}
                                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-orange-50 hover:text-orange-700"
                                    >
                                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100">
                                            <User className="h-3.5 w-3.5 text-orange-600" />
                                        </div>
                                        Profil Saya
                                    </button>
                                    <button
                                        onClick={() => {
                                            setDropdownOpen(false);
                                            router.push(
                                                "/guru_alquran/ubah_password",
                                            );
                                        }}
                                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-orange-50 hover:text-orange-700"
                                    >
                                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100">
                                            <Lock className="h-3.5 w-3.5 text-orange-600" />
                                        </div>
                                        Ubah Kata Sandi
                                    </button>
                                    <div className="my-1.5 border-t border-gray-100" />
                                    <button
                                        onClick={() => {
                                            setDropdownOpen(false);
                                            setShowLogoutConfirm(true);
                                        }}
                                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                                    >
                                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-100">
                                            <LogOut className="h-3.5 w-3.5 text-red-500" />
                                        </div>
                                        Logout
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </header>
        </>
    );
}