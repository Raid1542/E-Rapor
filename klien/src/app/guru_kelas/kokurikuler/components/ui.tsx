/**
 * Nama File: ui.tsx
 * Fungsi: GlobalStyles & NilaiBadge — kembaran persis dari catatan wali.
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
 * NilaiBadge — kembaran persis NilaiBadge dari input nilai GK.
 */
export const NilaiBadge = ({ nilai }: { nilai: number | null | undefined }) => {
    if (nilai === null || nilai === undefined) return <span className="text-xs text-gray-400">—</span>;
    const tone = nilai >= 80 ? "border-orange-200 bg-orange-50 text-orange-700"
        : nilai >= 70 ? "border-amber-200 bg-amber-50 text-amber-700"
        : "border-red-200 bg-red-50 text-red-600";
    return (
        <span className={`inline-block min-w-[44px] rounded-lg border px-2.5 py-1 text-center text-xs font-bold tabular-nums transition-all ${tone}`}>
            {nilai}
        </span>
    );
};

/**
 * GradeBadge — tampilkan grade dengan warna berbeda.
 */
export const GradeBadge = ({ grade }: { grade: string | null | undefined }) => {
    if (!grade) return <span className="text-xs text-gray-400">—</span>;
    const tone = ['A', 'A-'].includes(grade) ? "bg-green-50 text-green-700 border-green-200"
        : ['B+', 'B', 'B-'].includes(grade) ? "bg-blue-50 text-blue-700 border-blue-200"
        : ['C+', 'C', 'C-'].includes(grade) ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-red-50 text-red-700 border-red-200";
    return (
        <span className={`inline-block min-w-[32px] rounded-lg border px-2 py-0.5 text-center text-xs font-bold ${tone}`}>
            {grade}
        </span>
    );
};