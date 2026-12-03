/*
 * Nama File: batch_edit_modal.tsx
 * Fungsi: Komponen presentasional modal untuk mengedit banyak kategori nilai sekaligus (batch edit).
 *         Memungkinkan pengguna menambah, mengubah, atau menghapus baris kategori (min, max, deskripsi)
 *         sebelum menyimpannya secara massal ke backend.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 1 Desember 2026
 */

"use client";

import { useState, useEffect } from "react";
import { X, Plus } from "lucide-react";

const BRAND_GRADIENT =
    "linear-gradient(135deg,#c95b08 0%,#e8690a 55%,#f5a623 100%)";

/* ==========================================================================
   TYPES
   ========================================================================== */

export interface BatchCategoryItem {
    id?: number;
    min_nilai: number;
    max_nilai: number;
    deskripsi: string;
}

/* ==========================================================================
   MAIN COMPONENT
   ========================================================================== */

interface BatchEditModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialData: BatchCategoryItem[];
    onSave: (data: BatchCategoryItem[]) => void;
    isSaving: boolean;
}

export default function BatchEditModal({
    isOpen,
    onClose,
    initialData,
    onSave,
    isSaving,
}: BatchEditModalProps) {
    const [items, setItems] = useState<BatchCategoryItem[]>([]);

    // Inisialisasi data saat modal dibuka
    useEffect(() => {
        if (isOpen) {
            setItems(
                initialData.length > 0
                    ? initialData
                    : [{ min_nilai: 0, max_nilai: 100, deskripsi: "" }],
            );
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    // Update nilai field tertentu pada index tertentu
    const updateItem = (
        index: number,
        field: keyof BatchCategoryItem,
        value: any,
    ) => {
        const newItems = [...items];
        newItems[index] = { ...newItems[index], [field]: value };
        setItems(newItems);
    };

    // Validasi sederhana sebelum mengirim data ke parent component
    const handleSave = () => {
        for (let i = 0; i < items.length; i++) {
            if (items[i].min_nilai >= items[i].max_nilai) {
                return alert(`Baris ${i + 1}: Min harus lebih kecil dari Max.`);
            }
            if (!items[i].deskripsi.trim()) {
                return alert(`Baris ${i + 1}: Deskripsi tidak boleh kosong.`);
            }
        }
        onSave(items);
    };

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 animate-[fadeInUp_0.2s_ease]">
            {/* Backdrop dengan klik untuk menutup (kecuali sedang saving) */}
            <div
                className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                onClick={isSaving ? undefined : onClose}
            />

            {/* Konten Modal */}
            <div className="relative bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                    <h3 className="text-lg font-bold text-gray-900">
                        Edit Semua Kategori
                    </h3>
                    <button
                        onClick={onClose}
                        disabled={isSaving}
                        className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 transition-colors"
                    >
                        <X size={18} className="text-gray-500" />
                    </button>
                </div>

                {/* Body: List Input */}
                <div className="flex-1 overflow-y-auto p-6 space-y-3 dg-scroll">
                    {items.map((item, index) => (
                        <div
                            key={index}
                            className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 border border-gray-200"
                        >
                            <span className="text-sm font-bold text-gray-400 w-6 text-center">
                                {index + 1}
                            </span>

                            <input
                                type="number"
                                step="1"
                                value={item.min_nilai}
                                onChange={(e) =>
                                    updateItem(
                                        index,
                                        "min_nilai",
                                        Math.round(
                                            parseFloat(e.target.value) || 0,
                                        ),
                                    )
                                }
                                className="w-20 px-2 py-2 text-sm border rounded-lg text-center focus:outline-none focus:ring-2 focus:ring-orange-200"
                                placeholder="Min"
                            />
                            <span className="text-gray-400">-</span>
                            <input
                                type="number"
                                step="1"
                                value={item.max_nilai}
                                onChange={(e) =>
                                    updateItem(
                                        index,
                                        "max_nilai",
                                        Math.round(
                                            parseFloat(e.target.value) || 0,
                                        ),
                                    )
                                }
                                className="w-20 px-2 py-2 text-sm border rounded-lg text-center focus:outline-none focus:ring-2 focus:ring-orange-200"
                                placeholder="Max"
                            />
                            <input
                                type="text"
                                value={item.deskripsi}
                                onChange={(e) =>
                                    updateItem(
                                        index,
                                        "deskripsi",
                                        e.target.value,
                                    )
                                }
                                className="flex-1 px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-200"
                                placeholder="Deskripsi (misal: Sangat Baik)"
                            />
                            <button
                                onClick={() =>
                                    setItems(
                                        items.filter((_, i) => i !== index),
                                    )
                                }
                                disabled={items.length === 1}
                                className="p-2 text-red-500 hover:bg-red-50 rounded-lg disabled:opacity-30 transition-colors"
                                title="Hapus baris ini"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    ))}

                    {/* Tombol Tambah Baris */}
                    <button
                        onClick={() =>
                            setItems([
                                ...items,
                                { min_nilai: 0, max_nilai: 100, deskripsi: "" },
                            ])
                        }
                        className="w-full py-2.5 rounded-xl text-sm font-bold text-orange-600 border-2 border-dashed border-orange-300 hover:bg-orange-50 transition-colors flex items-center justify-center gap-2"
                    >
                        <Plus size={16} /> Tambah Baris
                    </button>
                </div>

                {/* Footer: Actions */}
                <div className="flex justify-end gap-3 px-6 py-4 border-t bg-gray-50 rounded-b-2xl border-gray-100">
                    <button
                        onClick={onClose}
                        disabled={isSaving}
                        className="px-5 py-2.5 rounded-xl text-sm font-bold border-2 transition-all disabled:opacity-50 bg-white border-gray-200 text-gray-600 hover:bg-gray-100"
                    >
                        Batal
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={isSaving}
                        className="px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50 hover:brightness-105"
                        style={{ background: BRAND_GRADIENT }}
                    >
                        {isSaving ? "Menyimpan..." : "Simpan Semua"}
                    </button>
                </div>
            </div>
        </div>
    );
}
