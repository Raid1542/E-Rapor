/*
 * Nama File: input_nilai_client.tsx
 * Fungsi: Induk Input Nilai Al-Qur'an — state, fetch, layout.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Lock, TrendingUp, CheckCircle2 } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal, { ModalConfig } from "./components/notif_modal";
import { FilterBar } from "./components/filter_bar";
import { NilaiTable } from "./components/nilai_table";
import { DetailModal, EditModal, ImportModal } from "./components/modals";
import { GlobalStyles } from "./components/ui";
import {
    API,
    roundNilai,
    getHeaders,
    parseBackendError,
    validateNilai,
    buildKonfigurasiWarningMessage,
    MapelItem,
    KelompokItem,
    KomponenPenilaian,
    SiswaNilai,
    StatusKategori,
} from "./components/types";

export default function InputNilaiAlquranClient() {
    const { showSessionExpired, handleLogout } = useSession();

    // Periode
    const [jenisPenilaianAktif, setJenisPenilaianAktif] = useState<
        "PTS" | "PAS" | null
    >(null);
    const [statusPTS, setStatusPTS] = useState<
        "aktif" | "nonaktif" | "selesai"
    >("nonaktif");
    const [statusPAS, setStatusPAS] = useState<
        "aktif" | "nonaktif" | "selesai"
    >("nonaktif");
    const [loading, setLoading] = useState(true);
    const isPeriodNotOpen =
        statusPTS === "nonaktif" && statusPAS === "nonaktif";
    const isPeriodLocked =
        (jenisPenilaianAktif === "PTS" && statusPTS === "selesai") ||
        (jenisPenilaianAktif === "PAS" && statusPAS === "selesai");
    const isReadOnly = isPeriodNotOpen || isPeriodLocked;
    const readOnlyReason: "not_open" | "locked" | null = isPeriodLocked
        ? "locked"
        : isPeriodNotOpen
          ? "not_open"
          : null;

    // Data
    const [kelompokList, setKelompokList] = useState<KelompokItem[]>([]);
    const [mapelList, setMapelList] = useState<MapelItem[]>([]);
    const [komponenList, setKomponenList] = useState<KomponenPenilaian[]>([]);
    const [selectedKelompok, setSelectedKelompok] = useState<number | null>(
        null,
    );
    const [selectedMapel, setSelectedMapel] = useState<number | null>(null);

    // Siswa
    const [siswaList, setSiswaList] = useState<SiswaNilai[]>([]);
    const [filteredSiswa, setFilteredSiswa] = useState<SiswaNilai[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [dataLoading, setDataLoading] = useState(false);

    // Konfigurasi
    const [statusKategori, setStatusKategori] = useState<StatusKategori | null>(
        null,
    );
    const konfigurasiBelumLengkap = statusKategori
        ? !statusKategori.configured
        : false;

    // Modal notif
    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    // Detail
    const [showDetail, setShowDetail] = useState(false);
    const [detailClosing, setDetailClosing] = useState(false);
    const [selectedSiswa, setSelectedSiswa] = useState<SiswaNilai | null>(null);

    // Edit
    const [showEdit, setShowEdit] = useState(false);
    const [editClosing, setEditClosing] = useState(false);
    const [editingSiswa, setEditingSiswa] = useState<SiswaNilai | null>(null);
    const [editingNilai, setEditingNilai] = useState<
        Record<number, number | null>
    >({});
    const [editingErrors, setEditingErrors] = useState<Record<number, string>>(
        {},
    );
    const [saving, setSaving] = useState(false);

    // Import
    const [showImportModal, setShowImportModal] = useState(false);
    const [importFile, setImportFile] = useState<File | null>(null);
    const [importClosing, setImportClosing] = useState(false);
    const [importing, setImporting] = useState(false);
    const [downloadingTemplate, setDownloadingTemplate] = useState(false);
    const importFileInputRef = useRef<HTMLInputElement>(null);

    // Fetch data awal
    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) {
                    showModal({
                        type: "warning",
                        title: "Sesi Tidak Valid",
                        message: "Silakan login terlebih dahulu.",
                    });
                    return;
                }
                const headers = { Authorization: `Bearer ${token}` };
                const [periodeRes, komponenRes, kelompokRes, mapelRes] =
                    await Promise.all([
                        fetch(`${API}/periode-aktif`, { headers }),
                        fetch(`${API}/atur-penilaian/komponen`, { headers }),
                        fetch(`${API}/kelompok`, { headers }),
                        fetch(`${API}/mapel-alquran`, { headers }),
                    ]);
                if (!periodeRes.ok || !komponenRes.ok || !kelompokRes.ok) {
                    const errRes = !periodeRes.ok
                        ? periodeRes
                        : !komponenRes.ok
                          ? komponenRes
                          : kelompokRes;
                    const err = await parseBackendError(errRes);
                    throw new Error(err.message);
                }
                const [periodeData, komponenData, kelompokData, mapelData] =
                    await Promise.all([
                        periodeRes.json(),
                        komponenRes.json(),
                        kelompokRes.json(),
                        mapelRes.json(),
                    ]);
                if (periodeData.success) {
                    const d = periodeData.data;
                    setStatusPTS(d.status_pts || "nonaktif");
                    setStatusPAS(d.status_pas || "nonaktif");
                    setJenisPenilaianAktif(d.jenis_penilaian_aktif || null);
                }
                setKomponenList(komponenData.data || []);
                setKelompokList(kelompokData.data || []);
                setMapelList(mapelData.success ? mapelData.data || [] : []);
            } catch (err: any) {
                showModal({
                    type: "network",
                    title: "Koneksi Gagal",
                    message: err.message || "Gagal memuat data.",
                });
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [showModal]);

    // Cek status konfigurasi
    const cekStatusKategori = useCallback(
        async (kelompokId: number, mapelId: number) => {
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(
                    `${API}/nilai/cek-status-kategori?mapel_id=${mapelId}&kelompok_id=${kelompokId}`,
                    { headers: { Authorization: `Bearer ${token}` } },
                );
                if (res.ok) {
                    const data = await res.json();
                    if (data.success) setStatusKategori(data.data);
                }
            } catch (err) {
                console.error("Error cekStatusKategori:", err);
            }
        },
        [],
    );

    // Fetch nilai siswa
    useEffect(() => {
        if (selectedKelompok === null || selectedMapel === null) {
            setSiswaList([]);
            setFilteredSiswa([]);
            setStatusKategori(null);
            return;
        }
        const fetchNilai = async () => {
            setDataLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(
                    `${API}/nilai/${selectedKelompok}/${selectedMapel}`,
                    { headers: { Authorization: `Bearer ${token}` } },
                );
                if (!res.ok) {
                    const err = await parseBackendError(res);
                    if (res.status === 403) {
                        showModal({
                            type: "error",
                            title: "Akses Ditolak",
                            message: err.message,
                        });
                        return;
                    }
                    throw new Error(err.message);
                }
                const data = await res.json();
                const mapped: SiswaNilai[] = (data.siswaList || []).map(
                    (s: any) => ({
                        id: s.id,
                        nama: s.nama,
                        nis: s.nis || "-",
                        nisn: s.nisn || "-",
                        nilai_rapor_pts: roundNilai(s.nilai_rapor_pts),
                        deskripsi_pts: s.deskripsi_pts ?? null,
                        is_locked_pts: s.is_locked_pts || false,
                        nilai_rapor_pas: roundNilai(s.nilai_rapor_pas),
                        deskripsi_pas: s.deskripsi_pas ?? null,
                        is_locked_pas: s.is_locked_pas || false,
                        nilai: Object.fromEntries(
                            Object.entries(s.nilai || {}).map(([k, v]) => [
                                Number(k),
                                roundNilai(v as number),
                            ]),
                        ),
                    }),
                );
                setSiswaList(mapped);
                setFilteredSiswa(mapped);
                cekStatusKategori(selectedKelompok, selectedMapel);
            } catch (err: any) {
                showModal({
                    type: "error",
                    title: "Gagal Memuat",
                    message: err.message || "Gagal memuat data nilai.",
                });
            } finally {
                setDataLoading(false);
            }
        };
        fetchNilai();
    }, [selectedKelompok, selectedMapel, cekStatusKategori, showModal]);

    // Search
    useEffect(() => {
        if (!searchQuery.trim()) {
            setFilteredSiswa(siswaList);
        } else {
            const q = searchQuery.toLowerCase().trim();
            setFilteredSiswa(
                siswaList.filter(
                    (s) =>
                        s.nama.toLowerCase().includes(q) ||
                        s.nis.toLowerCase().includes(q) ||
                        s.nisn.toLowerCase().includes(q),
                ),
            );
        }
    }, [searchQuery, siswaList]);

    // Handler nilai change
    const handleNilaiChange = (komponenId: number, value: string) => {
        if (value === "" || /^\d+$/.test(value)) {
            const newValue = value === "" ? null : parseInt(value, 10);
            setEditingNilai((prev) => ({ ...prev, [komponenId]: newValue }));
            if (editingErrors[komponenId]) {
                setEditingErrors((prev) => {
                    const n = { ...prev };
                    delete n[komponenId];
                    return n;
                });
            }
        }
    };
    const handleNilaiBlur = (komponenId: number) => {
        const nilai = editingNilai[komponenId];
        const error = validateNilai(nilai);
        if (error) {
            setEditingErrors((prev) => ({ ...prev, [komponenId]: error }));
            setEditingNilai((prev) => ({ ...prev, [komponenId]: null }));
        } else {
            setEditingErrors((prev) => {
                const n = { ...prev };
                delete n[komponenId];
                return n;
            });
        }
    };

    // Handler detail
    const handleDetail = (siswa: SiswaNilai) => {
        setSelectedSiswa(siswa);
        setShowDetail(true);
    };
    const closeDetail = () => {
        setDetailClosing(true);
        setTimeout(() => {
            setShowDetail(false);
            setDetailClosing(false);
        }, 200);
    };
    const closeEdit = () => {
        setEditClosing(true);
        setTimeout(() => {
            setShowEdit(false);
            setEditClosing(false);
            setEditingSiswa(null);
            setEditingErrors({});
        }, 200);
    };

    // Handler edit
    const handleEdit = (siswa: SiswaNilai) => {
        if (isReadOnly) {
            showModal({
                type: "warning",
                title: "Mode Baca Saja",
                message:
                    readOnlyReason === "locked"
                        ? "Periode sudah selesai dan data dikunci."
                        : "Periode belum aktif.",
            });
            return;
        }
        if (konfigurasiBelumLengkap && statusKategori) {
            showModal({
                type: "error",
                title: "Konfigurasi Belum Lengkap",
                message: buildKonfigurasiWarningMessage(statusKategori),
            });
            return;
        }
        if (jenisPenilaianAktif === "PTS" && siswa.is_locked_pts) {
            showModal({
                type: "warning",
                title: "Nilai PTS Terkunci",
                message:
                    "Nilai rapor PTS sudah dikunci dan tidak dapat diubah.",
            });
            return;
        }
        if (jenisPenilaianAktif === "PAS" && siswa.is_locked_pas) {
            showModal({
                type: "warning",
                title: "Nilai PAS Terkunci",
                message:
                    "Nilai rapor PAS sudah dikunci dan tidak dapat diubah.",
            });
            return;
        }
        setEditingSiswa(siswa);
        setEditingNilai({ ...siswa.nilai });
        setEditingErrors({});
        setShowEdit(true);
    };

    // Handler simpan
    const openConfirmSimpan = () => {
        if (!editingSiswa || !selectedMapel) return;

        const masihAdaError = Object.values(editingErrors).some((e) =>
            Boolean(e),
        );
        if (masihAdaError) {
            const msgs = Object.entries(editingErrors)
                .filter(([, e]) => Boolean(e))
                .map(([idStr, e]) => {
                    const nama =
                        komponenList.find(
                            (k) => k.id_komponen === Number(idStr),
                        )?.nama_komponen || idStr;
                    return `• ${nama}: ${e}`;
                });
            showModal({
                type: "error",
                title: "Nilai Tidak Valid",
                message: `Perbaiki dulu nilai ini:\n${msgs.join("\n")}\n\nAngka harus 0-100.`,
            });
            return;
        }

        const validationErrors: string[] = [];
        for (const [idStr, nilai] of Object.entries(editingNilai)) {
            if (nilai !== null) {
                const error = validateNilai(nilai);
                if (error) {
                    const nama =
                        komponenList.find(
                            (k) => k.id_komponen === Number(idStr),
                        )?.nama_komponen || idStr;
                    validationErrors.push(`• ${nama}: ${error}`);
                    setEditingErrors((prev) => ({
                        ...prev,
                        [Number(idStr)]: error,
                    }));
                }
            }
        }
        if (validationErrors.length > 0) {
            showModal({
                type: "error",
                title: "Nilai Tidak Valid",
                message: `Terdapat ${validationErrors.length} nilai tidak valid:\n${validationErrors.join("\n")}\nSilakan perbaiki.`,
            });
            return;
        }

        const hasChanged = Object.entries(editingNilai).some(
            ([idStr, nilaiBaru]) => {
                const lama = editingSiswa?.nilai[Number(idStr)];
                const lamaNorm =
                    lama === null || lama === undefined
                        ? null
                        : Math.round(parseFloat(String(lama)));
                const baruNorm =
                    nilaiBaru === null ? null : Math.round(nilaiBaru);
                return lamaNorm !== baruNorm;
            },
        );
        if (!hasChanged) {
            showModal({
                type: "warning",
                title: "Tidak Ada Perubahan",
                message: "Data yang Anda masukkan sama dengan data sebelumnya.",
            });
            return;
        }

        showModal({
            type: "confirm",
            title: "Konfirmasi Simpan",
            message: `Apakah Anda yakin ingin menyimpan nilai ${editingSiswa.nama}?`,
            onConfirm: executeSimpanNilai,
        });
    };

    const executeSimpanNilai = async () => {
        if (!editingSiswa || !selectedMapel) return;
        setSaving(true);
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(
                `${API}/nilai-komponen/${selectedMapel}/${editingSiswa.id}`,
                {
                    method: "PUT",
                    headers: {
                        ...getHeaders(),
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        nilai: editingNilai,
                        kelompok_id: selectedKelompok,
                    }),
                },
            );
            if (!res.ok) {
                const err = await res
                    .json()
                    .catch(() => ({ message: "Gagal menyimpan" }));
                throw new Error(err.message);
            }
            const data = await res.json();
            const updatedSiswa: SiswaNilai = {
                ...editingSiswa,
                nilai: editingNilai,
                nilai_rapor_pts: data.nilai_rapor_pts !== undefined ? roundNilai(data.nilai_rapor_pts) : editingSiswa.nilai_rapor_pts,
                deskripsi_pts: data.deskripsi_pts !== undefined ? (data.deskripsi_pts ?? null) : editingSiswa.deskripsi_pts,
                nilai_rapor_pas: data.nilai_rapor_pas !== undefined ? roundNilai(data.nilai_rapor_pas) : editingSiswa.nilai_rapor_pas,
                deskripsi_pas: data.deskripsi_pas !== undefined ? (data.deskripsi_pas ?? null) : editingSiswa.deskripsi_pas,
            };
            setSiswaList((prev) =>
                prev.map((s) => (s.id === editingSiswa.id ? updatedSiswa : s)),
            );
            setFilteredSiswa((prev) =>
                prev.map((s) => (s.id === editingSiswa.id ? updatedSiswa : s)),
            );
            const nama = editingSiswa.nama;
            setShowEdit(false);
            setEditClosing(false);
            setEditingSiswa(null);
            setEditingErrors({});
            setTimeout(
                () =>
                    showModal({
                        type: "success",
                        title: "Nilai Disimpan!",
                        message: `Nilai ${nama} berhasil disimpan.`,
                    }),
                250,
            );
        } catch (err: any) {
            setShowEdit(false);
            setEditClosing(false);
            setEditingSiswa(null);
            setEditingErrors({});
            setTimeout(
                () =>
                    showModal({
                        type: "error",
                        title: "Gagal Menyimpan",
                        message: err.message || "Gagal menyimpan nilai.",
                    }),
                250,
            );
        } finally {
            setSaving(false);
        }
    };

    // Handler import
    const openImportModal = () => {
        if (!selectedKelompok || !selectedMapel) {
            showModal({
                type: "warning",
                title: "Pilih Kelompok dan Mapel",
                message:
                    "Silakan pilih kelompok dan mata pelajaran terlebih dahulu.",
            });
            return;
        }
        if (isReadOnly) {
            showModal({
                type: "warning",
                title: "Mode Baca Saja",
                message:
                    readOnlyReason === "locked"
                        ? "Periode sudah selesai."
                        : "Periode belum aktif.",
            });
            return;
        }
        if (konfigurasiBelumLengkap && statusKategori) {
            showModal({
                type: "error",
                title: "Konfigurasi Belum Lengkap",
                message: buildKonfigurasiWarningMessage(statusKategori),
            });
            return;
        }
        setImportFile(null);
        if (importFileInputRef.current) importFileInputRef.current.value = "";
        setImportClosing(false);
        setShowImportModal(true);
    };
    const closeImport = () => {
        setImportClosing(true);
        setTimeout(() => {
            setShowImportModal(false);
            setImportClosing(false);
            setImportFile(null);
        }, 200);
    };

    const handleDownloadTemplate = async () => {
        if (!selectedKelompok || !selectedMapel) return;
        if (konfigurasiBelumLengkap && statusKategori) {
            showModal({
                type: "error",
                title: "Konfigurasi Belum Lengkap",
                message: buildKonfigurasiWarningMessage(statusKategori),
            });
            return;
        }
        setDownloadingTemplate(true);
        try {
            const token = localStorage.getItem("token");
            const response = await fetch(
                `${API}/nilai/import-template?mapel_id=${selectedMapel}&kelompok_id=${selectedKelompok}`,
                { headers: { Authorization: `Bearer ${token}` } },
            );
            if (!response.ok) {
                const err = await parseBackendError(response);
                throw new Error(err.message);
            }
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `Template_Nilai_Alquran_Kelompok_${selectedKelompok}_Mapel_${selectedMapel}.xlsx`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            closeImport();
            setTimeout(
                () =>
                    showModal({
                        type: "success",
                        title: "Template Berhasil Diunduh",
                        message:
                            "1. Buka file Excel\n2. Isi nilai (0-100, bilangan bulat)\n3. Kosongkan sel jika nilai belum ada (data lama aman)\n4. Upload kembali file ini",
                    }),
                300,
            );
        } catch (err: any) {
            setShowImportModal(false);
            setTimeout(
                () =>
                    showModal({
                        type: "error",
                        title: "Gagal Mengunduh",
                        message: err.message,
                    }),
                300,
            );
        } finally {
            setDownloadingTemplate(false);
        }
    };

    const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.name.match(/\.(xlsx|xls)$/i)) {
            showModal({
                type: "warning",
                title: "Format Tidak Valid",
                message: "Silakan upload file Excel (.xlsx atau .xls)",
            });
            setImportFile(null);
            if (importFileInputRef.current)
                importFileInputRef.current.value = "";
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            showModal({
                type: "warning",
                title: "File Terlalu Besar",
                message: "Ukuran file maksimal 10MB",
            });
            setImportFile(null);
            if (importFileInputRef.current)
                importFileInputRef.current.value = "";
            return;
        }
        setImportFile(file);
    };

    const executeImportNilai = async () => {
        if (!importFile || !selectedKelompok || !selectedMapel) return;
        setImporting(true);
        try {
            const token = localStorage.getItem("token");
            const formData = new FormData();
            formData.append("file", importFile);
            const response = await fetch(
                `${API}/nilai/import?mapel_id=${selectedMapel}&kelompok_id=${selectedKelompok}`,
                {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}` },
                    body: formData,
                },
            );
            const data = await response.json();
            if (!response.ok)
                throw new Error(data.message || "Gagal mengimport nilai");
            const refreshRes = await fetch(
                `${API}/nilai/${selectedKelompok}/${selectedMapel}`,
                { headers: { Authorization: `Bearer ${token}` } },
            );
            if (refreshRes.ok) {
                const refreshData = await refreshRes.json();
                const mapped: SiswaNilai[] = (refreshData.siswaList || []).map(
                    (s: any) => ({
                        id: s.id,
                        nama: s.nama,
                        nis: s.nis || "-",
                        nisn: s.nisn || "-",
                        nilai_rapor_pts: roundNilai(s.nilai_rapor_pts),
                        deskripsi_pts: s.deskripsi_pts ?? null,
                        is_locked_pts: s.is_locked_pts || false,
                        nilai_rapor_pas: roundNilai(s.nilai_rapor_pas),
                        deskripsi_pas: s.deskripsi_pas ?? null,
                        is_locked_pas: s.is_locked_pas || false,
                        nilai: Object.fromEntries(
                            Object.entries(s.nilai || {}).map(([k, v]) => [
                                Number(k),
                                roundNilai(v as number),
                            ]),
                        ),
                    }),
                );
                setSiswaList(mapped);
                setFilteredSiswa(mapped);
            }
            closeImport();
            setTimeout(
                () =>
                    showModal({
                        type: "success",
                        title: "Import Berhasil!",
                        message: data.message || "Nilai berhasil diimport.",
                    }),
                300,
            );
        } catch (err: any) {
            showModal({
                type: "error",
                title: "Gagal Import",
                message:
                    err.message || "Terjadi kesalahan saat mengimport nilai.",
            });
        } finally {
            setImporting(false);
        }
    };

    // 🔧 Loading state DIHAPUS — langsung render konten

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />
            {modal && <NotifModal modal={modal} onClose={closeModal} />}
            {showSessionExpired && (
                <SessionExpiredModal onConfirm={handleLogout} />
            )}

            <DetailModal
                isOpen={showDetail}
                closing={detailClosing}
                siswa={selectedSiswa}
                kelompokList={kelompokList}
                selectedKelompok={selectedKelompok}
                komponenList={komponenList}
                statusPTS={statusPTS}
                statusPAS={statusPAS}
                isReadOnly={isReadOnly}
                konfigurasiBelumLengkap={konfigurasiBelumLengkap}
                onClose={closeDetail}
                onEdit={handleEdit}
            />
            <EditModal
                isOpen={showEdit}
                closing={editClosing}
                siswa={editingSiswa}
                komponenList={komponenList}
                jenisPenilaianAktif={jenisPenilaianAktif}
                editingNilai={editingNilai}
                editingErrors={editingErrors}
                saving={saving}
                onClose={closeEdit}
                onNilaiChange={handleNilaiChange}
                onNilaiBlur={handleNilaiBlur}
                onConfirmSave={openConfirmSimpan}
            />
            <ImportModal
                isOpen={showImportModal}
                closing={importClosing}
                selectedKelompok={selectedKelompok}
                selectedMapel={selectedMapel}
                kelompokList={kelompokList}
                mapelList={mapelList}
                jenisPenilaianAktif={jenisPenilaianAktif}
                importFile={importFile}
                importing={importing}
                downloadingTemplate={downloadingTemplate}
                onClose={closeImport}
                onFileChange={handleImportFileChange}
                onDownloadTemplate={handleDownloadTemplate}
                onImport={executeImportNilai}
                fileInputRef={importFileInputRef}
            />

            <div className="p-3 sm:p-6">
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        Input Nilai{" "}
                        <span className="text-orange-600">Al-Qur'an</span>
                    </h1>
                    <p className="mt-1 text-sm text-gray-600">
                        Kelola nilai komponen & rapor siswa per kelompok
                    </p>
                </div>

                <FilterBar
                    selectedKelompok={selectedKelompok}
                    setSelectedKelompok={setSelectedKelompok}
                    selectedMapel={selectedMapel}
                    setSelectedMapel={setSelectedMapel}
                    kelompokList={kelompokList}
                    mapelList={mapelList}
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    isReadOnly={isReadOnly}
                    konfigurasiBelumLengkap={konfigurasiBelumLengkap}
                    onImportClick={openImportModal}
                    filteredSiswa={filteredSiswa}
                    siswaList={siswaList}
                />

                <div className="mb-6 space-y-3">
                    {isReadOnly && (
                        <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100">
                                <Lock className="h-4 w-4 text-gray-500" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-gray-700">
                                    {readOnlyReason === "locked"
                                        ? "Periode Penilaian Selesai"
                                        : "Periode Penilaian Belum Aktif"}
                                </p>
                                <p className="mt-0.5 text-xs text-gray-500">
                                    {readOnlyReason === "locked"
                                        ? "Konfigurasi kategori dan bobot sudah dikunci."
                                        : "Periode penilaian belum aktif. Silakan hubungi admin."}
                                </p>
                            </div>
                        </div>
                    )}
                    {jenisPenilaianAktif === "PTS" && (
                        <div className="flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100">
                                <TrendingUp className="h-4 w-4 text-orange-700" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-orange-800">
                                    Mode Input: PTS (Penilaian Tengah Semester)
                                </p>
                                <p className="mt-0.5 text-xs text-gray-600">
                                    Sistem otomatis menetapkan{" "}
                                    <strong>PTS = 100%</strong>. Hanya komponen
                                    PTS yang dapat diisi.
                                </p>
                            </div>
                        </div>
                    )}
                    {jenisPenilaianAktif === "PAS" && (
                        <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-green-100">
                                <CheckCircle2 className="h-4 w-4 text-green-700" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-green-800">
                                    Mode Input: PAS (Penilaian Akhir Semester)
                                </p>
                                <p className="mt-0.5 text-xs text-gray-600">
                                    Komponen PTS terkunci. Hanya UH & PAS yang
                                    dapat diisi.
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                <NilaiTable
                    dataLoading={dataLoading}
                    currentSiswa={filteredSiswa}
                    komponenList={komponenList}
                    jenisPenilaianAktif={jenisPenilaianAktif}
                    isReadOnly={isReadOnly}
                    konfigurasiBelumLengkap={konfigurasiBelumLengkap}
                    searchQuery={searchQuery}
                    onDetail={handleDetail}
                    onEdit={handleEdit}
                />
            </div>
        </div>
    );
}