/*
 * Nama File: Sidebar.tsx
 * Fungsi: Sidebar navigasi dengan menu, collapse desktop, dan drawer mobile.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { useState, useEffect } from "react";
import { Home, Users, Settings, Edit, UserCircle, X } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

interface UserData {
    id: number;
    nama_lengkap: string;
    email_sekolah: string;
    role: string;
}

interface SidebarProps {
    user?: UserData;
    open: boolean;
    onClose: () => void;
}

export default function Sidebar({ user, open, onClose }: SidebarProps) {
    const router = useRouter();
    const pathname = usePathname();
    const [isExpanded, setIsExpanded] = useState<boolean>(true);
    const [isDesktop, setIsDesktop] = useState<boolean>(true);
    const [logoUrl, setLogoUrl] = useState<string>("/images/LogoUA.png");
    const [schoolName, setSchoolName] = useState<string>("SDIT Ulil Albab");

    useEffect(() => {
        const fetchSchoolData = async () => {
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(`${API_BASE_URL}/api/sekolah`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    const { data } = await res.json();
                    if (data?.logo_path)
                        setLogoUrl(
                            `${API_BASE_URL}${data.logo_path}?t=${Date.now()}`,
                        );
                    if (data?.nama_sekolah) setSchoolName(data.nama_sekolah);
                }
            } catch {
                /* silent */
            }
        };
        fetchSchoolData();

        const onLogo = (e: Event) => {
            const p = (e as CustomEvent).detail?.logoPath;
            if (p) setLogoUrl(`${API_BASE_URL}${p}?t=${Date.now()}`);
            else fetchSchoolData();
        };

        window.addEventListener("logoUpdated", onLogo);
        window.addEventListener("schoolUpdated", fetchSchoolData);
        return () => {
            window.removeEventListener("logoUpdated", onLogo);
            window.removeEventListener("schoolUpdated", fetchSchoolData);
        };
    }, []);

    // Deteksi layar desktop/mobile
    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1024px)");
        const handler = (e: MediaQueryListEvent | MediaQueryList) => {
            setIsDesktop(e.matches);
            if (!e.matches) setIsExpanded(true);
        };
        handler(mq);
        mq.addEventListener("change", handler);
        return () => mq.removeEventListener("change", handler);
    }, []);

    const menuUtama = [
        { name: "Dashboard", url: "/guru_alquran/dashboard", icon: Home },
    ];
    const dataSiswa = [
        { name: "Data Siswa", url: "/guru_alquran/data_siswa", icon: Users },
    ];
    const penilaian = [
        {
            name: "Atur Penilaian",
            url: "/guru_alquran/atur_penilaian",
            icon: Settings,
        },
        { name: "Input Nilai", url: "/guru_alquran/input_nilai", icon: Edit },
    ];
    const saya = [
        { name: "Profil", url: "/guru_alquran/profil", icon: UserCircle },
    ];

    const handleNav = (url: string) => {
        router.push(url);
        onClose();
    };

    const isActive = (url: string) =>
        pathname === url || pathname.startsWith(url + "/");

    const renderMenuItem = (item: { name: string; url: string; icon: any }) => {
        const active = isActive(item.url);
        const Icon = item.icon;

        return (
            <button
                key={item.url}
                onClick={() => handleNav(item.url)}
                title={!isExpanded ? item.name : undefined}
                className={`
    group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium
    transition-colors duration-150
    ${
        active
            ? "bg-white text-orange-800 shadow-md"
            : "text-white hover:bg-black/20"
    }
`}
            >
                {active && (
                    <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-white" />
                )}
                <span
                    className={`
                        flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg transition-all duration-200
                        ${
                            active
                                ? "bg-orange-600 text-white shadow-sm"
                                : "bg-white/15 text-white group-hover:bg-white/25"
                        }
                    `}
                >
                    <Icon className="h-4 w-4" />
                </span>
                <span
                    className={`whitespace-nowrap ${
                        isExpanded ? "" : "lg:hidden"
                    }`}
                >
                    {item.name}
                </span>
            </button>
        );
    };

    const renderSection = (
        label: string,
        items: Array<{ name: string; url: string; icon: any }>,
    ) => (
        <div>
            {label && (
                <p
                    className={`mb-2 px-3 text-[11px] font-semibold uppercase tracking-wide text-white/90 ${
                        isExpanded ? "" : "lg:hidden"
                    }`}
                >
                    {label}
                </p>
            )}
            <div className="space-y-1">{items.map(renderMenuItem)}</div>
        </div>
    );

    return (
        <aside
            className={`
        fixed inset-y-0 left-0 z-50 flex flex-col
        bg-gradient-to-b from-orange-700 via-orange-600 to-orange-500
        text-white
        transition-all duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]
        ${open ? "translate-x-0 shadow-2xl" : "-translate-x-full"}
        lg:translate-x-0 lg:static lg:inset-auto lg:h-full lg:shadow-none
        ${isExpanded ? "w-72 lg:w-64" : "w-72 lg:w-20"}
    `}
        >
            <div
                className={`flex items-center gap-3 border-b border-white/20 px-3 py-4 ${
                    !isExpanded ? "lg:justify-center" : ""
                }`}
            >
                <button
                    onClick={() => {
                        if (isDesktop) setIsExpanded(!isExpanded);
                    }}
                    aria-label={
                        isDesktop
                            ? isExpanded
                                ? "Perkecil sidebar"
                                : "Perlebar sidebar"
                            : undefined
                    }
                    title={
                        isDesktop
                            ? !isExpanded
                                ? "Klik untuk memperlebar"
                                : "Klik untuk memperkecil"
                            : undefined
                    }
                    className={`flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/15 ring-1 ring-white/25 transition-colors duration-150 ${
                        isDesktop
                            ? "cursor-pointer hover:bg-white/25"
                            : "cursor-default"
                    }`}
                >
                    <img
                        src={logoUrl}
                        alt="Logo"
                        className="h-9 w-9 object-contain"
                        onError={() => setLogoUrl("/images/LogoUA.png")}
                    />
                </button>

                <div
                    className={`min-w-0 flex-1 ${
                        isExpanded ? "" : "lg:hidden"
                    }`}
                >
                    <p className="truncate text-sm font-bold text-white">
                        {schoolName}
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-orange-200">
                        E-Rapor
                    </p>
                </div>

                <button
                    onClick={onClose}
                    aria-label="Tutup menu"
                    className="ml-auto flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/15 text-white transition-colors hover:bg-white/25 lg:hidden"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            <nav
                className={`flex-1 space-y-5 overflow-y-auto py-5 ${
                    isExpanded ? "px-3" : "px-2"
                }`}
            >
                {renderSection("", menuUtama)}
                {renderSection("Data Siswa", dataSiswa)}
                {renderSection("Penilaian", penilaian)}
                {renderSection("Saya", saya)}
            </nav>
        </aside>
    );
}
