/**
 * Nama File: ui.tsx
 * Fungsi: GlobalStyles & helper UI untuk Catatan Wali GK.
 *         Copy persis dari input nilai GK.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";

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

/** Badge keputusan naik tingkat. */
export const NaikTingkatBadge = ({ value }: { value: "ya" | "tidak" | null }) => {
    if (value === "ya") {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border bg-green-50 text-green-700 border-green-200">
                ✓ Ya
            </span>
        );
    }
    if (value === "tidak") {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border bg-red-50 text-red-700 border-red-200">
                ✕ Tidak
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border bg-amber-50 text-amber-700 border-amber-200">
            Belum diisi
        </span>
    );
};

/** Counter karakter untuk textarea catatan. */
export const CharCounter = ({ current, max }: { current: number; max: number }) => {
    const isOver = current > max;
    const isNear = current > max * 0.85;
    return (
        <div className="flex items-center gap-1.5 mt-1 text-[10px] font-semibold">
            <span className={isOver ? "text-red-600" : isNear ? "text-orange-600" : "text-gray-400"}>
                {current}/{max} karakter
            </span>
            {isOver && <span className="text-red-600">Melebihi batas</span>}
            {!isOver && isNear && <span className="text-orange-600">Mendekati batas</span>}
        </div>
    );
};