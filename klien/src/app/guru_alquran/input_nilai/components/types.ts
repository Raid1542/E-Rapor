/*
 * Nama File: types.ts
 * Fungsi: Konstanta, tipe data, dan helper functions untuk Input Nilai Al-Qur'an.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 11 Desember 2026
 * Update: 20 Des 2026 - Update StatusKategori + buildKonfigurasiWarningMessage (seragam GK/GBS)
 */

export const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-al-quran`;

export interface MapelItem { id_mata_pelajaran: number; nama_mapel: string; }
export interface KelompokItem { id_kelompok: number; nama_kelompok: string; }
export interface KomponenPenilaian { id_komponen: number; nama_komponen: string; urutan: number; }

export interface SiswaNilai {
    id: number; nama: string; nis: string; nisn: string; kelas: string;
    nilai_rapor_pts: number | null; deskripsi_pts: string | null; is_locked_pts: boolean;
    nilai_rapor_pas: number | null; deskripsi_pas: string | null; is_locked_pas: boolean;
    nilai: Record<number, number | null>;
}

// ✅ UPDATE: Support struktur kategori PTS/PAS terpisah + periode_aktif
export interface StatusKategori {
    configured: boolean;
    bobot: { total: number; status: "lengkap" | "belum_100" | "error" };
    kategori: {
        pts?: { covered: boolean; celah: string[] };
        pas?: { covered: boolean; celah: string[] };
        covered?: boolean; celah?: string[];
    };
    jenis_penilaian?: string;
    message?: string;
    periode_aktif?: string;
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

// ✅ UPDATE: Versi tegas (seragam dengan GK/GBS)
export const buildKonfigurasiWarningMessage = (status: StatusKategori): string => {
    const masalah: string[] = [];
    const jenis = status.jenis_penilaian || status.periode_aktif || "PTS";

    if (status.bobot.status !== "lengkap") {
        masalah.push(`• Pembobotan belum 100% (saat ini: ${status.bobot.total}%)\n  ⚙️ Atur di: "Atur Penilaian" > "Bobot"`);
    }

    const katData = status.kategori;
    let isCovered = false, celah: string[] = [];
    if (jenis === "PTS" && katData.pts) { isCovered = katData.pts.covered; celah = katData.pts.celah; }
    else if (jenis === "PAS" && katData.pas) { isCovered = katData.pas.covered; celah = katData.pas.celah; }
    else if (katData.covered !== undefined) { isCovered = katData.covered; celah = katData.celah || []; }

    if (!isCovered) {
        masalah.push(`• Kategori rapor belum lengkap (rentang ${celah.join(", ")} belum diatur)\n  ⚙️ Atur di: "Atur Penilaian" > "Kategori"`);
    }

    return `🔒 Input Nilai BELUM Bisa Dilakukan\n\nNilai terkunci karena konfigurasi belum lengkap:\n\n${masalah.join("\n\n")}\n\n✅ Setelah semua dilengkapi, tombol input akan terbuka otomatis.`;
};

export const isKomponenAktif = (nama: string, jenis: "PTS" | "PAS" | null): boolean => {
    if (!jenis) return false;
    if (jenis === "PTS") return /^PTS$/i.test(nama);
    return /^UH[\s\-_]*\d+$/i.test(nama) || /^PAS$/i.test(nama);
};