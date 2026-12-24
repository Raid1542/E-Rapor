/**
 * Nama File: useAbsensi.ts
 * Fungsi: Custom hook untuk semua logic Absensi GK.
 *         Seragam dengan useCatatanWali + fitur CSV error report.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    API, getHeaders, parseBackendError,
    validateAbsensi, validatePASvsPTS,
    SiswaAbsensi, AbsensiData, JenisPenilaian, StatusPeriode,
    ImportErrorAbsensi, ImportResponseDataAbsensi,
} from "./types";
import type { ModalConfig } from "./notif_modal";

export const useAbsensi = () => {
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
    const [absensiData, setAbsensiData] = useState<AbsensiData | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [dataLoading, setDataLoading] = useState(false);

    // ====== STATE: Edit Inline ======
    const [editingRows, setEditingRows] = useState<Set<number>>(new Set());
    const [editedData, setEditedData] = useState<Record<number, { sakit: number; izin: number; alpha: number }>>({});
    const [savingRows, setSavingRows] = useState<Set<number>>(new Set());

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
    const namaKelas = absensiData?.kelas || "";
    const siswaList = absensiData?.absensi || [];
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

    // ====== EFFECT: Fetch Absensi ======
    useEffect(() => {
        if (loading) return;
        const fetchAbsensi = async () => {
            setDataLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(`${API}/absensi/${jenisPenilaian}/${semesterAktif}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok) {
                    const err = await parseBackendError(res);
                    if (res.status === 403) { showModal({ type: "error", title: "Akses Ditolak", message: err.message }); return; }
                    throw new Error(err.message);
                }
                const data = await res.json();
                if (data.success) setAbsensiData(data.data);
            } catch (err: any) {
                showModal({ type: "error", title: "Gagal Memuat", message: err.message || "Gagal memuat data absensi." });
            } finally { setDataLoading(false); }
        };
        fetchAbsensi();
    }, [jenisPenilaian, semesterAktif, loading, showModal]);

    // ====== WARNING SEBELUM UNLOAD ======
    useEffect(() => {
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (editingRows.size > 0) { e.preventDefault(); e.returnValue = ""; }
        };
        window.addEventListener("beforeunload", handleBeforeUnload);
        return () => window.removeEventListener("beforeunload", handleBeforeUnload);
    }, [editingRows]);

    // ====== HANDLER: Edit ======
    const handleEdit = (siswaId: number) => {
        if (isReadOnly) {
            showModal({
                type: "warning",
                title: "Mode Baca Saja",
                message: readOnlyReason === "locked" ? "Periode sudah selesai dan data dikunci." : "Periode belum aktif."
            });
            return;
        }
        setEditingRows(prev => new Set(prev).add(siswaId));
        const siswa = siswaList.find(s => s.id_siswa === siswaId);
        if (siswa) {
            setEditedData(prev => ({
                ...prev,
                [siswaId]: { sakit: siswa.sakit || 0, izin: siswa.izin || 0, alpha: siswa.alpha || 0 }
            }));
        }
    };

    const handleCancelEdit = (siswaId: number) => {
        setEditingRows(prev => { const n = new Set(prev); n.delete(siswaId); return n; });
        setEditedData(prev => { const n = { ...prev }; delete n[siswaId]; return n; });
    };

    const handleInputChange = (siswaId: number, field: "sakit" | "izin" | "alpha", value: string) => {
        const numValue = Math.max(0, parseInt(value) || 0);
        setEditedData(prev => ({ ...prev, [siswaId]: { ...prev[siswaId], [field]: numValue } }));
    };

    // ====== HANDLER: Save ======
    const openConfirmSave = (siswaId: number) => {
        const data = editedData[siswaId];
        if (!data) return;
        const siswa = siswaList.find(s => s.id_siswa === siswaId);
        if (!siswa) return;

        const hasChanged = data.sakit !== siswa.sakit || data.izin !== siswa.izin || data.alpha !== siswa.alpha;
        if (!hasChanged) {
            showModal({ type: "warning", title: "Tidak Ada Perubahan", message: "Data absensi tidak berubah." });
            return;
        }

        const validationError = validateAbsensi(data.sakit, data.izin, data.alpha);
        if (validationError) {
            showModal({ type: "error", title: "Validasi Gagal", message: validationError });
            return;
        }

        if (jenisPenilaian === "PAS") {
            const ptsError = validatePASvsPTS(
                data.sakit, data.izin, data.alpha,
                siswa.pts_sakit || 0, siswa.pts_izin || 0, siswa.pts_alpha || 0
            );
            if (ptsError) {
                showModal({ type: "error", title: "Validasi Gagal", message: ptsError });
                return;
            }
        }

        showModal({
            type: "confirm",
            title: "Konfirmasi Penyimpanan",
            message: `Apakah Anda yakin ingin menyimpan absensi ${siswa.nama}?`,
            onConfirm: () => executeSave(siswaId)
        });
    };

    const executeSave = async (siswaId: number) => {
        const data = editedData[siswaId];
        if (!data) return;

        try {
            setSavingRows(prev => new Set(prev).add(siswaId));
            const token = localStorage.getItem("token");
            if (!token) { showModal({ type: "warning", title: "Sesi Habis", message: "Silakan login ulang." }); return; }

            const res = await fetch(`${API}/absensi`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    siswa_id: siswaId,
                    sakit: data.sakit,
                    izin: data.izin,
                    alpha: data.alpha,
                    jenis: jenisPenilaian,
                    semester: semesterAktif,
                })
            });

            const result = await res.json();
            if (res.ok && result.success) {
                setAbsensiData(prev => {
                    if (!prev?.absensi) return prev;
                    const newAbsensi = prev.absensi.map(s =>
                        s.id_siswa === siswaId ? { ...s, sakit: data.sakit, izin: data.izin, alpha: data.alpha, sudah_diinput: true } : s
                    );
                    return { ...prev, absensi: newAbsensi };
                });
                handleCancelEdit(siswaId);
                setTimeout(() => showModal({ type: "success", title: "Berhasil Disimpan!", message: `Absensi ${jenisPenilaian} berhasil disimpan.` }), 250);
            } else {
                showModal({ type: "error", title: "Gagal Menyimpan", message: result.message || "Terjadi kesalahan." });
            }
        } catch (err) {
            showModal({ type: "network", title: "Koneksi Gagal", message: "Tidak dapat terhubung ke server." });
        } finally {
            setSavingRows(prev => { const n = new Set(prev); n.delete(siswaId); return n; });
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
            const response = await fetch(`${API}/absensi/import-template?jenis=${jenisPenilaian}`, {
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
            a.download = `Template_Absensi_${namaKelas.replace(/[^a-z0-9]/gi, "_")}_${jenisPenilaian}.xlsx`;
            document.body.appendChild(a); a.click(); window.URL.revokeObjectURL(url); document.body.removeChild(a);
            closeImport();
            setTimeout(() => {
                if (!importManualCloseRef.current) {
                    showModal({ type: "success", title: "Template Berhasil Diunduh", message: "1. Buka file Excel\n2. Isi data absensi (Sakit, Izin, Alpha)\n3. Simpan file\n4. Upload kembali" });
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
    const downloadAbsensiErrorCSV = (errors: ImportErrorAbsensi[], periode: string) => {
        if (!errors || errors.length === 0) return;

        const headers = ['No', 'Baris Excel', 'NIS', 'Nama Siswa', 'Sakit', 'Izin', 'Alpha', 'Alasan Error'];
        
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
                err.sakit,
                err.izin,
                err.alpha,
                escapeField(err.alasan),
            ].join(',');
        });

        const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const dateStr = new Date().toISOString().split('T')[0];
        link.download = `error_import_absensi_${namaKelas.replace(/[^a-z0-9]/gi, '_')}_${periode.replace(/[^a-z0-9]/gi, '_')}_${dateStr}.csv`;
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
            const response = await fetch(`${API}/absensi/import?jenis=${jenisPenilaian}`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: formData
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Gagal mengimport absensi");

            const refreshRes = await fetch(`${API}/absensi/${jenisPenilaian}/${semesterAktif}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (refreshRes.ok) {
                const refreshData = await refreshRes.json();
                if (refreshData.success) setAbsensiData(refreshData.data);
            }

            closeImport();

            const importData = result.data as ImportResponseDataAbsensi | undefined;
            const errors = importData?.errors || [];
            const totalErrors = errors.length;

            let successMessage = result.message || '';
            if (totalErrors > 0) {
                successMessage += `\n\nDetail ${totalErrors} error akan diunduh dalam file CSV setelah Anda klik OK.`;
            }
            if (importData?.nis_duplikat_count && importData.nis_duplikat_count > 0) {
                successMessage += `\n\nDitemukan ${importData.nis_duplikat_count} NIS duplikat dan diabaikan.`;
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
                        ? () => downloadAbsensiErrorCSV(errors, importData?.periode || jenisPenilaian)
                        : undefined,
                });
            }, 500);
        } catch (err: any) {
            showModal({ type: "error", title: "Gagal Import", message: err.message || "Terjadi kesalahan." });
        } finally {
            setImporting(false);
        }
    };

    // ====== RETURN ======
    return {
        jenisPenilaian, statusPTS, statusPAS, semesterAktif, loading,
        isReadOnly, readOnlyReason,
        absensiData, namaKelas, siswaList, filteredSiswa, searchQuery, dataLoading,
        editingRows, editedData, savingRows,
        showImportModal, importClosing, importFile, importing, downloadingTemplate,
        importFileInputRef,
        modal,
        setSearchQuery,
        showModal, closeModal,
        handleEdit, handleCancelEdit, handleInputChange,
        openConfirmSave,
        openImportModal, closeImport,
        handleDownloadTemplate, handleImportFileChange, executeImport,
        setImportManualClose: (v: boolean) => { importManualCloseRef.current = v; },
    };
};