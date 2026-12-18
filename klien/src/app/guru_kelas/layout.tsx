/*
 * Nama File: layout.tsx
 * Fungsi: Layout utama untuk seluruh halaman di rute guru kelas
 * Pembuat: Frima Rizky Lianda - NIM: 3312401016
 * Tanggal: 15 September 2025
 * Update: 14 Desember 2026 — Samakan dengan template GAQ (hapus double guard)
 */

import type { Metadata } from 'next';
import GuruKelasLayout from './components/layout';

export const metadata: Metadata = {
    title: {
        template: 'Guru Kelas - %s',
        default: 'Guru Kelas',
    },
    description: 'Kelola Data Siswa Berdasarkan Kelas',
};

export default function GuruKelasRootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <GuruKelasLayout>
            {children}
        </GuruKelasLayout>
    );
}