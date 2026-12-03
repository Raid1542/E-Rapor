'use client';

/**
 * Nama File: detail_kelompok_client.tsx
 * Fungsi: Komponen client halaman Detail Kelompok Al-Quran (admin).
 *         Menampilkan ringkasan kelompok (termasuk fase), daftar anggota, pencarian,
 *         dan tombol keluarkan siswa dengan konfirmasi.
 * Pembuat: Frima Rizky Lianda - NIM: 3312401016
 * Tanggal: 25 November 2026
 */

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, Search, X, Trash2, Lock, Users } from 'lucide-react';
import { useSession } from '@/hooks/useSession';
import SessionExpiredModal from '@/components/SessionExpiredModal';
import {
    ACCENT, ACCENT_DARK, BRAND_GRADIENT, CARD_STYLE, PAGE_BG,
    GlobalStyles, ActionButton, NotifModal, MapelChips,
    TAHUN_AJARAN_CONTOH, fasePerKelas,
} from '../../components/alquran_ui';
import type { ModalConfig } from '../../components/alquran_ui';

// ─── TYPES ────────────────────────────────────────────────────────────────────

type SiswaKelompok = {
    id: number;
    nis: string;
    nama: string;
    rombel: string;
    sudahAdaNilai: boolean; // dari database nanti: ada nilai Tilawah/Tahfidz atau tidak
};

type DataKelompok = {
    guru: string;
    nama: 'A' | 'B' | 'C';
    sesi: string;
    kelas: string;
    kapasitas: number;
    siswa: SiswaKelompok[];
};

const GRID_COLS = 'minmax(50px,0.5fr) minmax(90px,0.9fr) minmax(200px,2.2fr) minmax(90px,0.9fr) minmax(170px,1.6fr)';

// ─── DATA CONTOH (sementara, ganti dengan data dari API berdasarkan id kelompok) ──

const DATA_KELOMPOK: Record<number, DataKelompok> = {
    1: {
        guru: 'Guru Al-Quran 1',
        nama: 'A',
        sesi: 'Pagi',
        kelas: '1 dan 2',
        kapasitas: 15,
        siswa: [
            { id: 1, nis: '1001', nama: 'Aisyah Rahma', rombel: '1 B', sudahAdaNilai: false },
            { id: 2, nis: '1002', nama: 'Fauzan Pratama', rombel: '1 C', sudahAdaNilai: false },
            { id: 3, nis: '1003', nama: 'Naura Salsabila', rombel: '2 A', sudahAdaNilai: true },
        ],
    },
    2: {
        guru: 'Guru Al-Quran 1',
        nama: 'B',
        sesi: 'Siang',
        kelas: '3 dan 4',
        kapasitas: 15,
        siswa: [{ id: 7, nis: '1007', nama: 'Syifa Nabila', rombel: '3 A', sudahAdaNilai: false }],
    },
    3: {
        guru: 'Guru Al-Quran 1',
        nama: 'C',
        sesi: 'Sore',
        kelas: '5 dan 6',
        kapasitas: 15,
        siswa: [],
    },
};

// ─── KOMPONEN UTAMA ───────────────────────────────────────────────────────────

export default function DetailKelompokClient({ kelompokId }: { kelompokId: number }) {
    const router = useRouter();
    const { showSessionExpired, handleLogout } = useSession();
    const data = DATA_KELOMPOK[kelompokId];

    const [siswa, setSiswa] = useState<SiswaKelompok[]>(data?.siswa ?? []);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    // TODO: ganti dengan fetch ke API detail kelompok; setLoading(false) di finally
    useEffect(() => {
        const t = setTimeout(() => setLoading(false), 400);
        return () => clearTimeout(t);
    }, []);

    const bisaUbah = TAHUN_AJARAN_CONTOH[0].aktif; // tahun ajaran tidak aktif: data terkunci
    const kembali = () => router.push('/admin/pembelajaran_alquran');

    // ── Kelompok tidak ditemukan ──
    if (!data) {
        return (
            <div className="flex-1 min-h-screen p-3 sm:p-6" style={PAGE_BG}>
                <GlobalStyles />
                <div className="card-flat bg-white rounded-2xl overflow-hidden anim-in d2 max-w-2xl mx-auto" style={CARD_STYLE}>
                    <div className="m-5 sm:m-6 py-12 text-center rounded-2xl flex flex-col items-center gap-3" style={{ background: '#fafafa', border: '2px dashed #e5e5e5' }}>
                        <Users size={30} className="text-gray-300" />
                        <p className="text-sm font-bold text-gray-500">Kelompok tidak ditemukan</p>
                        <ActionButton variant="primary" onClick={kembali}>Kembali ke Pembelajaran Al-Quran</ActionButton>
                    </div>
                </div>
            </div>
        );
    }

    const siswaTampil = siswa.filter((s) => {
        const kata = searchQuery.toLowerCase().trim();
        return !kata || s.nama.toLowerCase().includes(kata) || s.nis.includes(kata) || s.rombel.toLowerCase().includes(kata);
    });
    const sisaSlot = data.kapasitas - siswa.length;

    // ── Keluarkan siswa: konfirmasi lalu eksekusi (TODO: ganti isi execute dengan panggilan API) ──
    const executeKeluarkan = async (s: SiswaKelompok) => {
        // TODO: await fetch(...) hapus anggota kelompok
        await Promise.resolve();
        setSiswa((prev) => prev.filter((x) => x.id !== s.id));
        showModal({ type: 'success', title: 'Berhasil Dikeluarkan!', message: `${s.nama} dikeluarkan dari Kelompok ${data.nama}.` });
    };

    const konfirmasiKeluarkan = (s: SiswaKelompok) => {
        showModal({
            type: 'confirm',
            title: 'Konfirmasi Keluarkan Siswa',
            message: `Apakah Anda yakin ingin mengeluarkan ${s.nama} dari Kelompok ${data.nama}? Siswa bisa ditempatkan lagi ke kelompok lain setelahnya.`,
            onConfirm: () => { executeKeluarkan(s); },
        });
    };

    const ringkasan = [
        { label: 'Terisi', nilai: `${siswa.length} / ${data.kapasitas}` },
        { label: 'Sisa Slot', nilai: String(sisaSlot) },
        { label: 'Kelas', nilai: data.kelas },
        { label: 'Fase', nilai: fasePerKelas(data.kelas) },
    ];

    return (
        <div className="flex-1 min-h-screen p-3 sm:p-6" style={PAGE_BG}>
            <GlobalStyles />
            {modal && <NotifModal modal={modal} onClose={closeModal} />}
            {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}

            {/* Judul halaman */}
            <div className="mb-4 sm:mb-5 flex items-center gap-3 anim-in d1">
                <button
                    onClick={kembali}
                    aria-label="Kembali"
                    className="btn-action w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border-2"
                    style={{ background: '#fff', borderColor: '#f0e0d0', color: ACCENT_DARK }}
                >
                    <ChevronLeft size={19} />
                </button>
                <div>
                    <h1 className="text-lg sm:text-xl font-bold text-gray-900">
                        Kelompok {data.nama}, sesi {data.sesi.toLowerCase()}
                    </h1>
                    <p className="text-xs sm:text-sm mt-0.5 text-gray-500">Guru pengajar: {data.guru}</p>
                </div>
            </div>

            {/* Kartu ringkasan */}
            <div className="card-flat bg-white rounded-2xl overflow-hidden mb-4 anim-in d2" style={CARD_STYLE}>
                <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center gap-2" style={{ background: BRAND_GRADIENT }}>
                    <h2 className="text-sm sm:text-base font-bold text-white">Ringkasan Kelompok</h2>
                    <div className="ml-auto"><MapelChips /></div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 sm:p-5">
                    {ringkasan.map((item) => (
                        <div key={item.label} className="rounded-xl px-4 py-3" style={{ background: '#fff5eb', border: '1px solid #fde0c8' }}>
                            <div className="text-xs font-bold" style={{ color: ACCENT_DARK }}>{item.label}</div>
                            <div className="text-xl font-bold text-gray-900 mt-0.5">{item.nilai}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Kartu toolbar */}
            <div className="card-flat bg-white rounded-2xl px-3 sm:px-4 py-3 sm:py-3.5 mb-4 anim-in d3" style={CARD_STYLE}>
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <p className="text-xs text-gray-400 italic">
                        Siswa ditambahkan lewat tombol Tambah Siswa di halaman Pembelajaran Al-Quran
                    </p>
                    <div className="relative w-full sm:w-56 flex-shrink-0">
                        <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                            <Search className="w-3.5 h-3.5" style={{ color: ACCENT }} />
                        </div>
                        <input
                            type="text"
                            placeholder="Cari nama, NIS, atau rombel..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full border rounded-lg pl-8 pr-8 py-2 text-xs outline-none transition-all focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 placeholder:text-gray-400"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                aria-label="Bersihkan pencarian"
                                onClick={() => setSearchQuery('')}
                                className="absolute inset-y-0 right-2.5 flex items-center"
                                style={{ color: ACCENT }}
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Kartu daftar anggota */}
            <div className="card-flat bg-white rounded-2xl overflow-hidden anim-in d4" style={CARD_STYLE}>
                <div className="overflow-x-auto">
                    <div style={{ width: '100%', minWidth: '640px' }}>
                        <div className="grid" style={{ gridTemplateColumns: GRID_COLS, background: BRAND_GRADIENT }}>
                            {['No.', 'NIS', 'Nama Siswa', 'Rombel', 'Aksi'].map((judul, i) => (
                                <div
                                    key={judul}
                                    className={`px-4 py-4 text-xs font-bold text-white uppercase tracking-wide whitespace-nowrap flex items-center ${i === 2 ? 'justify-start' : 'justify-center'}`}
                                >
                                    {judul}
                                </div>
                            ))}
                        </div>

                        {loading ? (
                            Array.from({ length: 3 }).map((_, i) => (
                                <div key={i} className="grid border-b" style={{ gridTemplateColumns: GRID_COLS, borderColor: '#f0f0f0' }}>
                                    {Array.from({ length: 5 }).map((__, j) => (
                                        <div key={j} className="px-4 py-4 flex items-center justify-center">
                                            <div className="dg-shimmer h-4 rounded w-full" style={{ maxWidth: j === 2 ? '85%' : '55%' }} />
                                        </div>
                                    ))}
                                </div>
                            ))
                        ) : siswaTampil.length === 0 ? (
                            <div className="py-14 text-center">
                                <div className="flex flex-col items-center gap-2">
                                    <Users size={30} className="text-gray-300" />
                                    <p className="text-sm font-semibold text-gray-500">
                                        {siswa.length === 0 ? 'Belum ada siswa di kelompok ini' : 'Tidak ada siswa yang cocok'}
                                    </p>
                                    {searchQuery && <p className="text-xs text-gray-400">Coba kata kunci lain</p>}
                                </div>
                            </div>
                        ) : (
                            siswaTampil.map((s, index) => (
                                <div
                                    key={s.id}
                                    className="grid row-in row-hover border-b transition-colors"
                                    style={{ gridTemplateColumns: GRID_COLS, borderColor: '#f0f0f0', background: '#fff', animationDelay: `${Math.min(index, 8) * 0.03}s` }}
                                    onMouseEnter={(e) => (e.currentTarget.style.background = '#fff8f2')}
                                    onMouseLeave={(e) => (e.currentTarget.style.background = '#fff')}
                                >
                                    <div className="px-4 py-4 flex items-center justify-center text-gray-400">{index + 1}</div>
                                    <div className="px-4 py-4 flex items-center justify-center font-bold" style={{ color: ACCENT_DARK }}>{s.nis}</div>
                                    <div className="px-4 py-4 flex items-center overflow-hidden">
                                        <p className="font-bold text-gray-900 truncate" title={s.nama}>{s.nama}</p>
                                    </div>
                                    <div className="px-4 py-4 flex items-center justify-center text-gray-600">{s.rombel}</div>
                                    <div className="px-4 py-4 flex items-center justify-center">
                                        {!bisaUbah ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap" style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' }} title="Data terkunci karena tahun ajaran tidak aktif">
                                                <Lock size={11} /> Terkunci
                                            </span>
                                        ) : s.sudahAdaNilai ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap" style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' }} title="Siswa yang sudah dinilai tidak bisa dikeluarkan">
                                                <Lock size={11} /> Sudah ada nilai
                                            </span>
                                        ) : (
                                            <ActionButton size="sm" variant="danger" onClick={() => konfirmasiKeluarkan(s)} title="Keluarkan dari kelompok">
                                                <Trash2 size={13} /> Keluarkan
                                            </ActionButton>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                <div className="px-4 py-3 border-t border-gray-200" style={{ background: '#fafafa' }}>
                    <span className="text-xs font-medium text-gray-500">
                        {siswaTampil.length} dari {siswa.length} siswa
                    </span>
                </div>
            </div>
        </div>
    );
}