/**
 * Nama File: useKokurikuler.ts
 * Fungsi: Custom hook untuk semua logic Kokurikuler GK.
 *         Seragam dengan useCatatanWali + fitur CSV error report.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    API, getHeaders, parseBackendError, validateNilai, getAspekUntukPeriode,
    SiswaKokurikuler, KokurikulerData, JenisPenilaian, StatusPeriode, JudulProyek,
    ImportErrorKokurikuler, ImportResponseDataKokurikuler,
} from "./types";
import type { ModalConfig } from "./notif_modal";

export const useKokurikuler = () => {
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
    const [kokurikulerData, setKokurikulerData] = useState<KokurikulerData | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [dataLoading, setDataLoading] = useState(false);

    // ====== STATE: Judul Proyek ======
    const [judulProyek, setJudulProyek] = useState<JudulProyek>({ id_judul_proyek: null, judul: "" });
    const [showProyekModal, setShowProyekModal] = useState(false);
    const [proyekClosing, setProyekClosing] = useState(false);
    const [proyekInput, setProyekInput] = useState("");
    const [savingProyek, setSavingProyek] = useState(false);

    // ====== STATE: Edit Inline ======
    const [editingRows, setEditingRows] = useState<Set<number>>(new Set());
    const [editedData, setEditedData] = useState<Record<number, Record<number, number | null>>>({});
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
    const namaKelas = kokurikulerData?.kelas || "";
    const siswaList = kokurikulerData?.data || [];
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

    // ====== EFFECT: Fetch Kokurikuler ======
    useEffect(() => {
        if (loading) return;
        const fetchKokurikuler = async () => {
            setDataLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(`${API}/kokurikuler`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok) {
                    const err = await parseBackendError(res);
                    if (res.status === 403) { showModal({ type: "error", title: "Akses Ditolak", message: err.message }); return; }
                    throw new Error(err.message);
                }
                const data = await res.json();
                if (data.success) setKokurikulerData(data);
            } catch (err: any) {
                showModal({ type: "error", title: "Gagal Memuat", message: err.message || "Gagal memuat data kokurikuler." });
            } finally { setDataLoading(false); }
        };
        fetchKokurikuler();
    }, [jenisPenilaian, loading, showModal]);

    // ====== EFFECT: Fetch Judul Proyek ======
    useEffect(() => {
        if (loading || jenisPenilaian !== "PAS") return;
        const fetchProyek = async () => {
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(`${API}/kokurikuler/judul-proyek`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    const data = await res.json();
                    if (data.success) setJudulProyek(data.data);
                }
            } catch (err) {
                console.error("Error fetch judul proyek:", err);
            }
        };
        fetchProyek();
    }, [jenisPenilaian, loading]);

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
        const siswa = siswaList.find(s => s.id === siswaId);
        if (siswa) {
            const aspekUntukEdit = getAspekUntukPeriode(jenisPenilaian);
            const edited: Record<number, number | null> = {};
            aspekUntukEdit.forEach(aspek => {
                edited[aspek.id] = siswa.nilai[aspek.id]?.nilai ?? null;
            });
            setEditedData(prev => ({ ...prev, [siswaId]: edited }));
        }
    };

    const handleCancelEdit = (siswaId: number) => {
        setEditingRows(prev => { const n = new Set(prev); n.delete(siswaId); return n; });
        setEditedData(prev => { const n = { ...prev }; delete n[siswaId]; return n; });
    };

    const handleInputChange = (siswaId: number, aspekId: number, value: string) => {
        const numValue = value === "" ? null : Math.max(0, parseInt(value) || 0);
        setEditedData(prev => ({
            ...prev,
            [siswaId]: { ...prev[siswaId], [aspekId]: numValue }
        }));
    };

    // ====== HANDLER: Save ======
    const openConfirmSave = (siswaId: number) => {
        const data = editedData[siswaId];
        if (!data) return;
        const siswa = siswaList.find(s => s.id === siswaId);
        if (!siswa) return;

        const aspekUntukEdit = getAspekUntukPeriode(jenisPenilaian);
        const hasChanged = aspekUntukEdit.some(aspek => {
            const lama = siswa.nilai[aspek.id]?.nilai ?? null;
            const baru = data[aspek.id] ?? null;
            return lama !== baru;
        });

        if (!hasChanged) {
            showModal({ type: "warning", title: "Tidak Ada Perubahan", message: "Data nilai tidak berubah." });
            return;
        }

        for (const [aspekIdStr, nilai] of Object.entries(data)) {
            if (nilai !== null) {
                const error = validateNilai(nilai);
                if (error) {
                    const aspek = aspekUntukEdit.find(a => a.id === parseInt(aspekIdStr));
                    showModal({ type: "error", title: "Validasi Gagal", message: `${aspek?.nama}: ${error}` });
                    return;
                }
            }
        }

        showModal({
            type: "confirm",
            title: "Konfirmasi Penyimpanan",
            message: `Apakah Anda yakin ingin menyimpan nilai kokurikuler ${siswa.nama}?`,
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

            const aspekUntukEdit = getAspekUntukPeriode(jenisPenilaian);
            let successCount = 0;

            for (const aspek of aspekUntukEdit) {
                const nilai = data[aspek.id];
                if (nilai === null || nilai === undefined) continue;

                const res = await fetch(`${API}/kokurikuler/${siswaId}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                    body: JSON.stringify({
                        aspek_id: aspek.id,
                        nilai: nilai,
                    })
                });

                if (res.ok) successCount++;
            }

            if (successCount > 0) {
                const refreshRes = await fetch(`${API}/kokurikuler`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (refreshRes.ok) {
                    const refreshData = await refreshRes.json();
                    if (refreshData.success) setKokurikulerData(refreshData);
                }
                handleCancelEdit(siswaId);
                setTimeout(() => showModal({ type: "success", title: "Berhasil Disimpan!", message: `Nilai kokurikuler berhasil disimpan.` }), 250);
            } else {
                showModal({ type: "error", title: "Gagal Menyimpan", message: "Tidak ada nilai yang berhasil disimpan." });
            }
        } catch (err) {
            showModal({ type: "network", title: "Koneksi Gagal", message: "Tidak dapat terhubung ke server." });
        } finally {
            setSavingRows(prev => { const n = new Set(prev); n.delete(siswaId); return n; });
        }
    };

    // ====== HANDLER: Judul Proyek ======
    const openProyekModal = () => {
        if (jenisPenilaian !== "PAS") {
            showModal({ type: "warning", title: "Hanya PAS", message: "Judul proyek hanya bisa diisi saat periode PAS aktif." });
            return;
        }
        setProyekInput(judulProyek.judul || "");
        setShowProyekModal(true);
    };

    const closeProyekModal = () => {
        setProyekClosing(true);
        setTimeout(() => { setShowProyekModal(false); setProyekClosing(false); }, 200);
    };

    const executeSaveProyek = async () => {
        if (!proyekInput.trim()) {
            showModal({ type: "warning", title: "Judul Kosong", message: "Judul proyek tidak boleh kosong." });
            return;
        }
        if (proyekInput.trim().length > 255) {
            showModal({ type: "error", title: "Terlalu Panjang", message: "Judul proyek maksimal 255 karakter." });
            return;
        }

        setSavingProyek(true);
        try {
            const token = localStorage.getItem("token");
            if (!token) { showModal({ type: "warning", title: "Sesi Habis", message: "Silakan login ulang." }); return; }

            const res = await fetch(`${API}/kokurikuler/judul-proyek`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ judul: proyekInput.trim() })
            });

            const result = await res.json();
            if (res.ok && result.success) {
                setJudulProyek({ id_judul_proyek: result.data?.id || null, judul: proyekInput.trim() });
                closeProyekModal();
                setTimeout(() => showModal({ type: "success", title: "Berhasil Disimpan!", message: "Judul proyek berhasil disimpan." }), 250);
            } else {
                showModal({ type: "error", title: "Gagal Menyimpan", message: result.message || "Terjadi kesalahan." });
            }
        } catch (err) {
            showModal({ type: "network", title: "Koneksi Gagal", message: "Tidak dapat terhubung ke server." });
        } finally {
            setSavingProyek(false);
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
            const response = await fetch(`${API}/kokurikuler/import-template`, {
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
            a.download = `Template_Kokurikuler_${namaKelas.replace(/[^a-z0-9]/gi, "_")}_${jenisPenilaian}.xlsx`;
            document.body.appendChild(a); a.click(); window.URL.revokeObjectURL(url); document.body.removeChild(a);
            closeImport();
            setTimeout(() => {
                if (!importManualCloseRef.current) {
                    showModal({ type: "success", title: "Template Berhasil Diunduh", message: "1. Buka file Excel\n2. Isi nilai (0-100, bilangan bulat)\n3. Kosongkan sel jika nilai belum ada\n4. Upload kembali" });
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
    const downloadKokurikulerErrorCSV = (errors: ImportErrorKokurikuler[], periode: string) => {
        if (!errors || errors.length === 0) return;

        const headers = ['No', 'Baris Excel', 'NIS', 'Nama Siswa', 'Aspek', 'Nilai', 'Alasan Error'];
        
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
                escapeField(err.aspek),
                err.nilai,
                escapeField(err.alasan),
            ].join(',');
        });

        const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const dateStr = new Date().toISOString().split('T')[0];
        link.download = `error_import_kokurikuler_${namaKelas.replace(/[^a-z0-9]/gi, '_')}_${periode.replace(/[^a-z0-9]/gi, '_')}_${dateStr}.csv`;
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
            const response = await fetch(`${API}/kokurikuler/import`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: formData
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Gagal mengimport nilai");

            const refreshRes = await fetch(`${API}/kokurikuler`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (refreshRes.ok) {
                const refreshData = await refreshRes.json();
                if (refreshData.success) setKokurikulerData(refreshData);
            }

            closeImport();

            const importData = result.data as ImportResponseDataKokurikuler | undefined;
            const errors = importData?.errors || [];
            const totalErrors = errors.length;

            let successMessage = result.message || '';
            if (totalErrors > 0) {
                successMessage += `\n\nDetail ${totalErrors} error akan diunduh dalam file CSV setelah Anda klik OK.`;
            }
            if (importData?.nis_duplikat_count && importData.nis_duplikat_count > 0) {
                successMessage += `\n\nDitemukan ${importData.nis_duplikat_count} NIS duplikat dan diabaikan.`;
            }

            setTimeout(() => {
                showModal({
                    type: totalErrors > 0 ? "warning" : "success",
                    title: totalErrors > 0 ? "Import Selesai (Ada Error)" : "Import Berhasil!",
                    message: successMessage,
                    onConfirm: totalErrors > 0 
                        ? () => downloadKokurikulerErrorCSV(errors, importData?.periode_aktif || jenisPenilaian)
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
        kokurikulerData, namaKelas, siswaList, filteredSiswa, searchQuery, dataLoading,
        judulProyek, showProyekModal, proyekClosing, proyekInput, savingProyek,
        editingRows, editedData, savingRows,
        showImportModal, importClosing, importFile, importing, downloadingTemplate,
        importFileInputRef,
        modal,
        setSearchQuery,
        showModal, closeModal,
        handleEdit, handleCancelEdit, handleInputChange,
        openConfirmSave,
        openProyekModal, closeProyekModal, executeSaveProyek,
        openImportModal, closeImport,
        handleDownloadTemplate, handleImportFileChange, executeImport,
        setImportManualClose: (v: boolean) => { importManualCloseRef.current = v; },
    };
};