/**
 * Nama File: useCatatanWali.ts
 * Fungsi: Custom hook untuk semua logic Catatan Wali GK.
 *         Struktur seragam dengan useInputNilai.
 *         Include fitur download CSV error report saat import gagal.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 * Update: 20 Des 2026 - Tambah setTimeout 250ms di executeSave (seragam input nilai)
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    API, getHeaders, parseBackendError,
    validateCatatan, validateNaikTingkat, isNaikTingkatActive,
    SiswaCatatan, CatatanData, JenisPenilaian, StatusPeriode, KeputusanNaik,
    ImportError, ImportResponseData,
} from "./types";
import type { ModalConfig } from "./notif_modal";

export const useCatatanWali = () => {
    const router = useRouter();

    // ====== STATE: Periode ======
    const [jenisPenilaian, setJenisPenilaian] = useState<JenisPenilaian>("PTS");
    const [statusPTS, setStatusPTS] = useState<StatusPeriode>("nonaktif");
    const [statusPAS, setStatusPAS] = useState<StatusPeriode>("nonaktif");
    const [semesterAktif, setSemesterAktif] = useState<string>("Ganjil");
    const [loading, setLoading] = useState(true);

    const isPeriodNotOpen = statusPTS === "nonaktif" && statusPAS === "nonaktif";
    const isPeriodLocked = (jenisPenilaian === "PTS" && statusPTS === "selesai") || (jenisPenilaian === "PAS" && statusPAS === "selesai");
    const isReadOnly = isPeriodNotOpen || isPeriodLocked;
    const readOnlyReason: "not_open" | "locked" | null = isPeriodLocked ? "locked" : isPeriodNotOpen ? "not_open" : null;

    // ====== STATE: Data ======
    const [catatanData, setCatatanData] = useState<CatatanData | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [dataLoading, setDataLoading] = useState(false);

    // ====== STATE: Edit ======
    const [showEdit, setShowEdit] = useState(false);
    const [editClosing, setEditClosing] = useState(false);
    const [editingSiswa, setEditingSiswa] = useState<SiswaCatatan | null>(null);
    const [editData, setEditData] = useState<{ catatan_wali_kelas: string; naik_tingkat: KeputusanNaik }>({
        catatan_wali_kelas: "",
        naik_tingkat: null,
    });
    const [originalData, setOriginalData] = useState<typeof editData | null>(null);
    const [saving, setSaving] = useState(false);

    // ====== STATE: Import ======
    const [showImportModal, setShowImportModal] = useState(false);
    const [importClosing, setImportClosing] = useState(false);
    const [importFile, setImportFile] = useState<File | null>(null);
    const [importing, setImporting] = useState(false);
    const [downloadingTemplate, setDownloadingTemplate] = useState(false);
    const importFileInputRef = useRef<HTMLInputElement>(null);
    const importManualCloseRef = useRef(false);

    // ====== STATE: Modal ======
    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    // ====== COMPUTED ======
    const namaKelas = catatanData?.kelas || "";
    const siswaList = catatanData?.data || [];
    const isPASGenap = isNaikTingkatActive(jenisPenilaian, semesterAktif);

    const filteredSiswa = siswaList.filter(s => {
        const q = searchQuery.toLowerCase();
        return s.nama.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q) || s.nisn.toLowerCase().includes(q);
    });

    // ====== EFFECT: Fetch Tahun Ajaran ======
    useEffect(() => {
        const fetchTA = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) { router.replace("/"); return; }
                const res = await fetch(`${API}/tahun-ajaran/aktif`, { headers: { Authorization: `Bearer ${token}` } });
                if (!res.ok) {
                    const err = await parseBackendError(res);
                    throw new Error(err.message);
                }
                const data = await res.json();
                if (data.success) {
                    const d = data.data;
                    setStatusPTS(d.status_pts || "nonaktif");
                    setStatusPAS(d.status_pas || "nonaktif");
                    setSemesterAktif(d.semester || "Ganjil");
                    if (d.status_pts === "aktif") setJenisPenilaian("PTS");
                    else if (d.status_pas === "aktif") setJenisPenilaian("PAS");
                    else if (d.status_pts === "selesai") setJenisPenilaian("PTS");
                    else if (d.status_pas === "selesai") setJenisPenilaian("PAS");
                }
            } catch (err: any) {
                showModal({ type: "network", title: "Koneksi Gagal", message: err.message || "Gagal memuat data." });
            } finally { setLoading(false); }
        };
        fetchTA();
    }, [router, showModal]);

    // ====== EFFECT: Fetch Catatan ======
    useEffect(() => {
        if (loading) return;
        const fetchCatatan = async () => {
            setDataLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(`${API}/catatan-wali-kelas/${jenisPenilaian}/${semesterAktif}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok) {
                    const err = await parseBackendError(res);
                    if (res.status === 403 && err.code === "NOT_ASSIGNED") {
                        showModal({ type: "error", title: "Akses Ditolak", message: "Anda belum ditugaskan sebagai wali kelas." });
                        return;
                    }
                    throw new Error(err.message);
                }
                const data = await res.json();
                if (data.success) setCatatanData(data);
            } catch (err: any) {
                showModal({ type: "error", title: "Gagal Memuat", message: err.message || "Gagal memuat data catatan." });
            } finally { setDataLoading(false); }
        };
        fetchCatatan();
    }, [jenisPenilaian, semesterAktif, loading, showModal]);

    // ====== EFFECT: Search ======
    useEffect(() => {
        // Auto filter (tanpa pagination di hook, pagination di table)
    }, [searchQuery]);

    // ====== HANDLER: Edit ======
    const handleEdit = (siswa: SiswaCatatan) => {
        if (isReadOnly) {
            showModal({
                type: "warning",
                title: "Mode Baca Saja",
                message: readOnlyReason === "locked" ? "Periode sudah selesai dan data dikunci." : "Periode belum aktif.",
            });
            return;
        }
        setEditingSiswa(siswa);
        setEditData({ catatan_wali_kelas: siswa.catatan_wali_kelas || "", naik_tingkat: siswa.naik_tingkat });
        setOriginalData({ catatan_wali_kelas: siswa.catatan_wali_kelas || "", naik_tingkat: siswa.naik_tingkat });
        setShowEdit(true);
    };

    const closeEdit = () => {
        setEditClosing(true);
        setTimeout(() => {
            setShowEdit(false); setEditClosing(false);
            setEditingSiswa(null); setOriginalData(null);
        }, 200);
    };

    const handleChange = (field: "catatan_wali_kelas" | "naik_tingkat", value: string) => {
        setEditData(prev => ({
            ...prev,
            [field]: field === "naik_tingkat" ? (value === "" ? null : value as "ya" | "tidak") : value,
        }));
    };

    // ====== HANDLER: Save ======
    const openConfirmSave = () => {
        if (!editingSiswa || !originalData) return;

        const hasChanges = isPASGenap
            ? (editData.catatan_wali_kelas !== originalData.catatan_wali_kelas || editData.naik_tingkat !== originalData.naik_tingkat)
            : (editData.catatan_wali_kelas !== originalData.catatan_wali_kelas);

        if (!hasChanges) {
            showModal({ type: "warning", title: "Tidak Ada Perubahan", message: "Data tidak berubah." });
            return;
        }

        const catatanError = validateCatatan(editData.catatan_wali_kelas);
        if (catatanError) {
            showModal({ type: "error", title: "Validasi Gagal", message: catatanError });
            return;
        }

        const naikError = validateNaikTingkat(editData.naik_tingkat, isPASGenap);
        if (naikError) {
            showModal({ type: "error", title: "Validasi Gagal", message: naikError });
            return;
        }

        showModal({
            type: "confirm",
            title: "Konfirmasi Penyimpanan",
            message: `Apakah Anda yakin ingin menyimpan catatan untuk ${editingSiswa.nama}?`,
            onConfirm: executeSave,
        });
    };

    const executeSave = async () => {
        if (!editingSiswa) return;
        setSaving(true);
        try {
            const token = localStorage.getItem("token");
            if (!token) {
                showModal({ type: "warning", title: "Sesi Habis", message: "Silakan login ulang." });
                return;
            }

            const payload: any = {
                catatan_wali_kelas: editData.catatan_wali_kelas.trim(),
                naik_tingkat: isPASGenap ? editData.naik_tingkat : null,
            };

            const res = await fetch(`${API}/catatan-wali-kelas/${editingSiswa.id_siswa}/${jenisPenilaian}/${semesterAktif}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify(payload),
            });

            const result = await res.json();
            if (res.ok && result.success) {
                setCatatanData(prev => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        data: prev.data.map(s =>
                            s.id_siswa === editingSiswa.id_siswa
                                ? { ...s, catatan_wali_kelas: payload.catatan_wali_kelas, naik_tingkat: payload.naik_tingkat }
                                : s
                        ),
                    };
                });
                closeEdit();
                // ✅ FIX: Tambah setTimeout 250ms (seragam dengan input nilai GK)
                setTimeout(() => showModal({ type: "success", title: "Berhasil Disimpan!", message: "Catatan wali kelas berhasil disimpan." }), 250);
            } else {
                closeEdit();
                // ✅ FIX: Tambah setTimeout 250ms (seragam dengan input nilai GK)
                setTimeout(() => showModal({ type: "error", title: "Gagal Menyimpan", message: result.message || "Terjadi kesalahan." }), 250);
            }
        } catch (err) {
            closeEdit();
            // ✅ FIX: Tambah setTimeout 250ms (seragam dengan input nilai GK)
            setTimeout(() => showModal({ type: "network", title: "Koneksi Gagal", message: "Tidak dapat terhubung ke server." }), 250);
        } finally {
            setSaving(false);
        }
    };

    // ====== HANDLER: Import ======
    const openImportModal = () => {
        if (isReadOnly) {
            showModal({ type: "warning", title: "Mode Baca Saja", message: readOnlyReason === "locked" ? "Periode sudah selesai." : "Periode belum aktif." });
            return;
        }
        setImportFile(null);
        if (importFileInputRef.current) importFileInputRef.current.value = "";
        setImportClosing(false);
        importManualCloseRef.current = false;
        setShowImportModal(true);
    };

    const closeImport = () => {
        setImportClosing(true);
        setTimeout(() => { setShowImportModal(false); setImportClosing(false); setImportFile(null); }, 200);
    };

    const handleDownloadTemplate = async () => {
        setDownloadingTemplate(true);
        try {
            const token = localStorage.getItem("token");
            const response = await fetch(`${API}/catatan-wali-kelas/import-template?jenis=${jenisPenilaian}&semester=${semesterAktif}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!response.ok) {
                const err = await parseBackendError(response);
                throw new Error(err.message);
            }
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `Template_Catatan_Wali_${namaKelas.replace(/[^a-z0-9]/gi, "_")}_${jenisPenilaian}_${semesterAktif}.xlsx`;
            document.body.appendChild(a); a.click(); window.URL.revokeObjectURL(url); document.body.removeChild(a);
            closeImport();
            setTimeout(() => {
                if (!importManualCloseRef.current) {
                    showModal({ type: "success", title: "Template Berhasil Diunduh", message: "1. Buka file Excel\n2. Isi catatan wali kelas\n3. Simpan file\n4. Upload kembali" });
                }
            }, 500);
        } catch (err: any) {
            setShowImportModal(false);
            setTimeout(() => showModal({ type: "error", title: "Gagal Mengunduh", message: err.message }), 300);
        } finally { setDownloadingTemplate(false); }
    };

    const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.name.match(/\.(xlsx|xls)$/i)) {
            showModal({ type: "warning", title: "Format Tidak Valid", message: "Silakan upload file Excel (.xlsx atau .xls)" });
            setImportFile(null);
            if (importFileInputRef.current) importFileInputRef.current.value = "";
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            showModal({ type: "warning", title: "File Terlalu Besar", message: "Ukuran file maksimal 10MB" });
            setImportFile(null);
            if (importFileInputRef.current) importFileInputRef.current.value = "";
            return;
        }
        setImportFile(file);
    };

    // ====== HANDLER: Download CSV Error Report ======
    const downloadCatatanErrorCSV = (errors: ImportError[], periode: string) => {
        if (!errors || errors.length === 0) return;

        const headers = ['No', 'Baris Excel', 'NIS', 'Nama Siswa', 'Catatan yang Diinput', 'Alasan Error'];
        
        const rows = errors.map((err, index) => {
            const escapeField = (val: string | number) => {
                const str = String(val ?? '');
                if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                    return `"${str.replace(/"/g, '""')}"`;
                }
                return str;
            };
            return [
                index + 1,
                err.row,
                escapeField(err.nis),
                escapeField(err.nama),
                escapeField(err.catatan),
                escapeField(err.alasan),
            ].join(',');
        });

        const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const dateStr = new Date().toISOString().split('T')[0];
        link.download = `error_import_catatan_wali_${namaKelas.replace(/[^a-z0-9]/gi, '_')}_${periode.replace(/[^a-z0-9]/gi, '_')}_${dateStr}.csv`;
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    // ====== HANDLER: Execute Import ======
    const executeImport = async () => {
        if (!importFile) {
            showModal({ type: "warning", title: "File Belum Dipilih", message: "Silakan pilih file Excel." });
            return;
        }
        setImporting(true);
        try {
            const token = localStorage.getItem("token");
            const formData = new FormData();
            formData.append("file", importFile);
            const response = await fetch(`${API}/catatan-wali-kelas/import?jenis=${jenisPenilaian}&semester=${semesterAktif}`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: formData,
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Gagal mengimport catatan");

            const refreshRes = await fetch(`${API}/catatan-wali-kelas/${jenisPenilaian}/${semesterAktif}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (refreshRes.ok) {
                const refreshData = await refreshRes.json();
                if (refreshData.success) setCatatanData(refreshData);
            }

            closeImport();

            const importData = result.data as ImportResponseData | undefined;
            const errors = importData?.errors || [];
            const totalErrors = errors.length;

            // ✅ FIX: Download CSV SETELAH user klik OK (bukan otomatis)
            let successMessage = result.message || '';
            if (totalErrors > 0) {
                successMessage += `\n\nDetail ${totalErrors} error akan diunduh dalam file CSV setelah Anda klik OK.`;
            }
            if (importData?.nis_duplikat_count && importData.nis_duplikat_count > 0) {
                successMessage += `\n\nDitemukan ${importData.nis_duplikat_count} NIS duplikat dan diabaikan.`;
            }
            if (importData?.nisn_duplikat_count && importData.nisn_duplikat_count > 0) {
                successMessage += `\n\nDitemukan ${importData.nisn_duplikat_count} NISN duplikat dan diabaikan.`;
            }
            if (importData?.pesan_penting) {
                successMessage += `\n\n${importData.pesan_penting}`;
            }

            setTimeout(() => {
                showModal({
                    type: totalErrors > 0 ? "warning" : "success",
                    title: totalErrors > 0 ? "Import Selesai (Ada Error)" : "Import Berhasil!",
                    message: successMessage,
                    onConfirm: totalErrors > 0 
                        ? () => downloadCatatanErrorCSV(errors, importData?.periode || `${jenisPenilaian}_${semesterAktif}`)
                        : undefined,
                });
            }, 500);
        } catch (err: any) {
            showModal({ type: "error", title: "Gagal Import", message: err.message || "Terjadi kesalahan saat mengimport catatan." });
        } finally {
            setImporting(false);
        }
    };

    // ====== RETURN ======
    return {
        jenisPenilaian, statusPTS, statusPAS, semesterAktif, loading,
        isReadOnly, readOnlyReason,
        catatanData, namaKelas, siswaList, filteredSiswa, searchQuery, dataLoading,
        isPASGenap,
        showEdit, editClosing, editingSiswa, editData, saving,
        showImportModal, importClosing, importFile, importing, downloadingTemplate,
        importFileInputRef,
        modal,
        setSearchQuery,
        showModal, closeModal,
        handleEdit, closeEdit, handleChange,
        openConfirmSave,
        openImportModal, closeImport,
        handleDownloadTemplate, handleImportFileChange, executeImport,
        setImportManualClose: (v: boolean) => { importManualCloseRef.current = v; },
    };
};