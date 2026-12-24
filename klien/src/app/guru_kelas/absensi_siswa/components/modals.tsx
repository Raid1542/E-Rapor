/**
 * Nama File: modals.tsx
 * Fungsi: ImportModal untuk Absensi GK.
 *         Seragam dengan ImportModal catatan wali.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";
import { X, Upload, Download, CheckCircle2, AlertCircle } from "lucide-react";
import { JenisPenilaian } from "./types";

interface ImportModalProps {
    isOpen: boolean;
    closing: boolean;
    namaKelas: string;
    jenisPenilaian: JenisPenilaian;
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
    isOpen, closing, namaKelas, jenisPenilaian,
    importFile, importing, downloadingTemplate,
    onClose, onFileChange, onDownloadTemplate, onImport, fileInputRef,
}: ImportModalProps) => {
    if (!isOpen) return null;

    return (
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${closing ? "opacity-0" : "opacity-100"}`} onClick={(e) => { if (e.target === e.currentTarget && !importing) onClose(); }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div className={`relative w-full max-w-lg overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-all duration-200 ${closing ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}>
                <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-sm"><Upload size={24} className="text-white" /></div>
                        <div className="min-w-0">
                            <h3 className="text-lg font-bold text-gray-900">Import Absensi</h3>
                            <p className="truncate text-xs text-gray-500">Kelas {namaKelas} • {jenisPenilaian}</p>
                        </div>
                    </div>
                    <button onClick={() => { if (!importing) onClose(); }} disabled={importing} className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100"><X size={18} /></button>
                </div>

                <div className="max-h-[calc(90vh-160px)] space-y-5 overflow-y-auto p-6 anim-fade-up" style={{ animationDelay: "0.15s" }}>
                    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-blue-900"><AlertCircle size={16} className="flex-shrink-0 text-blue-600" />Langkah-langkah Import:</p>
                        <ol className="list-inside list-decimal space-y-1 text-xs text-blue-800">
                            <li>Download template Excel (sudah berisi daftar siswa)</li>
                            <li>Isi data absensi (Sakit, Izin, Alpha: 0-90)</li>
                            <li><strong>Biarkan 0</strong> jika siswa hadir penuh</li>
                            <li>Simpan file Excel</li>
                            <li>Upload file Excel yang sudah diisi</li>
                            <li>Klik "Import Absensi" untuk memproses</li>
                        </ol>
                    </div>

                    {jenisPenilaian && (
                        <div className={`flex items-start gap-2 rounded-xl border p-3 ${jenisPenilaian === "PTS" ? "border-orange-200 bg-orange-50" : "border-green-200 bg-green-50"}`}>
                            <AlertCircle size={16} className={`mt-0.5 flex-shrink-0 ${jenisPenilaian === "PTS" ? "text-orange-600" : "text-green-600"}`} />
                            <div className={`space-y-1 text-xs ${jenisPenilaian === "PTS" ? "text-orange-800" : "text-green-800"}`}>
                                <p><strong>Periode {jenisPenilaian} Aktif:</strong></p>
                                {jenisPenilaian === "PTS" ? (
                                    <>
                                        <p>• Yang diimport: Data absensi periode PTS</p>
                                    </>
                                ) : (
                                    <>
                                        <p>• Yang diimport: Total absensi semester</p>
                                        <p className="mt-1"><strong>Perhatian:</strong> Total harus ≥ data PTS yang sudah diinput.</p>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    <button onClick={onDownloadTemplate} disabled={downloadingTemplate} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-3 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50">
                        {downloadingTemplate ? (<><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Mengunduh Template...</>) : (<><Download size={16} />Download Template Excel</>)}
                    </button>

                    <div>
                        <label className="mb-2 block text-sm font-semibold text-gray-700">Upload File Excel <span className="text-red-500">*</span></label>
                        <div className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all duration-200 ${importFile ? "border-green-400 bg-green-50" : "border-orange-300 bg-orange-50 hover:bg-orange-100"}`} onClick={() => fileInputRef.current?.click()}>
                            <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={onFileChange} className="hidden" />
                            {importFile ? (
                                <div className="flex flex-col items-center gap-2">
                                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 anim-pop"><CheckCircle2 size={24} className="text-green-600" /></div>
                                    <p className="break-all px-2 text-sm font-bold text-green-900">{importFile.name}</p>
                                    <p className="text-xs text-green-700">{(importFile.size / 1024).toFixed(1)} KB - Klik untuk ganti file</p>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center gap-2">
                                    <Upload size={32} className="text-orange-400" />
                                    <p className="text-sm font-bold text-orange-900">Klik untuk pilih file Excel</p>
                                    <p className="text-xs text-orange-700">Format: .xlsx atau .xls (Maks 10MB)</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
                    <button onClick={onClose} disabled={importing} className="flex-1 rounded-xl border-2 border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 transition-all duration-200 hover:bg-gray-50 active:scale-95 disabled:opacity-50">Batal</button>
                    <button onClick={onImport} disabled={!importFile || importing} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-3 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50">
                        {importing ? (<><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Mengimport...</>) : (<><Upload size={16} />Import Absensi</>)}
                    </button>
                </div>
            </div>
        </div>
    );
};