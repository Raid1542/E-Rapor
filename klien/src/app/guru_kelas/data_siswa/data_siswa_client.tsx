/**
 * Nama File: data_siswa_client.tsx
 * Fungsi: Induk Data Siswa Guru Kelas — state, fetch, layout.
 *         FIX: Update mapping response sesuai format backend baru.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 14 Desember 2026
 * Update: 20 Des 2026 - Fix response mapping (data.data.siswa & data.data.kelas_nama)
 */

"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, LogOut } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal, { ModalConfig } from "./components/notif_modal";
import { FilterBar } from "./components/filter_bar";
import { SiswaTable, DetailModal } from "./components/siswa_table";
import { GlobalStyles, API, parseBackendError, SiswaItem } from "./components/ui";

export default function DataSiswaGKClient() {
    const router = useRouter();
    const { showSessionExpired, handleLogout } = useSession();

    const [loading, setLoading] = useState(true);
    const [siswaList, setSiswaList] = useState<SiswaItem[]>([]);
    const [filteredSiswa, setFilteredSiswa] = useState<SiswaItem[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [kelasNama, setKelasNama] = useState<string>("Kelas Anda");
    const [dataLoading, setDataLoading] = useState(false);
    const [isNotAssigned, setIsNotAssigned] = useState(false);

    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    const [showDetail, setShowDetail] = useState(false);
    const [detailClosing, setDetailClosing] = useState(false);
    const [selectedSiswa, setSelectedSiswa] = useState<SiswaItem | null>(null);

    // Fetch data siswa
    useEffect(() => {
        const fetchSiswa = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) { router.replace("/"); return; }
                const res = await fetch(`${API}/siswa`, { headers: { Authorization: `Bearer ${token}` } });
                
                if (res.ok) {
                    const data = await res.json();
                    if (data.success) {
                        // ✅ FIX: Akses data.data.siswa (bukan data.data langsung)
                        const mapped: SiswaItem[] = (data.data?.siswa || []).map((s: any) => ({
                            id: s.id,
                            nis: s.nis || "-",
                            nisn: s.nisn || "-",
                            nama: s.nama || "-",
                            tempat_lahir: s.tempat_lahir || "-",
                            tanggal_lahir: s.tanggal_lahir || "-",
                            jenis_kelamin: s.jenis_kelamin || "-",
                            status: s.status || "aktif",
                            kelas: s.kelas || "-",
                            fase: s.fase || "-",
                        }));
                        setSiswaList(mapped);
                        setFilteredSiswa(mapped);
                        
                        // ✅ FIX: Akses data.data.kelas_nama (bukan data.kelas_nama)
                        setKelasNama(data.data?.kelas_nama || "Kelas Anda");
                    } else {
                        showModal({ type: "error", title: "Gagal Memuat", message: data.message || "Terjadi kesalahan" });
                    }
                } else {
                    const errData = await parseBackendError(res);
                    // Handle 403 (middleware) dan 404 (controller: guru tidak punya kelas)
                    const isNotAssignedError = 
                        res.status === 403 || 
                        res.status === 404 || 
                        errData.message?.toLowerCase().includes("tidak memiliki kelas") ||
                        errData.message?.toLowerCase().includes("belum ditugaskan");
                    
                    if (isNotAssignedError) {
                        setIsNotAssigned(true);
                    } else {
                        showModal({ type: "error", title: "Gagal Memuat", message: errData.message });
                    }
                }
            } catch (err: any) {
                showModal({ type: "network", title: "Koneksi Gagal", message: err.message || "Gagal memuat data." });
            } finally {
                setLoading(false);
            }
        };
        fetchSiswa();
    }, [router, showModal]);

    // Search
    useEffect(() => {
        if (!searchQuery.trim()) { setFilteredSiswa(siswaList); return; }
        const q = searchQuery.toLowerCase().trim();
        setFilteredSiswa(siswaList.filter((s) =>
            s.nama.toLowerCase().includes(q) ||
            (s.nis || "").toLowerCase().includes(q) ||
            (s.nisn || "").toLowerCase().includes(q)
        ));
    }, [searchQuery, siswaList]);

    const handleDetail = (siswa: SiswaItem) => { setSelectedSiswa(siswa); setShowDetail(true); };
    const closeDetail = () => { setDetailClosing(true); setTimeout(() => { setShowDetail(false); setDetailClosing(false); setSelectedSiswa(null); }, 200); };

    // Tampilkan layar Akses Ditolak jika guru belum ditugaskan
    if (isNotAssigned) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
                <GlobalStyles />
                {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}

                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 anim-fade-in">
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
                    <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 sm:p-7 flex flex-col items-center gap-3 anim-scale-in">
                        <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center ring-8 ring-red-100 anim-pop">
                            <AlertCircle size={38} className="text-red-500" />
                        </div>
                        <div className="text-center">
                            <h3 className="text-lg font-bold text-gray-900 mb-1.5">Akses Ditolak</h3>
                            <p className="text-sm text-gray-500 leading-relaxed">
                                Anda belum ditugaskan sebagai guru kelas di semester ini.
                                <br />
                                Silakan hubungi Administrator untuk penugasan kelas.
                            </p>
                        </div>
                        <button
                            onClick={handleLogout}
                            className="w-full rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 py-2.5 text-sm font-bold text-white shadow-md transition-colors hover:from-orange-700 hover:to-orange-600 flex items-center justify-center gap-2"
                        >
                            <LogOut size={16} /> Logout
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ✅ Loading spinner saat pertama load
    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <GlobalStyles />
                <div className="flex flex-col items-center gap-3 anim-fade-in">
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-orange-50">
                        <AlertCircle size={40} className="text-orange-300" />
                    </div>
                    <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-200 border-t-orange-600" />
                    <p className="text-sm font-semibold text-gray-600">Memuat data siswa...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />
            {modal && <NotifModal modal={modal} onClose={closeModal} />}
            {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}
            <DetailModal isOpen={showDetail} closing={detailClosing} siswa={selectedSiswa} onClose={closeDetail} />

            <div className="p-3 sm:p-6">
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Data Siswa <span className="text-orange-600">Guru Kelas</span></h1>
                    <p className="mt-1 text-sm text-gray-600">Daftar siswa di kelas yang Anda ampu</p>
                </div>

                <FilterBar
                    kelasNama={kelasNama}
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    filteredSiswa={filteredSiswa}
                    siswaList={siswaList}
                />

                <SiswaTable
                    dataLoading={dataLoading}
                    currentSiswa={filteredSiswa}
                    searchQuery={searchQuery}
                    onDetail={handleDetail}
                />
            </div>
        </div>
    );
}