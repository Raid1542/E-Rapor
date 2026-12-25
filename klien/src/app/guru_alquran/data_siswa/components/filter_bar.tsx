/**
 * Nama File: filter_bar.tsx
 * Fungsi: Filter kelompok + search siswa untuk Guru Al-Qur'an.
 *         Adaptasi dari GK: tambah dropdown kelompok (GAQ punya banyak kelompok).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";

import { Search, X, Users, BookOpen } from "lucide-react";
import { KelompokItem, SiswaItem } from "./ui";

const inputCls = "w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300";

interface FilterBarProps {
    selectedKelompok: number | null;
    setSelectedKelompok: (id: number | null) => void;
    kelompokList: KelompokItem[];
    searchQuery: string;
    setSearchQuery: (q: string) => void;
    filteredSiswa: SiswaItem[];
    siswaList: SiswaItem[];
}

export const FilterBar = ({
    selectedKelompok, setSelectedKelompok, kelompokList,
    searchQuery, setSearchQuery, filteredSiswa, siswaList,
}: FilterBarProps) => (
    <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
        <div className="border-b border-gray-100 bg-gradient-to-r from-orange-50 to-amber-50 px-4 py-5 sm:px-6">
            {/* Dropdown Kelompok */}
            <div className="mb-4">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">Kelompok Al-Qur'an</label>
                <select value={selectedKelompok || ""} onChange={(e) => { setSelectedKelompok(e.target.value ? Number(e.target.value) : null); setSearchQuery(""); }} className={inputCls}>
                    <option value="">-- Pilih Kelompok --</option>
                    {kelompokList.map((k) => (
                        <option key={k.id_kelompok} value={k.id_kelompok}>
                            {k.nama_kelompok} ({k.jumlah_siswa} siswa)
                        </option>
                    ))}
                </select>
            </div>

            {/* Search — muncul setelah kelompok dipilih */}
            {selectedKelompok !== null && (
                <div className="border-t border-gray-200 pt-4">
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
                </div>
            )}

            {/* Counter */}
            {selectedKelompok !== null && filteredSiswa.length > 0 && (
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