'use client';

/**
 * Nama File: alquran_ui.tsx
 * Fungsi: Komponen dan konstanta tampilan bersama untuk halaman Pembelajaran Al-Quran
 *         (token desain, animasi global, tombol aksi, NotifModal, bingkai modal form).
 *         Mengikuti gaya halaman Data Mata Pelajaran.
 * Pembuat: Frima Rizky Lianda - NIM: 3312401016
 * Tanggal: 25 November 2026
 */

import type { CSSProperties, ReactNode } from 'react';
import { X, CheckCircle2, AlertCircle, WifiOff, ShieldAlert, ArrowRight } from 'lucide-react';

// ─── DESIGN TOKENS (sama dengan data_mata_pelajaran_client.tsx) ───────────────

export const BRAND_GRADIENT = 'linear-gradient(135deg,#c95b08 0%,#e8690a 55%,#f5a623 100%)';
export const ACCENT = '#e8690a';
export const ACCENT_DARK = '#c95b08';

export const PAGE_BG = { background: '#f6f7f9' };
export const CARD_STYLE = { border: '1px solid #ececec', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' };

export const labelCls = 'block text-sm font-bold mb-1.5';
export const labelColor = { color: '#7a3a0a' };

export const inputCls =
    'w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 placeholder:text-gray-400';
export const inputErrCls =
    'w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all focus:ring-4 focus:ring-red-100 focus:border-red-400 bg-red-50/30 border-red-400 placeholder:text-gray-400';

// ─── KONSTANTA ATURAN PEMBELAJARAN AL-QURAN ───────────────────────────────────

export const KAPASITAS_MAKS = 15;

// Mapel Al-Quran nanti diambil dari Data Mata Pelajaran dengan jenis = 'alquran'
export const MAPEL_QURAN = [
    { kode: 'TLW', nama: 'Tilawah' },
    { kode: 'THF', nama: 'Tahfidz' },
];

// Tahun ajaran contoh (nanti dari API tahun ajaran)
export const TAHUN_AJARAN_CONTOH = [{ id: 1, label: '2028/2029', aktif: true }];

// Fase mengikuti tingkat kelas: kelas 1-2 = Fase A, 3-4 = Fase B, 5-6 = Fase C
export const fasePerKelas = (kelas: string): string => {
    const tingkat = Number((kelas.match(/\d+/) ?? ['0'])[0]);
    if (tingkat >= 1 && tingkat <= 2) return 'A';
    if (tingkat >= 3 && tingkat <= 4) return 'B';
    if (tingkat >= 5 && tingkat <= 6) return 'C';
    return '-';
};

// ─── CEK KELENGKAPAN MAPEL AL-QURAN ───────────────────────────────────────────
// Mapel dianggap Tilawah / Tahfidz berdasarkan namanya, sehingga tidak bergantung pada kode mapel.

export const cekMapelQuran = (daftar: { kode: string; nama: string }[]): string[] => {
    const ada = (kata: string) => daftar.some((m) => m.nama.toLowerCase().includes(kata));
    const kurang: string[] = [];
    if (!ada('tilaw')) kurang.push('Tilawah');
    if (!ada('tahfi')) kurang.push('Tahfidz');
    return kurang;
};

// ─── LABEL MAPEL (statis, bukan tombol) ───────────────────────────────────────
// Sengaja transparan dan tanpa bayangan supaya tidak terlihat seperti tombol yang bisa diklik.
// Mapel yang belum ditambahkan tampil sebagai label kuning "belum ada".

export const MapelChips = ({
    mapel = MAPEL_QURAN,
    kurang = [],
}: {
    mapel?: { kode: string; nama: string }[];
    kurang?: string[];
}) => (
    <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-white/85">Mapel diampu</span>
        {mapel.map((m) => (
            <span
                key={m.kode}
                className="rounded-lg px-2 py-1 text-[11px] font-bold text-white cursor-default select-none"
                style={{ background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.30)' }}
            >
                {m.kode} {m.nama}
            </span>
        ))}
        {kurang.map((nama) => (
            <span
                key={nama}
                className="rounded-lg px-2 py-1 text-[11px] font-bold text-white cursor-default select-none"
                style={{ background: 'rgba(250,204,21,0.28)', border: '1px solid rgba(253,224,71,0.75)' }}
            >
                {nama} belum ada
            </span>
        ))}
    </div>
);

// ─── GLOBAL STYLES ────────────────────────────────────────────────────────────

export const GlobalStyles = () => (
    <style jsx global>{`
        @keyframes dg-fadeIn  { from { opacity: 0; } to { opacity: 1; } }
        @keyframes dg-scaleIn { from { opacity: 0; transform: scale(0.97) translateY(8px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes dg-pulse   { 0% { transform: scale(1); } 50% { transform: scale(1.05); } 100% { transform: scale(1); } }
        @keyframes dg-shimmer { 0% { background-position: -400px 0; } 100% { background-position: 400px 0; } }
        .dg-fadeIn  { animation: dg-fadeIn  0.18s ease; }
        .dg-scaleIn { animation: dg-scaleIn 0.22s cubic-bezier(0.4,0,0.2,1); }
        .dg-pulse   { animation: dg-pulse   0.6s ease 0.1s; }
        .dg-shimmer {
            background: linear-gradient(90deg, #f7f7f7 0%, #efefef 50%, #f7f7f7 100%);
            background-size: 800px 100%;
            animation: dg-shimmer 1.3s ease-in-out infinite;
        }
        @keyframes fadeInUp {
            from { opacity: 0; transform: translateY(8px); }
            to   { opacity: 1; transform: translateY(0);   }
        }
        .anim-in { animation: fadeInUp 0.35s cubic-bezier(0.4,0,0.2,1) forwards; opacity: 0; }
        .d1 { animation-delay: 0.02s; }
        .d2 { animation-delay: 0.06s; }
        .d3 { animation-delay: 0.10s; }
        .d4 { animation-delay: 0.14s; }
        .row-in { animation: fadeInUp 0.28s ease forwards; opacity: 0; }

        .card-flat { transition: box-shadow 0.2s ease; }
        .card-flat:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.06); }

        .row-hover { position: relative; transition: background-color 0.15s ease; }
        .row-hover::before {
            content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px;
            background: ${BRAND_GRADIENT}; transform: scaleY(0); transition: transform 0.16s ease;
        }
        .row-hover:hover::before { transform: scaleY(1); }

        .btn-action { transition: box-shadow 0.16s ease, filter 0.14s ease, background 0.14s ease, color 0.14s ease, border-color 0.14s ease, opacity 0.14s ease, transform 0.14s ease; }
        .btn-action:hover  { filter: brightness(1.04); }
        .btn-action:active { filter: brightness(0.98); }

        .btn-info:hover, .btn-info:active, .btn-info:focus-visible {
            background: #2563eb !important;
            color: #fff !important;
            border-color: #1d4ed8 !important;
            box-shadow: 0 4px 12px rgba(37,99,235,0.35) !important;
            filter: none;
        }
        .btn-warning:hover, .btn-warning:active, .btn-warning:focus-visible {
            background: #d97706 !important;
            color: #fff !important;
            border-color: #b45309 !important;
            box-shadow: 0 4px 12px rgba(217,119,6,0.40) !important;
            filter: none;
        }
        .btn-danger:hover, .btn-danger:active, .btn-danger:focus-visible {
            background: #dc2626 !important;
            color: #fff !important;
            border-color: #b91c1c !important;
            box-shadow: 0 4px 12px rgba(220,38,38,0.35) !important;
            filter: none;
        }

        /* Hover lebih menyala agar pengguna tahu tombol ini bisa diklik (tombol nonaktif tidak berubah) */
        .btn-primary:hover:not(:disabled), .btn-primary:focus-visible:not(:disabled) {
            filter: brightness(1.14) saturate(1.2) !important;
            box-shadow: 0 6px 18px rgba(232,105,10,0.50) !important;
            transform: translateY(-1px);
        }
        .btn-success:hover:not(:disabled), .btn-success:active:not(:disabled), .btn-success:focus-visible:not(:disabled) {
            background: #16a34a !important;
            color: #fff !important;
            border-color: #15803d !important;
            box-shadow: 0 4px 12px rgba(22,163,74,0.40) !important;
            filter: none;
        }
        .btn-accent:hover:not(:disabled), .btn-accent:active:not(:disabled), .btn-accent:focus-visible:not(:disabled) {
            background: #e8690a !important;
            color: #fff !important;
            border-color: #c95b08 !important;
            box-shadow: 0 4px 12px rgba(232,105,10,0.45) !important;
            filter: none;
        }
        .btn-neutral:hover:not(:disabled), .btn-neutral:focus-visible:not(:disabled) {
            background: #e5e7eb !important;
            color: #1f2937 !important;
            border-color: #9ca3af !important;
            filter: none;
        }
        .btn-light:hover:not(:disabled), .btn-light:active:not(:disabled), .btn-light:focus-visible:not(:disabled) {
            background: #fde68a !important;
            color: #7c2d12 !important;
            border-color: #fde68a !important;
            box-shadow: 0 6px 16px rgba(0,0,0,0.22) !important;
            transform: translateY(-1px);
            filter: none;
        }

        button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, a:focus-visible {
            outline: 2.5px solid #f5a623;
            outline-offset: 2px;
        }

        @media (prefers-reduced-motion: reduce) {
            .anim-in, .row-in, .dg-fadeIn, .dg-scaleIn, .dg-pulse, .dg-shimmer, .btn-action, .card-flat, .row-hover {
                animation: none !important;
                transition: none !important;
            }
        }
    `}</style>
);

// ─── SISTEM TOMBOL AKSI ────────────────────────────────────────────────────

export type BtnVariant = 'primary' | 'info' | 'warning' | 'neutral' | 'success' | 'accent' | 'danger' | 'light';

const VARIANT_BASE: Record<BtnVariant, CSSProperties> = {
    primary: { background: BRAND_GRADIENT, color: '#fff', border: `1.5px solid ${ACCENT_DARK}`, boxShadow: '0 2px 8px rgba(232,105,10,0.25)' },
    info: { background: '#eff6ff', color: '#1d4ed8', border: '1.5px solid #bfdbfe' },
    warning: { background: '#facc15', color: '#78350f', border: '1.5px solid #eab308', boxShadow: '0 2px 8px rgba(234,179,8,0.35)' },
    neutral: { background: '#f3f4f6', color: '#4b5563', border: '1.5px solid #d1d5db' },
    success: { background: '#dcfce7', color: '#166534', border: '1.5px solid #86efac' },
    accent: { background: 'linear-gradient(135deg,#fff5eb 0%,#ffe3c2 55%,#fdd7a8 100%)', color: ACCENT_DARK, border: '1.5px solid #f0a94e', boxShadow: '0 2px 8px rgba(232,105,10,0.18)' },
    danger: { background: '#fee2e2', color: '#b91c1c', border: '1.5px solid #fca5a5' },
    light: { background: '#ffffff', color: ACCENT_DARK, border: '1.5px solid #ffffff', boxShadow: '0 2px 8px rgba(0,0,0,0.14)' },
};

const VARIANT_CLASS: Partial<Record<BtnVariant, string>> = {
    primary: 'btn-primary',
    info: 'btn-info',
    warning: 'btn-warning',
    neutral: 'btn-neutral',
    success: 'btn-success',
    accent: 'btn-accent',
    danger: 'btn-danger',
    light: 'btn-light',
};

export const ActionButton = ({
    onClick, children, variant = 'neutral', size = 'md', disabled = false, fullWidth = false, title,
}: {
    onClick?: () => void; children: ReactNode; variant?: BtnVariant; size?: 'md' | 'sm';
    disabled?: boolean; fullWidth?: boolean; title?: string;
}) => {
    const pad = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-5 py-2.5 text-sm';
    return (
        <button
            type="button"
            title={title}
            onClick={onClick}
            disabled={disabled}
            className={`btn-action ${VARIANT_CLASS[variant] || ''} inline-flex items-center justify-center gap-1.5 rounded-xl font-bold whitespace-nowrap ${pad} ${fullWidth ? 'w-full' : ''} ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
            style={VARIANT_BASE[variant]}
        >
            {children}
        </button>
    );
};

// ─── NOTIF MODAL (sama dengan halaman lain) ───────────────────────────────────

export type ModalType = 'success' | 'error' | 'warning' | 'network' | 'confirm';

export interface ModalConfig {
    type: ModalType;
    title: string;
    message: string;
    onConfirm?: () => void;
}

const MODAL_STYLES: Record<ModalType, { iconBg: string; ring: string; icon: ReactNode; btn: string }> = {
    success: { iconBg: 'bg-green-50', ring: 'ring-green-100', icon: <CheckCircle2 size={38} className="text-green-500" />, btn: 'bg-green-600 hover:bg-green-700' },
    error: { iconBg: 'bg-red-50', ring: 'ring-red-100', icon: <AlertCircle size={38} className="text-red-500" />, btn: 'bg-red-600 hover:bg-red-700' },
    warning: { iconBg: 'bg-amber-50', ring: 'ring-amber-100', icon: <ShieldAlert size={38} className="text-amber-500" />, btn: 'bg-amber-500 hover:bg-amber-600' },
    network: { iconBg: 'bg-slate-100', ring: 'ring-slate-200', icon: <WifiOff size={38} className="text-slate-500" />, btn: 'bg-slate-600 hover:bg-slate-700' },
    confirm: { iconBg: 'bg-orange-50', ring: 'ring-orange-100', icon: <ShieldAlert size={38} className="text-orange-500" />, btn: 'bg-orange-500 hover:bg-orange-600' },
};

export const NotifModal = ({ modal, onClose }: { modal: ModalConfig; onClose: () => void }) => {
    const s = MODAL_STYLES[modal.type];
    const isConfirm = modal.type === 'confirm';
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 dg-fadeIn">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={isConfirm ? undefined : onClose} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 sm:p-7 flex flex-col items-center gap-3" style={{ boxShadow: '0 20px 50px rgba(0,0,0,0.18)' }}>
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

// ─── BINGKAI MODAL FORM (Tambah guru, Ganti guru, Tambah siswa) ──────────────

export const ModalFrame = ({
    judul, subjudul, onClose, children, footer,
}: {
    judul: string; subjudul?: string; onClose: () => void; children: ReactNode; footer: ReactNode;
}) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 dg-fadeIn" role="dialog" aria-modal="true" aria-label={judul}>
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
        <div className="relative bg-white rounded-2xl w-full max-w-md overflow-hidden dg-scaleIn" style={{ boxShadow: '0 20px 50px rgba(0,0,0,0.18)' }}>
            <div className="px-5 py-4 flex items-start justify-between gap-3" style={{ background: BRAND_GRADIENT }}>
                <div>
                    <h2 className="text-sm sm:text-base font-bold text-white">{judul}</h2>
                    {subjudul && <p className="text-xs text-white/85 mt-0.5 leading-relaxed">{subjudul}</p>}
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Tutup"
                    className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-white hover:bg-white/20 transition-colors"
                >
                    <X size={18} />
                </button>
            </div>
            <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto">{children}</div>
            <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t" style={{ borderColor: '#f0e0d0', background: '#fafafa' }}>
                {footer}
            </div>
        </div>
    </div>
);

// ─── BANNER PERINGATAN KESIAPAN ───────────────────────────────────────────────
// Menampilkan kesalahan kecil yang sering terlewat (mapel belum ditambahkan, semester aktif belum
// diatur, belum ada guru ber-role Al-Quran) beserta tombol langsung ke halaman yang perlu dibuka.

export type PeringatanItem = {
    id: string;
    judul: string;
    pesan: string;
    aksiLabel?: string;
    aksiHref?: string;
};

export const PeringatanBanner = ({
    daftar,
    onAksi,
}: {
    daftar: PeringatanItem[];
    onAksi: (href: string) => void;
}) => {
    if (daftar.length === 0) return null;
    return (
        <div className="space-y-3 mb-4 anim-in d3" role="alert">
            {daftar.map((p) => (
                <div
                    key={p.id}
                    className="rounded-2xl px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3"
                    style={{ background: '#fffbeb', border: '1px solid #fcd34d' }}
                >
                    <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: '#fef3c7', border: '1px solid #fcd34d' }}
                    >
                        <AlertCircle size={17} style={{ color: '#92400e' }} />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold" style={{ color: '#92400e' }}>{p.judul}</p>
                        <p className="text-xs mt-0.5 leading-relaxed" style={{ color: '#a16207' }}>{p.pesan}</p>
                    </div>
                    {p.aksiHref && p.aksiLabel && (
                        <div className="flex-shrink-0">
                            <ActionButton size="sm" variant="primary" onClick={() => onAksi(p.aksiHref as string)}>
                                {p.aksiLabel} <ArrowRight size={13} />
                            </ActionButton>
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
};