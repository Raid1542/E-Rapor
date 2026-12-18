/**
 * Nama File: kokurikuler_tab.tsx
 * Fungsi: Tab Kategori Kokurikuler — tabel grade per aspek.
 *         Saat PTS aktif: HANYA Mutabaah Yaumiyah yang muncul.
 *         Saat PAS aktif: Semua aspek muncul.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 */

"use client";

import { Award, Pencil, AlertTriangle, Lock, Info } from "lucide-react";
import { KategoriKokurikulerItem, AspekItem, CoverageAspekInfo } from "./types";

interface KokurikulerTabProps {
    selectedAspek: number | null;
    aspekList: AspekItem[];
    setSelectedAspek: (id: number | null) => void;
    isReadOnly: boolean;
    kategoriList: KategoriKokurikulerItem[];
    kategoriLoading: boolean;
    coverageInfo: CoverageAspekInfo | null;
    onEditAll: () => void;
    isPTSActive: boolean; // ← PROP BARU
}

export const KokurikulerTab = ({
    selectedAspek,
    aspekList,
    setSelectedAspek,
    isReadOnly,
    kategoriList,
    kategoriLoading,
    coverageInfo,
    onEditAll,
    isPTSActive, // ← PROP BARU
}: KokurikulerTabProps) => {
    // ✅ FILTER: Saat PTS aktif, hanya tampilkan Mutabaah Yaumiyah
    const filteredAspekList = isPTSActive
        ? aspekList.filter(a => a.kode === "MUTABAAH_YAUMIYAH")
        : aspekList;

    const selectedAspekName = aspekList.find(a => a.id_aspek_kokurikuler === selectedAspek)?.nama || "";

    // Filter coverage info hanya untuk aspek yang relevan
    const filteredCoverage = isPTSActive
        ? {
              covered: coverageInfo?.covered ?? true,
              gaps: (coverageInfo?.gaps || []).filter(g => g.aspek === "Mutabaah Yaumiyah" || g.aspek === "Mutaba'ah Yaumiyah"),
          }
        : coverageInfo;

    return (
        <div>
            {/* ✅ INFO BANNER saat PTS aktif */}
            {isPTSActive && (
                <div className="mb-5 flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 anim-fade-in">
                    <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100">
                        <Lock className="h-4 w-4 text-orange-700" />
                    </div>
                    <div className="flex-1">
                        <p className="mb-1 text-sm font-bold text-orange-800">
                            Periode PTS Aktif — Hanya Mutaba'ah Yaumiyah
                        </p>
                        <p className="text-xs text-gray-600">
                            Aspek lain (BPI, Proyek, Literasi) akan terbuka saat periode PAS aktif.
                        </p>
                    </div>
                </div>
            )}

            {/* ✅ DROPDOWN Aspek — hanya muncul jika ada lebih dari 1 aspek */}
            {filteredAspekList.length > 1 && (
                <div className="mb-5">
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">
                        Aspek Kokurikuler
                    </label>
                    <select
                        value={selectedAspek ?? ""}
                        onChange={(e) => setSelectedAspek(e.target.value ? Number(e.target.value) : null)}
                        className="w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300"
                    >
                        <option value="">-- Pilih Aspek --</option>
                        {filteredAspekList.map((a) => (
                            <option key={a.id_aspek_kokurikuler} value={a.id_aspek_kokurikuler}>
                                {a.nama}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {/* ✅ Saat PTS aktif, tampilkan judul aspek yang terpilih */}
            {isPTSActive && filteredAspekList.length === 1 && (
                <div className="mb-5">
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">
                        Aspek Kokurikuler
                    </label>
                    <div className="w-full rounded-xl border border-orange-300 bg-orange-50 px-3.5 py-2.5 text-sm font-bold text-orange-800">
                        {filteredAspekList[0]?.nama}
                    </div>
                </div>
            )}

            {selectedAspek === null ? (
                <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 py-16 text-center anim-scale-in">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50">
                        <Award size={32} className="text-orange-300" />
                    </div>
                    <p className="text-lg font-bold text-gray-500">Pilih Aspek Kokurikuler</p>
                    <p className="mt-1 text-sm text-gray-400">Pilih aspek untuk melihat dan mengatur grade.</p>
                </div>
            ) : (
                <>
                    {/* ✅ Coverage warning hanya untuk aspek yang relevan */}
                    {filteredCoverage && !filteredCoverage.covered && filteredCoverage.gaps && filteredCoverage.gaps.length > 0 && (
                        <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 anim-fade-in">
                            <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
                            <div className="flex-1">
                                <p className="mb-2 text-sm font-bold text-amber-800">Range Nilai Belum Lengkap</p>
                                <ul className="ml-4 space-y-1 text-xs text-amber-700">
                                    {filteredCoverage.gaps.map((g, i) => (
                                        <li key={i}>
                                            • {g.aspek}: <strong className="rounded bg-amber-200/60 px-1.5 py-0.5">{g.gap}</strong>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    )}

                    <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-4">
                        <div className="flex items-center gap-2">
                            <Award size={14} className="text-gray-400" />
                            <p className="text-xs text-gray-600">
                                Menampilkan <strong className="text-gray-900">{kategoriList.length}</strong> grade untuk{" "}
                                <strong className="text-gray-900">{selectedAspekName}</strong>
                            </p>
                        </div>
                        <button
                            onClick={onEditAll}
                            disabled={isReadOnly}
                            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                                isReadOnly ? "cursor-not-allowed bg-gray-100 text-gray-500" : "bg-orange-600 text-white hover:bg-orange-700"
                            }`}
                        >
                            {isReadOnly ? (
                                <>
                                    <Pencil size={16} /> Terkunci
                                </>
                            ) : (
                                <>
                                    <Pencil size={16} /> Edit Semua
                                </>
                            )}
                        </button>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-sm">
                                <thead>
                                    <tr className="bg-gradient-to-r from-orange-600 to-orange-500">
                                        <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white" style={{ width: "60px" }}>
                                            No.
                                        </th>
                                        <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white" style={{ width: "80px" }}>
                                            Grade
                                        </th>
                                        <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white" style={{ width: "140px" }}>
                                            Range Nilai
                                        </th>
                                        <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wider text-white">
                                            Deskripsi
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {kategoriLoading ? (
                                        <tr>
                                            <td colSpan={4} className="text-center py-24">
                                                <div className="flex flex-col items-center gap-2">
                                                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-200 border-t-orange-500" />
                                                    <p className="text-sm text-gray-500">Memuat grade...</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : kategoriList.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="text-center py-24">
                                                <div className="flex flex-col items-center gap-3">
                                                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50">
                                                        <Award size={32} className="text-orange-300" />
                                                    </div>
                                                    <p className="text-lg font-bold text-gray-500">Belum Ada Grade</p>
                                                    <p className="text-sm text-gray-400">Klik "Edit Semua" untuk membuat grade.</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        kategoriList
                                            .slice()
                                            .sort((a, b) => b.max_nilai - a.max_nilai)
                                            .map((k, index) => (
                                                <tr
                                                    key={k.id}
                                                    className="transition-colors duration-150 hover:bg-orange-50/60 row-in"
                                                    style={{ animationDelay: `${Math.min(index, 8) * 0.04}s` }}
                                                >
                                                    <td className="px-4 py-3.5 text-center text-sm font-semibold tabular-nums text-gray-700">
                                                        {index + 1}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-center">
                                                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100 text-sm font-bold text-orange-800">
                                                            {k.grade}
                                                        </span>
                                                    </td>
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
                </>
            )}
        </div>
    );
};