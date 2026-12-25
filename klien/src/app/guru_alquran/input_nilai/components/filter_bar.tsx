/**
 * Nama File: filter_bar.tsx
 * Fungsi: Dropdown Mapel + Kelompok + Search + Import untuk GAQ.
 *         Adaptasi dari GK: tambah dropdown Kelompok.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";
import { Search, X, Upload } from "lucide-react";
import { MapelItem, SiswaNilai, KelompokItem } from "./types";

interface FilterBarProps {
    selectedMapel: number | null;
    setSelectedMapel: (id: number | null) => void;
    mapelList: MapelItem[];
    selectedKelompok: number | null;
    setSelectedKelompok: (id: number | null) => void;
    kelompokList: KelompokItem[];
    searchQuery: string;
    setSearchQuery: (q: string) => void;
    isReadOnly: boolean;
    konfigurasiBelumLengkap: boolean;
    onImportClick: () => void;
    filteredSiswa: SiswaNilai[];
    siswaList: SiswaNilai[];
}

export const FilterBar = ({
    selectedMapel, setSelectedMapel, mapelList,
    selectedKelompok, setSelectedKelompok, kelompokList,
    searchQuery, setSearchQuery, isReadOnly, konfigurasiBelumLengkap,
    onImportClick, filteredSiswa, siswaList,
}: FilterBarProps) => {
    const importDisabled = isReadOnly || konfigurasiBelumLengkap || !selectedMapel || !selectedKelompok;
    const importTooltip = isReadOnly
        ? "🔒 Periode belum aktif atau sudah selesai."
        : konfigurasiBelumLengkap
        ? "⚠️ Konfigurasi belum lengkap"
        : !selectedMapel
        ? "Pilih mata pelajaran terlebih dahulu"
        : !selectedKelompok
        ? "Pilih kelompok terlebih dahulu"
        : "Import nilai dari Excel";

    return (
        <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
            <div className="border-b border-gray-100 bg-gradient-to-r from-orange-50 to-amber-50 px-4 py-5 sm:px-6">
                {/* Dropdown Mapel */}
                <div className="mb-4">
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">Mata Pelajaran Al-Qur'an</label>
                    <select
                        value={selectedMapel !== null ? String(selectedMapel) : ""}
                        onChange={(e) => { setSelectedMapel(e.target.value ? parseInt(e.target.value) : null); setSelectedKelompok(null); setSearchQuery(""); }}
                        className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                    >
                        <option value="">-- Pilih Mata Pelajaran --</option>
                        {mapelList.map(m => (
                            <option key={m.id_mata_pelajaran} value={m.id_mata_pelajaran}>{m.nama_mapel}</option>
                        ))}
                    </select>
                </div>

                {/* Dropdown Kelompok — muncul setelah mapel dipilih */}
                {selectedMapel !== null && (
                    <div key={`kelompok-${selectedMapel}`} className="mb-4 anim-fade-up">
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">Kelompok</label>
                        <select
                            value={selectedKelompok !== null ? String(selectedKelompok) : ""}
                            onChange={(e) => { setSelectedKelompok(e.target.value ? parseInt(e.target.value) : null); setSearchQuery(""); }}
                            className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                        >
                            <option value="">-- Pilih Kelompok --</option>
                            {kelompokList.map(k => (
                                <option key={k.id_kelompok} value={k.id_kelompok}>
                                    {k.nama_kelompok} ({k.jumlah_siswa} siswa)
                                </option>
                            ))}
                        </select>
                        {kelompokList.length === 0 && (
                            <p className="mt-1 text-xs text-gray-500 italic">Tidak ada kelompok untuk mapel ini.</p>
                        )}
                    </div>
                )}

                {/* Search & Import — muncul setelah keduanya dipilih */}
                {selectedMapel !== null && selectedKelompok !== null && (
                    <div key={`search-${selectedKelompok}`} className="flex flex-col items-start justify-between gap-4 border-t border-gray-200 pt-4 lg:flex-row lg:items-center anim-fade-up">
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
                                <button type="button" onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100">
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                        <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto">
                            <button
                                onClick={!importDisabled ? onImportClick : undefined}
                                disabled={importDisabled}
                                title={importTooltip}
                                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition-all duration-200 ${
                                    importDisabled ? "cursor-not-allowed bg-gray-200 text-gray-400" : "bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:shadow-md active:scale-95"
                                }`}
                            >
                                <Upload size={16} /> Import Nilai
                            </button>
                        </div>
                    </div>
                )}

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