/**
 * Nama File: modals.tsx
 * Fungsi: EditModal + ImportModal + ProyekModal untuk Kokurikuler GK.
 *         Seragam dengan modals catatan wali.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";
import { X, Upload, Download, CheckCircle2, AlertCircle, Info, GraduationCap, Save, FolderOpen } from "lucide-react";
import { SiswaKokurikuler, JenisPenilaian, DAFTAR_ASPEK, ASPEK_ID, MAX_NILAI } from "./types";

// ====== EDIT MODAL ======
interface EditModalProps {
    isOpen: boolean;
    closing: boolean;
    siswa: SiswaKokurikuler | null;
    namaKelas: string;
    jenisPenilaian: JenisPenilaian;
    editedData: Record<number, number | null>;
    saving: boolean;
    onClose: () => void;
    onNilaiChange: (aspekId: number, value: string) => void;
    onConfirmSave: () => void;
}

export const EditModal = ({
    isOpen, closing, siswa, namaKelas,
    jenisPenilaian, editedData, saving,
    onClose, onNilaiChange, onConfirmSave,
}: EditModalProps) => {
    if (!isOpen || !siswa) return null;
    const aspekUntukEdit = jenisPenilaian === "PTS" 
        ? DAFTAR_ASPEK.filter(a => a.id === ASPEK_ID.MUTABAAH)
        : [...DAFTAR_ASPEK];

    return (
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${closing ? "opacity-0" : "opacity-100"}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div className={`relative w-full max-w-2xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-all duration-200 ${closing ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}>
                <div className="flex items-center justify-between bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/20"><GraduationCap size={20} className="text-white" /></div>
                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-white">Edit Nilai Kokurikuler</h2>
                            <p className="mt-0.5 truncate text-xs text-white/80">{siswa.nama} • {namaKelas}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/20 text-white transition-colors hover:bg-white/30"><X size={16} /></button>
                </div>

                <div className="max-h-[calc(90vh-140px)] space-y-5 overflow-y-auto p-4 sm:p-6 anim-fade-up" style={{ animationDelay: "0.15s" }}>
                    {jenisPenilaian && (
                        <div className="flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3">
                            <AlertCircle size={18} className="flex-shrink-0 text-orange-700" />
                            <p className="text-sm text-orange-800">
                                <strong>Periode {jenisPenilaian} Aktif</strong> —{" "}
                                {jenisPenilaian === "PTS" ? "Hanya Mutaba'ah yang dapat diisi." : "Semua aspek dapat diisi."}
                            </p>
                        </div>
                    )}

                    <div className="space-y-4">
                        {aspekUntukEdit.map(aspek => {
                            const nilai = editedData[aspek.id];
                            const isOver = nilai !== null && nilai !== undefined && (nilai > MAX_NILAI || nilai < 0);
                            return (
                                <div key={aspek.id} className="rounded-xl border border-gray-200 p-4">
                                    <label className="block text-sm font-bold mb-2" style={{ color: '#7a3a0a' }}>
                                        {aspek.nama}
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        pattern="[0-9]*"
                                        maxLength={3}
                                        value={nilai ?? ""}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (val === "") { onNilaiChange(aspek.id, ""); return; }
                                            if (!/^\d+$/.test(val)) return;
                                            const num = parseInt(val, 10);
                                            if (num > 100) return;
                                            onNilaiChange(aspek.id, String(num));
                                        }}
                                        placeholder="0"
                                        className={`w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 ${isOver ? 'border-red-400' : ''}`}
                                    />
                                    {isOver && (
                                        <p className="mt-1 text-xs text-red-600">Nilai harus antara 0-100</p>
                                    )}
                                    <p className="mt-1 text-[10px] text-gray-400">Maksimal {MAX_NILAI} karakter</p>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-gray-100 bg-gray-50 px-4 py-4 sm:px-6">
                    <button onClick={onClose} disabled={saving} className="rounded-xl border-2 border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition-all duration-200 hover:bg-gray-50 active:scale-95 disabled:opacity-50">Batal</button>
                    <button
                        onClick={onConfirmSave}
                        disabled={saving}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50"
                    >
                        {saving ? (<>
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                            Menyimpan...
                        </>) : (<>
                            <Save size={16} />
                            Simpan Nilai
                        </>)}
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
                            <h3 className="text-lg font-bold text-gray-900">Import Nilai Kokurikuler</h3>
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
                            <li>Isi nilai pada kolom aspek (bilangan bulat 0-100)</li>
                            <li><strong>Kosongkan sel</strong> jika nilai belum ada (data lama aman)</li>
                            <li>Simpan file Excel</li>
                            <li>Upload file Excel yang sudah diisi</li>
                            <li>Klik "Import Nilai" untuk memproses</li>
                        </ol>
                    </div>

                    {jenisPenilaian && (
                        <div className={`flex items-start gap-2 rounded-xl border p-3 ${jenisPenilaian === "PTS" ? "border-orange-200 bg-orange-50" : "border-green-200 bg-green-50"}`}>
                            <AlertCircle size={16} className={`mt-0.5 flex-shrink-0 ${jenisPenilaian === "PTS" ? "text-orange-600" : "text-green-600"}`} />
                            <div className={`space-y-1 text-xs ${jenisPenilaian === "PTS" ? "text-orange-800" : "text-green-800"}`}>
                                <p><strong>Periode {jenisPenilaian} Aktif:</strong></p>
                                {jenisPenilaian === "PTS" ? (
                                    <>
                                        <p>• Yang diimport: Hanya Mutaba'ah</p>
                                        <p>• Yang diabaikan: BPI, Literasi, Proyek</p>
                                    </>
                                ) : (
                                    <>
                                        <p>• Yang diimport: Semua aspek (Mutaba'ah, BPI, Literasi, Proyek)</p>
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
                        {importing ? (<><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Mengimport...</>) : (<><Upload size={16} />Import Nilai</>)}
                    </button>
                </div>
            </div>
        </div>
    );
};

// ====== PROYEK MODAL ======
interface ProyekModalProps {
    isOpen: boolean;
    closing: boolean;
    judulProyek: string;
    saving: boolean;
    onClose: () => void;
    onChange: (value: string) => void;
    onConfirmSave: () => void;
}

export const ProyekModal = ({
    isOpen, closing, judulProyek, saving,
    onClose, onChange, onConfirmSave,
}: ProyekModalProps) => {
    if (!isOpen) return null;

    return (
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${closing ? "opacity-0" : "opacity-100"}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div className={`relative w-full max-w-lg overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-all duration-200 ${closing ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}>
                <div className="flex items-center justify-between bg-gradient-to-r from-purple-600 to-purple-500 px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/20"><FolderOpen size={20} className="text-white" /></div>
                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-white">Judul Proyek P5</h2>
                            <p className="mt-0.5 truncate text-xs text-white/80">Hanya bisa diisi saat PAS aktif</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/20 text-white transition-colors hover:bg-white/30"><X size={16} /></button>
                </div>

                <div className="max-h-[calc(90vh-140px)] space-y-5 overflow-y-auto p-4 sm:p-6 anim-fade-up" style={{ animationDelay: "0.15s" }}>
                    <div>
                        <label className="block text-sm font-bold mb-1.5" style={{ color: '#6b21a8' }}>
                            Judul Proyek <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={judulProyek}
                            onChange={(e) => onChange(e.target.value)}
                            maxLength={255}
                            placeholder="Masukkan judul proyek P5..."
                            className="w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all focus:ring-4 focus:ring-purple-100 focus:border-purple-400 bg-white border-gray-200 placeholder:text-gray-400"
                        />
                        <p className="mt-1 text-[10px] text-gray-400">{judulProyek.length}/255 karakter</p>
                    </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-gray-100 bg-gray-50 px-4 py-4 sm:px-6">
                    <button onClick={onClose} disabled={saving} className="rounded-xl border-2 border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition-all duration-200 hover:bg-gray-50 active:scale-95 disabled:opacity-50">Batal</button>
                    <button
                        onClick={onConfirmSave}
                        disabled={saving || !judulProyek.trim()}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-purple-500 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50"
                    >
                        {saving ? (<>
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                            Menyimpan...
                        </>) : (<>
                            <Save size={16} />
                            Simpan Judul
                        </>)}
                    </button>
                </div>
            </div>
        </div>
    );
};