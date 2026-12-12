/**
 * Nama File: layout.tsx
 * Fungsi: Layout utama untuk halaman guru bidang studi
 *         Menyediakan struktur dasar dengan metadata dinamis dan wrapper komponen layout klien
 * Pembuat: Frima Rizky Lianda - NIM: 3312401016
 * Tanggal: 15 September 2025
 * Update: 10 Juli 2026 - Hapus AuthGuard & NavigationGuard (sudah dipindah ke components/Layout.tsx)
 */

import type { Metadata } from 'next';
import GuruBidangStudiLayout from './components/layout';

export const metadata: Metadata = {
    title: {
        template: 'Guru Bidang Studi - %s',
        default: 'Guru Bidang Studi',
    },
    description: 'Input Nilai Siswa Berdasarkan mapel yang Diajarkan',
};

export default function GuruBidangStudiRootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <GuruBidangStudiLayout>
            {children}
        </GuruBidangStudiLayout>
    );
}