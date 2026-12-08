/*
 * Nama File: dashboard_client.tsx
 * Fungsi: Dashboard Guru Al-Qur'an — on the point, seragam Input Nilai.
 *         Hanya 2 section: stat cards + progress penilaian.
 *         Banner konfigurasi muncul hanya kalau belum lengkap.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    BookOpen, Users, School, Target, TrendingUp,
    CheckCircle2, AlertCircle, ArrowRight, Loader2,
} from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal, { ModalConfig } from "./components/notif_modal";
import {
    GlobalStyles, API, getHeaders, parseBackendError,
    DashboardData,
} from "./components/ui";

export default function DashboardClient() {
    const router = useRouter();
    const { showSessionExpired, handleLogout } = useSession();

    const [dashboard, setDashboard] = useState<DashboardData | null>(null);
    const [userName, setUserName] = useState("Guru Al-Qur'an");
    const [loading, setLoading] = useState(true);
    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    // Fetch dashboard + profil user
    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) { router.replace("/"); return; }
                const headers = { Authorization: `Bearer ${token}` };

                const [dashRes, profilRes] = await Promise.all([
                    fetch(`${API}/dashboard`, { headers }),
                    fetch(`${API}/profil`, { headers }),
                ]);

                if (!dashRes.ok) {
                    const err = await parseBackendError(dashRes);
                    throw new Error(err.message);
                }
                const dashData = await dashRes.json();
                setDashboard(dashData.data);

                if (profilRes.ok) {
                    const profilData = await profilRes.json();
                    if (profilData.user?.nama_lengkap) setUserName(profilData.user.nama_lengkap);
                }
            } catch (err: any) {
                showModal({ type: "network", title: "Gagal Memuat", message: err.message });
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [router, showModal]);

    // Hitung progress rata-rata
    const overallProgress = dashboard?.progress_per_mapel.length
        ? Math.round(dashboard.progress_per_mapel.reduce((a, c) => a + c.persentase, 0) / dashboard.progress_per_mapel.length)
        : 0;

    // Loading skeleton
    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 p-3 sm:p-6">
                <GlobalStyles />
                <div className="mb-6 anim-fade-up">
                    <div className="h-8 w-48 rounded bg-gray-200 mb-2" />
                    <div className="h-4 w-72 rounded bg-gray-100" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="rounded-2xl border border-gray-200 bg-white p-5">
                            <div className="h-10 w-10 rounded-xl bg-gray-100 mb-3" />
                            <div className="h-8 w-16 rounded bg-gray-200 mb-2" />
                            <div className="h-4 w-24 rounded bg-gray-100" />
                        </div>
                    ))}
                </div>
                <div className="rounded-2xl border border-gray-200 bg-white p-6">
                    <div className="h-6 w-48 rounded bg-gray-200 mb-4" />
                    <div className="space-y-3">
                        {[1, 2].map((i) => (
                            <div key={i} className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                                <div className="h-4 w-32 rounded bg-gray-200 mb-2" />
                                <div className="h-2 w-full rounded bg-gray-100" />
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    if (!dashboard) return null;

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />
            {modal && <NotifModal modal={modal} onClose={closeModal} />}
            {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}

            <div className="p-3 sm:p-6">
                {/* Page Header */}
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        Dashboard <span className="text-orange-600">Guru Al-Qur'an</span>
                    </h1>
                    <p className="mt-1 text-sm text-gray-600">Selamat datang, <strong>{userName}</strong> 👋</p>
                </div>

                {/* Banner Konfigurasi — hanya muncul kalau belum lengkap */}
                {!dashboard.konfigurasi_lengkap && (
                    <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 anim-fade-up">
                        <div className="flex items-start gap-3">
                            <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold text-amber-900">Konfigurasi Belum Lengkap</p>
                                <p className="text-xs text-amber-800 mt-1">
                                    {dashboard.konfigurasi_detail?.summary?.length || 0} pengaturan perlu diselesaikan sebelum input nilai.
                                </p>
                                <button
                                    onClick={() => router.push("/guru_alquran/atur_penilaian")}
                                    className="mt-2 inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-amber-700"
                                >
                                    Atur Sekarang <ArrowRight size={12} />
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Stat Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm anim-fade-up">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 mb-3">
                            <BookOpen className="h-5 w-5 text-orange-600" />
                        </div>
                        <p className="text-3xl font-bold text-gray-900 mb-1">{dashboard.total_mapel}</p>
                        <p className="text-sm font-semibold text-gray-700">Mata Pelajaran</p>
                        <p className="text-xs text-gray-400 mt-1">Total mapel yang diampu</p>
                    </div>

                    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm anim-fade-up" style={{ animationDelay: "0.05s" }}>
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 mb-3">
                            <School className="h-5 w-5 text-orange-600" />
                        </div>
                        <p className="text-3xl font-bold text-gray-900 mb-1">{dashboard.total_kelompok}</p>
                        <p className="text-sm font-semibold text-gray-700">Kelompok</p>
                        <p className="text-xs text-gray-400 mt-1">Kelompok bimbingan Anda</p>
                    </div>

                    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm anim-fade-up" style={{ animationDelay: "0.1s" }}>
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 mb-3">
                            <Users className="h-5 w-5 text-orange-600" />
                        </div>
                        <p className="text-3xl font-bold text-gray-900 mb-1">{dashboard.total_siswa}</p>
                        <p className="text-sm font-semibold text-gray-700">Siswa</p>
                        <p className="text-xs text-gray-400 mt-1">Siswa di semua kelompok</p>
                    </div>

                    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm anim-fade-up" style={{ animationDelay: "0.15s" }}>
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 mb-3">
                            <Target className="h-5 w-5 text-orange-600" />
                        </div>
                        <p className="text-3xl font-bold text-gray-900 mb-1">{overallProgress}%</p>
                        <p className="text-sm font-semibold text-gray-700">Progress</p>
                        <p className="text-xs text-gray-400 mt-1">Rata-rata penyelesaian nilai</p>
                    </div>
                </div>

                {/* Progress Section */}
                <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
                    <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50">
                                <TrendingUp className="h-5 w-5 text-orange-600" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-gray-900">Progress Penilaian</h3>
                                <p className="text-xs text-gray-500">Periode {dashboard.jenis_penilaian_aktif || "Belum Aktif"}</p>
                            </div>
                        </div>
                        <button
                            onClick={() => router.push("/guru_alquran/input_nilai")}
                            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition-all hover:shadow-md active:scale-95"
                        >
                            Input Nilai <ArrowRight size={14} />
                        </button>
                    </div>

                    <div className="space-y-3 p-6">
                        {dashboard.progress_per_mapel.length === 0 ? (
                            <div className="py-12 text-center rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50">
                                <BookOpen size={32} className="mx-auto mb-3 text-orange-300" />
                                <p className="text-sm font-bold text-gray-500">Belum ada kelompok bimbingan</p>
                                <p className="mt-1 text-xs text-gray-400">Hubungi admin untuk penugasan kelompok Al-Qur'an.</p>
                            </div>
                        ) : (
                            dashboard.progress_per_mapel.map((item, idx) => {
                                const isComplete = item.persentase === 100;
                                const isEmpty = item.total_siswa === 0;
                                return (
                                    <div
                                        key={`${item.id_mapel}-${item.id_kelompok}`}
                                        className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 transition-all hover:bg-orange-50/50 cursor-pointer anim-fade-up"
                                        style={{ animationDelay: `${idx * 0.05}s` }}
                                        onClick={() => router.push(`/guru_alquran/input_nilai?kelompok=${item.id_kelompok}&mapel=${item.id_mapel}`)}
                                    >
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${isComplete ? "bg-green-100" : "bg-orange-100"}`}>
                                                    {isComplete ? (
                                                        <CheckCircle2 className="h-5 w-5 text-green-600" />
                                                    ) : isEmpty ? (
                                                        <Users className="h-5 w-5 text-gray-400" />
                                                    ) : (
                                                        <BookOpen className="h-5 w-5 text-orange-600" />
                                                    )}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-sm font-semibold text-gray-900 truncate">{item.nama_mapel} - {item.nama_kelompok}</p>
                                                    <p className="text-xs text-gray-500">
                                                        {isEmpty ? "Belum ada siswa" : `${item.sudah_dinilai} dari ${item.total_siswa} siswa dinilai`}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="text-right flex-shrink-0 ml-4">
                                                <p className={`text-xl font-bold ${isComplete ? "text-green-600" : isEmpty ? "text-gray-400" : "text-orange-600"}`}>
                                                    {isEmpty ? "-" : `${item.persentase}%`}
                                                </p>
                                                {isComplete && <span className="text-[10px] text-green-600 font-semibold">✓ Selesai</span>}
                                            </div>
                                        </div>
                                        {!isEmpty && (
                                            <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-500 ${isComplete ? "bg-green-500" : "bg-orange-500"}`}
                                                    style={{ width: `${item.persentase}%` }}
                                                />
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}