/*
 * Nama File: nilai_table.tsx
 * Fungsi: Tabel nilai siswa dengan semua komponen (UH→PTS→PAS).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 11 Desember 2026
 */

"use client";

import { Eye, Pencil, Lock, AlertCircle, GraduationCap } from "lucide-react";
import { isKomponenAktif, SiswaNilai, KomponenPenilaian } from "./types";
import { NilaiBadge, sortKomponen } from "./ui";

interface NilaiTableProps {
    dataLoading: boolean;
    currentSiswa: SiswaNilai[];
    komponenList: KomponenPenilaian[];
    jenisPenilaianAktif: "PTS" | "PAS" | null;
    isReadOnly: boolean;
    konfigurasiBelumLengkap: boolean;
    searchQuery: string;
    onDetail: (siswa: SiswaNilai) => void;
    onEdit: (siswa: SiswaNilai) => void;
}

export const NilaiTable = ({
    dataLoading,
    currentSiswa,
    komponenList,
    jenisPenilaianAktif,
    isReadOnly,
    konfigurasiBelumLengkap,
    searchQuery,
    onDetail,
    onEdit,
}: NilaiTableProps) => {
    const komponenSorted = sortKomponen(komponenList);
    const totalCols = 4 + komponenSorted.length + 2;

    if (currentSiswa.length === 0 && !dataLoading) {
        return (
            <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-white py-16 text-center anim-scale-in" style={{ minHeight: '300px' }}>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50">
                    <GraduationCap size={32} className="text-orange-300" />
                </div>
                <p className="text-lg font-bold text-gray-500">
                    {searchQuery
                        ? "Siswa Tidak Ditemukan"
                        : "Belum Ada Data Siswa"}
                </p>
                <p className="mt-1 text-sm text-gray-400">
                    {searchQuery
                        ? "Tidak ada siswa yang cocok dengan pencarian."
                        : "Pilih mata pelajaran dan kelas untuk melihat daftar siswa."}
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
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">
                                No.
                            </th>
                            <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-white">
                                Nama Siswa
                            </th>
                            <th className="min-w-[100px] whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">
                                NIS
                            </th>
                            <th className="min-w-[100px] whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">
                                NISN
                            </th>
                            {komponenSorted.map((k) => {
                                const aktif = isKomponenAktif(
                                    k.nama_komponen,
                                    jenisPenilaianAktif,
                                );
                                return (
                                    <th
                                        key={k.id_komponen}
                                        className={`whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider ${aktif ? "text-white" : "bg-white/20 text-white/70"}`}
                                    >
                                        {k.nama_komponen}
                                        {!aktif && (
                                            <span className="ml-1 block text-[9px] font-normal normal-case">
                                                (read-only)
                                            </span>
                                        )}
                                    </th>
                                );
                            })}
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">
                                Rapor {jenisPenilaianAktif || "PTS"}
                            </th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">
                                Aksi
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {dataLoading ? (
                            <tr>
                                <td
                                    colSpan={totalCols}
                                    className="text-center py-24"
                                >
                                    <div className="flex flex-col items-center gap-2">
                                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-200 border-t-orange-500" />
                                        <p className="text-sm text-gray-500">
                                            Memuat data nilai...
                                        </p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            currentSiswa.map((siswa, idx) => {
                                const isLocked =
                                    (jenisPenilaianAktif === "PTS" &&
                                        siswa.is_locked_pts) ||
                                    (jenisPenilaianAktif === "PAS" &&
                                        siswa.is_locked_pas);
                                const canEdit =
                                    !isReadOnly &&
                                    !konfigurasiBelumLengkap &&
                                    !isLocked;
                                const raporAktif =
                                    jenisPenilaianAktif === "PAS"
                                        ? siswa.nilai_rapor_pas
                                        : siswa.nilai_rapor_pts;
                                return (
                                    <tr
                                        key={siswa.id}
                                        className="transition-colors duration-150 hover:bg-orange-50/60"
                                    >
                                        <td className="px-4 py-3 text-center text-sm font-semibold tabular-nums text-gray-700">
                                            {idx + 1}
                                        </td>
                                        <td className="px-4 py-3">
                                            <p
                                                className="truncate font-semibold text-gray-900"
                                                title={siswa.nama}
                                            >
                                                {siswa.nama}
                                            </p>
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3 text-center text-xs font-semibold tabular-nums text-gray-700">
                                            {siswa.nis}
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3 text-center text-xs font-semibold tabular-nums text-gray-700">
                                            {siswa.nisn}
                                        </td>
                                        {komponenSorted.map((k) => {
                                            const aktif = isKomponenAktif(
                                                k.nama_komponen,
                                                jenisPenilaianAktif,
                                            );
                                            const nilai =
                                                siswa.nilai[k.id_komponen];
                                            return (
                                                <td
                                                    key={`${siswa.id}-${k.id_komponen}`}
                                                    className={`px-4 py-3 text-center text-sm ${aktif ? "font-semibold text-gray-900" : "bg-gray-50 text-gray-400 italic"}`}
                                                >
                                                    {nilai !== null &&
                                                    nilai !== undefined
                                                        ? nilai
                                                        : "—"}
                                                </td>
                                            );
                                        })}
                                        <td className="px-4 py-3 text-center">
                                            <NilaiBadge nilai={raporAktif} />
                                        </td>
                                        <td className="px-4 py-3 text-center whitespace-nowrap">
                                            <div className="flex justify-center gap-2">
                                                <button
                                                    onClick={() =>
                                                        onDetail(siswa)
                                                    }
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition-all duration-200 hover:bg-emerald-100 active:scale-95"
                                                >
                                                    <Eye size={13} /> Detail
                                                </button>
                                                <button
                                                    onClick={() =>
                                                        onEdit(siswa)
                                                    }
                                                    disabled={!canEdit}
                                                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all duration-200 active:scale-95 ${canEdit ? "border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100" : "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-500"}`}
                                                >
                                                    {konfigurasiBelumLengkap ? (
                                                        <>
                                                            <AlertCircle
                                                                size={13}
                                                            />{" "}
                                                            Belum Diatur
                                                        </>
                                                    ) : isReadOnly ||
                                                      isLocked ? (
                                                        <>
                                                            <Lock size={13} />{" "}
                                                            Terkunci
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Pencil size={13} />{" "}
                                                            Edit
                                                        </>
                                                    )}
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