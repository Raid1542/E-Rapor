/*
 * Nama File: filter_bar.tsx
 * Fungsi: Info kelas + search siswa untuk Guru Kelas.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 14 Desember 2026
 */

"use client";

import { Search, X, Users } from "lucide-react";
import { SiswaItem } from "./ui";

const inputCls = "w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300";

interface FilterBarProps {
    kelasNama: string;
    searchQuery: string;
    setSearchQuery: (q: string) => void;
    filteredSiswa: SiswaItem[];
    siswaList: SiswaItem[];
}

export const FilterBar = ({
    kelasNama,
    searchQuery,
    setSearchQuery,
    filteredSiswa,
    siswaList,
}: FilterBarProps) => (
    <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
        <div className="border-b border-gray-100 bg-gradient-to-r from-orange-50 to-amber-50 px-4 py-5 sm:px-6">
            {/* Info Kelas */}
            <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100">
                    <Users className="h-5 w-5 text-orange-700" />
                </div>
                <div>
                    <p className="text-xs text-gray-500">Kelas yang diampu</p>
                    <p className="text-lg font-bold text-gray-900">{kelasNama}</p>
                </div>
            </div>

            {/* Search */}
            <div className="relative w-full lg:w-96">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                    type="text"
                    placeholder="Cari nama, NIS, atau NISN..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-10 text-sm outline-none transition-all duration-200 placeholder:text-gray-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                />
                {searchQuery && (
                    <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100"
                    >
                        <X className="h-4 w-4" />
                    </button>
                )}
            </div>

            {/* Counter */}
            {filteredSiswa.length > 0 && (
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