/**
 * Nama File: login_client.tsx
 * Fungsi: Halaman login — split-screen dengan animasi staggered.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 14 Desember 2026
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { BookOpen } from "lucide-react";
import NotifModal, { ModalConfig } from "./components/notif_modal";
import LoginForm from "./components/login_form";
import LeftPanel from "./components/left_panel";
import { GlobalStyles, API_BASE, DASHBOARD_PATHS } from "./components/ui";

export default function LoginClient() {
    const router = useRouter();
    const [namaSekolah, setNamaSekolah] = useState("SDIT Ulil Albab Batam");
    const [logoUrl, setLogoUrl] = useState<string | null>(null);
    const [logoError, setLogoError] = useState(false);

    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    useEffect(() => {
        const token = localStorage.getItem("token");
        const userData = localStorage.getItem("currentUser");
        if (token && userData) {
            try {
                const user = JSON.parse(userData);
                router.replace(DASHBOARD_PATHS[user.role] || "/");
            } catch { /* abaikan */ }
        }
    }, [router]);

    useEffect(() => {
        const fetchSekolah = async () => {
            try {
                const res = await fetch(`${API_BASE}/api/sekolah/publik`);
                if (res.ok) {
                    const data = await res.json();
                    setNamaSekolah(data.nama_sekolah || "SDIT Ulil Albab Batam");
                    if (data.logo_path) setLogoUrl(`${API_BASE}${data.logo_path}`);
                }
            } catch { /* abaikan */ }
        };
        fetchSekolah();
    }, []);

    return (
        <div className="min-h-screen bg-white">
            <GlobalStyles />
            {modal && <NotifModal modal={modal} onClose={closeModal} />}

            <div className="grid min-h-screen lg:grid-cols-2">
                {/* Kiri: foto */}
                <LeftPanel />

                {/* Kanan: form — SEMUA elemen di-animasi berurutan */}
                <div className="flex items-center justify-center bg-white px-6 py-10 sm:px-12 lg:px-16">
                    <div className="w-full max-w-md">
                        {/* Logo — muncul pertama */}
                        <div className="mb-8 flex items-center gap-3 anim-fade-up" style={{ animationDelay: "0.15s" }}>
                            <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-orange-50 ring-1 ring-orange-100">
                                {logoUrl && !logoError ? (
                                    <img
                                        src={logoUrl}
                                        alt={namaSekolah}
                                        className="h-full w-full object-contain p-1"
                                        onError={() => setLogoError(true)}
                                    />
                                ) : (
                                    <BookOpen size={24} className="text-orange-600" />
                                )}
                            </div>
                            <div>
                                <p className="text-base font-bold leading-tight text-orange-600">E-Rapor</p>
                                <p className="text-xs font-medium text-gray-500">{namaSekolah}</p>
                            </div>
                        </div>

                        {/* Heading — muncul kedua */}
                        <div className="anim-fade-up" style={{ animationDelay: "0.25s" }}>
                            <h1 className="text-[28px] font-bold leading-tight text-gray-900 sm:text-3xl">
                                Selamat Datang di E-Rapor
                            </h1>
                            <p className="mt-3 text-sm leading-relaxed text-gray-500">
                                Masuk menggunakan akun sekolah Anda untuk mengakses seluruh
                                layanan akademik dan administrasi penilaian.
                            </p>
                        </div>

                        {/* Form — muncul terakhir */}
                        <div className="mt-8 anim-fade-up" style={{ animationDelay: "0.35s" }}>
                            <LoginForm onShowPopup={showModal} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}