/**
 * Nama File: types.ts
 * Fungsi: Konstanta, tipe data, dan helper untuk Input Nilai GK.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 */

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-kelas`;

export interface MapelItem { 
    id_mata_pelajaran: number; 
    nama_mapel: string; 
    kode_mapel?: string;
    jenis: 'wajib' | 'pilihan' | 'pilihan_alquran';
    bisa_input: boolean;
    sudah_dinilai?: number;
    total_siswa?: number;
}

export interface KomponenPenilaian { id_komponen: number; nama_komponen: string; urutan: number; }

export interface SiswaNilai {
    id: number; nama: string; nis: string; nisn: string;
    nilai_rapor_pts: number | null; deskripsi_pts: string | null; is_locked_pts: boolean;
    nilai_rapor_pas: number | null; deskripsi_pas: string | null; is_locked_pas: boolean;
    nilai: Record<number, number | null>;
}

export interface StatusKategori {
    configured: boolean;
    bobot: { total: number; status: "lengkap" | "belum_100" | "error" };
    kategori: {
        pts?: { covered: boolean; celah: string[] };
        pas?: { covered: boolean; celah: string[] };
        covered?: boolean; celah?: string[];
    };
    jenis_penilaian?: string; message?: string; periode_aktif?: string;
}

export const roundNilai = (v: number | null | undefined): number | null => {
    if (v === null || v === undefined) return null;
    const n = Math.round(parseFloat(String(v)));
    return isNaN(n) ? null : n;
};

export const getHeaders = () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

export const parseBackendError = async (res: Response): Promise<{ message: string }> => {
    try { const data = await res.json(); return { message: data.message || "Terjadi kesalahan" }; }
    catch { return { message: "Gagal memproses response dari server" }; }
};

export const validateNilai = (nilai: number | null): string | null => {
    if (nilai === null) return null;
    if (typeof nilai !== "number" || isNaN(nilai)) return "Nilai harus berupa angka";
    if (!Number.isInteger(nilai)) return "Nilai harus bilangan bulat (tanpa desimal)";
    if (nilai < 0 || nilai > 100) return "Nilai harus di rentang 0-100";
    return null;
};

export const buildKonfigurasiWarningMessage = (status: StatusKategori): string => {
    const masalah: string[] = [];
    const jenis = status.jenis_penilaian || status.periode_aktif || "PTS";
    if (status.bobot.status !== "lengkap") {
        masalah.push(`• Bobot komponen belum 100% (saat ini: ${status.bobot.total}%)\n  Silakan atur di menu "Atur Penilaian" > "Bobot"`);
    }
    const katData = status.kategori;
    let isCovered = false, celah: string[] = [];
    if (jenis === "PTS" && katData.pts) { isCovered = katData.pts.covered; celah = katData.pts.celah; }
    else if (jenis === "PAS" && katData.pas) { isCovered = katData.pas.covered; celah = katData.pas.celah; }
    else if (katData.covered !== undefined) { isCovered = katData.covered; celah = katData.celah || []; }
    if (!isCovered) {
        masalah.push(`• Kategori nilai rapor belum lengkap\n  Celah rentang: ${celah.join(", ")}\n  Silakan atur di menu "Atur Penilaian" > "Kategori"`);
    }
    return `Konfigurasi Penilaian Belum Lengkap\n\nMasalah yang ditemukan:\n${masalah.join("\n\n")}\n\nSolusi:\n1. Buka menu "Atur Penilaian"\n2. Atur bobot komponen agar total 100%\n3. Atur kategori nilai rapor agar rentang 0-100 tercover\n4. Setelah selesai, Anda dapat menginput nilai siswa`;
};

export const isKomponenAktif = (nama: string, jenis: "PTS" | "PAS" | null): boolean => {
    if (!jenis) return false;
    if (jenis === "PTS") return /^PTS$/i.test(nama);
    return /^UH[\s\-_]*\d+$/i.test(nama) || /^PAS$/i.test(nama);
};