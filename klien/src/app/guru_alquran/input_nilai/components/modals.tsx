/*
 * Nama File: modals.tsx
 * Fungsi: DetailModal, EditModal, ImportModal.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import {
    X,
    BookOpen,
    Pencil,
    Lock,
    AlertCircle,
    Info,
    Upload,
    Download,
    CheckCircle2,
    Save,
} from "lucide-react";
import {
    roundNilai,
    isKomponenAktif,
    SiswaNilai,
    KomponenPenilaian,
    KelompokItem,
    MapelItem,
} from "./types";
import { sortKomponen } from "./ui";

// ====== DETAIL MODAL ======
interface DetailModalProps {
    isOpen: boolean;
    closing: boolean;
    siswa: SiswaNilai | null;
    kelompokList: KelompokItem[];
    selectedKelompok: number | null;
    komponenList: KomponenPenilaian[];
    statusPTS: string;
    statusPAS: string;
    isReadOnly: boolean;
    konfigurasiBelumLengkap: boolean;
    onClose: () => void;
    onEdit: (siswa: SiswaNilai) => void;
}

export const DetailModal = ({
    isOpen,
    closing,
    siswa,
    kelompokList,
    selectedKelompok,
    komponenList,
    statusPTS,
    statusPAS,
    isReadOnly,
    konfigurasiBelumLengkap,
    onClose,
    onEdit,
}: DetailModalProps) => {
    if (!isOpen || !siswa) return null;
    const namaKelompok =
        kelompokList.find((k) => k.id_kelompok === selectedKelompok)
            ?.nama_kelompok || "-";
    const komponenSorted = sortKomponen(komponenList);

    return (
        <div
            className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${closing ? "opacity-0" : "opacity-100"}`}
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div
                className={`relative w-full max-w-4xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-all duration-200 ${closing ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}
            >
                <div className="flex items-center justify-between bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/20">
                            <BookOpen size={20} className="text-white" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-white">
                                Detail Nilai Siswa
                            </h2>
                            <p className="mt-0.5 truncate text-xs text-white/80">
                                {siswa.nama}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/20 text-white transition-colors hover:bg-white/30"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div
                    className="max-h-[calc(90vh-140px)] space-y-6 overflow-y-auto p-4 sm:p-6 anim-fade-up"
                    style={{ animationDelay: "0.15s" }}
                >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        {[
                            { l: "NIS", v: siswa.nis },
                            { l: "NISN", v: siswa.nisn },
                            { l: "Kelompok", v: namaKelompok },
                        ].map((c) => (
                            <div
                                key={c.l}
                                className="min-w-0 rounded-xl border border-gray-200 bg-gray-50 p-3"
                            >
                                <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                                    {c.l}
                                </p>
                                <p
                                    className="truncate text-sm font-bold text-gray-900"
                                    title={String(c.v)}
                                >
                                    {c.v}
                                </p>
                            </div>
                        ))}
                    </div>

                    <div>
                        <div className="mb-4 flex items-center gap-2">
                            <div className="h-5 w-1 rounded-full bg-orange-600" />
                            <p className="text-sm font-bold text-gray-900">
                                Rapor Penilaian
                            </p>
                        </div>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            {[
                                {
                                    label: "PTS",
                                    nilai: siswa.nilai_rapor_pts,
                                    deskripsi: siswa.deskripsi_pts,
                                    status: statusPTS,
                                },
                                {
                                    label: "PAS",
                                    nilai: siswa.nilai_rapor_pas,
                                    deskripsi: siswa.deskripsi_pas,
                                    status: statusPAS,
                                },
                            ].map((r) => (
                                <div
                                    key={r.label}
                                    className={`min-w-0 rounded-xl border-2 p-5 transition-all ${r.nilai && r.nilai > 0 ? "border-orange-200 bg-orange-50" : "border-gray-200 bg-gray-50"}`}
                                >
                                    <div className="mb-4 flex items-center gap-3">
                                        <div
                                            className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl ${r.nilai && r.nilai > 0 ? "bg-orange-200" : "bg-gray-200"}`}
                                        >
                                            <span
                                                className={`text-sm font-bold ${r.nilai && r.nilai > 0 ? "text-orange-800" : "text-gray-500"}`}
                                            >
                                                {r.label}
                                            </span>
                                        </div>
                                        <div className="min-w-0">
                                            <p
                                                className={`text-sm font-bold ${r.nilai && r.nilai > 0 ? "text-gray-900" : "text-gray-500"}`}
                                            >
                                                Rapor {r.label}
                                            </p>
                                            <p className="text-xs text-gray-500">
                                                {r.status === "aktif"
                                                    ? "Aktif"
                                                    : r.status === "selesai"
                                                      ? "Selesai"
                                                      : "Menunggu"}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="py-3 text-center">
                                        <div
                                            className={`text-3xl font-bold ${r.nilai && r.nilai > 0 ? "text-orange-700" : "text-gray-300"}`}
                                        >
                                            {roundNilai(r.nilai) ?? "—"}
                                        </div>
                                    </div>
                                    <div
                                        className={`border-t pt-4 ${r.nilai && r.nilai > 0 ? "border-orange-200" : "border-gray-200"}`}
                                    >
                                        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-gray-500">
                                            Deskripsi
                                        </p>
                                        <p className="break-words text-sm font-medium leading-relaxed text-gray-800">
                                            {r.deskripsi || (
                                                <span className="italic text-gray-400">
                                                    Belum ada deskripsi
                                                </span>
                                            )}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div>
                        <div className="mb-4 flex items-center gap-2">
                            <div className="h-5 w-1 rounded-full bg-orange-600" />
                            <p className="text-sm font-bold text-gray-900">
                                Komponen Penilaian
                            </p>
                        </div>
                        <div className="space-y-3">
                            {komponenSorted.map((k) => {
                                const nilai = siswa.nilai[k.id_komponen];
                                const hasValue =
                                    nilai !== null && nilai !== undefined;
                                const isPTS = /^PTS$/i.test(k.nama_komponen);
                                const isPAS = /^PAS$/i.test(k.nama_komponen);
                                return (
                                    <div
                                        key={k.id_komponen}
                                        className={`flex items-center justify-between rounded-xl border px-5 py-4 transition-all ${hasValue ? "border-orange-200 bg-orange-50" : "border-gray-200 bg-gray-50"}`}
                                    >
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div
                                                className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg ${hasValue ? "bg-orange-200" : "bg-gray-200"}`}
                                            >
                                                <span
                                                    className={`text-xs font-bold ${hasValue ? "text-orange-800" : "text-gray-500"}`}
                                                >
                                                    {isPTS
                                                        ? "PTS"
                                                        : isPAS
                                                          ? "PAS"
                                                          : "UH"}
                                                </span>
                                            </div>
                                            <div className="min-w-0">
                                                <p
                                                    className={`break-words text-sm font-semibold ${hasValue ? "text-gray-900" : "text-gray-500"}`}
                                                >
                                                    {k.nama_komponen}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {isPTS
                                                        ? "Penilaian Tengah Semester"
                                                        : isPAS
                                                          ? "Penilaian Akhir Semester"
                                                          : "Ulangan Harian"}
                                                </p>
                                            </div>
                                        </div>
                                        <p
                                            className={`ml-3 flex-shrink-0 text-xl font-bold ${hasValue ? "text-orange-700" : "text-gray-400"}`}
                                        >
                                            {hasValue ? roundNilai(nilai) : "—"}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-gray-100 bg-gray-50 px-4 py-4 sm:px-6">
                    <button
                        onClick={onClose}
                        className="rounded-xl border-2 border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition-all duration-200 hover:bg-gray-50 active:scale-95"
                    >
                        Tutup
                    </button>
                    {!isReadOnly && !konfigurasiBelumLengkap && (
                        <button
                            onClick={() => {
                                onEdit(siswa);
                                onClose();
                            }}
                            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95"
                        >
                            <Pencil size={14} /> Edit Nilai
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

// ====== EDIT MODAL ======
interface EditModalProps {
    isOpen: boolean;
    closing: boolean;
    siswa: SiswaNilai | null;
    komponenList: KomponenPenilaian[];
    jenisPenilaianAktif: "PTS" | "PAS" | null;
    editingNilai: Record<number, number | null>;
    editingErrors: Record<number, string>;
    saving: boolean;
    onClose: () => void;
    onNilaiChange: (id: number, v: string) => void;
    onNilaiBlur: (id: number) => void;
    onConfirmSave: () => void;
}

export const EditModal = ({
    isOpen,
    closing,
    siswa,
    komponenList,
    jenisPenilaianAktif,
    editingNilai,
    editingErrors,
    saving,
    onClose,
    onNilaiChange,
    onNilaiBlur,
    onConfirmSave,
}: EditModalProps) => {
    if (!isOpen || !siswa) return null;
    const komponenSorted = sortKomponen(komponenList);

    return (
        <div
            className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${closing ? "opacity-0" : "opacity-100"}`}
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div
                className={`relative w-full max-w-2xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-all duration-200 ${closing ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}
            >
                <div className="flex items-center justify-between bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/20">
                            <Pencil size={20} className="text-white" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-white">
                                Edit Nilai Siswa
                            </h2>
                            <p className="mt-0.5 truncate text-xs text-white/80">
                                {siswa.nama}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/20 text-white transition-colors hover:bg-white/30"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div
                    className="max-h-[calc(90vh-140px)] space-y-5 overflow-y-auto p-4 sm:p-6 anim-fade-up"
                    style={{ animationDelay: "0.15s" }}
                >
                    {jenisPenilaianAktif && (
                        <div className="flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3">
                            <AlertCircle
                                size={18}
                                className="flex-shrink-0 text-orange-700"
                            />
                            <p className="text-sm text-orange-800">
                                <strong>
                                    Periode {jenisPenilaianAktif} Aktif
                                </strong>{" "}
                                —{" "}
                                {jenisPenilaianAktif === "PTS"
                                    ? "Hanya nilai PTS yang dapat diubah."
                                    : "Hanya UH & PAS yang dapat diubah."}
                            </p>
                        </div>
                    )}
                    <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
                        <Info
                            size={18}
                            className="mt-0.5 flex-shrink-0 text-blue-700"
                        />
                        <p className="text-xs text-blue-800">
                            <strong>Validasi:</strong> bilangan bulat{" "}
                            <strong>0-100</strong>. <br />
                            💡 Kosongkan kolom untuk menghapus nilai.
                        </p>
                    </div>

                    <div>
                        <div className="mb-4 flex items-center gap-2">
                            <div className="h-5 w-1 rounded-full bg-orange-600" />
                            <p className="text-sm font-bold text-gray-900">
                                Komponen Penilaian
                            </p>
                        </div>
                        <div className="space-y-3">
                            {komponenSorted.map((komponen) => {
                                const isPTS = /^PTS$/i.test(
                                    komponen.nama_komponen,
                                );
                                const isPAS = /^PAS$/i.test(
                                    komponen.nama_komponen,
                                );
                                const aktif = isKomponenAktif(
                                    komponen.nama_komponen,
                                    jenisPenilaianAktif,
                                );
                                const nilai =
                                    editingNilai[komponen.id_komponen];
                                const error =
                                    editingErrors[komponen.id_komponen];
                                return (
                                    <div
                                        key={komponen.id_komponen}
                                        className={`rounded-xl border-2 p-5 transition-all ${!aktif ? "border-gray-200 bg-gray-50 opacity-70" : error ? "border-red-400 bg-red-50" : "border-orange-200"}`}
                                    >
                                        <div className="mb-4 flex items-center justify-between">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div
                                                    className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl ${aktif ? "bg-orange-200" : "bg-gray-200"}`}
                                                >
                                                    <span
                                                        className={`text-sm font-bold ${aktif ? "text-orange-800" : "text-gray-500"}`}
                                                    >
                                                        {isPTS
                                                            ? "PTS"
                                                            : isPAS
                                                              ? "PAS"
                                                              : "UH"}
                                                    </span>
                                                </div>
                                                <div className="min-w-0">
                                                    <p
                                                        className={`break-words text-sm font-bold ${aktif ? "text-gray-900" : "text-gray-500"}`}
                                                    >
                                                        {komponen.nama_komponen}
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        {isPTS
                                                            ? "Penilaian Tengah Semester"
                                                            : isPAS
                                                              ? "Penilaian Akhir Semester"
                                                              : "Ulangan Harian"}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="ml-3 flex flex-shrink-0 items-center gap-1.5">
                                                {aktif ? (
                                                    <>
                                                        <CheckCircle2
                                                            size={14}
                                                            className="text-green-600"
                                                        />
                                                        <span className="text-xs font-semibold text-green-700">
                                                            Aktif
                                                        </span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Lock
                                                            size={14}
                                                            className="text-gray-400"
                                                        />
                                                        <span className="text-xs font-semibold text-gray-500">
                                                            Read-Only
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            pattern="[0-9]*"
                                            value={nilai ?? ""}
                                            onChange={(e) =>
                                                aktif &&
                                                onNilaiChange(
                                                    komponen.id_komponen,
                                                    e.target.value,
                                                )
                                            }
                                            onBlur={() =>
                                                aktif &&
                                                onNilaiBlur(
                                                    komponen.id_komponen,
                                                )
                                            }
                                            disabled={!aktif}
                                            placeholder="0"
                                            maxLength={3}
                                            className={`h-16 w-full rounded-xl border-2 px-4 text-center text-3xl font-bold outline-none transition-all duration-200 ${!aktif ? "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400" : error ? "border-red-400 bg-red-50 text-gray-800 focus:border-red-400 focus:ring-2 focus:ring-red-200" : "border-orange-200 bg-white text-orange-700 focus:border-orange-400 focus:ring-2 focus:ring-orange-200"}`}
                                        />
                                        {error && aktif && (
                                            <p className="mt-2 text-center text-xs font-semibold text-red-600">
                                                {error}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-4 py-4 sm:px-6">
                    <button
                        onClick={onConfirmSave}
                        disabled={saving}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50"
                    >
                        {saving ? (
                            <>
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                Menyimpan...
                            </>
                        ) : (
                            <>
                                <Save size={16} />
                                Simpan Nilai
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

// ====== IMPORT MODAL ======
interface ImportModalProps {
    isOpen: boolean;
    closing: boolean;
    selectedKelompok: number | null;
    selectedMapel: number | null;
    kelompokList: KelompokItem[];
    mapelList: MapelItem[];
    jenisPenilaianAktif: "PTS" | "PAS" | null;
    importFile: File | null;
    importing: boolean;
    downloadingTemplate: boolean;
    onClose: () => void;
    onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onDownloadTemplate: () => void;
    onImport: () => void;
    fileInputRef: React.RefObject<HTMLInputElement | null>;
}

export const ImportModal = ({
    isOpen,
    closing,
    selectedKelompok,
    selectedMapel,
    kelompokList,
    mapelList,
    jenisPenilaianAktif,
    importFile,
    importing,
    downloadingTemplate,
    onClose,
    onFileChange,
    onDownloadTemplate,
    onImport,
    fileInputRef,
}: ImportModalProps) => {
    if (!isOpen) return null;
    const namaMapel =
        mapelList.find((m) => m.id_mata_pelajaran === selectedMapel)
            ?.nama_mapel || "-";
    const namaKelompok =
        kelompokList.find((k) => k.id_kelompok === selectedKelompok)
            ?.nama_kelompok || "-";

    return (
        <div
            className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${closing ? "opacity-0" : "opacity-100"}`}
            onClick={(e) => {
                if (e.target === e.currentTarget && !importing) onClose();
            }}
        >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div
                className={`relative w-full max-w-lg overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-all duration-200 ${closing ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}
            >
                <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-sm">
                            <Upload size={24} className="text-white" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-lg font-bold text-gray-900">
                                Import Nilai dari Excel
                            </h3>
                            <p className="truncate text-xs text-gray-500">
                                {namaMapel} • Kelompok {namaKelompok}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={() => {
                            if (!importing) onClose();
                        }}
                        disabled={importing}
                        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div
                    className="max-h-[calc(90vh-160px)] space-y-5 overflow-y-auto p-6 anim-fade-up"
                    style={{ animationDelay: "0.15s" }}
                >
                    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-blue-900">
                            <AlertCircle
                                size={16}
                                className="flex-shrink-0 text-blue-600"
                            />
                            Langkah-langkah Import:
                        </p>
                        <ol className="list-inside list-decimal space-y-1 text-xs text-blue-800">
                            <li>
                                Download template Excel (sudah berisi daftar
                                siswa)
                            </li>
                            <li>
                                Isi nilai pada kolom komponen (bilangan bulat
                                0-100)
                            </li>
                            <li>
                                <strong>Kosongkan sel</strong> jika nilai belum
                                ada (data lama aman)
                            </li>
                            <li>Simpan file Excel dan upload kembali</li>
                        </ol>
                    </div>

                    {jenisPenilaianAktif && (
                        <div className="flex items-start gap-2 rounded-xl border border-orange-200 bg-orange-50 p-3">
                            <AlertCircle
                                size={16}
                                className="mt-0.5 flex-shrink-0 text-orange-600"
                            />
                            <div className="space-y-1 text-xs text-orange-800">
                                <p>
                                    <strong>
                                        Periode {jenisPenilaianAktif} Aktif:
                                    </strong>
                                </p>
                                {jenisPenilaianAktif === "PTS" ? (
                                    <>
                                        <p>• Yang diimport: Nilai PTS</p>
                                        <p>• Yang diabaikan: UH dan PAS</p>
                                    </>
                                ) : (
                                    <>
                                        <p>• Yang diimport: UH dan PAS</p>
                                        <p>• Yang diabaikan: PTS</p>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    <button
                        onClick={onDownloadTemplate}
                        disabled={downloadingTemplate}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50"
                    >
                        {downloadingTemplate ? (
                            <>
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                Mengunduh Template...
                            </>
                        ) : (
                            <>
                                <Download size={16} />
                                Download Template Excel
                            </>
                        )}
                    </button>

                    <div>
                        <label className="mb-2 block text-sm font-semibold text-gray-700">
                            Upload File Excel{" "}
                            <span className="text-red-500">*</span>
                        </label>
                        <div
                            className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all duration-200 ${importFile ? "border-green-400 bg-green-50" : "border-orange-300 bg-orange-50 hover:bg-orange-100"}`}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".xlsx,.xls"
                                onChange={onFileChange}
                                className="hidden"
                            />
                            {importFile ? (
                                <div className="flex flex-col items-center gap-2">
                                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 anim-pop">
                                        <CheckCircle2
                                            size={24}
                                            className="text-green-600"
                                        />
                                    </div>
                                    <p className="break-all px-2 text-sm font-bold text-green-900">
                                        {importFile.name}
                                    </p>
                                    <p className="text-xs text-green-700">
                                        {(importFile.size / 1024).toFixed(1)} KB
                                        - Klik untuk ganti file
                                    </p>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center gap-2">
                                    <Upload
                                        size={32}
                                        className="text-orange-400"
                                    />
                                    <p className="text-sm font-bold text-orange-900">
                                        Klik untuk pilih file Excel
                                    </p>
                                    <p className="text-xs text-orange-700">
                                        Format: .xlsx atau .xls (Maks 10MB)
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
                    <button
                        onClick={onClose}
                        disabled={importing}
                        className="flex-1 rounded-xl border-2 border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 transition-all duration-200 hover:bg-gray-50 active:scale-95 disabled:opacity-50"
                    >
                        Batal
                    </button>
                    <button
                        onClick={onImport}
                        disabled={!importFile || importing}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-3 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50"
                    >
                        {importing ? (
                            <>
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                                Mengimport...
                            </>
                        ) : (
                            <>
                                <Upload size={16} />
                                Import Nilai
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};