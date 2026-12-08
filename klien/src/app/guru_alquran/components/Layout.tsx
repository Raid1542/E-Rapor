/*
 * Nama File: Layout.tsx
 * Fungsi: Layout wrapper yang menggabungkan Sidebar, Header, Footer, dan konten halaman.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { useState, useEffect } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import Footer from "./Footer";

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
    const [user, setUser] = useState<UserData | null>(null);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    useEffect(() => {
        try {
            const userData = localStorage.getItem("currentUser");
            if (userData) setUser(JSON.parse(userData));
        } catch {
            setUser(null);
        }
    }, []);

    // Kunci scroll body saat drawer terbuka di mobile
    useEffect(() => {
        document.body.style.overflow = sidebarOpen ? "hidden" : "";
        return () => {
            document.body.style.overflow = "";
        };
    }, [sidebarOpen]);

    if (!user) {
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
                <main className="flex-1 overflow-y-auto">{children}</main>
                <Footer />
            </div>
        </div>
    );
}
