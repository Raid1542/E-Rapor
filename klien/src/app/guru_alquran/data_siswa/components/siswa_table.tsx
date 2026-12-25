/**
 * Nama File: siswa_table.tsx
 * Fungsi: Tabel daftar siswa + detail modal untuk Guru Al-Qur'an.
 *         Update: 20 Des 2026 - Ganti label "Kelas Asal" jadi "Kelas".
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";

import { Eye, GraduationCap, UserRound, X, Calendar, MapPin, BookOpen } from "lucide-react";
import { SiswaItem, formatTanggal, GenderBadge } from "./ui";

interface SiswaTableProps {
    dataLoading: boolean;
    currentSiswa: SiswaItem[];
    searchQuery: string;
    onDetail: (siswa: SiswaItem) => void;
}

// ====== DETAIL MODAL ======
interface DetailModalProps {
    isOpen: boolean;
    closing: boolean;
    siswa: SiswaItem | null;
    onClose: () => void;
}

const DetailModal = ({ isOpen, closing, siswa, onClose }: DetailModalProps) => {
    if (!isOpen || !siswa) return null;

    return (
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${closing ? "opacity-0" : "opacity-100"}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div className={`relative w-full max-w-2xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-all duration-200 ${closing ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}>
                <div className="flex items-center justify-between bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20"><UserRound size={20} className="text-white" /></div>
                        <div><h2 className="text-base font-bold text-white">Detail Siswa</h2><p className="mt-0.5 text-xs text-white/80">{siswa.nama_lengkap}</p></div>
                    </div>
                    <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-white transition-colors hover:bg-white/30"><X size={16} /></button>
                </div>

                <div className="max-h-[calc(90vh-140px)] space-y-6 overflow-y-auto p-4 sm:p-6 anim-fade-up" style={{ animationDelay: "0.15s" }}>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                            <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500">NIS</p>
                            <p className="text-sm font-bold text-gray-900">{siswa.nis || "-"}</p>
                        </div>
                        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                            <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500">NISN</p>
                            <p className="text-sm font-bold text-gray-900">{siswa.nisn || "-"}</p>
                        </div>
                        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                            <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500">Jenis Kelamin</p>
                            <div className="mt-1"><GenderBadge jk={siswa.jenis_kelamin} /></div>
                        </div>
                        {/* ✅ FIX: Label "Kelas Asal" → "Kelas" */}
                        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                            <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500">Kelas</p>
                            <p className="text-sm font-bold text-gray-900">{siswa.kelas_asal || "-"}</p>
                        </div>
                    </div>

                    <div>
                        <div className="mb-4 flex items-center gap-2"><div className="h-5 w-1 rounded-full bg-orange-600" /><p className="text-sm font-bold text-gray-900">Data Pribadi</p></div>
                        <div className="space-y-3">
                            <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-5 py-4">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100"><MapPin className="h-5 w-5 text-orange-700" /></div>
                                <div><p className="text-xs text-gray-500">Tempat Lahir</p><p className="text-sm font-bold text-gray-900">{siswa.tempat_lahir || "-"}</p></div>
                            </div>
                            <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-5 py-4">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100"><Calendar className="h-5 w-5 text-orange-700" /></div>
                                <div><p className="text-xs text-gray-500">Tanggal Lahir</p><p className="text-sm font-bold text-gray-900">{formatTanggal(siswa.tanggal_lahir || "")}</p></div>
                            </div>
                            <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-5 py-4">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100"><BookOpen className="h-5 w-5 text-orange-700" /></div>
                                <div><p className="text-xs text-gray-500">Fase</p><p className="text-sm font-bold text-gray-900">{siswa.fase || "-"}</p></div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-4 py-4 sm:px-6">
                    <button onClick={onClose} className="rounded-xl border-2 border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition-all duration-200 hover:bg-gray-50 active:scale-95">Tutup</button>
                </div>
            </div>
        </div>
    );
};

// ====== SISWA TABLE ======
export const SiswaTable = ({ dataLoading, currentSiswa, searchQuery, onDetail }: SiswaTableProps) => {
    // ✅ Guard: kosong → dashed box IDENTIK dengan GK
    if (currentSiswa.length === 0 && !dataLoading) {
        return (
            <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 py-16 text-center anim-scale-in">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50">
                    <GraduationCap size={32} className="text-orange-300" />
                </div>
                <p className="text-lg font-bold text-gray-500">{searchQuery ? "Siswa Tidak Ditemukan" : "Belum Ada Data Siswa"}</p>
                <p className="mt-1 text-sm text-gray-400">{searchQuery ? "Tidak ada siswa yang cocok dengan pencarian." : "Pilih kelompok untuk melihat daftar siswa."}</p>
            </div>
        );
    }

    return (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
            <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                    <thead>
                        <tr className="bg-gradient-to-r from-orange-600 to-orange-500">
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white" style={{ width: '60px' }}>No.</th>
                            <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-white">Nama Siswa</th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">NIS</th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">NISN</th>
                            {/* ✅ FIX: Header "Kelas Asal" → "Kelas" */}
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">Kelas</th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">Jenis Kelamin</th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {dataLoading ? (
                            <tr>
                                <td colSpan={7} className="text-center py-24">
                                    <div className="flex flex-col items-center gap-2">
                                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-200 border-t-orange-500" />
                                        <p className="text-sm text-gray-500">Memuat data siswa...</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            currentSiswa.map((siswa, idx) => (
                                <tr key={siswa.id_siswa} className="transition-colors duration-150 hover:bg-orange-50/60">
                                    <td className="px-4 py-3.5 text-center text-sm font-semibold tabular-nums text-gray-700">{idx + 1}</td>
                                    <td className="px-4 py-3.5">
                                        <p className="truncate font-semibold text-gray-900" title={siswa.nama_lengkap}>{siswa.nama_lengkap}</p>
                                    </td>
                                    <td className="px-4 py-3.5 text-center text-xs font-semibold tabular-nums text-gray-700 whitespace-nowrap">{siswa.nis || "-"}</td>
                                    <td className="px-4 py-3.5 text-center text-xs font-semibold tabular-nums text-gray-700 whitespace-nowrap">{siswa.nisn || "-"}</td>
                                    <td className="px-4 py-3.5 text-center text-xs font-semibold text-gray-700">{siswa.kelas_asal || "-"}</td>
                                    <td className="px-4 py-3.5 text-center"><GenderBadge jk={siswa.jenis_kelamin} /></td>
                                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                        <button onClick={() => onDetail(siswa)} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition-all duration-200 hover:bg-emerald-100 active:scale-95">
                                            <Eye size={13} /> Detail
                                        </button>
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

export { DetailModal };