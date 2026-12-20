/**
 * Nama File: useInputNilai.ts
 * Fungsi: Custom hook untuk semua logic Input Nilai GBS.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 * Update: 20 Des 2026 - Samakan pola dengan GK (hapus bobotSudahDiatur, pakai statusKategori)
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    API, roundNilai, getHeaders, parseBackendError, validateNilai,
    buildKonfigurasiWarningMessage,
    MapelItem, KelasItem, KomponenPenilaian, SiswaNilai, StatusKategori,
} from "./types";
import type { ModalConfig } from "./notif_modal";

export const useInputNilai = () => {
    const router = useRouter();

    // ====== STATE: Periode ======
    const [jenisPenilaianAktif, setJenisPenilaianAktif] = useState<"PTS" | "PAS" | null>(null);
    const [statusPTS, setStatusPTS] = useState<"aktif" | "nonaktif" | "selesai">("nonaktif");
    const [statusPAS, setStatusPAS] = useState<"aktif" | "nonaktif" | "selesai">("nonaktif");
    const [loading, setLoading] = useState(true);

    const isPeriodNotOpen = statusPTS === "nonaktif" && statusPAS === "nonaktif";
    const isPeriodLocked = (jenisPenilaianAktif === "PTS" && statusPTS === "selesai") || (jenisPenilaianAktif === "PAS" && statusPAS === "selesai");
    const isReadOnly = isPeriodNotOpen || isPeriodLocked;
    const readOnlyReason: "not_open" | "locked" | null = isPeriodLocked ? "locked" : isPeriodNotOpen ? "not_open" : null;

    // ====== STATE: Data ======
    const [mapelList, setMapelList] = useState<MapelItem[]>([]);
    const [kelasList, setKelasList] = useState<KelasItem[]>([]);
    const [komponenList, setKomponenList] = useState<KomponenPenilaian[]>([]);
    const [selectedMapel, setSelectedMapel] = useState<number | null>(null);
    const [selectedKelas, setSelectedKelas] = useState<number | null>(null);

    // ====== STATE: Siswa ======
    const [siswaList, setSiswaList] = useState<SiswaNilai[]>([]);
    const [filteredSiswa, setFilteredSiswa] = useState<SiswaNilai[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [dataLoading, setDataLoading] = useState(false);

    // ====== STATE: Konfigurasi ======
    const [statusKategori, setStatusKategori] = useState<StatusKategori | null>(null);

    // ====== STATE: Modal ======
    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    // ====== STATE: Detail ======
    const [showDetail, setShowDetail] = useState(false);
    const [detailClosing, setDetailClosing] = useState(false);
    const [selectedSiswa, setSelectedSiswa] = useState<SiswaNilai | null>(null);

    // ====== STATE: Edit ======
    const [showEdit, setShowEdit] = useState(false);
    const [editClosing, setEditClosing] = useState(false);
    const [editingSiswa, setEditingSiswa] = useState<SiswaNilai | null>(null);
    const [editingNilai, setEditingNilai] = useState<Record<number, number | null>>({});
    const [editingErrors, setEditingErrors] = useState<Record<number, string>>({});
    const [saving, setSaving] = useState(false);

    // ====== STATE: Import ======
    const [showImportModal, setShowImportModal] = useState(false);
    const [importFile, setImportFile] = useState<File | null>(null);
    const [importClosing, setImportClosing] = useState(false);
    const [importing, setImporting] = useState(false);
    const [downloadingTemplate, setDownloadingTemplate] = useState(false);
    const importFileInputRef = useRef<HTMLInputElement>(null);
    const importManualCloseRef = useRef(false);

    // ====== COMPUTED: Status konfigurasi (turun dari statusKategori) ======
    const jenisAktif = statusKategori?.jenis_penilaian || statusKategori?.periode_aktif || jenisPenilaianAktif;
    const katData = statusKategori?.kategori;
    const celahAktif = katData
        ? (katData[jenisAktif === "PAS" ? "pas" : "pts"]?.celah ?? katData.celah ?? [])
        : [];
    const bobotSudahDiatur = statusKategori ? statusKategori.bobot?.status === "lengkap" : true;
    const kategoriBelumLengkap = celahAktif.length > 0;
    const konfigurasiBelumLengkap = statusKategori ? !statusKategori.configured : false;

    // ====== EFFECT: Fetch Data Awal ======
    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) { router.replace("/"); return; }
                const headers = { Authorization: `Bearer ${token}` };
                const [taRes, komponenRes, mapelRes] = await Promise.all([
                    fetch(`${API}/tahun-ajaran/aktif`, { headers }),
                    fetch(`${API}/atur-penilaian/komponen`, { headers }),
                    fetch(`${API}/atur-penilaian/mapel`, { headers }),
                ]);
                if (!taRes.ok || !komponenRes.ok) {
                    const errRes = !taRes.ok ? taRes : komponenRes;
                    const err = await parseBackendError(errRes);
                    throw new Error(err.message);
                }
                const [taData, komponenData, mapelData] = await Promise.all([
                    taRes.json(), komponenRes.json(), mapelRes.json(),
                ]);

                if (taData.success) {
                    const d = taData.data;
                    setStatusPTS(d.status_pts || "nonaktif");
                    setStatusPAS(d.status_pas || "nonaktif");
                    if (d.status_pts === "aktif") setJenisPenilaianAktif("PTS");
                    else if (d.status_pas === "aktif") setJenisPenilaianAktif("PAS");
                    else if (d.status_pts === "selesai") setJenisPenilaianAktif("PTS");
                    else if (d.status_pas === "selesai") setJenisPenilaianAktif("PAS");
                    else setJenisPenilaianAktif(null);
                }
                setKomponenList(komponenData.data || []);

                const rawMapel = mapelData.data || [];
                setMapelList(rawMapel.map((m: any) => ({
                    id_mata_pelajaran: m.id_mata_pelajaran ?? m.mata_pelajaran_id ?? m.mapel_id ?? m.id,
                    nama_mapel: m.nama_mapel ?? m.nama ?? "",
                })));
            } catch (err: any) {
                showModal({ type: "network", title: "Koneksi Gagal", message: err.message || "Gagal memuat data." });
            } finally { setLoading(false); }
        };
        fetchData();
    }, [router, showModal]);

    // ====== EFFECT: Fetch Kelas per Mapel ======
    useEffect(() => {
        if (selectedMapel === null) { setKelasList([]); setSelectedKelas(null); return; }
        const fetchKelas = async () => {
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(`${API}/atur-penilaian/kelas-by-mapel?mapel_id=${selectedMapel}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    const data = await res.json();
                    setKelasList((data.data || []).map((k: any) => ({
                        id_kelas: k.id_kelas ?? k.kelas_id ?? k.id,
                        nama_kelas: k.nama_kelas ?? k.nama ?? "",
                    })));
                    setSelectedKelas(null);
                } else { setKelasList([]); }
            } catch (err) { setKelasList([]); }
        };
        fetchKelas();
    }, [selectedMapel]);

    // ====== EFFECT: Cek Status Konfigurasi ======
    const cekStatusKategori = useCallback(async (mapelId: number, kelasId: number) => {
        try {
            const token = localStorage.getItem("token");
            if (!token) return;
            const res = await fetch(`${API}/nilai/cek-status-kategori?mapel_id=${mapelId}&kelas_id=${kelasId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) { const data = await res.json(); if (data.success) setStatusKategori(data.data); }
        } catch (err) { console.error("Error cekStatusKategori:", err); }
    }, []);

    // ====== EFFECT: Fetch Nilai Siswa ======
    useEffect(() => {
        if (!selectedMapel || !selectedKelas || Number.isNaN(selectedMapel) || Number.isNaN(selectedKelas)) {
            setSiswaList([]); setFilteredSiswa([]); setStatusKategori(null); return;
        }
        const fetchNilai = async () => {
            setDataLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(`${API}/nilai/${selectedMapel}/${selectedKelas}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!res.ok) {
                    const err = await parseBackendError(res);
                    if (res.status === 403) { showModal({ type: "error", title: "Akses Ditolak", message: err.message }); return; }
                    throw new Error(err.message);
                }
                const data = await res.json();
                const mapped: SiswaNilai[] = (data.siswaList || []).map((s: any) => ({
                    id: s.id, nama: s.nama, nis: s.nis || "-", nisn: s.nisn || "-", kelas: s.kelas || "-",
                    nilai_rapor_pts: roundNilai(s.nilai_rapor_pts), deskripsi_pts: s.deskripsi_pts ?? null, is_locked_pts: s.is_locked_pts || false,
                    nilai_rapor_pas: roundNilai(s.nilai_rapor_pas), deskripsi_pas: s.deskripsi_pas ?? null, is_locked_pas: s.is_locked_pas || false,
                    nilai: Object.fromEntries(Object.entries(s.nilai || {}).map(([k, v]) => [Number(k), roundNilai(v as number)])),
                }));
                setSiswaList(mapped); setFilteredSiswa(mapped);

                // ✅ Gunakan statusKonfigurasi dari backend jika ada, fallback ke cek terpisah
                if (data.statusKonfigurasi) {
                    setStatusKategori(data.statusKonfigurasi);
                } else {
                    cekStatusKategori(selectedMapel, selectedKelas);
                }
            } catch (err: any) {
                showModal({ type: "error", title: "Gagal Memuat", message: err.message || "Gagal memuat data nilai." });
            } finally { setDataLoading(false); }
        };
        fetchNilai();
    }, [selectedMapel, selectedKelas, cekStatusKategori, showModal]);

    // ====== EFFECT: Search ======
    useEffect(() => {
        if (!searchQuery.trim()) { setFilteredSiswa(siswaList); return; }
        const q = searchQuery.toLowerCase().trim();
        setFilteredSiswa(siswaList.filter((s) =>
            s.nama.toLowerCase().includes(q) || (s.nis || "").toLowerCase().includes(q) || (s.nisn || "").toLowerCase().includes(q)
        ));
    }, [searchQuery, siswaList]);

    // ====== HANDLER: Nilai ======
    const handleNilaiChange = (komponenId: number, value: string) => {
        if (value === "" || /^\d+$/.test(value)) {
            setEditingNilai((prev) => ({ ...prev, [komponenId]: value === "" ? null : parseInt(value, 10) }));
            if (editingErrors[komponenId]) setEditingErrors((prev) => { const n = { ...prev }; delete n[komponenId]; return n; });
        }
    };
    const handleNilaiBlur = (komponenId: number) => {
        const error = validateNilai(editingNilai[komponenId]);
        if (error) { setEditingErrors((prev) => ({ ...prev, [komponenId]: error })); setEditingNilai((prev) => ({ ...prev, [komponenId]: null })); }
        else { setEditingErrors((prev) => { const n = { ...prev }; delete n[komponenId]; return n; }); }
    };

    // ====== HANDLER: Detail ======
    const handleDetail = (siswa: SiswaNilai) => { setSelectedSiswa(siswa); setShowDetail(true); };
    const closeDetail = () => { setDetailClosing(true); setTimeout(() => { setShowDetail(false); setDetailClosing(false); }, 200); };
    const closeEdit = () => { setEditClosing(true); setTimeout(() => { setShowEdit(false); setEditClosing(false); setEditingSiswa(null); setEditingErrors({}); }, 200); };

    // ====== HANDLER: Edit ======
    const handleEdit = (siswa: SiswaNilai) => {
        if (isReadOnly) return showModal({ type: "warning", title: "Mode Baca Saja", message: readOnlyReason === "locked" ? "Periode sudah selesai dan data dikunci." : "Periode belum aktif." });
        if (konfigurasiBelumLengkap && statusKategori) return showModal({ type: "error", title: "Konfigurasi Belum Lengkap", message: buildKonfigurasiWarningMessage(statusKategori) });
        if (jenisPenilaianAktif === "PTS" && siswa.is_locked_pts) return showModal({ type: "warning", title: "Nilai PTS Terkunci", message: "Nilai rapor PTS sudah dikunci dan tidak dapat diubah." });
        if (jenisPenilaianAktif === "PAS" && siswa.is_locked_pas) return showModal({ type: "warning", title: "Nilai PAS Terkunci", message: "Nilai rapor PAS sudah dikunci dan tidak dapat diubah." });
        setEditingSiswa(siswa); setEditingNilai({ ...siswa.nilai }); setEditingErrors({}); setShowEdit(true);
    };

    // ====== HANDLER: Simpan ======
    const openConfirmSimpan = () => {
        if (!editingSiswa || !selectedMapel) return;
        if (Object.values(editingErrors).some(Boolean)) {
            const msgs = Object.entries(editingErrors).filter(([, e]) => Boolean(e)).map(([idStr, e]) => `• ${komponenList.find((k) => k.id_komponen === Number(idStr))?.nama_komponen || idStr}: ${e}`);
            return showModal({ type: "error", title: "Nilai Tidak Valid", message: `Perbaiki dulu nilai ini:\n${msgs.join("\n")}\n\nAngka harus 0-100.` });
        }
        const hasChanged = Object.entries(editingNilai).some(([idStr, nilaiBaru]) => {
            const lama = editingSiswa?.nilai[Number(idStr)];
            const lamaNorm = lama === null || lama === undefined ? null : Math.round(parseFloat(String(lama)));
            const baruNorm = nilaiBaru === null ? null : Math.round(nilaiBaru);
            return lamaNorm !== baruNorm;
        });
        if (!hasChanged) return showModal({ type: "warning", title: "Tidak Ada Perubahan", message: "Data yang Anda masukkan sama dengan data sebelumnya." });
        showModal({ type: "confirm", title: "Konfirmasi Simpan", message: `Apakah Anda yakin ingin menyimpan nilai ${editingSiswa.nama}?`, onConfirm: executeSimpanNilai });
    };

    const executeSimpanNilai = async () => {
        if (!editingSiswa || !selectedMapel) return;
        setSaving(true);
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API}/nilai-komponen/${selectedMapel}/${editingSiswa.id}`, {
                method: "PUT", headers: { ...getHeaders(), Authorization: `Bearer ${token}` },
                body: JSON.stringify({ nilai: editingNilai, kelas_id: selectedKelas }),
            });
            if (!res.ok) { const err = await res.json().catch(() => ({ message: "Gagal menyimpan" })); throw new Error(err.message); }
            const data = await res.json();
            const updatedSiswa: SiswaNilai = {
                ...editingSiswa, nilai: editingNilai,
                nilai_rapor_pts: data.nilai_rapor_pts !== undefined ? roundNilai(data.nilai_rapor_pts) : editingSiswa.nilai_rapor_pts,
                deskripsi_pts: data.deskripsi_pts !== undefined ? (data.deskripsi_pts ?? null) : editingSiswa.deskripsi_pts,
                nilai_rapor_pas: data.nilai_rapor_pas !== undefined ? roundNilai(data.nilai_rapor_pas) : editingSiswa.nilai_rapor_pas,
                deskripsi_pas: data.deskripsi_pas !== undefined ? (data.deskripsi_pas ?? null) : editingSiswa.deskripsi_pas,
            };
            setSiswaList((prev) => prev.map((s) => (s.id === editingSiswa.id ? updatedSiswa : s)));
            setFilteredSiswa((prev) => prev.map((s) => (s.id === editingSiswa.id ? updatedSiswa : s)));
            const nama = editingSiswa.nama;
            closeEdit();
            setTimeout(() => showModal({ type: "success", title: "Nilai Disimpan!", message: `Nilai ${nama} berhasil disimpan.` }), 250);
        } catch (err: any) {
            closeEdit();
            setTimeout(() => showModal({ type: "error", title: "Gagal Menyimpan", message: err.message || "Gagal menyimpan nilai." }), 250);
        } finally { setSaving(false); }
    };

    // ====== HANDLER: Import ======
    const openImportModal = () => {
        if (!selectedMapel || !selectedKelas) return showModal({ type: "warning", title: "Pilih Mapel dan Kelas", message: "Silakan pilih mata pelajaran dan kelas terlebih dahulu." });
        if (isReadOnly) return showModal({ type: "warning", title: "Mode Baca Saja", message: readOnlyReason === "locked" ? "Periode sudah selesai." : "Periode belum aktif." });
        if (konfigurasiBelumLengkap && statusKategori) return showModal({ type: "error", title: "Konfigurasi Belum Lengkap", message: buildKonfigurasiWarningMessage(statusKategori) });
        setImportFile(null); if (importFileInputRef.current) importFileInputRef.current.value = "";
        setImportClosing(false);
        importManualCloseRef.current = false;
        setShowImportModal(true);
    };
    const closeImport = () => { setImportClosing(true); setTimeout(() => { setShowImportModal(false); setImportClosing(false); setImportFile(null); }, 200); };

    const handleDownloadTemplate = async () => {
        if (!selectedMapel || !selectedKelas) return;
        if (konfigurasiBelumLengkap && statusKategori) return showModal({ type: "error", title: "Konfigurasi Belum Lengkap", message: buildKonfigurasiWarningMessage(statusKategori) });
        setDownloadingTemplate(true);
        try {
            const token = localStorage.getItem("token");
            const response = await fetch(`${API}/nilai/import-template?mapel_id=${selectedMapel}&kelas_id=${selectedKelas}`, { headers: { Authorization: `Bearer ${token}` } });
            if (!response.ok) { const err = await parseBackendError(response); throw new Error(err.message); }
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a"); a.href = url;

            // ✅ Ambil nama file dari header Content-Disposition (jika ada)
            const contentDisposition = response.headers.get("content-disposition");
            let fileName = `Template_Nilai_${mapelList.find((m) => m.id_mata_pelajaran === selectedMapel)?.nama_mapel || "Mapel"}_${kelasList.find((k) => k.id_kelas === selectedKelas)?.nama_kelas || "Kelas"}.xlsx`;
            if (contentDisposition) {
                const match = contentDisposition.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)/i);
                if (match && match[1]) {
                    fileName = decodeURIComponent(match[1].replace(/"/g, ""));
                }
            }
            a.download = fileName;

            document.body.appendChild(a); a.click(); window.URL.revokeObjectURL(url); document.body.removeChild(a);
            closeImport();
            setTimeout(() => {
                if (!importManualCloseRef.current) {
                    showModal({ type: "success", title: "Template Berhasil Diunduh", message: "1. Buka file Excel\n2. Isi nilai (0-100, bilangan bulat)\n3. Kosongkan sel jika nilai belum ada (data lama aman)\n4. Upload kembali file ini" });
                }
            }, 500);
        } catch (err: any) {
            setShowImportModal(false);
            setTimeout(() => showModal({ type: "error", title: "Gagal Mengunduh", message: err.message }), 300);
        } finally { setDownloadingTemplate(false); }
    };

    const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]; if (!file) return;
        if (!file.name.match(/\.(xlsx|xls)$/i)) return showModal({ type: "warning", title: "Format Tidak Valid", message: "Silakan upload file Excel (.xlsx atau .xls)" });
        if (file.size > 10 * 1024 * 1024) return showModal({ type: "warning", title: "File Terlalu Besar", message: "Ukuran file maksimal 10MB" });
        setImportFile(file);
    };

    const executeImportNilai = async () => {
        if (!importFile || !selectedMapel || !selectedKelas) return;
        setImporting(true);
        try {
            const token = localStorage.getItem("token");
            const formData = new FormData(); formData.append("file", importFile);
            const response = await fetch(`${API}/nilai/import?mapel_id=${selectedMapel}&kelas_id=${selectedKelas}`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: formData });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Gagal mengimport nilai");
            const refreshRes = await fetch(`${API}/nilai/${selectedMapel}/${selectedKelas}`, { headers: { Authorization: `Bearer ${token}` } });
            if (refreshRes.ok) {
                const refreshData = await refreshRes.json();
                const mapped: SiswaNilai[] = (refreshData.siswaList || []).map((s: any) => ({
                    id: s.id, nama: s.nama, nis: s.nis || "-", nisn: s.nisn || "-", kelas: s.kelas || "-",
                    nilai_rapor_pts: roundNilai(s.nilai_rapor_pts), deskripsi_pts: s.deskripsi_pts ?? null, is_locked_pts: s.is_locked_pts || false,
                    nilai_rapor_pas: roundNilai(s.nilai_rapor_pas), deskripsi_pas: s.deskripsi_pas ?? null, is_locked_pas: s.is_locked_pas || false,
                    nilai: Object.fromEntries(Object.entries(s.nilai || {}).map(([k, v]) => [Number(k), roundNilai(v as number)])),
                }));
                setSiswaList(mapped); setFilteredSiswa(mapped);
                // ✅ Refresh status konfigurasi setelah import
                cekStatusKategori(selectedMapel, selectedKelas);
            }
            closeImport();
            setTimeout(() => showModal({ type: "success", title: "Import Berhasil!", message: data.message || "Nilai berhasil diimport." }), 300);
        } catch (err: any) { showModal({ type: "error", title: "Gagal Import", message: err.message || "Terjadi kesalahan saat mengimport nilai." }); }
        finally { setImporting(false); }
    };

    // ====== RETURN ======
    return {
        jenisPenilaianAktif, statusPTS, statusPAS, loading,
        isReadOnly, readOnlyReason,
        mapelList, kelasList, komponenList,
        selectedMapel, selectedKelas,
        siswaList, filteredSiswa, searchQuery, dataLoading,
        statusKategori, bobotSudahDiatur, kategoriBelumLengkap, konfigurasiBelumLengkap, celahAktif,
        modal, showDetail, detailClosing, selectedSiswa,
        showEdit, editClosing, editingSiswa, editingNilai, editingErrors, saving,
        showImportModal, importClosing, importFile, importing, downloadingTemplate,
        importFileInputRef,
        setSelectedMapel, setSelectedKelas, setSearchQuery,
        showModal, closeModal,
        handleDetail, closeDetail, handleEdit, closeEdit,
        handleNilaiChange, handleNilaiBlur,
        openConfirmSimpan,
        openImportModal, closeImport,
        handleDownloadTemplate, handleImportFileChange, executeImportNilai,
        setImportManualClose: (v: boolean) => { importManualCloseRef.current = v; },
    };
};