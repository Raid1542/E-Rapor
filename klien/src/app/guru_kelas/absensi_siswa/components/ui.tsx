/**
 * Nama File: ui.tsx
 * Fungsi: GlobalStyles & AbsenBadge — kembaran persis dari catatan wali.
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

/**
 * AbsenBadge — kembaran persis NilaiBadge dari input nilai GK.
 * Hanya beda warna (absensi: makin besar makin merah).
 */
export const AbsenBadge = ({ value }: { value: number }) => {
    if (!value) return <span className="text-xs text-gray-400">0</span>;
    const tone = value >= 15 ? "border-red-200 bg-red-50 text-red-600"
        : value >= 7 ? "border-amber-200 bg-amber-50 text-amber-700"
        : "border-orange-200 bg-orange-50 text-orange-700";
    return (
        <span className={`inline-block min-w-[44px] rounded-lg border px-2.5 py-1 text-center text-xs font-bold tabular-nums transition-all ${tone}`}>
            {value}
        </span>
    );
};