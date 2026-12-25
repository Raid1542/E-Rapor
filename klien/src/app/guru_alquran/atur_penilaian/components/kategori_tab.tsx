/**
 * Nama File: kategori_tab.tsx
 * Fungsi: Tab Kategori untuk Guru Al-Qur'an.
 *         Adaptasi dari GBS: "Kelompok" bukan "Kelas", tambah info jenis penilaian.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";

import { BookOpen, Pencil, AlertTriangle } from "lucide-react";
import { KategoriItem, CoverageInfo, JenisPenilaian } from "./types";

interface KategoriTabProps {
    selectedMapel: number | null;
    selectedKelompok: number | null;
    jenisPenilaian: JenisPenilaian | null;
    isReadOnly: boolean;
    kategoriList: KategoriItem[];
    kategoriLoading: boolean;
    coverageInfo: CoverageInfo | null;
    onEditAll: () => void;
}

export const KategoriTab = ({ selectedMapel, selectedKelompok, jenisPenilaian, isReadOnly, kategoriList, kategoriLoading, coverageInfo, onEditAll }: KategoriTabProps) => {
    if (selectedMapel === null || selectedKelompok === null) {
        return (
            <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 py-16 text-center anim-scale-in">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50">
                    <BookOpen size={32} className="text-orange-300" />
                </div>
                <p className="text-lg font-bold text-gray-500">Pilih Mata Pelajaran & Kelompok</p>
                <p className="mt-1 text-sm text-gray-400">Pilih mapel dan kelompok untuk melihat kategori.</p>
            </div>
        );
    }

    return (
        <div>
            {jenisPenilaian && (
                <div className="mb-4 flex items-center gap-2 rounded-lg bg-orange-50 px-3 py-2 border border-orange-200">
                    <span className="text-xs font-bold text-orange-800">Jenis Penilaian:</span>
                    <span className="text-xs font-bold text-orange-900">{jenisPenilaian}</span>
                </div>
            )}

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
                    <p className="text-xs text-gray-600">Menampilkan <strong className="text-gray-900">{kategoriList.length}</strong> kategori {jenisPenilaian}</p>
                </div>
                <button onClick={onEditAll} disabled={isReadOnly} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${isReadOnly ? "cursor-not-allowed bg-gray-100 text-gray-500" : "bg-orange-600 text-white hover:bg-orange-700"}`}>
                    {isReadOnly ? (<><Pencil size={16} /> Terkunci</>) : (<><Pencil size={16} /> Edit Semua</>)}
                </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                        <thead>
                            <tr className="bg-gradient-to-r from-orange-600 to-orange-500">
                                <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white" style={{ width: '60px' }}>No.</th>
                                <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white" style={{ width: '140px' }}>Range Nilai</th>
                                <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">Deskripsi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {kategoriLoading ? (
                                <tr>
                                    <td colSpan={3} className="text-center py-24">
                                        <div className="flex flex-col items-center gap-2">
                                            <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-200 border-t-orange-500" />
                                            <p className="text-sm text-gray-500">Memuat kategori...</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : kategoriList.length === 0 ? (
                                <tr>
                                    <td colSpan={3} className="text-center py-24">
                                        <div className="flex flex-col items-center gap-3">
                                            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50">
                                                <BookOpen size={32} className="text-orange-300" />
                                            </div>
                                            <p className="text-lg font-bold text-gray-500">Belum Ada Kategori {jenisPenilaian}</p>
                                            <p className="text-sm text-gray-400">Klik "Edit Semua" untuk membuat kategori.</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                kategoriList.slice().sort((a, b) => b.max_nilai - a.max_nilai).map((k, index) => (
                                    <tr key={k.id_kategori} className="transition-colors duration-150 hover:bg-orange-50/60">
                                        <td className="px-4 py-3.5 text-center text-sm font-semibold tabular-nums text-gray-700">{index + 1}</td>
                                        <td className="px-4 py-3.5 text-center">
                                            <span className="inline-block whitespace-nowrap rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                                                {Math.round(k.min_nilai)} – {Math.round(k.max_nilai)}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3.5 text-sm text-gray-700 break-words">{k.deskripsi}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};