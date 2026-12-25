/**
 * Nama File: data_siswa_client.tsx
 * Fungsi: Induk Data Siswa Guru Al-Qur'an — state, fetch, layout.
 *         Adaptasi dari GK: tambah dropdown kelompok, fetch 2 tahap.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal, { ModalConfig } from "./components/notif_modal";
import { FilterBar } from "./components/filter_bar";
import { SiswaTable, DetailModal } from "./components/siswa_table";
import { GlobalStyles, API, parseBackendError, KelompokItem, SiswaItem } from "./components/ui";

export default function DataSiswaGAQClient() {
    const router = useRouter();
    const { showSessionExpired, handleLogout } = useSession();

    const [loading, setLoading] = useState(true);
    const [kelompokList, setKelompokList] = useState<KelompokItem[]>([]);
    const [selectedKelompok, setSelectedKelompok] = useState<number | null>(null);
    const [siswaList, setSiswaList] = useState<SiswaItem[]>([]);
    const [filteredSiswa, setFilteredSiswa] = useState<SiswaItem[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [dataLoading, setDataLoading] = useState(false);

    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    const [showDetail, setShowDetail] = useState(false);
    const [detailClosing, setDetailClosing] = useState(false);
    const [selectedSiswa, setSelectedSiswa] = useState<SiswaItem | null>(null);

    // Fetch daftar kelompok
    useEffect(() => {
        const fetchKelompok = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) { router.replace("/"); return; }
                const res = await fetch(`${API}/kelompok`, { headers: { Authorization: `Bearer ${token}` } });
                if (!res.ok) {
                    const err = await parseBackendError(res);
                    throw new Error(err.message);
                }
                const data = await res.json();
                setKelompokList(data.data || []);
            } catch (err: any) {
                showModal({ type: "network", title: "Koneksi Gagal", message: err.message || "Gagal memuat data." });
            } finally { setLoading(false); }
        };
        fetchKelompok();
    }, [router, showModal]);

    // Fetch siswa saat kelompok dipilih
    useEffect(() => {
        if (selectedKelompok === null) { setSiswaList([]); setFilteredSiswa([]); return; }
        const fetchSiswa = async () => {
            setDataLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(`${API}/kelompok/${selectedKelompok}/siswa`, { headers: { Authorization: `Bearer ${token}` } });
                if (!res.ok) {
                    const err = await parseBackendError(res);
                    throw new Error(err.message);
                }
                const data = await res.json();
                const mapped: SiswaItem[] = (data.data || []).map((s: any) => ({
                    id_siswa: s.id_siswa,
                    nis: s.nis || "-",
                    nisn: s.nisn || "-",
                    nama_lengkap: s.nama_lengkap || "-",
                    jenis_kelamin: s.jenis_kelamin || "-",
                    tempat_lahir: s.tempat_lahir || "-",
                    tanggal_lahir: s.tanggal_lahir || "-",
                    fase: s.fase || "-",
                    kelas_id: s.kelas_id || 0,
                    kelas_asal: s.kelas_asal || "-",
                    rombel: s.rombel,
                }));
                setSiswaList(mapped);
                setFilteredSiswa(mapped);
            } catch (err: any) {
                showModal({ type: "error", title: "Gagal Memuat", message: err.message || "Gagal memuat data siswa." });
            } finally { setDataLoading(false); }
        };
        fetchSiswa();
    }, [selectedKelompok, showModal]);

    // Search
    useEffect(() => {
        if (!searchQuery.trim()) { setFilteredSiswa(siswaList); return; }
        const q = searchQuery.toLowerCase().trim();
        setFilteredSiswa(siswaList.filter((s) =>
            s.nama_lengkap.toLowerCase().includes(q) ||
            (s.nis || "").toLowerCase().includes(q) ||
            (s.nisn || "").toLowerCase().includes(q)
        ));
    }, [searchQuery, siswaList]);

    const handleDetail = (siswa: SiswaItem) => { setSelectedSiswa(siswa); setShowDetail(true); };
    const closeDetail = () => { setDetailClosing(true); setTimeout(() => { setShowDetail(false); setDetailClosing(false); setSelectedSiswa(null); }, 200); };

    // Loading spinner saat pertama load
    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <GlobalStyles />
                <div className="flex flex-col items-center gap-3 anim-fade-in">
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-orange-50">
                        <Users size={40} className="text-orange-300" />
                    </div>
                    <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-200 border-t-orange-600" />
                    <p className="text-sm font-semibold text-gray-600">Memuat data kelompok...</p>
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
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Data Siswa <span className="text-orange-600">Al-Qur'an</span></h1>
                    <p className="mt-1 text-sm text-gray-600">Daftar siswa dalam kelompok Al-Qur'an yang Anda ampu</p>
                </div>

                <FilterBar
                    selectedKelompok={selectedKelompok}
                    setSelectedKelompok={setSelectedKelompok}
                    kelompokList={kelompokList}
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