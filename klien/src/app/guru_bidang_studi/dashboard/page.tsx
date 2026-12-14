/**
 * Nama File: page.tsx
 * Fungsi: Halaman server untuk dashboard guru bidang studi.
 *         Merender komponen klien DashboardClient yang menampilkan ringkasan data mengajar.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 15 September 2025
 */

import { Metadata } from 'next';
import DashboardClient from './dashboard_client';

export const metadata: Metadata = {
  title: 'Dashboard',
};

export default function GuruBidangStudiDashboard() {
  return <DashboardClient />;
}