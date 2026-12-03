/*
 * Nama File: input_nilai_client.tsx
 * Fungsi: Komponen klien Input Nilai untuk Guru Al-Qur'an (FR-48).
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 1 Desember 2026
 */

"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
    Lock,
    GraduationCap,
    Search,
    X,
    Eye,
    Pencil,
    Upload,
    AlertCircle,
} from "lucide-react";

import ConfirmModal from "./confirm_modal";
import DetailModal from "./detail_modal";
import EditModal from "./edit_modal";
import ImportModal from "./import_modal";

const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-al-quran`;

const getHeaders = () => {
    const token =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
};

const MAPEL_ALQURAN = [
    { id_mapel: 60035, nama_mapel: "Al-Qur'an Tilawah" },
    { id_mapel: 60036, nama_mapel: "Al-Qur'an Tahfidz" },
];

const BRAND_GRADIENT =
    "linear-gradient(135deg,#c95b08 0%,#e8690a 55%,#f5a623 100%)";
const ACCENT = "#e8690a";
const ACCENT_DARK = "#c95b08";
const PAGE_BG = { background: "#f6f7f9" };
const CARD_STYLE = {
    border: "1px solid #ececec",
    boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
};
const inputCls =
    "w-full border rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200";

const COLORS = {
    success: { bg: "#dcfce7", text: "#166534", border: "#86efac" },
    warning: { bg: "#fef9c3", text: "#92400e", border: "#fde68a" },
    danger: { bg: "#fef2f2", text: "#dc2626", border: "#fecaca" },
};

interface KelompokItem {
    id_kelompok: number;
    nama_kelompok: string;
}
interface KomponenPenilaian {
    id_komponen: number;
    nama_komponen: string;
    urutan: number;
}
interface SiswaNilai {
    id: number;
    nama: string;
    nis: string;
    nisn: string;
    nilai: Record<number, number | null>;
    nilai_rapor_pts: number | null;
    deskripsi_pts: string | null;
    is_locked_pts: boolean;
    nilai_rapor_pas: number | null;
    deskripsi_pas: string | null;
    is_locked_pas: boolean;
}
interface KategoriStatus {
    configured: boolean;
    bobot: { total: number; status: string };
    kategori: {
        pts: { covered: boolean; celah: string[] };
        pas: { covered: boolean; celah: string[] };
    };
}

const GlobalStyles = () => (
    <style jsx global>{`
        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(10px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        @keyframes dg-spin {
            to {
                transform: rotate(360deg);
            }
        }
        .anim-in {
            animation: fadeInUp 0.4s cubic-bezier(0.4, 0, 0.2, 1) forwards;
            opacity: 0;
        }
        .d1 {
            animation-delay: 0.03s;
        }
        .d2 {
            animation-delay: 0.07s;
        }
        .d3 {
            animation-delay: 0.11s;
        }
        .dg-spin {
            animation: dg-spin 0.8s linear infinite;
        }
        .btn-action {
            transition: all 0.15s ease;
        }
        .btn-action:hover {
            filter: brightness(1.04);
        }
        button:focus-visible,
        input:focus-visible,
        select:focus-visible {
            outline: 2.5px solid #f5a623;
            outline-offset: 2px;
        }
    `}</style>
);

export default function InputNilaiClient() {
    const [jenisPenilaianAktif, setJenisPenilaianAktif] = useState<
        "PTS" | "PAS" | null
    >(null);
    const [statusPTS, setStatusPTS] = useState<
        "aktif" | "nonaktif" | "selesai"
    >("nonaktif");
    const [statusPAS, setStatusPAS] = useState<
        "aktif" | "nonaktif" | "selesai"
    >("nonaktif");
    const [semesterAktif, setSemesterAktif] = useState<string | null>(null);

    const isReadOnly =
        (statusPTS === "nonaktif" && statusPAS === "nonaktif") ||
        (jenisPenilaianAktif === "PTS" && statusPTS === "selesai") ||
        (jenisPenilaianAktif === "PAS" && statusPAS === "selesai");

    const [loading, setLoading] = useState(true);
    const [apiError, setApiError] = useState<string | null>(null);
    const [selectedMapelId, setSelectedMapelId] = useState<number | null>(null);
    const [selectedKelompokId, setSelectedKelompokId] = useState<number | null>(
        null,
    );
    const [kelompokList, setKelompokList] = useState<KelompokItem[]>([]);
    const [siswaList, setSiswaList] = useState<SiswaNilai[]>([]);
    const [filteredSiswa, setFilteredSiswa] = useState<SiswaNilai[]>([]);
    const [komponenList, setKomponenList] = useState<KomponenPenilaian[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const [dataLoading, setDataLoading] = useState(false);
    const [kategoriStatus, setKategoriStatus] = useState<KategoriStatus | null>(
        null,
    );
    const [showDetail, setShowDetail] = useState(false);
    const [selectedSiswa, setSelectedSiswa] = useState<SiswaNilai | null>(null);
    const [showEdit, setShowEdit] = useState(false);
    const [editingSiswa, setEditingSiswa] = useState<SiswaNilai | null>(null);
    const [showImport, setShowImport] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    // Fetch data awal
    useEffect(() => {
        let aktif = true;
        const initData = async () => {
            setLoading(true);
            try {
                const [kelompokRes, periodeRes] = await Promise.all([
                    fetch(`${API}/kelompok`, { headers: getHeaders() }),
                    fetch(`${API}/periode-aktif`, { headers: getHeaders() }),
                ]);
                const kelompokData = await kelompokRes.json();
                if (aktif && kelompokData.success)
                    setKelompokList(kelompokData.data || []);
                const periodeData = await periodeRes.json();
                if (aktif && periodeData.success) {
                    setJenisPenilaianAktif(
                        periodeData.data.jenis_penilaian_aktif || null,
                    );
                    setStatusPTS(periodeData.data.status_pts || "nonaktif");
                    setStatusPAS(periodeData.data.status_pas || "nonaktif");
                    setSemesterAktif(periodeData.data.semester || null);
                }
            } catch (e) {
                console.error(e);
            } finally {
                if (aktif) setLoading(false);
            }
        };
        initData();
        return () => {
            aktif = false;
        };
    }, []);

    // Fetch data nilai
    const fetchData = useCallback(async () => {
        if (selectedMapelId === null || selectedKelompokId === null) {
            setSiswaList([]);
            setFilteredSiswa([]);
            setKomponenList([]);
            setKategoriStatus(null);
            return;
        }
        setDataLoading(true);
        setApiError(null);
        try {
            const [nilaiRes, statusRes] = await Promise.all([
                fetch(`${API}/nilai/${selectedKelompokId}/${selectedMapelId}`, {
                    headers: getHeaders(),
                }),
                fetch(
                    `${API}/nilai/cek-status-kategori?mapel_id=${selectedMapelId}&kelompok_id=${selectedKelompokId}`,
                    { headers: getHeaders() },
                ).catch(() => null),
            ]);
            const nilaiData = await nilaiRes.json();
            if (!nilaiRes.ok || !nilaiData.success)
                throw new Error(nilaiData.message);
            let statusData: KategoriStatus | null = null;
            if (statusRes && statusRes.ok) {
                const statusJson = await statusRes.json();
                if (statusJson.success) statusData = statusJson.data;
            }
            setSiswaList(nilaiData.siswaList || []);
            setFilteredSiswa(nilaiData.siswaList || []);
            setKomponenList(nilaiData.komponen || []);
            setKategoriStatus(statusData);
            setCurrentPage(1);
        } catch (err: any) {
            setApiError(err.message);
        } finally {
            setDataLoading(false);
        }
    }, [selectedMapelId, selectedKelompokId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Filter pencarian
    useEffect(() => {
        if (!searchQuery.trim()) {
            setFilteredSiswa(siswaList);
        } else {
            const q = searchQuery.toLowerCase().trim();
            setFilteredSiswa(
                siswaList.filter(
                    (s) =>
                        s.nama.toLowerCase().includes(q) ||
                        s.nis.includes(q) ||
                        s.nisn.includes(q),
                ),
            );
        }
        setCurrentPage(1);
    }, [searchQuery, siswaList]);

    const totalPages = useMemo(
        () => Math.max(1, Math.ceil(filteredSiswa.length / itemsPerPage)),
        [filteredSiswa.length, itemsPerPage],
    );
    const safePage = useMemo(
        () => Math.min(currentPage, totalPages),
        [currentPage, totalPages],
    );
    const startIndex = (safePage - 1) * itemsPerPage;
    const currentSiswa = useMemo(
        () => filteredSiswa.slice(startIndex, startIndex + itemsPerPage),
        [filteredSiswa, startIndex, itemsPerPage],
    );

    // Simpan nilai
    const handleSaveNilai = async (
        nilaiData: Record<number, number | null>,
    ) => {
        if (!editingSiswa || !selectedMapelId || !selectedKelompokId) return;
        setIsSaving(true);
        setApiError(null);
        try {
            const res = await fetch(
                `${API}/nilai-komponen/${selectedMapelId}/${editingSiswa.id}`,
                {
                    method: "PUT",
                    headers: getHeaders(),
                    body: JSON.stringify({
                        nilai: nilaiData,
                        kelompok_id: selectedKelompokId,
                    }),
                },
            );
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message);
            await fetchData();
            setShowEdit(false);
            setEditingSiswa(null);
        } catch (err: any) {
            setApiError(err.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleImportSuccess = async () => {
        await fetchData();
        setShowImport(false);
    };

    if (loading) {
        return (
            <div
                className="flex-1 min-h-screen flex items-center justify-center"
                style={PAGE_BG}
            >
                <GlobalStyles />
                <div className="text-center anim-in">
                    <div className="w-10 h-10 rounded-full border-2 border-orange-100 border-t-orange-500 mx-auto mb-4 dg-spin" />
                    <p
                        className="text-sm font-semibold"
                        style={{ color: ACCENT_DARK }}
                    >
                        Memuat data...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 min-h-screen p-3 sm:p-6" style={PAGE_BG}>
            <GlobalStyles />

            {apiError && (
                <div
                    className="mb-4 p-4 rounded-xl flex items-start gap-3 anim-in"
                    style={{
                        background: COLORS.danger.bg,
                        border: `1px solid ${COLORS.danger.border}`,
                    }}
                >
                    <AlertCircle size={20} className="text-red-600 mt-0.5" />
                    <div className="flex-1">
                        <p className="text-sm font-bold text-red-800">
                            Terjadi Kesalahan
                        </p>
                        <p className="text-xs text-red-700 mt-1">{apiError}</p>
                    </div>
                    <button onClick={() => setApiError(null)}>
                        <X size={16} className="text-red-600" />
                    </button>
                </div>
            )}

            <div className="mb-4 sm:mb-5 anim-in d1">
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                    Input Nilai Siswa
                </h1>
                <p className="text-xs sm:text-sm mt-1 text-gray-500">
                    Kelola nilai komponen & rapor siswa
                </p>
                {semesterAktif && jenisPenilaianAktif && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded-full font-bold bg-orange-50 text-orange-800 border border-orange-200">
                            {semesterAktif}
                        </span>
                        <span
                            className="px-2.5 py-1 rounded-full font-bold"
                            style={{
                                background: !isReadOnly ? "#e6f9f0" : "#fff7e6",
                                color: !isReadOnly ? "#0d6e48" : "#8b4513",
                            }}
                        >
                            {jenisPenilaianAktif} (
                            {isReadOnly ? "Selesai" : "Aktif"})
                        </span>
                    </div>
                )}
            </div>

            {isReadOnly && (
                <div
                    className="mb-4 flex items-start gap-3 px-4 py-3.5 rounded-xl bg-white anim-in d2"
                    style={{ ...CARD_STYLE, borderLeft: "4px solid #fde68a" }}
                >
                    <Lock className="w-5 h-5 mt-0.5 text-yellow-600" />
                    <div>
                        <p className="text-sm font-bold text-yellow-800">
                            Periode Belum Aktif / Selesai
                        </p>
                        <p className="text-xs text-gray-500">
                            Nilai tidak dapat diubah.
                        </p>
                    </div>
                </div>
            )}

            <div
                className="card-flat bg-white rounded-2xl overflow-hidden anim-in d3"
                style={CARD_STYLE}
            >
                <div
                    className="px-4 sm:px-6 py-4 border-b"
                    style={{ borderColor: "#f0f0f0", background: "#fffaf6" }}
                >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div>
                            <label className="block text-sm font-bold mb-1.5 text-orange-900">
                                Mata Pelajaran
                            </label>
                            <select
                                value={selectedMapelId ?? ""}
                                onChange={(e) => {
                                    setSelectedMapelId(
                                        e.target.value
                                            ? Number(e.target.value)
                                            : null,
                                    );
                                    setSelectedKelompokId(null);
                                    setSearchQuery("");
                                }}
                                className={inputCls}
                            >
                                <option value="">
                                    -- Pilih Mata Pelajaran --
                                </option>
                                {MAPEL_ALQURAN.map((m) => (
                                    <option key={m.id_mapel} value={m.id_mapel}>
                                        {m.nama_mapel}
                                    </option>
                                ))}
                            </select>
                        </div>
                        {selectedMapelId !== null && (
                            <div>
                                <label className="block text-sm font-bold mb-1.5 text-orange-900">
                                    Kelompok
                                </label>
                                <select
                                    value={selectedKelompokId ?? ""}
                                    onChange={(e) => {
                                        setSelectedKelompokId(
                                            e.target.value
                                                ? Number(e.target.value)
                                                : null,
                                        );
                                        setSearchQuery("");
                                    }}
                                    className={inputCls}
                                    disabled={kelompokList.length === 0}
                                >
                                    <option value="">
                                        -- Pilih Kelompok --
                                    </option>
                                    {kelompokList.map((k) => (
                                        <option
                                            key={k.id_kelompok}
                                            value={k.id_kelompok}
                                        >
                                            {k.nama_kelompok}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>

                    {selectedMapelId !== null &&
                        selectedKelompokId !== null && (
                            <div
                                className="pt-4 border-t"
                                style={{ borderColor: "#f0f0f0" }}
                            >
                                <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
                                    <div className="relative w-full lg:w-96">
                                        <Search className="absolute inset-y-0 left-3 my-auto w-4 h-4 text-orange-600" />
                                        <input
                                            type="text"
                                            placeholder="Cari nama, NIS, atau NISN..."
                                            value={searchQuery}
                                            onChange={(e) => {
                                                setSearchQuery(e.target.value);
                                                setCurrentPage(1);
                                            }}
                                            className="w-full border rounded-xl pl-10 pr-10 py-2.5 text-sm outline-none focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200"
                                        />
                                        {searchQuery && (
                                            <button
                                                onClick={() => {
                                                    setSearchQuery("");
                                                    setCurrentPage(1);
                                                }}
                                                className="absolute inset-y-0 right-3 my-auto"
                                            >
                                                <X className="w-4 h-4 text-orange-600" />
                                            </button>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-3">
                                        {!isReadOnly && (
                                            <button
                                                onClick={() =>
                                                    setShowImport(true)
                                                }
                                                disabled={
                                                    !kategoriStatus?.configured
                                                }
                                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                                style={{
                                                    background:
                                                        kategoriStatus?.configured
                                                            ? "linear-gradient(135deg,#10b981,#059669)"
                                                            : "#d1d5db",
                                                }}
                                            >
                                                {kategoriStatus?.configured ? (
                                                    <>
                                                        <Upload size={16} />{" "}
                                                        Import Nilai
                                                    </>
                                                ) : (
                                                    <>
                                                        <AlertCircle
                                                            size={16}
                                                        />{" "}
                                                        Belum Diatur
                                                    </>
                                                )}
                                            </button>
                                        )}
                                        <div className="flex items-center rounded-xl px-4 py-2 bg-orange-50 border border-orange-200">
                                            <span className="text-sm font-semibold mr-2 text-orange-900">
                                                Tampilkan
                                            </span>
                                            <select
                                                value={itemsPerPage}
                                                onChange={(e) => {
                                                    setItemsPerPage(
                                                        Number(e.target.value),
                                                    );
                                                    setCurrentPage(1);
                                                }}
                                                className="text-sm font-bold outline-none bg-transparent text-orange-700"
                                            >
                                                <option value={10}>10</option>
                                                <option value={25}>25</option>
                                                <option value={50}>50</option>
                                            </select>
                                            <span className="text-sm font-semibold ml-2 text-orange-900">
                                                data
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                </div>

                {!selectedMapelId || !selectedKelompokId ? (
                    <div className="m-6 text-center py-16 rounded-2xl bg-orange-50/50 border-2 border-dashed border-orange-200">
                        <GraduationCap
                            size={64}
                            className="mx-auto mb-4 text-orange-400"
                        />
                        <p className="text-lg font-bold text-orange-700">
                            {!selectedMapelId
                                ? "Pilih Mata Pelajaran"
                                : "Pilih Kelompok"}
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm border-collapse">
                            <thead>
                                <tr style={{ background: BRAND_GRADIENT }}>
                                    {[
                                        "No.",
                                        "Nama Siswa",
                                        "NIS",
                                        "NISN",
                                        ...komponenList.map(
                                            (k) => k.nama_komponen,
                                        ),
                                        "Rapor PTS",
                                        "Rapor PAS",
                                        "Aksi",
                                    ].map((h, i) => (
                                        <th
                                            key={i}
                                            className="px-4 py-3 text-center text-xs font-bold text-white whitespace-nowrap"
                                        >
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {dataLoading ? (
                                    <tr>
                                        <td
                                            colSpan={8 + komponenList.length}
                                            className="py-12 text-center text-gray-400"
                                        >
                                            Memuat data nilai...
                                        </td>
                                    </tr>
                                ) : currentSiswa.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={8 + komponenList.length}
                                            className="py-12 text-center text-gray-400"
                                        >
                                            {searchQuery
                                                ? "Siswa tidak ditemukan."
                                                : "Belum ada data siswa."}
                                        </td>
                                    </tr>
                                ) : (
                                    currentSiswa.map((siswa, idx) => (
                                        <tr
                                            key={siswa.id}
                                            className="hover:bg-orange-50/30 transition-colors"
                                            style={{
                                                borderBottom:
                                                    "1px solid #fde0c8",
                                                background:
                                                    idx % 2 === 0
                                                        ? "#fff"
                                                        : "#fffaf6",
                                            }}
                                        >
                                            <td className="px-4 py-3 text-center text-gray-500">
                                                {startIndex + idx + 1}
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-gray-800">
                                                {siswa.nama}
                                            </td>
                                            <td className="px-4 py-3 text-center text-gray-600">
                                                {siswa.nis}
                                            </td>
                                            <td className="px-4 py-3 text-center text-gray-600">
                                                {siswa.nisn}
                                            </td>
                                            {komponenList.map((k) => (
                                                <td
                                                    key={`${siswa.id}-${k.id_komponen}`}
                                                    className="px-4 py-3 text-center text-gray-700"
                                                >
                                                    {siswa.nilai[
                                                        k.id_komponen
                                                    ] !== null &&
                                                    siswa.nilai[
                                                        k.id_komponen
                                                    ] !== undefined ? (
                                                        siswa.nilai[
                                                            k.id_komponen
                                                        ]
                                                    ) : (
                                                        <span className="text-gray-400">
                                                            —
                                                        </span>
                                                    )}
                                                </td>
                                            ))}
                                            <td className="px-4 py-3 text-center">
                                                <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-bold bg-orange-50 text-orange-800 border border-orange-200">
                                                    {siswa.nilai_rapor_pts ??
                                                        "—"}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-bold bg-orange-50 text-orange-800 border border-orange-200">
                                                    {siswa.nilai_rapor_pas ??
                                                        "—"}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-center whitespace-nowrap">
                                                <div className="flex justify-center gap-2">
                                                    <button
                                                        onClick={() => {
                                                            setSelectedSiswa(
                                                                siswa,
                                                            );
                                                            setShowDetail(true);
                                                        }}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-green-50 text-green-700 border border-green-200 hover:bg-green-100 transition-colors"
                                                    >
                                                        <Eye size={13} /> Detail
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setEditingSiswa(
                                                                siswa,
                                                            );
                                                            setShowEdit(true);
                                                        }}
                                                        disabled={
                                                            isReadOnly ||
                                                            !kategoriStatus?.configured
                                                        }
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                                        style={{
                                                            background:
                                                                !isReadOnly &&
                                                                kategoriStatus?.configured
                                                                    ? "#fff0e5"
                                                                    : "#e5e7eb",
                                                            border:
                                                                !isReadOnly &&
                                                                kategoriStatus?.configured
                                                                    ? "1px solid #f5870a"
                                                                    : "1px solid #d1d5db",
                                                            color:
                                                                !isReadOnly &&
                                                                kategoriStatus?.configured
                                                                    ? "#b35a08"
                                                                    : "#6b7280",
                                                        }}
                                                    >
                                                        {!kategoriStatus?.configured ? (
                                                            <>
                                                                <AlertCircle
                                                                    size={13}
                                                                />{" "}
                                                                Belum
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Pencil
                                                                    size={13}
                                                                />{" "}
                                                                Edit
                                                            </>
                                                        )}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                        {filteredSiswa.length > 0 && (
                            <div
                                className="flex items-center justify-between px-5 py-4 border-t bg-gray-50"
                                style={{ borderColor: "#fde0c8" }}
                            >
                                <span className="text-xs font-medium text-gray-500">
                                    Halaman {safePage} dari {totalPages}
                                </span>
                                <div className="flex items-center gap-1">
                                    <button
                                        onClick={() =>
                                            setCurrentPage((p) =>
                                                Math.max(1, p - 1),
                                            )
                                        }
                                        disabled={safePage === 1}
                                        className="w-9 h-9 flex items-center justify-center rounded-lg text-sm font-semibold border transition-all disabled:opacity-40"
                                        style={{
                                            borderColor: "#e5e7eb",
                                            color: "#6b7280",
                                        }}
                                    >
                                        «
                                    </button>
                                    <button
                                        onClick={() =>
                                            setCurrentPage((p) =>
                                                Math.min(totalPages, p + 1),
                                            )
                                        }
                                        disabled={safePage === totalPages}
                                        className="w-9 h-9 flex items-center justify-center rounded-lg text-sm font-semibold border transition-all disabled:opacity-40"
                                        style={{
                                            borderColor: "#e5e7eb",
                                            color: "#6b7280",
                                        }}
                                    >
                                        »
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <DetailModal
                isOpen={showDetail}
                onClose={() => setShowDetail(false)}
                siswa={selectedSiswa}
                komponenList={komponenList}
                currentKelompok={kelompokList.find(
                    (k) => k.id_kelompok === selectedKelompokId,
                )}
                canEdit={!!(!isReadOnly && kategoriStatus?.configured)}
                onEdit={() => {
                    setShowDetail(false);
                    setShowEdit(true);
                }}
            />
            <EditModal
                isOpen={showEdit}
                onClose={() => {
                    setShowEdit(false);
                    setEditingSiswa(null);
                }}
                siswa={editingSiswa}
                komponenList={komponenList}
                jenisPenilaianAktif={jenisPenilaianAktif}
                onSave={handleSaveNilai}
                isSaving={isSaving}
            />
            <ImportModal
                isOpen={showImport}
                onClose={() => setShowImport(false)}
                mapel={MAPEL_ALQURAN.find(
                    (m) => m.id_mapel === selectedMapelId,
                )}
                kelompok={kelompokList.find(
                    (k) => k.id_kelompok === selectedKelompokId,
                )}
                komponenList={komponenList}
                siswaList={siswaList}
                onSuccess={handleImportSuccess}
                onError={(msg) => setApiError(msg)}
            />
        </div>
    );
}