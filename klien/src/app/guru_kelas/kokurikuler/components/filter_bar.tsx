/**
 * Nama File: filter_bar.tsx
 * Fungsi: Search + tombol Import + tombol Judul Proyek.
 *         Seragam dengan filter_bar catatan wali.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";
import { Search, X, Upload, FolderOpen } from "lucide-react";
import { SiswaKokurikuler, JenisPenilaian } from "./types";

interface FilterBarProps {
    searchQuery: string;
    setSearchQuery: (q: string) => void;
    isReadOnly: boolean;
    onImportClick: () => void;
    onProyekClick?: () => void;
    filteredSiswa: SiswaKokurikuler[];
    siswaList: SiswaKokurikuler[];
    jenisPenilaian: JenisPenilaian;
}

export const FilterBar = ({
    searchQuery, setSearchQuery, isReadOnly, onImportClick, onProyekClick,
    filteredSiswa, siswaList, jenisPenilaian,
}: FilterBarProps) => {
    const importDisabled = isReadOnly;
    const importTooltip = isReadOnly
        ? "🔒 Periode belum aktif atau sudah selesai."
        : "Import nilai kokurikuler dari Excel";

    return (
        <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
            <div className="border-b border-gray-100 bg-gradient-to-r from-orange-50 to-amber-50 px-4 py-5 sm:px-6">
                <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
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
                    <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto">
                        {onProyekClick && jenisPenilaian === "PAS" && (
                            <button
                                onClick={onProyekClick}
                                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition-all duration-200 bg-gradient-to-r from-purple-600 to-purple-500 text-white hover:shadow-md active:scale-95"
                            >
                                <FolderOpen size={16} /> Judul Proyek
                            </button>
                        )}
                        <button
                            onClick={!importDisabled ? onImportClick : undefined}
                            disabled={importDisabled}
                            title={importTooltip}
                            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition-all duration-200 ${
                                importDisabled
                                    ? "cursor-not-allowed bg-gray-200 text-gray-400"
                                    : "bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:shadow-md active:scale-95"
                            }`}
                        >
                            <Upload size={16} /> Import Nilai
                        </button>
                    </div>
                </div>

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
};