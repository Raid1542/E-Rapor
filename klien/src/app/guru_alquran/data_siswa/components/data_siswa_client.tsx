/*
 * Nama File: data_siswa_client.tsx
 * Fungsi: Komponen klien Data Siswa per kelompok untuk Guru Al-Qur'an (FR-49).
 *         Mengikuti coding convention proyek: SATU file client per halaman,
 *         sub-komponen presentasional (GlobalStyles, NotifModal, DetailCard)
 *         didefinisikan di atas komponen utama — sama seperti input_nilai_client.tsx.
 *         Terhubung ke backend:
 *           - GET /api/guru-al-quran/kelompok            -> daftar kelompok
 *           - GET /api/guru-al-quran/kelompok/:id/siswa  -> daftar siswa
 *         Nilai kosong ditampilkan netral sebagai "-".
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 November 2026
 */

'use client';

import { useState, useMemo, ReactNode, useCallback, useEffect } from 'react';
import {
    Eye, Search, X, CheckCircle2, AlertCircle, WifiOff, ShieldAlert,
    Users, ChevronLeft, ChevronRight, IdCard, Award, Calendar, BookOpen,
    RefreshCw, ArrowUpDown,
} from 'lucide-react';
import { useRouter } from 'next/navigation';

/* ==========================================================================
   KONSTANTA & DESIGN TOKENS
   ========================================================================== */

const API = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/guru-al-quran`;

const BRAND_GRADIENT = 'linear-gradient(135deg,#c95b08 0%,#e8690a 55%,#f5a623 100%)';
const ACCENT = '#e8690a';
const ACCENT_DARK = '#c95b08';

const PAGE_BG = { background: '#f6f7f9' };
const CARD_STYLE = { border: '1px solid #ececec', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' };

/* ==========================================================================
   TYPES (sesuai response backend)
   ========================================================================== */

interface KelompokItem {
    id_kelompok: number;
    nama_kelompok: string;
    sesi?: string | null;
    kapasitas?: number | null;
    jumlah_siswa?: number | null;
}

interface SiswaItem {
    id_siswa: number;
    nis: string | null;
    nisn: string | null;
    nama_lengkap: string | null;
    jenis_kelamin: string | null;
    tempat_lahir: string | null;
    tanggal_lahir: string | null;
    kelas_asal: string | null;
    rombel: string | null;
    fase: string | null;
}

type SortKey = 'nama_asc' | 'nama_desc' | 'nis_asc';

/* ==========================================================================
   GLOBAL STYLES + SCROLLBAR KHAS E-RAPOR
   ========================================================================== */

const GlobalStyles = () => (
    <style jsx global>{`
        @keyframes dg-fadeIn  { from { opacity: 0; } to { opacity: 1; } }
        @keyframes dg-scaleIn { from { opacity: 0; transform: scale(0.97) translateY(8px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes dg-pulse   { 0% { transform: scale(1); } 50% { transform: scale(1.05); } 100% { transform: scale(1); } }
        @keyframes dg-shimmer { 0% { background-position: -400px 0; } 100% { background-position: 400px 0; } }
        @keyframes dg-spin    { to { transform: rotate(360deg); } }
        .dg-fadeIn  { animation: dg-fadeIn  0.18s ease; }
        .dg-scaleIn { animation: dg-scaleIn 0.22s cubic-bezier(0.4,0,0.2,1); }
        .dg-pulse   { animation: dg-pulse   0.6s ease 0.1s; }
        .dg-spin    { animation: dg-spin 0.8s linear infinite; }
        .dg-shimmer {
            background: linear-gradient(90deg, #f7f7f7 0%, #efefef 50%, #f7f7f7 100%);
            background-size: 800px 100%;
            animation: dg-shimmer 1.3s ease-in-out infinite;
        }
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        .anim-in { animation: fadeInUp 0.35s cubic-bezier(0.4,0,0.2,1) forwards; opacity: 0; }
        .d1 { animation-delay: 0.02s; } .d2 { animation-delay: 0.06s; } .d3 { animation-delay: 0.10s; }

        .card-flat { transition: box-shadow 0.2s ease; }
        .card-flat:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.06); }

        .btn-action { transition: box-shadow 0.16s ease, filter 0.14s ease, background 0.14s ease, opacity 0.14s ease; }
        .btn-action:hover  { filter: brightness(1.04); }
        .btn-action:active { filter: brightness(0.98); }

        .row-siswa { transition: background 0.15s ease; }
        .row-siswa:hover { background: #fff8f2; }

        .dg-scroll { scrollbar-width: thin; scrollbar-color: #f0a94e #fdf1e3; }
        .dg-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
        .dg-scroll::-webkit-scrollbar-track { background: #fdf1e3; border-radius: 8px; }
        .dg-scroll::-webkit-scrollbar-thumb { background: linear-gradient(180deg,#f5a623,#e8690a); border-radius: 8px; border: 2px solid #fdf1e3; }
        .dg-scroll::-webkit-scrollbar-thumb:hover { background: linear-gradient(180deg,#e8690a,#c95b08); }

        button:focus-visible, input:focus-visible, select:focus-visible {
            outline: 2.5px solid #f5a623; outline-offset: 2px;
        }

        @media (prefers-reduced-motion: reduce) {
            .anim-in, .dg-fadeIn, .dg-scaleIn, .dg-pulse, .dg-shimmer, .dg-spin, .btn-action, .card-flat, .row-siswa {
                animation: none !important; transition: none !important;
            }
        }
    `}</style>
);

/* ==========================================================================
   NOTIF MODAL
   ========================================================================== */

type ModalType = 'success' | 'error' | 'warning' | 'network' | 'confirm';
interface ModalConfig { type: ModalType; title: string; message: string; onConfirm?: () => void; }

const MODAL_STYLES: Record<ModalType, { iconBg: string; ring: string; icon: ReactNode; btn: string }> = {
    success: { iconBg: 'bg-green-50', ring: 'ring-green-100', icon: <CheckCircle2 size={38} className="text-green-500" />, btn: 'bg-green-600 hover:bg-green-700' },
    error:   { iconBg: 'bg-red-50',   ring: 'ring-red-100',   icon: <AlertCircle size={38} className="text-red-500" />,   btn: 'bg-red-600 hover:bg-red-700' },
    warning: { iconBg: 'bg-amber-50', ring: 'ring-amber-100', icon: <ShieldAlert size={38} className="text-amber-500" />, btn: 'bg-amber-500 hover:bg-amber-600' },
    network: { iconBg: 'bg-slate-100',ring: 'ring-slate-200', icon: <WifiOff size={38} className="text-slate-500" />,     btn: 'bg-slate-600 hover:bg-slate-700' },
    confirm: { iconBg: 'bg-orange-50',ring: 'ring-orange-100',icon: <ShieldAlert size={38} className="text-orange-500" />,btn: 'bg-orange-500 hover:bg-orange-600' },
};

const NotifModal = ({ modal, onClose }: { modal: ModalConfig; onClose: () => void }) => {
    const s = MODAL_STYLES[modal.type];
    const isConfirm = modal.type === 'confirm';
    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 dg-fadeIn">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={isConfirm ? undefined : onClose} />
            <div className="relative bg-white rounded-2xl w-full max-w-sm p-6 sm:p-7 flex flex-col items-center gap-3" style={{ boxShadow: '0 20px 50px rgba(0,0,0,0.18)' }}>
                <div className="dg-scaleIn contents w-full">
                    {!isConfirm && (
                        <button onClick={onClose} aria-label="Tutup" className="absolute top-3.5 right-3.5 w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors">
                            <X size={18} />
                        </button>
                    )}
                    <div className={`w-16 h-16 rounded-full ${s.iconBg} flex items-center justify-center ring-8 ${s.ring} dg-pulse`}>{s.icon}</div>
                    <div className="text-center w-full">
                        <h3 className="text-lg font-bold text-gray-900 mb-1.5">{modal.title}</h3>
                        <p className="text-sm text-gray-500 leading-relaxed whitespace-pre-line text-left mt-1">{modal.message}</p>
                    </div>
                    {isConfirm ? (
                        <div className="flex gap-2.5 w-full mt-1">
                            <button onClick={onClose} className="btn-action flex-1 py-2.5 rounded-xl text-sm font-bold border-2 transition-colors" style={{ borderColor: '#e5e7eb', color: '#4b5563', background: '#fff' }}>Batal</button>
                            <button onClick={() => { modal.onConfirm?.(); onClose(); }} className="btn-action flex-1 text-white font-bold py-2.5 rounded-xl transition-colors text-sm" style={{ background: BRAND_GRADIENT, boxShadow: '0 4px 14px rgba(232,105,10,0.30)' }}>Lanjutkan</button>
                        </div>
                    ) : (
                        <button onClick={onClose} className={`btn-action w-full ${s.btn} text-white font-bold py-2.5 rounded-xl transition-colors text-sm mt-1`}>OK, Mengerti</button>
                    )}
                </div>
            </div>
        </div>
    );
};

/* ==========================================================================
   HELPERS
   ========================================================================== */

const formatTanggalIndo = (dateString: string | null | undefined): string => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '-';
    const bulan = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'][date.getMonth()];
    return `${date.getDate()} ${bulan} ${date.getFullYear()}`;
};

const formatJenisKelamin = (jk: string | null | undefined): string => {
    if (!jk) return '-';
    const s = jk.trim().toLowerCase();
    if (s === 'l' || s.includes('laki')) return 'Laki-laki';
    if (s === 'p' || s.includes('peremp')) return 'Perempuan';
    return jk;
};

/* ==========================================================================
   KARTU DETAIL (dipakai di modal)
   ========================================================================== */

const DetailCard = ({ icon, label, value, mono, span }: {
    icon: ReactNode; label: string; value: string; mono?: boolean; span?: boolean;
}) => (
    <div className={`p-3 sm:p-4 rounded-xl ${span ? 'sm:col-span-2' : ''}`} style={{ background: '#fffaf6', border: '1px solid #fde0c8' }}>
        <div className="flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: '#fed7aa' }}>{icon}</div>
            <p className="text-xs sm:text-sm font-bold" style={{ color: '#c2410c' }}>{label}</p>
        </div>
        <p className={`text-sm sm:text-base font-bold text-gray-900 ml-10 sm:ml-11 ${mono ? 'font-mono' : ''}`}>{value}</p>
    </div>
);

/* ==========================================================================
   MAIN COMPONENT
   ========================================================================== */

export default function DataSiswaClient() {
    const router = useRouter();

    const [kelompokList, setKelompokList] = useState<KelompokItem[]>([]);
    const [selectedKelompokId, setSelectedKelompokId] = useState<number | null>(null);
    const [siswaList, setSiswaList] = useState<SiswaItem[]>([]);

    const [loading, setLoading] = useState(true);
    const [siswaLoading, setSiswaLoading] = useState(false);
    const [siswaError, setSiswaError] = useState<string | null>(null);

    const [searchQuery, setSearchQuery] = useState('');
    const [sortKey, setSortKey] = useState<SortKey>('nama_asc');
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);

    const [modal, setModal] = useState<ModalConfig | null>(null);
    const [showDetail, setShowDetail] = useState(false);
    const [detailClosing, setDetailClosing] = useState(false);
    const [selectedSiswa, setSelectedSiswa] = useState<SiswaItem | null>(null);

    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    const authHeaders = useCallback((): Record<string, string> => {
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        return token ? { Authorization: `Bearer ${token}` } : {};
    }, []);

    const closeDetail = () => {
        setDetailClosing(true);
        setTimeout(() => { setShowDetail(false); setDetailClosing(false); setSelectedSiswa(null); }, 300);
    };

    /* ---- Fetch daftar kelompok (mount) ---- */
    useEffect(() => {
        let aktif = true;
        const fetchKelompok = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem('token');
                if (!token) { router.replace('/'); return; }
                const res = await fetch(`${API}/kelompok`, { headers: authHeaders() });
                if (res.status === 401) { router.replace('/'); return; }
                const data = await res.json();
                if (!res.ok || !data.success) throw new Error(data.message || 'Gagal memuat kelompok');
                if (!aktif) return;
                const list: KelompokItem[] = data.data || [];
                setKelompokList(list);
                if (list.length > 0) setSelectedKelompokId(list[0].id_kelompok);
            } catch (err) {
                if (aktif) showModal({ type: 'network', title: 'Koneksi Gagal', message: err instanceof Error ? err.message : 'Gagal memuat kelompok.' });
            } finally {
                if (aktif) setLoading(false);
            }
        };
        fetchKelompok();
        return () => { aktif = false; };
    }, [router, showModal, authHeaders]);

    /* ---- Fetch siswa setiap kelompok berubah ---- */
    const fetchSiswa = useCallback(async (kelompokId: number) => {
        setSiswaLoading(true);
        setSiswaError(null);
        setSearchQuery('');
        setCurrentPage(1);
        try {
            const res = await fetch(`${API}/kelompok/${kelompokId}/siswa`, { headers: authHeaders() });
            if (res.status === 401) { router.replace('/'); return; }
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || 'Gagal memuat siswa');
            setSiswaList(data.data || []);
        } catch (err) {
            setSiswaList([]);
            setSiswaError(err instanceof Error ? err.message : 'Gagal memuat siswa.');
        } finally {
            setSiswaLoading(false);
        }
    }, [router, authHeaders]);

    useEffect(() => {
        if (selectedKelompokId === null) { setSiswaList([]); return; }
        fetchSiswa(selectedKelompokId);
    }, [selectedKelompokId, fetchSiswa]);

    /* ---- Derived ---- */
    const activeGroup = useMemo(
        () => kelompokList.find(g => g.id_kelompok === selectedKelompokId) || null,
        [kelompokList, selectedKelompokId]
    );

    const filteredSiswa = useMemo(() => {
        let arr = [...siswaList];
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            arr = arr.filter(s =>
                (s.nama_lengkap || '').toLowerCase().includes(q) ||
                (s.nis || '').includes(q) ||
                (s.nisn || '').includes(q)
            );
        }
        arr.sort((a, b) => {
            if (sortKey === 'nis_asc') return (a.nis || '').localeCompare(b.nis || '', 'id', { numeric: true });
            const na = (a.nama_lengkap || '').toLowerCase();
            const nb = (b.nama_lengkap || '').toLowerCase();
            return sortKey === 'nama_desc' ? nb.localeCompare(na) : na.localeCompare(nb);
        });
        return arr;
    }, [siswaList, searchQuery, sortKey]);

    const totalPages = Math.max(1, Math.ceil(filteredSiswa.length / itemsPerPage));
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const currentSiswa = filteredSiswa.slice(startIndex, endIndex);

    const handleDetail = (siswa: SiswaItem) => { setSelectedSiswa(siswa); setShowDetail(true); };

    const renderPagination = () => {
        const pages: ReactNode[] = [];
        const btnBase = 'min-w-[30px] h-8 px-1.5 flex items-center justify-center rounded-lg text-xs font-bold border-2 transition-colors btn-action';
        const btnActive = 'text-white border-transparent';
        const btnInactive = 'text-gray-600 border-transparent hover:bg-orange-50 bg-transparent';
        const range: number[] = [];
        if (totalPages <= 5) { for (let i = 1; i <= totalPages; i++) range.push(i); }
        else {
            range.push(1);
            if (safePage > 3) range.push(-1);
            for (let i = Math.max(2, safePage - 1); i <= Math.min(totalPages - 1, safePage + 1); i++) range.push(i);
            if (safePage < totalPages - 2) range.push(-2);
            range.push(totalPages);
        }
        range.forEach(p => {
            if (p < 0) pages.push(<span key={p} className="px-1 text-gray-400 text-xs">…</span>);
            else pages.push(
                <button key={p} onClick={() => setCurrentPage(p)} className={`${btnBase} ${safePage === p ? btnActive : btnInactive}`}
                    style={safePage === p ? { background: BRAND_GRADIENT, boxShadow: '0 2px 6px rgba(232,105,10,0.30)' } : {}}>{p}</button>
            );
        });
        return pages;
    };

    if (loading) {
        return (
            <div className="flex-1 min-h-screen flex items-center justify-center" style={PAGE_BG}>
                <GlobalStyles />
                <div className="text-center dg-fadeIn">
                    <div className="w-10 h-10 rounded-full border-2 border-orange-100 border-t-orange-500 mx-auto mb-4 dg-spin" />
                    <p className="text-sm font-semibold" style={{ color: ACCENT_DARK }}>Memuat data siswa...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 min-h-screen p-3 sm:p-6" style={PAGE_BG}>
            <GlobalStyles />
            {modal && <NotifModal modal={modal} onClose={closeModal} />}

            {/* HEADER */}
            <div className="mb-4 sm:mb-5 anim-in d1">
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Data Siswa</h1>
                <p className="text-xs sm:text-sm mt-1 text-gray-500">
                    Daftar siswa {activeGroup ? `Kelompok ${activeGroup.nama_kelompok}` : 'Kelompok Anda'}
                </p>
            </div>

            {/* TOOLBAR */}
            <div className="card-flat bg-white rounded-2xl px-3 sm:px-4 py-3 sm:py-3.5 mb-4 anim-in d2" style={CARD_STYLE}>
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="flex-shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl" style={{ background: '#fff5eb', border: '1px solid #fde0c8' }}>
                        <span className="text-xs font-bold" style={{ color: ACCENT_DARK }}>Kelompok:</span>
                        <select
                            value={selectedKelompokId ?? ''}
                            onChange={e => setSelectedKelompokId(Number(e.target.value))}
                            disabled={kelompokList.length === 0}
                            className="border rounded-lg px-2 py-1 text-xs font-bold outline-none focus:ring-2 focus:ring-orange-100 focus:border-orange-400 bg-white border-orange-200 disabled:opacity-50"
                            style={{ color: ACCENT }}
                        >
                            {kelompokList.length === 0 && <option value="">Belum ada kelompok</option>}
                            {kelompokList.map(g => (
                                <option key={g.id_kelompok} value={g.id_kelompok}>{g.nama_kelompok}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 lg:justify-end">
                        <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl flex-shrink-0" style={{ background: '#fff5eb', border: '1px solid #fde0c8' }}>
                            <ArrowUpDown size={13} style={{ color: ACCENT_DARK }} />
                            <select value={sortKey} onChange={e => { setSortKey(e.target.value as SortKey); setCurrentPage(1); }}
                                className="border rounded-lg px-2 py-1 text-xs font-bold outline-none focus:ring-2 focus:ring-orange-100 focus:border-orange-400 bg-white border-orange-200" style={{ color: ACCENT_DARK }}>
                                <option value="nama_asc">Nama A–Z</option>
                                <option value="nama_desc">Nama Z–A</option>
                                <option value="nis_asc">NIS terkecil</option>
                            </select>
                        </div>

                        <div className="relative w-full sm:w-56 flex-shrink-0">
                            <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none"><Search className="w-3.5 h-3.5" style={{ color: ACCENT }} /></div>
                            <input type="text" placeholder="Cari nama, NIS, NISN..." value={searchQuery}
                                onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                                className="w-full border rounded-lg pl-8 pr-8 py-2 text-xs outline-none transition-all focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 placeholder:text-gray-400" />
                            {searchQuery && (
                                <button type="button" aria-label="Bersihkan pencarian" onClick={() => { setSearchQuery(''); setCurrentPage(1); }} className="absolute inset-y-0 right-2.5 flex items-center" style={{ color: ACCENT }}>
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl flex-shrink-0" style={{ background: '#fff5eb', border: '1px solid #fde0c8' }}>
                            <span className="text-xs font-bold whitespace-nowrap" style={{ color: ACCENT_DARK }}>Tampilkan</span>
                            <select value={itemsPerPage} onChange={e => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                                className="border rounded-lg px-2 py-1 text-xs font-bold outline-none focus:ring-2 focus:ring-orange-100 focus:border-orange-400 bg-white border-orange-200">
                                <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option>
                            </select>
                            <span className="text-xs font-bold whitespace-nowrap" style={{ color: ACCENT_DARK }}>data</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* TABEL */}
            <div className="card-flat bg-white rounded-2xl overflow-hidden anim-in d3" style={CARD_STYLE}>
                <div className="overflow-x-auto dg-scroll">
                    <table className="w-full min-w-[760px] table-fixed">
                        <thead>
                            <tr style={{ background: BRAND_GRADIENT }}>
                                <th className="px-4 py-3 text-center text-xs font-bold text-white uppercase" style={{ width: '60px' }}>No.</th>
                                <th className="px-4 py-3 text-left text-xs font-bold text-white uppercase" style={{ width: '260px' }}>Nama</th>
                                <th className="px-4 py-3 text-center text-xs font-bold text-white uppercase" style={{ width: '110px' }}>NIS</th>
                                <th className="px-4 py-3 text-center text-xs font-bold text-white uppercase" style={{ width: '120px' }}>NISN</th>
                                <th className="px-4 py-3 text-center text-xs font-bold text-white uppercase" style={{ width: '110px' }}>Kelamin</th>
                                <th className="px-4 py-3 text-center text-xs font-bold text-white uppercase" style={{ width: '120px' }}>Detail</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {siswaLoading ? (
                                Array.from({ length: 5 }).map((_, i) => (
                                    <tr key={i}>
                                        {Array.from({ length: 6 }).map((__, j) => (
                                            <td key={j} className="px-4 py-4"><div className="dg-shimmer h-4 rounded" style={{ maxWidth: j === 1 ? '85%' : '60%' }} /></td>
                                        ))}
                                    </tr>
                                ))
                            ) : siswaError ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center">
                                        <div className="flex flex-col items-center gap-3">
                                            <WifiOff size={32} className="text-gray-300" />
                                            <p className="text-sm font-semibold text-gray-600">Gagal memuat data siswa</p>
                                            <p className="text-xs text-gray-400 max-w-sm">{siswaError}</p>
                                            <button onClick={() => selectedKelompokId !== null && fetchSiswa(selectedKelompokId)}
                                                className="btn-action inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white" style={{ background: BRAND_GRADIENT }}>
                                                <RefreshCw size={13} /> Coba Lagi
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ) : currentSiswa.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center">
                                        <div className="flex flex-col items-center gap-2">
                                            <Users size={32} className="text-gray-300" />
                                            <p className="text-sm font-semibold text-gray-500">{searchQuery ? 'Siswa Tidak Ditemukan' : 'Belum Ada Data Siswa'}</p>
                                            <p className="text-xs text-gray-400 max-w-sm">
                                                {searchQuery ? `Tidak ada siswa yang cocok dengan kata kunci "${searchQuery}".` : 'Belum ada siswa yang terdaftar di kelompok ini.'}
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                currentSiswa.map((siswa, index) => (
                                    <tr key={siswa.id_siswa} className="row-siswa">
                                        <td className="px-4 py-3 text-center text-gray-400 text-sm" style={{ width: '60px' }}>{startIndex + index + 1}</td>
                                        <td className="px-4 py-3" style={{ width: '260px' }}>
                                            <p className="font-bold text-gray-900 truncate" title={siswa.nama_lengkap || '-'}>{siswa.nama_lengkap || '-'}</p>
                                        </td>
                                        <td className="px-4 py-3 text-center text-gray-500 font-mono text-xs" style={{ width: '110px' }}>{siswa.nis || '-'}</td>
                                        <td className="px-4 py-3 text-center text-gray-500 font-mono text-xs" style={{ width: '120px' }}>{siswa.nisn || '-'}</td>
                                        <td className="px-4 py-3 text-center text-gray-600 text-sm" style={{ width: '110px' }}>{formatJenisKelamin(siswa.jenis_kelamin)}</td>
                                        <td className="px-4 py-3 text-center" style={{ width: '120px' }}>
                                            <button onClick={() => handleDetail(siswa)} className="btn-action inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-green-50 text-green-700 border border-green-200 hover:bg-green-100 transition-colors">
                                                <Eye size={13} /> Detail
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* FOOTER PAGINATION */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-4 py-3 border-t border-gray-200" style={{ background: '#fafafa' }}>
                    <span className="text-xs font-medium text-gray-500">
                        {filteredSiswa.length === 0 ? 0 : startIndex + 1}–{Math.min(endIndex, filteredSiswa.length)} dari {filteredSiswa.length} data
                    </span>
                    <div className="flex items-center gap-1">
                        <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={safePage === 1}
                            className="h-8 px-3 flex items-center gap-1 rounded-lg text-xs font-bold hover:bg-orange-50 disabled:opacity-40 disabled:hover:bg-transparent transition-colors" style={{ color: ACCENT_DARK }}>
                            <ChevronLeft size={14} /> Sebelumnya
                        </button>
                        <div className="flex items-center gap-1 mx-1">{renderPagination()}</div>
                        <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages}
                            className="h-8 px-3 flex items-center gap-1 rounded-lg text-xs font-bold hover:bg-orange-50 disabled:opacity-40 disabled:hover:bg-transparent transition-colors" style={{ color: ACCENT_DARK }}>
                            Berikutnya <ChevronRight size={14} />
                        </button>
                    </div>
                </div>
            </div>

            {/* MODAL DETAIL */}
            {showDetail && selectedSiswa && (
                <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-all duration-300 ${detailClosing ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
                    <div className={`absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${detailClosing ? 'opacity-0' : 'opacity-100'}`} onClick={closeDetail} />
                    <div className={`relative bg-white rounded-2xl w-full max-w-3xl transform transition-all duration-300 overflow-hidden ${detailClosing ? 'opacity-0 scale-95 translate-y-4' : 'opacity-100 scale-100 translate-y-0'}`} style={{ boxShadow: '0 20px 50px rgba(0,0,0,0.18)' }}>
                        <div className="flex items-center justify-between px-4 sm:px-6 py-4" style={{ background: BRAND_GRADIENT }}>
                            <h2 className="text-lg sm:text-xl font-bold text-white">Detail Data Siswa</h2>
                            <button onClick={closeDetail} aria-label="Tutup detail" className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-white/20" style={{ background: 'rgba(255,255,255,0.15)' }}>
                                <X size={18} className="text-white" />
                            </button>
                        </div>

                        <div className="p-4 sm:p-6 max-h-[70vh] overflow-y-auto dg-scroll">
                            <div className="flex flex-col items-center gap-2.5 mb-6 pb-4 border-b" style={{ borderColor: '#fde0c8' }}>
                                <h3 className="text-xl font-bold text-gray-800 text-center">{selectedSiswa.nama_lengkap || '-'}</h3>
                                <div className="flex flex-wrap items-center justify-center gap-2">
                                    <span className="px-3 py-1.5 rounded-lg text-sm font-bold" style={{ background: '#fff5eb', color: ACCENT_DARK, border: '1px solid #fde0c8' }}>
                                        Kelas {selectedSiswa.kelas_asal || '-'}
                                    </span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                                <DetailCard icon={<IdCard size={16} style={{ color: '#c2410c' }} />} label="NIS" value={selectedSiswa.nis || '-'} mono />
                                <DetailCard icon={<Award size={16} style={{ color: '#c2410c' }} />} label="NISN" value={selectedSiswa.nisn || '-'} mono />
                                <DetailCard
                                    icon={<Calendar size={16} style={{ color: '#c2410c' }} />}
                                    label="Tempat, Tanggal Lahir"
                                    value={`${selectedSiswa.tempat_lahir || '-'}, ${formatTanggalIndo(selectedSiswa.tanggal_lahir)}`}
                                />
                                <DetailCard icon={<Users size={16} style={{ color: '#c2410c' }} />} label="Jenis Kelamin" value={formatJenisKelamin(selectedSiswa.jenis_kelamin)} />
                                <DetailCard icon={<BookOpen size={16} style={{ color: '#c2410c' }} />} label="Fase" value={selectedSiswa.fase || '-'} span />
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 px-4 sm:px-6 py-4 border-t" style={{ borderColor: '#fde0c8', background: '#fffaf6' }}>
                            <button onClick={closeDetail} className="btn-action px-4 sm:px-6 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all" style={{ borderColor: '#fde0c8', color: '#7a3a0a', background: '#fff' }}>
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}