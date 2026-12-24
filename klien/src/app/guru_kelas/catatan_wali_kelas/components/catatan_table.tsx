/**
 * Nama File: catatan_table.tsx
 * Fungsi: Tabel catatan wali siswa.
 *         STRUKTUR 100% IDENTIK dengan kategori_tab.tsx (template baku).
 *         Kolom "Naik Tingkat" hanya muncul saat PAS Genap.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";

import { Pencil, Lock, Users } from "lucide-react";
import { SiswaCatatan, JenisPenilaian } from "./types";
import { NaikTingkatBadge } from "./ui";

interface CatatanTableProps {
    dataLoading: boolean;
    currentSiswa: SiswaCatatan[];
    jenisPenilaian: JenisPenilaian;
    semester: string;
    isReadOnly: boolean;
    searchQuery: string;
    onEdit: (siswa: SiswaCatatan) => void;
}

export const CatatanTable = ({
    dataLoading,
    currentSiswa,
    jenisPenilaian,
    semester,
    isReadOnly,
    searchQuery,
    onEdit,
}: CatatanTableProps) => {
    // Kolom "Naik Tingkat" HANYA muncul saat PAS Genap
    const showNaikTingkat = jenisPenilaian === "PAS" && semester === "Genap";

    // Total kolom untuk colSpan loading state
    const totalCols = showNaikTingkat ? 7 : 6;

    // ✅ Guard: bg-gray-50, tanpa minHeight (identik kategori_tab)
    if (currentSiswa.length === 0 && !dataLoading) {
        return (
            <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 py-16 text-center anim-scale-in">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50">
                    <Users size={32} className="text-orange-300" />
                </div>
                <p className="text-lg font-bold text-gray-500">
                    {searchQuery ? "Siswa Tidak Ditemukan" : "Belum Ada Data Siswa"}
                </p>
                <p className="mt-1 text-sm text-gray-400">
                    {searchQuery ? "Tidak ada siswa yang cocok dengan pencarian." : "Belum ada siswa yang terdaftar di kelas Anda."}
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
            <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                    <thead>
                        <tr className="bg-gradient-to-r from-orange-600 to-orange-500">
                            {/* ✅ Width 60px untuk No. (identik kategori_tab) */}
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white" style={{ width: '60px' }}>No.</th>
                            <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-white">Nama Siswa</th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">NIS</th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">NISN</th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">Catatan Wali Kelas</th>
                            {showNaikTingkat && (
                                <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">Naik Tingkat</th>
                            )}
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {dataLoading ? (
                            // ✅ Loading: py-24 (identik kategori_tab)
                            <tr>
                                <td colSpan={totalCols} className="text-center py-24">
                                    <div className="flex flex-col items-center gap-2">
                                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-200 border-t-orange-500" />
                                        <p className="text-sm text-gray-500">Memuat data catatan...</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            currentSiswa.map((siswa, idx) => (
                                <tr key={siswa.id_siswa} className="transition-colors duration-150 hover:bg-orange-50/60">
                                    {/* ✅ py-3.5 (identik kategori_tab) */}
                                    <td className="px-4 py-3.5 text-center text-sm font-semibold tabular-nums text-gray-700">{idx + 1}</td>
                                    <td className="px-4 py-3.5">
                                        <p className="truncate font-semibold text-gray-900" title={siswa.nama}>{siswa.nama}</p>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold tabular-nums text-gray-700">{siswa.nis}</td>
                                    <td className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold tabular-nums text-gray-700">{siswa.nisn}</td>
                                    <td className="px-4 py-3.5 text-sm text-gray-700">
                                        {siswa.catatan_wali_kelas ? (
                                            <p className="line-clamp-3 leading-relaxed" title={siswa.catatan_wali_kelas}>
                                                {siswa.catatan_wali_kelas}
                                            </p>
                                        ) : (
                                            <span className="italic text-gray-400">Belum diisi</span>
                                        )}
                                    </td>
                                    {showNaikTingkat && (
                                        <td className="px-4 py-3.5 text-center">
                                            <NaikTingkatBadge value={siswa.naik_tingkat} />
                                        </td>
                                    )}
                                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                        <div className="flex justify-center">
                                            <button
                                                onClick={() => onEdit(siswa)}
                                                disabled={isReadOnly}
                                                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all duration-200 active:scale-95 ${
                                                    isReadOnly
                                                        ? "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-500"
                                                        : "border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100"
                                                }`}
                                            >
                                                {isReadOnly ? (
                                                    <>
                                                        <Lock size={13} /> Terkunci
                                                    </>
                                                ) : (
                                                    <>
                                                        <Pencil size={13} /> Edit
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};