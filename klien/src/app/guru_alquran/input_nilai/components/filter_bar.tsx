/*
 * Nama File: filter_bar.tsx
 * Fungsi: Filter kelompok, mapel, search, tombol import.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { Search, X, Upload } from "lucide-react";
import { KelompokItem, MapelItem, SiswaNilai } from "./types";

const inputCls = "w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300";

interface FilterBarProps {
    selectedKelompok: number | null;
    setSelectedKelompok: (id: number | null) => void;
    selectedMapel: number | null;
    setSelectedMapel: (id: number | null) => void;
    kelompokList: KelompokItem[];
    mapelList: MapelItem[];
    searchQuery: string;
    setSearchQuery: (q: string) => void;
    isReadOnly: boolean;
    konfigurasiBelumLengkap: boolean;
    onImportClick: () => void;
    filteredSiswa: SiswaNilai[];
    siswaList: SiswaNilai[];
}

export const FilterBar = ({
    selectedKelompok, setSelectedKelompok, selectedMapel, setSelectedMapel,
    kelompokList, mapelList, searchQuery, setSearchQuery,
    isReadOnly, konfigurasiBelumLengkap, onImportClick,
    filteredSiswa, siswaList,
}: FilterBarProps) => (
    <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
        <div className="border-b border-gray-100 bg-gradient-to-r from-orange-50 to-amber-50 px-4 py-5 sm:px-6">
            <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">Kelompok</label>
                    <select value={selectedKelompok || ""} onChange={(e) => { setSelectedKelompok(e.target.value ? Number(e.target.value) : null); setSelectedMapel(null); setSearchQuery(""); }} className={inputCls}>
                        <option value="">-- Pilih Kelompok --</option>
                        {kelompokList.map((k) => <option key={k.id_kelompok} value={k.id_kelompok}>{k.nama_kelompok}</option>)}
                    </select>
                </div>
                {selectedKelompok !== null && (
                    <div className="anim-slide-right">
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">Mata Pelajaran</label>
                        <select value={selectedMapel || ""} onChange={(e) => { setSelectedMapel(e.target.value ? Number(e.target.value) : null); setSearchQuery(""); }} className={inputCls}>
                            <option value="">-- Pilih Mata Pelajaran --</option>
                            {mapelList.map((m) => <option key={m.id_mata_pelajaran} value={m.id_mata_pelajaran}>{m.nama_mapel}</option>)}
                        </select>
                    </div>
                )}
            </div>

            {selectedKelompok !== null && selectedMapel !== null && (
                <div className="flex flex-col items-start justify-between gap-4 border-t border-gray-200 pt-4 lg:flex-row lg:items-center">
                    <div className="relative w-full lg:w-96">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input type="text" placeholder="Cari nama, NIS, atau NISN..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-10 text-sm outline-none transition-all duration-200 placeholder:text-gray-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-100" />
                        {searchQuery && (
                            <button type="button" onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100">
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                    <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto">
                        {!isReadOnly && !konfigurasiBelumLengkap && (
                            <button onClick={onImportClick} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95">
                                <Upload size={16} /> Import Nilai
                            </button>
                        )}
                    </div>
                </div>
            )}

            {selectedKelompok !== null && selectedMapel !== null && filteredSiswa.length > 0 && (
                <p className="mt-4 text-center text-xs text-gray-600 lg:text-left">
                    {searchQuery ? (
                        <>Menemukan <strong className="text-gray-900">{filteredSiswa.length}</strong> dari <strong className="text-gray-900">{siswaList.length}</strong> siswa</>
                    ) : (
                        <>Total <strong className="text-gray-900">{filteredSiswa.length}</strong> siswa</>
                    )}
                </p>
            )}
        </div>
    </div>
);