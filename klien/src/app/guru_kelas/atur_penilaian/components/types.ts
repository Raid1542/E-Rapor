/**
 * Nama File: types.ts
 * Fungsi: Konstanta, tipe data, dan helper untuk Atur Penilaian GK.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 16 Desember 2026
 * Update: 20 Des 2026 - Tambah deteksi overlap di Kokurikuler & Deskripsi
 */

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-kelas`;
export const MAX_CHAR = { akademik: 200, kokurikuler: 150, deskripsi: 200 };

export interface MapelItem { id_mata_pelajaran: number; nama_mapel: string; }
export interface AspekItem { id_aspek_kokurikuler: number; kode: string; nama: string; }
export interface KomponenPenilaian { id_komponen: number; nama_komponen: string; urutan: number; }

export interface KategoriItem { id: number; min_nilai: number; max_nilai: number; deskripsi: string; urutan: number; }
export interface KategoriKokurikulerItem { id: number; id_aspek_kokurikuler: number; min_nilai: number; max_nilai: number; grade: string; deskripsi: string; urutan: number; }
export interface KategoriDeskripsiItem { id: number; min_nilai: number; max_nilai: number; deskripsi: string; urutan: number; }
export interface BobotItem { komponen_id: number; bobot: number; }

export interface CoverageInfo { covered: boolean; gaps?: string[]; }
export interface CoverageAspekInfo { covered: boolean; gaps?: { aspek: string; gap: string }[]; }

export interface BatchKategoriItem { id?: number; min_nilai: number; max_nilai: number; deskripsi: string; isNew?: boolean; }
export interface BatchKokurikulerItem { id?: number; min_nilai: number; max_nilai: number; grade: string; deskripsi: string; isNew?: boolean; }
export interface BatchDeskripsiItem { id?: number; min_nilai: number; max_nilai: number; deskripsi: string; isNew?: boolean; }

export const getHeaders = () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

export const parseBackendError = async (res: Response): Promise<{ message: string }> => {
    try { const data = await res.json(); return { message: data.message || "Terjadi kesalahan" }; }
    catch { return { message: "Gagal memproses response dari server" }; }
};

export const hasOverLimit = (deskripsi: string, max: number): boolean => (deskripsi || "").trim().length > max;

// ====== VALIDASI AKADEMIK (Integer 0-100) ======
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
    
    // ✅ Deteksi overlap (integer)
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

// ====== VALIDASI KOKURIKULER (Integer 0-100 + Grade) ======
export const validateBatchKokurikuler = (batch: BatchKokurikulerItem[]): { valid: boolean; errors: string[] } => {
    const errors: string[] = [];
    const validGrades = ["A", "B", "C", "D", "E"];
    if (batch.length === 0) return { valid: false, errors: ["Minimal harus ada 1 grade."] };
    batch.forEach((k, i) => {
        if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push(`Baris ${i + 1}: Nilai min/max harus angka.`);
        else {
            if (k.min_nilai < 0 || k.max_nilai > 100) errors.push(`Baris ${i + 1}: Nilai harus 0-100.`);
            if (k.min_nilai >= k.max_nilai) errors.push(`Baris ${i + 1}: Min harus < Max.`);
            if (k.max_nilai - k.min_nilai < 3) errors.push(`Baris ${i + 1}: Range minimal 3 poin.`);
        }
        if (!k.grade || !validGrades.includes(k.grade.toUpperCase())) errors.push(`Baris ${i + 1}: Grade harus A, B, C, D, atau E.`);
        if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push(`Baris ${i + 1}: Deskripsi minimal 3 karakter.`);
        else if (k.deskripsi.trim().length > MAX_CHAR.kokurikuler) errors.push(`Baris ${i + 1}: Deskripsi maksimal ${MAX_CHAR.kokurikuler} karakter.`);
    });
    const gradeValues = batch.map(b => b.grade.toUpperCase());
    const duplicates = gradeValues.filter((g, i) => gradeValues.indexOf(g) !== i);
    if (duplicates.length > 0) errors.push(`Grade duplikat: ${[...new Set(duplicates)].join(", ")}`);
    
    // ✅ TAMBAH: Deteksi overlap (integer)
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

// ====== VALIDASI DESKRIPSI RAPOR PTS (Desimal 0.00-100.00) ======
export const validateBatchDeskripsi = (batch: BatchDeskripsiItem[]): { valid: boolean; errors: string[] } => {
    const errors: string[] = [];
    if (batch.length === 0) return { valid: false, errors: ["Minimal harus ada 1 kategori."] };
    batch.forEach((k, i) => {
        if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push(`Baris ${i + 1}: Nilai min/max harus angka.`);
        else {
            if (k.min_nilai < 0 || k.max_nilai > 100) errors.push(`Baris ${i + 1}: Nilai harus 0-100.`);
            if (k.min_nilai >= k.max_nilai) errors.push(`Baris ${i + 1}: Min harus < Max.`);
        }
        if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push(`Baris ${i + 1}: Deskripsi minimal 3 karakter.`);
        else if (k.deskripsi.trim().length > MAX_CHAR.deskripsi) errors.push(`Baris ${i + 1}: Deskripsi maksimal ${MAX_CHAR.deskripsi} karakter.`);
    });
    
    // ✅ TAMBAH: Deteksi overlap (desimal — pakai logika interval, bukan per-angka)
    const sorted = [...batch].sort((a, b) => a.min_nilai - b.min_nilai);
    const overlapDetails: string[] = [];
    
    for (let i = 0; i < sorted.length; i++) {
        for (let j = i + 1; j < sorted.length; j++) {
            const a = sorted[i];
            const b = sorted[j];
            if (a.min_nilai <= b.max_nilai && a.max_nilai >= b.min_nilai) {
                overlapDetails.push(`Baris ${i + 1} (${a.min_nilai}-${a.max_nilai}) dan baris ${j + 1} (${b.min_nilai}-${b.max_nilai})`);
            }
        }
    }
    
    if (overlapDetails.length > 0) {
        const contoh = overlapDetails.slice(0, 3).join("\n");
        const lebihBanyak = overlapDetails.length > 3 ? `\n... dan ${overlapDetails.length - 3} konflik lainnya` : "";
        errors.push(`Rentang nilai saling tumpang tindih:\n${contoh}${lebihBanyak}\n\nPastikan setiap nilai hanya masuk ke satu kategori.`);
    }
    
    return { valid: errors.length === 0, errors };
};

// ====== CEK PERUBAHAN ======
export const hasBatchChanges = (current: any[], original: any[]): boolean => {
    if (original.length === 0) return true;
    if (current.length !== original.length) return true;
    const sc = [...current].sort((a, b) => a.min_nilai - b.min_nilai);
    const so = [...original].sort((a, b) => a.min_nilai - b.min_nilai);
    for (let i = 0; i < sc.length; i++) {
        if (Number(sc[i].min_nilai) !== Number(so[i].min_nilai)) return true;
        if (Number(sc[i].max_nilai) !== Number(so[i].max_nilai)) return true;
        if ((sc[i].deskripsi || "").trim() !== (so[i].deskripsi || "").trim()) return true;
        if (sc[i].grade !== so[i].grade) return true;
    }
    return false;
};

// ====== ERROR PER BARIS ======
export const getRowErrors = (k: BatchKategoriItem): string[] => {
    const errors: string[] = [];
    if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push("Nilai tidak valid");
    else if (k.min_nilai >= k.max_nilai) errors.push(`Min (${k.min_nilai}) >= Max (${k.max_nilai})`);
    else if (k.max_nilai - k.min_nilai < 3) errors.push("Range minimal 3 poin");
    if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push("Deskripsi minimal 3 karakter");
    return errors;
};

export const getKokurikulerRowErrors = (k: BatchKokurikulerItem): string[] => {
    const errors: string[] = [];
    const validGrades = ["A", "B", "C", "D", "E"];
    if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push("Nilai tidak valid");
    else if (k.min_nilai >= k.max_nilai) errors.push("Min >= Max");
    else if (k.max_nilai - k.min_nilai < 3) errors.push("Range minimal 3 poin");
    if (!k.grade || !validGrades.includes(k.grade.toUpperCase())) errors.push("Grade harus A-E");
    if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push("Deskripsi minimal 3 karakter");
    return errors;
};

export const getDeskripsiRowErrors = (k: BatchDeskripsiItem): string[] => {
    const errors: string[] = [];
    if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push("Nilai tidak valid");
    else if (k.min_nilai >= k.max_nilai) errors.push("Min >= Max");
    if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push("Deskripsi minimal 3 karakter");
    return errors;
};