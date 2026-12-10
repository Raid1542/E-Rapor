/*
 * Nama File: kategori_tab.tsx
 * Fungsi: Tab Kategori — tabel & tombol edit (dumb component).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Desember 2026
 */

"use client";

import { BookOpen, Pencil, AlertTriangle } from "lucide-react";
import { KategoriItem, CoverageInfo } from "./types";

interface KategoriTabProps {
    selectedKelompok: number | null;
    selectedMapel: number | null;
    isReadOnly: boolean;
    kategoriList: KategoriItem[];
    kategoriLoading: boolean;
    coverageInfo: CoverageInfo | null;
    onEditAll: () => void;
}

export const KategoriTab = ({ selectedKelompok, selectedMapel, isReadOnly, kategoriList, kategoriLoading, coverageInfo, onEditAll }: KategoriTabProps) => {
    if (selectedKelompok === null || selectedMapel === null) {
        return (
            <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 py-12 text-center">
                <BookOpen size={48} className="mx-auto mb-3 text-gray-300" />
                <p className="text-sm font-bold text-gray-500">{selectedKelompok === null ? "Pilih Kelompok" : "Pilih Mata Pelajaran"}</p>
            </div>
        );
    }

    return (
        <div>
            {coverageInfo && !coverageInfo.covered && coverageInfo.gaps && coverageInfo.gaps.length > 0 && (
                <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 anim-fade-in">
                    <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
                    <div className="flex-1">
                        <p className="mb-2 text-sm font-bold text-amber-800">Range Nilai 0–100 Belum Lengkap</p>
                        {coverageInfo.gaps.length === 1 ? (
                            <p className="text-xs text-amber-700">Ada gap pada rentang <strong className="rounded bg-amber-200/60 px-2 py-0.5">{coverageInfo.gaps[0]}</strong>.</p>
                        ) : (
                            <div className="text-xs text-amber-700">
                                <p className="mb-2">Ditemukan {coverageInfo.gaps.length} gap:</p>
                                <ul className="ml-4 space-y-1">
                                    {coverageInfo.gaps.map((g, i) => (
                                        <li key={i} className="flex items-center gap-2">
                                            <span className="h-1.5 w-1.5 rounded-full bg-amber-600"></span>
                                            <span>gap pada <strong className="rounded bg-amber-200/60 px-1.5 py-0.5">{g}</strong></span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                </div>
            )}

            <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-4">
                <div className="flex items-center gap-2">
                    <BookOpen size={14} className="text-gray-400" />
                    <p className="text-xs text-gray-600">Menampilkan <strong className="text-gray-900">{kategoriList.length}</strong> kategori</p>
                </div>
                <button onClick={onEditAll} disabled={isReadOnly} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${isReadOnly ? "cursor-not-allowed bg-gray-100 text-gray-500" : "bg-orange-600 text-white hover:bg-orange-700"}`}>
                    {isReadOnly ? (<><Pencil size={16} /> Terkunci</>) : (<><Pencil size={16} /> Edit Semua</>)}
                </button>
            </div>

            {/* TABEL RESPONSIF — Scroll horizontal di mobile */}
            <div className="overflow-hidden rounded-xl border border-gray-200">
                <div className="overflow-x-auto">
                    {/* Min-width total: 60 + 120 + 300 = 480px */}
                    <div className="flex" style={{ minWidth: "480px" }}>
                        {/* Header */}
                        <div className="flex w-full bg-orange-600">
                            <div className="w-[60px] flex-shrink-0 px-4 py-3 text-center text-xs font-bold uppercase tracking-wide text-white">No.</div>
                            <div className="w-[120px] flex-shrink-0 px-4 py-3 text-center text-xs font-bold uppercase tracking-wide text-white">Range Nilai</div>
                            {/* 🔧 FIX: text-left → text-center agar header rata tengah */}
                            <div className="flex-1 min-w-[300px] px-4 py-3 text-center text-xs font-bold uppercase tracking-wide text-white">Deskripsi</div>
                        </div>
                    </div>

                    {/* Body */}
                    {kategoriLoading ? (
                        <div className="flex" style={{ minWidth: "480px" }}>
                            <div className="flex w-full">
                                {Array.from({ length: 3 }).map((_, i) => (
                                    <div key={i} className="flex w-full border-b border-gray-100">
                                        <div className="w-[60px] flex-shrink-0 px-4 py-4">
                                            <div className="skeleton-shimmer h-4 w-full" />
                                        </div>
                                        <div className="w-[120px] flex-shrink-0 px-4 py-4">
                                            <div className="skeleton-shimmer h-4 w-full" />
                                        </div>
                                        <div className="flex-1 min-w-[300px] px-4 py-4">
                                            <div className="skeleton-shimmer h-4 w-full" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : kategoriList.length === 0 ? (
                        <div className="py-12 text-center text-sm text-gray-400">Belum ada kategori — klik "Edit Semua" untuk membuat.</div>
                    ) : (
                        kategoriList.slice().sort((a, b) => b.max_nilai - a.max_nilai).map((k, index) => (
                            <div key={k.id_kategori} className="flex" style={{ minWidth: "480px" }}>
                                <div className="flex w-full border-b border-gray-100 bg-white transition-colors hover:bg-orange-50/50 row-in" style={{ animationDelay: `${Math.min(index, 8) * 0.04}s` }}>
                                    <div className="w-[60px] flex-shrink-0 px-4 py-3.5 text-center text-sm text-gray-500">{index + 1}</div>
                                    <div className="w-[120px] flex-shrink-0 px-4 py-3.5 text-center">
                                        <span className="inline-block whitespace-nowrap rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                                            {Math.round(k.min_nilai)} – {Math.round(k.max_nilai)}
                                        </span>
                                    </div>
                                    <div className="flex-1 min-w-[300px] px-4 py-3.5 text-gray-700 break-words">{k.deskripsi}</div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};