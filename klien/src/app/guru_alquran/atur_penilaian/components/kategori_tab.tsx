/*
 * Nama File: kategori_tab.tsx
 * Fungsi: Tab Kategori + BatchEditModal.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { useState } from "react";
import { BookOpen, Pencil, AlertTriangle, AlertCircle, CheckCircle2, Plus, Trash2, Save, Info, X } from "lucide-react";
import { API, getHeaders, parseBackendError, KategoriItem, CoverageInfo, BatchKategoriItem, MAX_CHAR, validateBatchKategori, hasBatchChanges, hasOverLimit, getRowErrors } from "./ui";
import NotifModal, { ModalConfig } from "./notif_modal";

interface KategoriTabProps {
    selectedKelompok: number | null;
    selectedMapel: number | null;
    jenisPenilaianAktif: "PTS" | "PAS" | null;
    isReadOnly: boolean;
    kategoriList: KategoriItem[];
    kategoriLoading: boolean;
    coverageInfo: CoverageInfo | null;
    onRefresh: () => void;
}

const inputCls = "w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200";

// ====== BATCH EDIT MODAL ======
interface BatchEditModalProps {
    isOpen: boolean;
    closing: boolean;
    batchKategori: BatchKategoriItem[];
    isSaving: boolean;
    onClose: () => void;
    onAdd: () => void;
    onRemove: (index: number) => void;
    onUpdate: (index: number, field: keyof BatchKategoriItem, value: any) => void;
    onSave: () => void;
}

const BatchEditModal = ({ isOpen, closing, batchKategori, isSaving, onClose, onAdd, onRemove, onUpdate, onSave }: BatchEditModalProps) => {
    if (!isOpen) return null;
    const validation = validateBatchKategori(batchKategori);
    const anyOverLimit = batchKategori.some((k) => hasOverLimit(k.deskripsi, MAX_CHAR.akademik));

    return (
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${closing ? "opacity-0" : "opacity-100"}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div className={`relative w-full max-w-4xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-all duration-200 ${closing ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}>
                <div className="flex items-center justify-between bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20"><Info size={20} className="text-white" /></div>
                        <div><h2 className="text-base font-bold text-white">Edit Kategori Akademik</h2><p className="mt-0.5 text-xs text-white/80">Kelola semua kategori sekaligus</p></div>
                    </div>
                    <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-white transition-colors hover:bg-white/30"><X size={16} /></button>
                </div>

                <div className="max-h-[calc(90vh-140px)] overflow-y-auto">
                    <div className="space-y-4 p-4 sm:p-6">
                        <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3">
                            <Info size={16} className="mt-0.5 flex-shrink-0 text-blue-700" />
                            <p className="text-xs text-blue-800"><strong>Tips:</strong> Pastikan range 0-100 lengkap tanpa overlap, minimal 3 poin per kategori.</p>
                        </div>

                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-gray-700">Kategori ({batchKategori.length})</h3>
                            <button onClick={onAdd} className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 transition-colors hover:bg-blue-100">
                                <Plus size={14} /> Tambah Baris
                            </button>
                        </div>

                        <div className="space-y-3">
                            {batchKategori.map((kategori, index) => {
                                const errors = getRowErrors(kategori);
                                return (
                                    <div key={index} className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                                        <div className="flex items-start gap-3">
                                            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-orange-600 text-xs font-bold text-white">{index + 1}</div>
                                            <div className="min-w-0 flex-1 space-y-3">
                                                <div className="grid grid-cols-2 gap-3 sm:max-w-xs">
                                                    <div>
                                                        <label className="mb-1.5 block text-xs font-bold text-gray-700">Min <span className="text-red-500">*</span></label>
                                                        <input type="number" min="0" max="100" step="1" value={kategori.min_nilai} onChange={(e) => onUpdate(index, "min_nilai", Math.round(parseFloat(e.target.value) || 0))} className={inputCls} />
                                                    </div>
                                                    <div>
                                                        <label className="mb-1.5 block text-xs font-bold text-gray-700">Max <span className="text-red-500">*</span></label>
                                                        <input type="number" min="0" max="100" step="1" value={kategori.max_nilai} onChange={(e) => onUpdate(index, "max_nilai", Math.round(parseFloat(e.target.value) || 0))} className={inputCls} />
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="mb-1.5 block text-xs font-bold text-gray-700">Deskripsi <span className="text-red-500">*</span></label>
                                                    <textarea rows={3} value={kategori.deskripsi} onChange={(e) => onUpdate(index, "deskripsi", e.target.value)} className={`${inputCls} resize-none placeholder:text-gray-400`} placeholder="Contoh: Mumtaz — Siswa mampu membaca dengan tartil, lancar, dan memahami hukum bacaan." />
                                                    <div className="flex items-center gap-1.5 mt-1 text-[10px] font-semibold">
                                                        <span className={(kategori.deskripsi || "").length > MAX_CHAR.akademik ? "text-red-600" : (kategori.deskripsi || "").length > MAX_CHAR.akademik * 0.85 ? "text-orange-600" : "text-gray-400"}>
                                                            {(kategori.deskripsi || "").length}/{MAX_CHAR.akademik} karakter
                                                        </span>
                                                        {(kategori.deskripsi || "").length > MAX_CHAR.akademik && (
                                                            <span className="flex items-center gap-0.5 text-red-600"><AlertTriangle size={10} /> Akan dipotong jadi {MAX_CHAR.akademik} karakter</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            {batchKategori.length > 1 && (
                                                <button onClick={() => onRemove(index)} className="mt-1 rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 transition-colors hover:bg-red-100"><Trash2 size={16} /></button>
                                            )}
                                        </div>
                                        {errors.length > 0 && (
                                            <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">
                                                <AlertCircle size={12} /> {errors.join(" | ")}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <div className={`flex items-center gap-2 rounded-xl border p-3 ${validation.valid ? "border-green-200 bg-green-50 text-green-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                            {validation.valid ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                            <strong>Status:</strong> {validation.valid ? "Semua kategori valid dan siap disimpan" : `Ada ${validation.errors.length} error yang perlu diperbaiki`}
                        </div>
                    </div>
                </div>

                <div className="flex justify-end gap-2.5 border-t border-gray-100 bg-gray-50 px-4 py-4 sm:px-6">
                    {anyOverLimit && (<p className="mr-auto flex items-center gap-1 text-[11px] font-semibold text-red-600"><AlertTriangle size={11} /> Deskripsi melebihi {MAX_CHAR.akademik} karakter</p>)}
                    <button onClick={onClose} disabled={isSaving} className="rounded-xl border-2 border-gray-200 bg-white px-5 py-2.5 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50">Batal</button>
                    <button onClick={onSave} disabled={isSaving || anyOverLimit} className="rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-orange-700 disabled:opacity-50">
                        {isSaving ? (<><div className="mr-1.5 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Menyimpan...</>) : (<><Save size={16} className="mr-1.5 inline-block" /> Simpan {batchKategori.length} Kategori</>)}
                    </button>
                </div>
            </div>
        </div>
    );
};

// ====== KATEGORI TAB ======
export const KategoriTab = ({ selectedKelompok, selectedMapel, jenisPenilaianAktif, isReadOnly, kategoriList, kategoriLoading, coverageInfo, onRefresh }: KategoriTabProps) => {
    const [modal, setModal] = useState<ModalConfig | null>(null);
    const [showBatchEdit, setShowBatchEdit] = useState(false);
    const [batchEditClosing, setBatchEditClosing] = useState(false);
    const [batchKategori, setBatchKategori] = useState<BatchKategoriItem[]>([]);
    const [originalBatchKategori, setOriginalBatchKategori] = useState<BatchKategoriItem[]>([]);
    const [isSavingBatch, setIsSavingBatch] = useState(false);

    const openBatchEdit = () => {
        if (isReadOnly) { setModal({ type: "warning", title: "Mode Baca Saja", message: "Periode penilaian belum aktif atau sudah selesai.\n\nAnda tidak dapat mengedit kategori." }); return; }
        const existing = kategoriList.map((k) => ({ id: k.id_kategori, min_nilai: Math.round(k.min_nilai), max_nilai: Math.round(k.max_nilai), deskripsi: k.deskripsi, isNew: false })).sort((a, b) => b.max_nilai - a.max_nilai);
        if (existing.length > 0) { setBatchKategori(existing); setOriginalBatchKategori(JSON.parse(JSON.stringify(existing))); }
        else {
            const defaults: BatchKategoriItem[] = [
                { min_nilai: 90, max_nilai: 100, deskripsi: "Mumtaz (Sangat Baik)", isNew: true },
                { min_nilai: 80, max_nilai: 90, deskripsi: "Jayyid Jiddan (Baik)", isNew: true },
                { min_nilai: 70, max_nilai: 80, deskripsi: "Jayyid (Cukup)", isNew: true },
                { min_nilai: 0, max_nilai: 70, deskripsi: "Maqbul (Perlu Bimbingan)", isNew: true },
            ];
            setBatchKategori(defaults); setOriginalBatchKategori([]);
        }
        setShowBatchEdit(true);
    };

    const closeBatchEdit = () => {
        setBatchEditClosing(true);
        setTimeout(() => { setShowBatchEdit(false); setBatchEditClosing(false); setBatchKategori([]); setOriginalBatchKategori([]); }, 200);
    };

    const addBatchRow = () => setBatchKategori((prev) => [...prev, { min_nilai: 0, max_nilai: 100, deskripsi: "", isNew: true }]);
    const removeBatchRow = (index: number) => setBatchKategori((prev) => prev.filter((_, i) => i !== index));
    const updateBatchRow = (index: number, field: keyof BatchKategoriItem, value: any) => setBatchKategori((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));

    const openConfirmSaveBatch = () => {
        const v = validateBatchKategori(batchKategori);
        if (!v.valid) { setModal({ type: "warning", title: "Validasi Gagal", message: v.errors.join("\n") }); return; }
        if (!hasBatchChanges(batchKategori, originalBatchKategori)) { setModal({ type: "warning", title: "Tidak Ada Perubahan", message: "Data yang Anda masukkan sama dengan data yang sudah ada." }); return; }
        setModal({ type: "confirm", title: "Konfirmasi Penyimpanan", message: `Apakah Anda yakin ingin menyimpan ${batchKategori.length} kategori ini?\n\nSemua kategori lama akan dihapus dan diganti dengan yang baru.`, onConfirm: executeSaveBatchKategori });
    };

    const executeSaveBatchKategori = async () => {
        if (selectedMapel === null || selectedKelompok === null) return;
        setIsSavingBatch(true);
        try {
            const res = await fetch(`${API}/atur-penilaian/kategori-batch?mapel_id=${selectedMapel}&kelompok_id=${selectedKelompok}&jenis=${jenisPenilaianAktif || "PTS"}`, {
                method: "POST", headers: getHeaders(),
                body: JSON.stringify({ categories: batchKategori.map((k) => ({ min_nilai: Math.round(k.min_nilai), max_nilai: Math.round(k.max_nilai), deskripsi: k.deskripsi.trim() })) }),
            });
            if (!res.ok) { const err = await parseBackendError(res); throw new Error(err.message); }
            const result = await res.json();
            setModal(null); closeBatchEdit();
            setModal({ type: "success", title: "Berhasil Disimpan!", message: result.message || `${batchKategori.length} kategori berhasil disimpan.` });
            onRefresh();
        } catch (err: any) {
            setModal(null);
            setModal({ type: "network", title: "Gagal Menyimpan", message: "Gagal menyimpan: " + err.message });
        } finally { setIsSavingBatch(false); }
    };

    if (selectedKelompok === null || selectedMapel === null) {
        return (
            <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 py-12 text-center">
                <BookOpen size={48} className="mx-auto mb-3 text-gray-300" />
                <p className="text-sm font-bold text-gray-500">{selectedKelompok === null ? "Pilih Kelompok" : "Pilih Mata Pelajaran"}</p>
            </div>
        );
    }

    return (
        <div>
            {modal && <NotifModal modal={modal} onClose={() => setModal(null)} />}
            <BatchEditModal isOpen={showBatchEdit} closing={batchEditClosing} batchKategori={batchKategori} isSaving={isSavingBatch} onClose={closeBatchEdit} onAdd={addBatchRow} onRemove={removeBatchRow} onUpdate={updateBatchRow} onSave={openConfirmSaveBatch} />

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
                                        <li key={i} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-amber-600"></span><span>gap pada <strong className="rounded bg-amber-200/60 px-1.5 py-0.5">{g}</strong></span></li>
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
                    <p className="text-xs text-gray-600">Menampilkan <strong className="text-gray-900">{kategoriList.length}</strong> kategori</p>
                </div>
                <button onClick={openBatchEdit} disabled={isReadOnly} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${isReadOnly ? "cursor-not-allowed bg-gray-100 text-gray-500" : "bg-orange-600 text-white hover:bg-orange-700"}`}>
                    {isReadOnly ? (<><Pencil size={16} /> Terkunci</>) : (<><Pencil size={16} /> Edit Semua</>)}
                </button>
            </div>

            <div className="overflow-hidden rounded-xl border border-gray-200">
                <div className="overflow-x-auto">
                    <div style={{ minWidth: "480px" }}>
                        <div className="grid grid-cols-[0.6fr_1.4fr_2.6fr] bg-orange-600">
                            <div className="px-4 py-3 text-center text-xs font-bold uppercase tracking-wide text-white">No.</div>
                            <div className="px-4 py-3 text-center text-xs font-bold uppercase tracking-wide text-white">Range Nilai</div>
                            <div className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-white">Deskripsi</div>
                        </div>
                        {kategoriLoading ? (
                            Array.from({ length: 3 }).map((_, i) => (
                                <div key={i} className="grid grid-cols-[0.6fr_1.4fr_2.6fr] border-b border-gray-100">
                                    {Array.from({ length: 3 }).map((__, j) => (
                                        <div key={j} className="flex items-center justify-center px-4 py-4"><div className="skeleton-shimmer h-4 w-full" style={{ maxWidth: j === 2 ? "85%" : "55%" }} /></div>
                                    ))}
                                </div>
                            ))
                        ) : kategoriList.length === 0 ? (
                            <div className="py-12 text-center text-sm text-gray-400">Belum ada kategori — klik "Edit Semua" untuk membuat.</div>
                        ) : (
                            kategoriList.slice().sort((a, b) => b.max_nilai - a.max_nilai).map((k, index) => (
                                <div key={k.id_kategori} className="grid grid-cols-[0.6fr_1.4fr_2.6fr] border-b border-gray-100 bg-white transition-colors hover:bg-orange-50/50 row-in" style={{ animationDelay: `${Math.min(index, 8) * 0.04}s` }}>
                                    <div className="flex items-center justify-center px-4 py-3.5 text-sm text-gray-500">{index + 1}</div>
                                    <div className="flex items-center justify-center px-4 py-3.5">
                                        <span className="inline-block whitespace-nowrap rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">{Math.round(k.min_nilai)} – {Math.round(k.max_nilai)}</span>
                                    </div>
                                    <div className="flex items-center truncate px-4 py-3.5 text-gray-700" title={k.deskripsi}>{k.deskripsi}</div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};