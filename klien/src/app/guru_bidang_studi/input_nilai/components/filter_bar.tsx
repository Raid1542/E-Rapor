/**
 * Nama File: filter_bar.tsx
 * Fungsi: Filter mapel, kelas, search, tombol import.
 *         Tombol Import: disabled + tooltip jika konfigurasi belum lengkap.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 * Update: 20 Des 2026 - Tombol Import disabled (bukan hilang) saat konfigurasi belum lengkap
 */

"use client";
import { Search, X, Upload } from "lucide-react";
import { KelasItem, MapelItem, SiswaNilai } from "./types";

const inputCls =
    "w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300";

interface FilterBarProps {
    selectedMapel: number | null;
    setSelectedMapel: (id: number | null) => void;
    selectedKelas: number | null;
    setSelectedKelas: (id: number | null) => void;
    mapelList: MapelItem[];
    kelasList: KelasItem[];
    searchQuery: string;
    setSearchQuery: (q: string) => void;
    isReadOnly: boolean;
    konfigurasiBelumLengkap: boolean;
    onImportClick: () => void;
    filteredSiswa: SiswaNilai[];
    siswaList: SiswaNilai[];
}

const safeToNumber = (val: string) => {
    if (!val) return null;
    const n = Number(val);
    return Number.isNaN(n) ? null : n;
};

export const FilterBar = ({
    selectedMapel,
    setSelectedMapel,
    selectedKelas,
    setSelectedKelas,
    mapelList,
    kelasList,
    searchQuery,
    setSearchQuery,
    isReadOnly,
    konfigurasiBelumLengkap,
    onImportClick,
    filteredSiswa,
    siswaList,
}: FilterBarProps) => {
    // Tentukan apakah tombol Import harus disabled
    const importDisabled = isReadOnly || konfigurasiBelumLengkap;

    // Tooltip untuk tombol Import
    const importTooltip = isReadOnly
        ? "🔒 Periode belum aktif atau sudah selesai."
        : konfigurasiBelumLengkap
        ? "⚠️ Konfigurasi belum lengkap. Lengkapi bobot & kategori di menu Atur Penilaian."
        : "Import nilai dari Excel";

    return (
        <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
            <div className="border-b border-gray-100 bg-gradient-to-r from-orange-50 to-amber-50 px-4 py-5 sm:px-6">
                <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">
                            Mata Pelajaran
                        </label>
                        <select
                            value={
                                selectedMapel !== null
                                    ? String(selectedMapel)
                                    : ""
                            }
                            onChange={(e) => {
                                setSelectedMapel(safeToNumber(e.target.value));
                                setSelectedKelas(null);
                                setSearchQuery("");
                            }}
                            className={inputCls}
                        >
                            <option value="">-- Pilih Mata Pelajaran --</option>
                            {mapelList.map((m) => (
                                <option
                                    key={m.id_mata_pelajaran}
                                    value={String(m.id_mata_pelajaran)}
                                >
                                    {m.nama_mapel}
                                </option>
                            ))}
                        </select>
                    </div>
                    {selectedMapel !== null && (
                        <div className="anim-slide-right">
                            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">
                                Kelas
                            </label>
                            <select
                                value={
                                    selectedKelas !== null
                                        ? String(selectedKelas)
                                        : ""
                                }
                                onChange={(e) => {
                                    setSelectedKelas(
                                        safeToNumber(e.target.value),
                                    );
                                    setSearchQuery("");
                                }}
                                className={inputCls}
                            >
                                <option value="">-- Pilih Kelas --</option>
                                {kelasList.map((k) => (
                                    <option
                                        key={k.id_kelas}
                                        value={String(k.id_kelas)}
                                    >
                                        {k.nama_kelas}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>

                {selectedMapel !== null && selectedKelas !== null && (
                    <div className="flex flex-col items-start justify-between gap-4 border-t border-gray-200 pt-4 lg:flex-row lg:items-center">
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
                            {/* ✅ Tombol Import: SELALU MUNCUL, tapi disabled jika konfigurasi belum lengkap */}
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
                )}

                {selectedMapel !== null &&
                    selectedKelas !== null &&
                    filteredSiswa.length > 0 && (
                        <p className="mt-4 text-center text-xs text-gray-600 lg:text-left">
                            {searchQuery ? (
                                <>
                                    Menemukan{" "}
                                    <strong className="text-gray-900">
                                        {filteredSiswa.length}
                                    </strong>{" "}
                                    dari{" "}
                                    <strong className="text-gray-900">
                                        {siswaList.length}
                                    </strong>{" "}
                                    siswa
                                </>
                            ) : (
                                <>
                                    Total{" "}
                                    <strong className="text-gray-900">
                                        {filteredSiswa.length}
                                    </strong>{" "}
                                    siswa
                                </>
                            )}
                        </p>
                    )}
            </div>
        </div>
    );
};