/*
 * Nama File: notif_modal.tsx
 * Fungsi: Modal notifikasi (success/error/warning/network/confirm).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { useState, useEffect, useRef, ReactNode } from "react";
import { CheckCircle2, AlertCircle, ShieldAlert, WifiOff, X } from "lucide-react";

export type ModalType = "success" | "error" | "warning" | "network" | "confirm";

export interface ModalConfig {
    type: ModalType;
    title: string;
    message: string;
    onConfirm?: () => void;
}

interface NotifModalProps {
    modal: ModalConfig;
    onClose: () => void;
}

const MODAL_STYLES: Record<ModalType, { icon: ReactNode; iconBg: string; ring: string; btn: string }> = {
    success: {
        icon: <CheckCircle2 className="h-9 w-9 text-green-500" />,
        iconBg: "bg-green-50",
        ring: "ring-green-100",
        btn: "bg-green-600 hover:bg-green-700",
    },
    error: {
        icon: <AlertCircle className="h-9 w-9 text-red-500" />,
        iconBg: "bg-red-50",
        ring: "ring-red-100",
        btn: "bg-red-600 hover:bg-red-700",
    },
    warning: {
        icon: <ShieldAlert className="h-9 w-9 text-amber-500" />,
        iconBg: "bg-amber-50",
        ring: "ring-amber-100",
        btn: "bg-amber-500 hover:bg-amber-600",
    },
    network: {
        icon: <WifiOff className="h-9 w-9 text-slate-500" />,
        iconBg: "bg-slate-100",
        ring: "ring-slate-200",
        btn: "bg-slate-600 hover:bg-slate-700",
    },
    confirm: {
        icon: <ShieldAlert className="h-9 w-9 text-orange-500" />,
        iconBg: "bg-orange-50",
        ring: "ring-orange-100",
        btn: "bg-orange-600 hover:bg-orange-700",
    },
};

export default function NotifModal({ modal, onClose }: NotifModalProps) {
    const s = MODAL_STYLES[modal.type];
    const isConfirm = modal.type === "confirm";

    const [entered, setEntered] = useState(false);
    const [closing, setClosing] = useState(false);
    const closeTimerRef = useRef<number | null>(null);

    useEffect(() => {
        setClosing(false);
        setEntered(false);
        if (closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
        const id = requestAnimationFrame(() => setEntered(true));
        return () => cancelAnimationFrame(id);
    }, [modal]);

    const open = entered && !closing;

    const handleClose = () => {
        if (closing) return;
        setClosing(true);
        closeTimerRef.current = window.setTimeout(() => {
            closeTimerRef.current = null;
            onClose();
        }, 200);
    };

    const handleConfirm = () => {
        modal.onConfirm?.();
        handleClose();
    };

    return (
        <div
            className={`fixed inset-0 z-[120] flex items-center justify-center p-4 transition-opacity duration-200 ease-out ${open ? "opacity-100" : "opacity-0"}`}
        >
            <div
                className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                onClick={isConfirm ? undefined : handleClose}
            />
            <div
                className={`relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl sm:p-7 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    open ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-4"
                }`}
            >
                {!isConfirm && (
                    <button
                        onClick={handleClose}
                        aria-label="Tutup"
                        className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                    >
                        <X className="h-4 w-4" />
                    </button>
                )}
                <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full ring-8 ${s.iconBg} ${s.ring}`}>
                    {s.icon}
                </div>
                <div className="mb-5 text-center">
                    <h3 className="mb-1.5 text-lg font-bold text-gray-900">{modal.title}</h3>
                    <p className="whitespace-pre-line text-left text-sm leading-relaxed text-gray-500">{modal.message}</p>
                </div>
                {isConfirm ? (
                    <div className="flex gap-2.5">
                        <button
                            onClick={handleClose}
                            className="flex-1 rounded-xl border-2 border-gray-200 bg-white py-2.5 text-sm font-bold text-gray-600 transition-colors hover:bg-gray-50"
                        >
                            Batal
                        </button>
                        <button
                            onClick={handleConfirm}
                            className="flex-1 rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white shadow-md transition-colors hover:bg-orange-700"
                        >
                            Simpan
                        </button>
                    </div>
                ) : (
                    <button
                        onClick={() => {
                            modal.onConfirm?.();
                            handleClose();
                        }}
                        className={`w-full rounded-xl py-2.5 text-sm font-bold text-white transition-colors ${s.btn}`}
                    >
                        OK, Mengerti
                    </button>
                )}
            </div>
        </div>
    );
}