/*
 * Nama File: ui.tsx
 * Fungsi: GlobalStyles, NilaiBadge, helper sortKomponen.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { roundNilai } from "./types";

export const GlobalStyles = () => (
    <style jsx global>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        @keyframes slideRight { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        @keyframes pop { 0% { transform: scale(1); } 50% { transform: scale(1.1); } 100% { transform: scale(1); } }
        .anim-fade-up { animation: fadeUp 0.4s cubic-bezier(0.4,0,0.2,1) forwards; opacity: 0; }
        .anim-fade-in { animation: fadeIn 0.3s ease forwards; opacity: 0; }
        .anim-scale-in { animation: scaleIn 0.3s cubic-bezier(0.4,0,0.2,1) forwards; opacity: 0; }
        .anim-slide-right { animation: slideRight 0.3s ease forwards; opacity: 0; }
        .anim-float { animation: float 3s ease-in-out infinite; }
        .anim-pop { animation: pop 0.3s ease; }
        .scrollbar-thin::-webkit-scrollbar { width: 6px; height: 6px; }
        .scrollbar-thin::-webkit-scrollbar-track { background: transparent; }
        .scrollbar-thin::-webkit-scrollbar-thumb { background: #fdba74; border-radius: 10px; }
        .scrollbar-thin::-webkit-scrollbar-thumb:hover { background: #f97316; }
        @media (prefers-reduced-motion: reduce) {
            .anim-fade-up, .anim-fade-in, .anim-scale-in, .anim-slide-right, .anim-float, .anim-pop {
                animation: none !important; opacity: 1 !important;
            }
        }
    `}</style>
);

export const NilaiBadge = ({ nilai }: { nilai: number | null | undefined }) => {
    const rounded = roundNilai(nilai);
    if (rounded === null) return <span className="text-xs text-gray-400">—</span>;
    const tone = rounded >= 80 ? "border-orange-200 bg-orange-50 text-orange-700"
        : rounded >= 70 ? "border-amber-200 bg-amber-50 text-amber-700"
        : "border-red-200 bg-red-50 text-red-600";
    return (
        <span className={`inline-block min-w-[44px] rounded-lg border px-2.5 py-1 text-center text-xs font-bold tabular-nums transition-all ${tone}`}>
            {rounded}
        </span>
    );
};

// Urutan: UH 1-5 → PTS → PAS
export const sortKomponen = (list: any[]) => {
    return [...list].sort((a, b) => {
        const isUH_a = /^UH[\s\-_]*\d+$/i.test(a.nama_komponen);
        const isUH_b = /^UH[\s\-_]*\d+$/i.test(b.nama_komponen);
        const isPTS_a = /^PTS$/i.test(a.nama_komponen);
        const isPTS_b = /^PTS$/i.test(b.nama_komponen);
        if (isUH_a && isUH_b) {
            const numA = parseInt(a.nama_komponen.match(/\d+/)?.[0] || "0");
            const numB = parseInt(b.nama_komponen.match(/\d+/)?.[0] || "0");
            return numA - numB;
        }
        if (isUH_a) return -1;
        if (isUH_b) return 1;
        if (isPTS_a && !isPTS_b) return -1;
        if (!isPTS_a && isPTS_b) return 1;
        return 0;
    });
};