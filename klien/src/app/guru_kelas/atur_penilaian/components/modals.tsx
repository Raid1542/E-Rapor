/**
 * Nama File: modals.tsx
 * Fungsi: KategoriEditModal, KokurikulerEditModal, DeskripsiEditModal.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 16 Desember 2026
 */

"use client";

import { X, AlertTriangle, AlertCircle, CheckCircle2, Plus, Trash2, Save, Info, Award } from "lucide-react";
import {
    BatchKategoriItem,
    BatchKokurikulerItem,
    BatchDeskripsiItem,
    MAX_CHAR,
    validateBatchKategori,
    validateBatchKokurikuler,
    validateBatchDeskripsi,
    getRowErrors,
    getKokurikulerRowErrors,
    getDeskripsiRowErrors,
    hasOverLimit,
} from "./types";

const inputCls = "w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200";

// ====== KATEGORI AKADEMIK EDIT MODAL ======
interface KategoriEditModalProps {
    isOpen: boolean;
    closing: boolean;
    kategoriList: BatchKategoriItem[];
    isSaving: boolean;
    onClose: () => void;
    onAdd: () => void;
    onRemove: (index: number) => void;
    onUpdate: (index: number, field: keyof BatchKategoriItem, value: any) => void;
    onConfirmSave: () => void;
}

export const KategoriEditModal = ({ isOpen, closing, kategoriList, isSaving, onClose, onAdd, onRemove, onUpdate, onConfirmSave }: KategoriEditModalProps) => {
    if (!isOpen) return null;
    const validation = validateBatchKategori(kategoriList);
    const anyOverLimit = kategoriList.some((k) => hasOverLimit(k.deskripsi, MAX_CHAR.akademik));

    return (
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${closing ? "opacity-0" : "opacity-100"}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div className={`relative w-full max-w-2xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-all duration-200 ${closing ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}>
                <div className="flex items-center justify-between bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/20"><CheckCircle2 size={20} className="text-white" /></div>
                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-white">Edit Kategori Akademik</h2>
                            <p className="mt-0.5 truncate text-xs text-white/80">Kelola semua kategori sekaligus</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/20 text-white transition-colors hover:bg-white/30"><X size={16} /></button>
                </div>

                <div className="max-h-[calc(90vh-140px)] space-y-5 overflow-y-auto p-4 sm:p-6 anim-fade-up" style={{ animationDelay: "0.15s" }}>
                    <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
                        <Info size={18} className="mt-0.5 flex-shrink-0 text-blue-700" />
                        <p className="text-xs text-blue-800"><strong>Validasi:</strong> range 0-100 lengkap tanpa overlap, minimal 3 poin per kategori.</p>
                    </div>

                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-gray-700">Kategori ({kategoriList.length})</h3>
                        <button onClick={onAdd} className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 transition-colors hover:bg-blue-100"><Plus size={14} /> Tambah Baris</button>
                    </div>

                    <div className="space-y-3">
                        {kategoriList.length === 0 && (
                            <div className="rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 p-6 text-center">
                                <p className="text-sm font-bold text-gray-500">Belum ada kategori</p>
                                <p className="mt-1 text-xs text-gray-400">Klik "Tambah Baris" untuk membuat</p>
                            </div>
                        )}
                        {kategoriList.map((kategori, index) => {
                            const errors = getRowErrors(kategori);
                            return (
                                <div key={index} className={`rounded-xl border-2 p-5 transition-all ${errors.length > 0 ? "border-red-400 bg-red-50" : "border-orange-200 bg-white"}`}>
                                    <div className="mb-4 flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-orange-200"><span className="text-sm font-bold text-orange-800">{index + 1}</span></div>
                                            <div className="min-w-0"><p className="text-sm font-bold text-gray-900">Kategori {index + 1}</p><p className="text-xs text-gray-500">Range nilai & deskripsi</p></div>
                                        </div>
                                        {kategoriList.length > 1 && (
                                            <button onClick={() => onRemove(index)} className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 transition-colors hover:bg-red-100"><Trash2 size={16} /></button>
                                        )}
                                    </div>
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
                                    <div className="mt-3">
                                        <label className="mb-1.5 block text-xs font-bold text-gray-700">Deskripsi <span className="text-red-500">*</span></label>
                                        <textarea rows={3} value={kategori.deskripsi} onChange={(e) => onUpdate(index, "deskripsi", e.target.value)} className={`${inputCls} resize-none placeholder:text-gray-400`} placeholder="Contoh: Mumtaz — Siswa mampu membaca dengan tartil." />
                                        <div className="mt-1 text-[10px] font-semibold">
                                            <span className={(kategori.deskripsi || "").length > MAX_CHAR.akademik ? "text-red-600" : (kategori.deskripsi || "").length > MAX_CHAR.akademik * 0.85 ? "text-orange-600" : "text-gray-400"}>
                                                {(kategori.deskripsi || "").length}/{MAX_CHAR.akademik} karakter
                                            </span>
                                        </div>
                                    </div>
                                    {errors.length > 0 && (
                                        <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-white p-2 text-xs text-red-700"><AlertCircle size={12} /> {errors.join(" | ")}</div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <div className={`flex items-start gap-2 rounded-xl border p-3 ${validation.valid ? "border-green-200 bg-green-50 text-green-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                        {validation.valid ? <CheckCircle2 size={16} className="mt-0.5 flex-shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />}
                        <div className="flex-1">
                            <strong>Status:</strong> {validation.valid ? "Semua kategori valid dan siap disimpan" : `Ada ${validation.errors.length} error:`}
                            {!validation.valid && (<ul className="mt-1 space-y-0.5 text-xs">{validation.errors.map((e, i) => <li key={i}>• {e}</li>)}</ul>)}
                        </div>
                    </div>
                </div>

                <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-4 py-4 sm:px-6">
                    <button onClick={onConfirmSave} disabled={isSaving || anyOverLimit} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50">
                        {isSaving ? (<><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Menyimpan...</>) : (<><Save size={16} />Simpan {kategoriList.length} Kategori</>)}
                    </button>
                </div>
            </div>
        </div>
    );
};

// ====== KOKURIKULER EDIT MODAL ======
interface KokurikulerEditModalProps {
    isOpen: boolean;
    closing: boolean;
    kategoriList: BatchKokurikulerItem[];
    aspekName: string;
    isSaving: boolean;
    onClose: () => void;
    onAdd: () => void;
    onRemove: (index: number) => void;
    onUpdate: (index: number, field: keyof BatchKokurikulerItem, value: any) => void;
    onConfirmSave: () => void;
}

export const KokurikulerEditModal = ({ isOpen, closing, kategoriList, aspekName, isSaving, onClose, onAdd, onRemove, onUpdate, onConfirmSave }: KokurikulerEditModalProps) => {
    if (!isOpen) return null;
    const validation = validateBatchKokurikuler(kategoriList);
    const anyOverLimit = kategoriList.some((k) => hasOverLimit(k.deskripsi, MAX_CHAR.kokurikuler));

    return (
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${closing ? "opacity-0" : "opacity-100"}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div className={`relative w-full max-w-2xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-all duration-200 ${closing ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}>
                <div className="flex items-center justify-between bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/20"><Award size={20} className="text-white" /></div>
                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-white">Edit Grade Kokurikuler</h2>
                            <p className="mt-0.5 truncate text-xs text-white/80">{aspekName}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/20 text-white transition-colors hover:bg-white/30"><X size={16} /></button>
                </div>

                <div className="max-h-[calc(90vh-140px)] space-y-5 overflow-y-auto p-4 sm:p-6 anim-fade-up" style={{ animationDelay: "0.15s" }}>
                    <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
                        <Info size={18} className="mt-0.5 flex-shrink-0 text-blue-700" />
                        <p className="text-xs text-blue-800"><strong>Validasi:</strong> grade A-E, range 0-100 tanpa overlap, minimal 3 poin.</p>
                    </div>

                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-gray-700">Grade ({kategoriList.length})</h3>
                        <button onClick={onAdd} className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 transition-colors hover:bg-blue-100"><Plus size={14} /> Tambah Baris</button>
                    </div>

                    <div className="space-y-3">
                        {kategoriList.length === 0 && (
                            <div className="rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 p-6 text-center">
                                <p className="text-sm font-bold text-gray-500">Belum ada grade</p>
                                <p className="mt-1 text-xs text-gray-400">Klik "Tambah Baris" untuk membuat</p>
                            </div>
                        )}
                        {kategoriList.map((kategori, index) => {
                            const errors = getKokurikulerRowErrors(kategori);
                            return (
                                <div key={index} className={`rounded-xl border-2 p-5 transition-all ${errors.length > 0 ? "border-red-400 bg-red-50" : "border-orange-200 bg-white"}`}>
                                    <div className="mb-4 flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-orange-200"><span className="text-sm font-bold text-orange-800">{(kategori.grade || "?").toUpperCase()}</span></div>
                                            <div className="min-w-0"><p className="text-sm font-bold text-gray-900">Grade {index + 1}</p><p className="text-xs text-gray-500">{kategori.min_nilai} – {kategori.max_nilai}</p></div>
                                        </div>
                                        {kategoriList.length > 1 && (
                                            <button onClick={() => onRemove(index)} className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 transition-colors hover:bg-red-100"><Trash2 size={16} /></button>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-3 gap-3">
                                        <div>
                                            <label className="mb-1.5 block text-xs font-bold text-gray-700">Grade <span className="text-red-500">*</span></label>
                                            <select value={kategori.grade} onChange={(e) => onUpdate(index, "grade", e.target.value)} className={inputCls}>
                                                <option value="">--</option>
                                                <option value="A">A</option>
                                                <option value="B">B</option>
                                                <option value="C">C</option>
                                                <option value="D">D</option>
                                                <option value="E">E</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-xs font-bold text-gray-700">Min <span className="text-red-500">*</span></label>
                                            <input type="number" min="0" max="100" step="1" value={kategori.min_nilai} onChange={(e) => onUpdate(index, "min_nilai", Math.round(parseFloat(e.target.value) || 0))} className={inputCls} />
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-xs font-bold text-gray-700">Max <span className="text-red-500">*</span></label>
                                            <input type="number" min="0" max="100" step="1" value={kategori.max_nilai} onChange={(e) => onUpdate(index, "max_nilai", Math.round(parseFloat(e.target.value) || 0))} className={inputCls} />
                                        </div>
                                    </div>
                                    <div className="mt-3">
                                        <label className="mb-1.5 block text-xs font-bold text-gray-700">Deskripsi <span className="text-red-500">*</span></label>
                                        <textarea rows={2} value={kategori.deskripsi} onChange={(e) => onUpdate(index, "deskripsi", e.target.value)} className={`${inputCls} resize-none placeholder:text-gray-400`} placeholder="Contoh: Sangat Baik, konsisten dalam mutaba'ah." />
                                        <div className="mt-1 text-[10px] font-semibold">
                                            <span className={(kategori.deskripsi || "").length > MAX_CHAR.kokurikuler ? "text-red-600" : "text-gray-400"}>
                                                {(kategori.deskripsi || "").length}/{MAX_CHAR.kokurikuler} karakter
                                            </span>
                                        </div>
                                    </div>
                                    {errors.length > 0 && (
                                        <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-white p-2 text-xs text-red-700"><AlertCircle size={12} /> {errors.join(" | ")}</div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <div className={`flex items-start gap-2 rounded-xl border p-3 ${validation.valid ? "border-green-200 bg-green-50 text-green-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                        {validation.valid ? <CheckCircle2 size={16} className="mt-0.5 flex-shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />}
                        <div className="flex-1">
                            <strong>Status:</strong> {validation.valid ? "Semua grade valid dan siap disimpan" : `Ada ${validation.errors.length} error:`}
                            {!validation.valid && (<ul className="mt-1 space-y-0.5 text-xs">{validation.errors.map((e, i) => <li key={i}>• {e}</li>)}</ul>)}
                        </div>
                    </div>
                </div>

                <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-4 py-4 sm:px-6">
                    <button onClick={onConfirmSave} disabled={isSaving || anyOverLimit} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50">
                        {isSaving ? (<><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Menyimpan...</>) : (<><Save size={16} />Simpan {kategoriList.length} Grade</>)}
                    </button>
                </div>
            </div>
        </div>
    );
};

// ====== DESKRIPSI RATA-RATA EDIT MODAL ======
interface DeskripsiEditModalProps {
    isOpen: boolean;
    closing: boolean;
    kategoriList: BatchDeskripsiItem[];
    isSaving: boolean;
    onClose: () => void;
    onAdd: () => void;
    onRemove: (index: number) => void;
    onUpdate: (index: number, field: keyof BatchDeskripsiItem, value: any) => void;
    onConfirmSave: () => void;
}

export const DeskripsiEditModal = ({ isOpen, closing, kategoriList, isSaving, onClose, onAdd, onRemove, onUpdate, onConfirmSave }: DeskripsiEditModalProps) => {
    if (!isOpen) return null;
    const validation = validateBatchDeskripsi(kategoriList);
    const anyOverLimit = kategoriList.some((k) => hasOverLimit(k.deskripsi, MAX_CHAR.deskripsi));

    return (
        <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-200 ${closing ? "opacity-0" : "opacity-100"}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div className={`relative w-full max-w-2xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl transition-all duration-200 ${closing ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}>
                <div className="flex items-center justify-between bg-gradient-to-r from-orange-600 to-orange-500 px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/20"><CheckCircle2 size={20} className="text-white" /></div>
                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-white">Edit Deskripsi Rata-rata</h2>
                            <p className="mt-0.5 truncate text-xs text-white/80">Deskripsi otomatis berdasarkan rata-rata rapor</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/20 text-white transition-colors hover:bg-white/30"><X size={16} /></button>
                </div>

                <div className="max-h-[calc(90vh-140px)] space-y-5 overflow-y-auto p-4 sm:p-6 anim-fade-up" style={{ animationDelay: "0.15s" }}>
                    <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
                        <Info size={18} className="mt-0.5 flex-shrink-0 text-blue-700" />
                        <p className="text-xs text-blue-800"><strong>Validasi:</strong> range 0-100 lengkap tanpa overlap. Mendukung desimal (2 angka).</p>
                    </div>

                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-gray-700">Kategori ({kategoriList.length})</h3>
                        <button onClick={onAdd} className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 transition-colors hover:bg-blue-100"><Plus size={14} /> Tambah Baris</button>
                    </div>

                    <div className="space-y-3">
                        {kategoriList.length === 0 && (
                            <div className="rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 p-6 text-center">
                                <p className="text-sm font-bold text-gray-500">Belum ada kategori</p>
                                <p className="mt-1 text-xs text-gray-400">Klik "Tambah Baris" untuk membuat</p>
                            </div>
                        )}
                        {kategoriList.map((kategori, index) => {
                            const errors = getDeskripsiRowErrors(kategori);
                            return (
                                <div key={index} className={`rounded-xl border-2 p-5 transition-all ${errors.length > 0 ? "border-red-400 bg-red-50" : "border-orange-200 bg-white"}`}>
                                    <div className="mb-4 flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-orange-200"><span className="text-sm font-bold text-orange-800">{index + 1}</span></div>
                                            <div className="min-w-0"><p className="text-sm font-bold text-gray-900">Kategori {index + 1}</p><p className="text-xs text-gray-500">Range rata-rata</p></div>
                                        </div>
                                        {kategoriList.length > 1 && (
                                            <button onClick={() => onRemove(index)} className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 transition-colors hover:bg-red-100"><Trash2 size={16} /></button>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 sm:max-w-xs">
                                        <div>
                                            <label className="mb-1.5 block text-xs font-bold text-gray-700">Min <span className="text-red-500">*</span></label>
                                            <input type="number" min="0" max="100" step="0.01" value={kategori.min_nilai} onChange={(e) => onUpdate(index, "min_nilai", parseFloat(e.target.value) || 0)} className={inputCls} />
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-xs font-bold text-gray-700">Max <span className="text-red-500">*</span></label>
                                            <input type="number" min="0" max="100" step="0.01" value={kategori.max_nilai} onChange={(e) => onUpdate(index, "max_nilai", parseFloat(e.target.value) || 0)} className={inputCls} />
                                        </div>
                                    </div>
                                    <div className="mt-3">
                                        <label className="mb-1.5 block text-xs font-bold text-gray-700">Deskripsi <span className="text-red-500">*</span></label>
                                        <textarea rows={2} value={kategori.deskripsi} onChange={(e) => onUpdate(index, "deskripsi", e.target.value)} className={`${inputCls} resize-none placeholder:text-gray-400`} placeholder="Contoh: Prestasi sangat memuaskan, pertahankan!" />
                                        <div className="mt-1 text-[10px] font-semibold">
                                            <span className={(kategori.deskripsi || "").length > MAX_CHAR.deskripsi ? "text-red-600" : "text-gray-400"}>
                                                {(kategori.deskripsi || "").length}/{MAX_CHAR.deskripsi} karakter
                                            </span>
                                        </div>
                                    </div>
                                    {errors.length > 0 && (
                                        <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-white p-2 text-xs text-red-700"><AlertCircle size={12} /> {errors.join(" | ")}</div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <div className={`flex items-start gap-2 rounded-xl border p-3 ${validation.valid ? "border-green-200 bg-green-50 text-green-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                        {validation.valid ? <CheckCircle2 size={16} className="mt-0.5 flex-shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />}
                        <div className="flex-1">
                            <strong>Status:</strong> {validation.valid ? "Semua kategori valid" : `Ada ${validation.errors.length} error:`}
                            {!validation.valid && (<ul className="mt-1 space-y-0.5 text-xs">{validation.errors.map((e, i) => <li key={i}>• {e}</li>)}</ul>)}
                        </div>
                    </div>
                </div>

                <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-4 py-4 sm:px-6">
                    <button onClick={onConfirmSave} disabled={isSaving || anyOverLimit} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:shadow-md active:scale-95 disabled:opacity-50">
                        {isSaving ? (<><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Menyimpan...</>) : (<><Save size={16} />Simpan {kategoriList.length} Kategori</>)}
                    </button>
                </div>
            </div>
        </div>
    );
};