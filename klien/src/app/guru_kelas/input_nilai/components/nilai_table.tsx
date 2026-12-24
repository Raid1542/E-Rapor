/**
 * Nama File: nilai_table.tsx
 * Fungsi: Tabel nilai siswa dengan semua komponen (UH→PTS→PAS).
 *         STRUKTUR 100% IDENTIK dengan kategori_tab.tsx.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";

import { Eye, Pencil, Lock, Users } from "lucide-react";
import { SiswaNilai, KomponenPenilaian, JenisPenilaian, isKomponenAktif } from "./types";
import { NilaiBadge } from "./ui";

interface NilaiTableProps {
    dataLoading: boolean;
    currentSiswa: SiswaNilai[];
    komponenList: KomponenPenilaian[];
    jenisPenilaian: JenisPenilaian;
    isReadOnly: boolean;
    searchQuery: string;
    onDetail: (siswa: SiswaNilai) => void;
    onEdit: (siswa: SiswaNilai) => void;
}

export const NilaiTable = ({
    dataLoading, currentSiswa, komponenList, jenisPenilaian, isReadOnly, searchQuery,
    onDetail, onEdit,
}: NilaiTableProps) => {
    const komponenSorted = [...komponenList].sort((a, b) => {
        const isUH_a = /^UH[\s\-_]*\d+$/i.test(a.nama_komponen);
        const isUH_b = /^UH[\s\-_]*\d+$/i.test(b.nama_komponen);
        const isPTS_a = /^PTS$/i.test(a.nama_komponen);
        const isPTS_b = /^PTS$/i.test(b.nama_komponen);
        if (isUH_a && isUH_b) {
            const numA = parseInt(a.nama_komponen.match(/\d+/)?.[0] || "0");
            const numB = parseInt(b.nama_komponen.match(/\d+/)?.[0] || "0");
            return numA - numB;
        }
        if (isUH_a) return -1;
        if (isUH_b) return 1;
        if (isPTS_a && !isPTS_b) return -1;
        if (!isPTS_a && isPTS_b) return 1;
        return 0;
    });

    const totalCols = 4 + komponenSorted.length + 2;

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
                    {searchQuery ? "Tidak ada siswa yang cocok dengan pencarian." : "Pilih mata pelajaran untuk melihat daftar siswa."}
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
            <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full border-collapse text-sm" style={{ minWidth: '1000px' }}>
                    <thead>
                        <tr className="bg-gradient-to-r from-orange-600 to-orange-500">
                            {/* ✅ Width 60px untuk No. (identik kategori_tab) */}
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white" style={{ width: '60px' }}>No.</th>
                            <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-white">Nama Siswa</th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">NIS</th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">NISN</th>
                            {komponenSorted.map(k => {
                                const aktif = isKomponenAktif(k.nama_komponen, jenisPenilaian);
                                return (
                                    <th
                                        key={k.id_komponen}
                                        title={aktif ? `${k.nama_komponen} — bisa diisi` : `${k.nama_komponen} — read-only (periode ${jenisPenilaian})`}
                                        className={`whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider ${aktif ? "text-white" : "text-white/50"}`}
                                    >
                                        {k.nama_komponen}
                                    </th>
                                );
                            })}
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">Rapor {jenisPenilaian}</th>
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
                                        <p className="text-sm text-gray-500">Memuat data nilai...</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            currentSiswa.map((siswa, idx) => {
                                const isLocked = (jenisPenilaian === "PTS" && siswa.is_locked_pts) || (jenisPenilaian === "PAS" && siswa.is_locked_pas);
                                const canEdit = !isReadOnly && !isLocked;
                                const raporAktif = jenisPenilaian === "PAS" ? siswa.nilai_rapor_pas : siswa.nilai_rapor_pts;
                                return (
                                    <tr key={siswa.id} className="transition-colors duration-150 hover:bg-orange-50/60">
                                        {/* ✅ py-3.5 (identik kategori_tab) */}
                                        <td className="px-4 py-3.5 text-center text-sm font-semibold tabular-nums text-gray-700">{idx + 1}</td>
                                        <td className="px-4 py-3.5">
                                            <p className="truncate font-semibold text-gray-900" title={siswa.nama}>{siswa.nama}</p>
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold tabular-nums text-gray-700">{siswa.nis}</td>
                                        <td className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold tabular-nums text-gray-700">{siswa.nisn}</td>
                                        {komponenSorted.map(k => {
                                            const aktif = isKomponenAktif(k.nama_komponen, jenisPenilaian);
                                            const nilai = siswa.nilai[k.id_komponen];
                                            return (
                                                <td key={`${siswa.id}-${k.id_komponen}`} className={`px-4 py-3.5 text-center text-sm ${aktif ? "font-semibold text-gray-900" : "bg-gray-50 text-gray-400 italic"}`}>
                                                    {nilai !== null && nilai !== undefined ? nilai : "—"}
                                                </td>
                                            );
                                        })}
                                        <td className="px-4 py-3.5 text-center">
                                            <NilaiBadge nilai={raporAktif} />
                                        </td>
                                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                            <div className="flex justify-center gap-2">
                                                <button onClick={() => onDetail(siswa)} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition-all duration-200 hover:bg-emerald-100 active:scale-95">
                                                    <Eye size={13} /> Detail
                                                </button>
                                                <button onClick={() => onEdit(siswa)} disabled={!canEdit} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all duration-200 active:scale-95 ${canEdit ? "border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100" : "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-500"}`}>
                                                    {isReadOnly || isLocked ? (<><Lock size={13} /> Terkunci</>) : (<><Pencil size={13} /> Edit</>)}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};