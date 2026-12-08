/*
 * Nama File: ui.tsx
 * Fungsi: GlobalStyles, types, helpers untuk Atur Penilaian.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-al-quran`;

export interface MapelItem { id_mata_pelajaran: number; nama_mapel: string; }
export interface KelompokItem { id_kelompok: number; nama_kelompok: string; jumlah_siswa: number; }
export interface KomponenPenilaian { id_komponen: number; nama_komponen: string; urutan: number; }
export interface KategoriItem { id_kategori: number; min_nilai: number; max_nilai: number; deskripsi: string; urutan: number; }
export interface BobotItem { komponen_id: number; bobot: number; }
export interface CoverageInfo { covered: boolean; gaps?: string[]; }
export interface BatchKategoriItem { id?: number; min_nilai: number; max_nilai: number; deskripsi: string; isNew?: boolean; }

export const MAX_CHAR = { akademik: 200 };

export const GlobalStyles = () => (
    <style jsx global>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        @keyframes slideRight { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
        @keyframes pop { 0% { transform: scale(1); } 50% { transform: scale(1.1); } 100% { transform: scale(1); } }
        @keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
        .anim-fade-up { animation: fadeUp 0.4s cubic-bezier(0.4,0,0.2,1) forwards; opacity: 0; }
        .anim-fade-in { animation: fadeIn 0.3s ease forwards; opacity: 0; }
        .anim-scale-in { animation: scaleIn 0.3s cubic-bezier(0.4,0,0.2,1) forwards; opacity: 0; }
        .anim-slide-right { animation: slideRight 0.3s ease forwards; opacity: 0; }
        .anim-float { animation: float 3s ease-in-out infinite; }
        .anim-pop { animation: pop 0.3s ease; }
        .row-in { animation: fadeIn 0.25s ease forwards; opacity: 0; }
        .skeleton-shimmer { background: linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite; border-radius: 4px; }
        .scrollbar-thin::-webkit-scrollbar { width: 6px; height: 6px; }
        .scrollbar-thin::-webkit-scrollbar-track { background: transparent; }
        .scrollbar-thin::-webkit-scrollbar-thumb { background: #fdba74; border-radius: 10px; }
        .scrollbar-thin::-webkit-scrollbar-thumb:hover { background: #f97316; }
        @media (prefers-reduced-motion: reduce) {
            .anim-fade-up, .anim-fade-in, .anim-scale-in, .anim-slide-right, .anim-float, .anim-pop, .row-in {
                animation: none !important; opacity: 1 !important;
            }
        }
    `}</style>
);

export const getHeaders = () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

export const parseBackendError = async (res: Response): Promise<{ message: string }> => {
    try { const data = await res.json(); return { message: data.message || "Terjadi kesalahan" }; }
    catch { return { message: "Gagal memproses response dari server" }; }
};

export const hasOverLimit = (deskripsi: string, max: number): boolean => (deskripsi || "").trim().length > max;

// Validasi batch kategori
export const validateBatchKategori = (batch: BatchKategoriItem[]): { valid: boolean; errors: string[] } => {
    const errors: string[] = [];
    if (batch.length === 0) return { valid: false, errors: ["Minimal harus ada 1 kategori."] };
    batch.forEach((k, i) => {
        if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push(`Baris ${i + 1}: Nilai min/max harus angka.`);
        else {
            if (k.min_nilai < 0 || k.max_nilai > 100) errors.push(`Baris ${i + 1}: Nilai harus 0-100.`);
            if (k.min_nilai >= k.max_nilai) errors.push(`Baris ${i + 1}: Min (${k.min_nilai}) harus < Max (${k.max_nilai}).`);
            if (k.max_nilai - k.min_nilai < 3) errors.push(`Baris ${i + 1}: Range minimal 3 poin.`);
        }
        if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push(`Baris ${i + 1}: Deskripsi minimal 3 karakter.`);
        else if (k.deskripsi.trim().length > MAX_CHAR.akademik) errors.push(`Baris ${i + 1}: Deskripsi maksimal ${MAX_CHAR.akademik} karakter.`);
    });
    const sorted = [...batch].sort((a, b) => a.min_nilai - b.min_nilai);
    const covered = new Set<number>();
    let hasOverlap = false;
    sorted.forEach((k) => {
        for (let i = Math.floor(k.min_nilai); i <= Math.floor(k.max_nilai); i++) {
            if (covered.has(i)) hasOverlap = true;
            covered.add(i);
        }
    });
    if (hasOverlap) errors.push("Ada overlap pada range nilai.");
    return { valid: errors.length === 0, errors };
};

// Cek ada perubahan vs data awal
export const hasBatchChanges = (current: BatchKategoriItem[], original: BatchKategoriItem[]): boolean => {
    if (original.length === 0) return true;
    if (current.length !== original.length) return true;
    const sc = [...current].sort((a, b) => a.min_nilai - b.min_nilai);
    const so = [...original].sort((a, b) => a.min_nilai - b.min_nilai);
    for (let i = 0; i < sc.length; i++) {
        if (Number(sc[i].min_nilai) !== Number(so[i].min_nilai)) return true;
        if (Number(sc[i].max_nilai) !== Number(so[i].max_nilai)) return true;
        if (sc[i].deskripsi.trim() !== so[i].deskripsi.trim()) return true;
    }
    return false;
};

// Error per baris untuk modal
export const getRowErrors = (k: BatchKategoriItem): string[] => {
    const errors: string[] = [];
    if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push("Nilai tidak valid");
    else if (k.min_nilai >= k.max_nilai) errors.push(`Min (${k.min_nilai}) >= Max (${k.max_nilai})`);
    else if (k.max_nilai - k.min_nilai < 3) errors.push("Range minimal 3 poin");
    if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push("Deskripsi minimal 3 karakter");
    return errors;
};