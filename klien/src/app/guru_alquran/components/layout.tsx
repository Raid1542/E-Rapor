/*
 * Nama File: layout.tsx
 * Fungsi: Layout wrapper yang menggabungkan Sidebar, Header, Footer, dan konten halaman.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "./sidebar";
import Header from "./header";
import Footer from "./footer";
import NavigationGuard from "@/components/NavigationGuard";

interface UserData {
    id: number;
    nama_lengkap: string;
    email_sekolah: string;
    role: string;
}

export default function GuruAlquranLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const router = useRouter();
    const [user, setUser] = useState<UserData | null>(null);
    const [ready, setReady] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // Baca localStorage sekali di mount
    useEffect(() => {
        try {
            const userData = localStorage.getItem("currentUser");
            if (userData) setUser(JSON.parse(userData));
        } catch {
            setUser(null);
        }
        setReady(true); // tandai cek localStorage selesai
    }, []);

    // 🔧 FIX: Jika sudah selesai cek tapi user tetap null → belum login → redirect
    useEffect(() => {
        if (ready && !user) router.replace("/");
    }, [ready, user, router]);

    // Kunci scroll body saat drawer terbuka di mobile
    useEffect(() => {
        document.body.style.overflow = sidebarOpen ? "hidden" : "";
        return () => {
            document.body.style.overflow = "";
        };
    }, [sidebarOpen]);

    // Tampilkan loading selama: belum selesai cek (ready=false) ATAU user belum ada (redirect sedang jalan)
    if (!ready || !user) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-orange-50">
                <div className="text-center">
                    <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-orange-200 border-t-orange-500" />
                    <p className="text-sm font-semibold text-orange-700">
                        Memuat data...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-screen overflow-hidden bg-gray-50">
            <Sidebar
                user={user}
                open={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            {/* Backdrop: fade in/out smooth, mati klik saat tertutup */}
            <div
                className={`fixed inset-0 z-40 bg-black/25 transition-opacity duration-300 lg:hidden ${
                    sidebarOpen
                        ? "opacity-100"
                        : "pointer-events-none opacity-0"
                }`}
                onClick={() => setSidebarOpen(false)}
                aria-hidden="true"
            />

            {/* Kolom kanan */}
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                <Header user={user} onMenuClick={() => setSidebarOpen(true)} />
                <main className="flex-1 overflow-y-auto">
                    {/* 🔧 NavigationGuard: popup konfirmasi logout saat tombol back */}
                    <NavigationGuard>
                        {children}
                    </NavigationGuard>
                </main>
                <Footer />
            </div>
        </div>
    );
}