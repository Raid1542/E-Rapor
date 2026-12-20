/*
 * Nama File: types.ts
 * Fungsi: Konstanta, tipe data, dan helper functions untuk Atur Penilaian Al-Qur'an.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Desember 2026
 * Update: 20 Des 2026 - Perbaiki pesan error overlap jadi lebih jelas
 */

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-al-quran`;
export const MAX_CHAR = { akademik: 200 };

export interface MapelItem { id_mata_pelajaran: number; nama_mapel: string; }
export interface KelompokItem { id_kelompok: number; nama_kelompok: string; jumlah_siswa: number; }
export interface KomponenPenilaian { id_komponen: number; nama_komponen: string; urutan: number; }
export interface KategoriItem { id_kategori: number; min_nilai: number; max_nilai: number; deskripsi: string; urutan: number; }
export interface BobotItem { komponen_id: number; bobot: number; }
export interface CoverageInfo { covered: boolean; gaps?: string[]; }
export interface BatchKategoriItem { id?: number; min_nilai: number; max_nilai: number; deskripsi: string; isNew?: boolean; }

// Header auth untuk fetch
export const getHeaders = () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

// Parse error dari backend
export const parseBackendError = async (res: Response): Promise<{ message: string }> => {
    try { const data = await res.json(); return { message: data.message || "Terjadi kesalahan" }; }
    catch { return { message: "Gagal memproses response dari server" }; }
};

// Cek deskripsi melebihi batas karakter
export const hasOverLimit = (deskripsi: string, max: number): boolean => (deskripsi || "").trim().length > max;

// ✅ PERBAIKAN: Validasi seluruh batch kategori dengan pesan overlap yang jelas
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
    
    // ✅ Deteksi overlap dengan info baris yang konflik
    const sorted = [...batch].sort((a, b) => a.min_nilai - b.min_nilai);
    const covered = new Map<number, number>();
    const overlapDetails: string[] = [];
    
    sorted.forEach((k, idx) => {
        for (let i = Math.floor(k.min_nilai); i <= Math.floor(k.max_nilai); i++) {
            if (covered.has(i)) {
                const firstRow = covered.get(i)! + 1;
                const secondRow = idx + 1;
                overlapDetails.push(`Angka ${i} ada di baris ${firstRow} dan baris ${secondRow}`);
            } else {
                covered.set(i, idx);
            }
        }
    });
    
    if (overlapDetails.length > 0) {
        const contoh = overlapDetails.slice(0, 3).join("\n");
        const lebihBanyak = overlapDetails.length > 3 ? `\n... dan ${overlapDetails.length - 3} konflik lainnya` : "";
        errors.push(`Rentang nilai saling tumpang tindih:\n${contoh}${lebihBanyak}\n\nPastikan setiap angka hanya masuk ke satu kategori.`);
    }
    
    return { valid: errors.length === 0, errors };
};

// Cek apakah ada perubahan dibanding data awal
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

// Error per baris kategori
export const getRowErrors = (k: BatchKategoriItem): string[] => {
    const errors: string[] = [];
    if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push("Nilai tidak valid");
    else if (k.min_nilai >= k.max_nilai) errors.push(`Min (${k.min_nilai}) >= Max (${k.max_nilai})`);
    else if (k.max_nilai - k.min_nilai < 3) errors.push("Range minimal 3 poin");
    if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push("Deskripsi minimal 3 karakter");
    return errors;
};