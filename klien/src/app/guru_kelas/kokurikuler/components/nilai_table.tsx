/**
 * Nama File: nilai_table.tsx
 * Fungsi: Tabel nilai kokurikuler dengan inline edit.
 *         STRUKTUR 100% IDENTIK dengan kategori_tab.tsx (template baku).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";
import { Pencil, Lock, Users, Check, X } from "lucide-react";
import { SiswaKokurikuler, JenisPenilaian, DAFTAR_ASPEK, ASPEK_ID } from "./types";
import { NilaiBadge } from "./ui";

interface NilaiTableProps {
    dataLoading: boolean;
    currentSiswa: SiswaKokurikuler[];
    jenisPenilaian: JenisPenilaian;
    isReadOnly: boolean;
    searchQuery: string;
    editingRows: Set<number>;
    editedData: Record<number, Record<number, number | null>>;
    savingRows: Set<number>;
    onEdit: (siswaId: number) => void;
    onCancelEdit: (siswaId: number) => void;
    onInputChange: (siswaId: number, aspekId: number, value: string) => void;
    onSave: (siswaId: number) => void;
}

const inputCls =
    "w-16 border rounded-xl px-2 py-1.5 text-center text-sm font-semibold text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200";

export const NilaiTable = ({
    dataLoading, currentSiswa, jenisPenilaian, isReadOnly, searchQuery,
    editingRows, editedData, savingRows,
    onEdit, onCancelEdit, onInputChange, onSave,
}: NilaiTableProps) => {
    const aspekUntukTabel = jenisPenilaian === "PTS" 
        ? DAFTAR_ASPEK.filter(a => a.id === ASPEK_ID.MUTABAAH)
        : [...DAFTAR_ASPEK];
    
    const totalCols = 5 + aspekUntukTabel.length + 1;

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
                    {searchQuery ? "Tidak ada siswa yang cocok dengan pencarian." : "Belum ada siswa di kelas ini."}
                </p>
            </div>
        );
    }

    const handleNumeric = (e: React.ChangeEvent<HTMLInputElement>, siswaId: number, aspekId: number) => {
        const val = e.target.value;
        if (val === "") { onInputChange(siswaId, aspekId, ""); return; }
        if (!/^\d+$/.test(val)) return;
        const num = parseInt(val, 10);
        if (num > 100) return;
        onInputChange(siswaId, aspekId, String(num));
    };

    const renderCell = (siswa: SiswaKokurikuler, aspekId: number) => {
        const isEditing = editingRows.has(siswa.id);
        const isSaving = savingRows.has(siswa.id);
        const nilaiData = siswa.nilai[aspekId];
        
        if (isEditing) {
            const editedValue = editedData[siswa.id]?.[aspekId];
            return (
                <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={3}
                    value={editedValue ?? ""}
                    onChange={(e) => handleNumeric(e, siswa.id, aspekId)}
                    className={inputCls}
                    disabled={isSaving}
                    placeholder="0"
                />
            );
        }
        return <NilaiBadge nilai={nilaiData?.nilai} />;
    };

    return (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
            <div className="overflow-x-auto scrollbar-thin">
                {/* ✅ HAPUS colgroup — pakai auto layout seperti template baku */}
                <table className="w-full border-collapse text-sm" style={{ minWidth: '820px' }}>
                    <thead>
                        <tr className="bg-gradient-to-r from-orange-600 to-orange-500">
                            {/* ✅ Width 60px untuk No. (identik kategori_tab) */}
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white" style={{ width: '60px' }}>No.</th>
                            <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-white">Nama Siswa</th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">NIS</th>
                            <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">NISN</th>
                            {aspekUntukTabel.map(aspek => (
                                <th key={aspek.id} className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">
                                    {aspek.nama}
                                </th>
                            ))}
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
                                        <p className="text-sm text-gray-500">Memuat data kokurikuler...</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            currentSiswa.map((siswa, idx) => {
                                const isEditing = editingRows.has(siswa.id);
                                const isSaving = savingRows.has(siswa.id);
                                const canEdit = !isReadOnly;
                                return (
                                    <tr key={siswa.id} className="transition-colors duration-150 hover:bg-orange-50/60">
                                        {/* ✅ py-3.5 (identik kategori_tab) */}
                                        <td className="px-4 py-3.5 text-center text-sm font-semibold tabular-nums text-gray-700">{idx + 1}</td>
                                        <td className="px-4 py-3.5">
                                            <p className="truncate font-semibold text-gray-900" title={siswa.nama}>{siswa.nama}</p>
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold tabular-nums text-gray-700">{siswa.nis}</td>
                                        <td className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold tabular-nums text-gray-700">{siswa.nisn}</td>
                                        {aspekUntukTabel.map(aspek => (
                                            <td key={aspek.id} className="px-4 py-3.5 text-center">
                                                {renderCell(siswa, aspek.id)}
                                            </td>
                                        ))}
                                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                            <div className="flex justify-center gap-2">
                                                {isEditing ? (
                                                    <>
                                                        <button
                                                            onClick={() => onSave(siswa.id)}
                                                            disabled={isSaving}
                                                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition-all duration-200 hover:bg-emerald-100 active:scale-95 disabled:opacity-50"
                                                        >
                                                            {isSaving ? (
                                                                <div className="h-3 w-3 animate-spin rounded-full border-2 border-current/30 border-t-current" />
                                                            ) : (<Check size={13} />)}
                                                            Simpan
                                                        </button>
                                                        <button
                                                            onClick={() => onCancelEdit(siswa.id)}
                                                            disabled={isSaving}
                                                            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-600 transition-all duration-200 hover:bg-gray-50 active:scale-95 disabled:opacity-50"
                                                        >
                                                            <X size={13} /> Batal
                                                        </button>
                                                    </>
                                                ) : (
                                                    <button
                                                        onClick={() => onEdit(siswa.id)}
                                                        disabled={!canEdit}
                                                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all duration-200 active:scale-95 ${
                                                            canEdit ? "border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100" : "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-500"
                                                        }`}
                                                    >
                                                        {isReadOnly ? (<><Lock size={13} /> Terkunci</>) : (<><Pencil size={13} /> Edit</>)}
                                                    </button>
                                                )}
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