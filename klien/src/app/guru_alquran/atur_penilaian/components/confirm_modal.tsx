/*
 * Nama File: confirm_modal.tsx
 * Fungsi: Komponen presentasional modal konfirmasi untuk aksi kritis (misal: simpan data).
 *         Menampilkan judul, pesan, dan tombol aksi (Batal / Ya, Simpan) dengan state loading.
 *         Didesain agar konsisten dengan tema E-Rapor (gradient oranye, rounded corners).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 1 Desember 2026
 */

'use client';

import { X } from 'lucide-react';

const BRAND_GRADIENT = 'linear-gradient(135deg,#c95b08 0%,#e8690a 55%,#f5a623 100%)';

interface ConfirmModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
    isSaving: boolean;
}

export default function ConfirmModal({ 
    isOpen, 
    onClose, 
    onConfirm, 
    title, 
    message, 
    isSaving 
}: ConfirmModalProps) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 animate-[fadeInUp_0.2s_ease]">
            {/* Backdrop dengan klik untuk menutup (kecuali sedang saving) */}
            <div 
                className="absolute inset-0 bg-black/50 backdrop-blur-sm" 
                onClick={isSaving ? undefined : onClose} 
            />
            
            {/* Konten Modal */}
            <div className="relative bg-white rounded-2xl w-full max-w-sm p-6 flex flex-col items-center gap-4 shadow-2xl">
                <div className="text-center w-full">
                    <h3 className="text-lg font-bold text-gray-900 mb-2">{title}</h3>
                    <p className="text-sm text-gray-500 leading-relaxed whitespace-pre-line">{message}</p>
                </div>
                
                <div className="flex gap-3 w-full mt-2">
                    <button 
                        onClick={onClose} 
                        disabled={isSaving} 
                        className="flex-1 py-2.5 rounded-xl text-sm font-bold border-2 transition-all disabled:opacity-50 bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                    >
                        Batal
                    </button>
                    <button 
                        onClick={onConfirm} 
                        disabled={isSaving} 
                        className="flex-1 text-white font-bold py-2.5 rounded-xl transition-all text-sm disabled:opacity-50 hover:brightness-105" 
                        style={{ background: BRAND_GRADIENT }}
                    >
                        {isSaving ? 'Menyimpan...' : 'Ya, Simpan'}
                    </button>
                </div>
            </div>
        </div>
    );
}