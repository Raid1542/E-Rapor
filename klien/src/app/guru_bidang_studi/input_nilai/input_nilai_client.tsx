/**
 * Nama File: input_nilai_client.tsx
 * Fungsi: Induk Input Nilai Guru Bidang Studi — state, fetch, layout.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 */

"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Lock, TrendingUp, CheckCircle2, AlertTriangle } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal, { ModalConfig } from "./components/notif_modal";
import { FilterBar } from "./components/filter_bar";
import { NilaiTable } from "./components/nilai_table";
import { DetailModal, EditModal, ImportModal } from "./components/modals";
import { GlobalStyles } from "./components/ui";
import {
    API, roundNilai, getHeaders, parseBackendError, validateNilai,
    buildKonfigurasiWarningMessage,
    MapelItem, KelasItem, KomponenPenilaian, SiswaNilai, StatusKategori,
} from "./components/types";

export default function InputNilaiGBSClient() {
    const router = useRouter();
    const { showSessionExpired, handleLogout } = useSession();
    const importFileInputRef = useRef<HTMLInputElement>(null);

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
    const [bobotSudahDiatur, setBobotSudahDiatur] = useState<boolean>(true);
    const konfigurasiBelumLengkap = (statusKategori ? !statusKategori.configured : false) || !bobotSudahDiatur;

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

                if (!taRes.ok || !komponenRes.ok) throw new Error("Gagal memuat data awal");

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
                setMapelList(mapelData.data || []);
            } catch (err: any) {
                showModal({ type: "network", title: "Koneksi Gagal", message: err.message });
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
                    setKelasList(data.data || []);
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
        } catch (err) { /* silent */ }
    }, []);

    // ====== EFFECT: Fetch Nilai Siswa ======
    useEffect(() => {
        if (!selectedMapel || !selectedKelas) {
            setSiswaList([]); setFilteredSiswa([]); setStatusKategori(null); setBobotSudahDiatur(true); return;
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
                setBobotSudahDiatur(data.bobot_sudah_diatur !== false);

                const mapped: SiswaNilai[] = (data.siswaList || []).map((s: any) => ({
                    id: s.id, nama: s.nama, nis: s.nis || "-", nisn: s.nisn || "-", kelas: s.kelas || "-",
                    nilai_rapor_pts: roundNilai(s.nilai_rapor_pts), deskripsi_pts: s.deskripsi_pts ?? null, is_locked_pts: s.is_locked_pts || false,
                    nilai_rapor_pas: roundNilai(s.nilai_rapor_pas), deskripsi_pas: s.deskripsi_pas ?? null, is_locked_pas: s.is_locked_pas || false,
                    nilai: Object.fromEntries(Object.entries(s.nilai || {}).map(([k, v]) => [Number(k), roundNilai(v as number)])),
                }));
                setSiswaList(mapped); setFilteredSiswa(mapped);
                cekStatusKategori(selectedMapel, selectedKelas);
            } catch (err: any) {
                showModal({ type: "error", title: "Gagal Memuat", message: err.message });
            } finally { setDataLoading(false); }
        };
        fetchNilai();
    }, [selectedMapel, selectedKelas, cekStatusKategori, showModal]);

    // ====== EFFECT: Search ======
    useEffect(() => {
        if (!searchQuery.trim()) { setFilteredSiswa(siswaList); return; }
        const q = searchQuery.toLowerCase().trim();
        setFilteredSiswa(siswaList.filter((s) =>
            s.nama.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q) || s.nisn.toLowerCase().includes(q)
        ));
    }, [searchQuery, siswaList]);

    // ====== HANDLER: Nilai Change ======
    const handleNilaiChange = (id: number, val: string) => {
        if (val === "" || /^\d+$/.test(val)) {
            setEditingNilai((p) => ({ ...p, [id]: val === "" ? null : parseInt(val, 10) }));
            if (editingErrors[id]) setEditingErrors((p) => { const n = { ...p }; delete n[id]; return n; });
        }
    };
    const handleNilaiBlur = (id: number) => {
        const err = validateNilai(editingNilai[id]);
        if (err) { setEditingErrors((p) => ({ ...p, [id]: err })); setEditingNilai((p) => ({ ...p, [id]: null })); }
        else { setEditingErrors((p) => { const n = { ...p }; delete n[id]; return n; }); }
    };

    // ====== HANDLER: Detail ======
    const handleDetail = (siswa: SiswaNilai) => { setSelectedSiswa(siswa); setShowDetail(true); };
    const closeDetail = () => { setDetailClosing(true); setTimeout(() => { setShowDetail(false); setDetailClosing(false); }, 200); };

    // ====== HANDLER: Edit ======
    const handleEdit = (siswa: SiswaNilai) => {
        if (isReadOnly) return showModal({ type: "warning", title: "Mode Baca Saja", message: readOnlyReason === "locked" ? "Periode sudah selesai." : "Periode belum aktif." });
        if (konfigurasiBelumLengkap && statusKategori) return showModal({ type: "error", title: "Konfigurasi Belum Lengkap", message: buildKonfigurasiWarningMessage(statusKategori) });
        if (!bobotSudahDiatur) return showModal({ type: "error", title: "Bobot Belum Diatur", message: "Atur bobot di menu Atur Penilaian." });
        if (jenisPenilaianAktif === "PTS" && siswa.is_locked_pts) return showModal({ type: "warning", title: "Terkunci", message: "Nilai rapor PTS terkunci." });
        if (jenisPenilaianAktif === "PAS" && siswa.is_locked_pas) return showModal({ type: "warning", title: "Terkunci", message: "Nilai rapor PAS terkunci." });

        setEditingSiswa(siswa); setEditingNilai({ ...siswa.nilai }); setEditingErrors({}); setShowEdit(true);
    };
    const closeEdit = () => { setEditClosing(true); setTimeout(() => { setShowEdit(false); setEditClosing(false); setEditingSiswa(null); setEditingErrors({}); }, 200); };

    // ====== HANDLER: Simpan ======
    const openConfirmSimpan = () => {
        if (!editingSiswa || !selectedMapel) return;
        if (Object.values(editingErrors).some(Boolean)) return showModal({ type: "error", title: "Error", message: "Perbaiki nilai error dulu." });

        const hasChanged = Object.entries(editingNilai).some(([k, v]) => {
            const old = editingSiswa.nilai[Number(k)];
            return (old === null ? null : Math.round(Number(old))) !== (v === null ? null : Math.round(Number(v)));
        });
        if (!hasChanged) return showModal({ type: "warning", title: "Tidak Ada Perubahan", message: "Data sama dengan sebelumnya." });

        showModal({ type: "confirm", title: "Simpan Nilai?", message: `Simpan nilai ${editingSiswa.nama}?`, onConfirm: executeSimpan });
    };

    const executeSimpan = async () => {
        if (!editingSiswa || !selectedMapel) return;
        setSaving(true);
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API}/nilai-komponen/${selectedMapel}/${editingSiswa.id}`, {
                method: "PUT",
                headers: { ...getHeaders(), Authorization: `Bearer ${token}` },
                body: JSON.stringify({ nilai: editingNilai, kelas_id: selectedKelas }),
            });
            if (!res.ok) throw new Error((await res.json()).message || "Gagal simpan");
            const data = await res.json();

            const updated: SiswaNilai = {
                ...editingSiswa, nilai: editingNilai,
                nilai_rapor_pts: data.nilai_rapor_pts !== undefined ? roundNilai(data.nilai_rapor_pts) : editingSiswa.nilai_rapor_pts,
                deskripsi_pts: data.deskripsi_pts ?? editingSiswa.deskripsi_pts,
                nilai_rapor_pas: data.nilai_rapor_pas !== undefined ? roundNilai(data.nilai_rapor_pas) : editingSiswa.nilai_rapor_pas,
                deskripsi_pas: data.deskripsi_pas ?? editingSiswa.deskripsi_pas,
            };
            setSiswaList((p) => p.map((s) => (s.id === updated.id ? updated : s)));
            setFilteredSiswa((p) => p.map((s) => (s.id === updated.id ? updated : s)));

            const nama = updated.nama;
            closeEdit();
            setTimeout(() => showModal({ type: "success", title: "Berhasil", message: `Nilai ${nama} disimpan.` }), 250);
        } catch (err: any) {
            closeEdit();
            setTimeout(() => showModal({ type: "error", title: "Gagal", message: err.message }), 250);
        } finally { setSaving(false); }
    };

    // ====== HANDLER: Import ======
    const openImportModal = () => {
        if (!selectedMapel || !selectedKelas) return showModal({ type: "warning", title: "Pilih Mapel & Kelas", message: "Pilih dulu." });
        if (isReadOnly) return showModal({ type: "warning", title: "Mode Baca Saja", message: "Periode tidak aktif." });
        if (konfigurasiBelumLengkap) return showModal({ type: "error", title: "Konfigurasi Belum Lengkap", message: "Cek konfigurasi penilaian." });
        if (!bobotSudahDiatur) return showModal({ type: "error", title: "Bobot Belum Diatur", message: "Atur bobot di menu Atur Penilaian." });
        setImportFile(null); if (importFileInputRef.current) importFileInputRef.current.value = "";
        setShowImportModal(true);
    };
    const closeImport = () => { setImportClosing(true); setTimeout(() => { setShowImportModal(false); setImportClosing(false); setImportFile(null); }, 200); };

    const handleDownloadTemplate = async () => {
        setDownloadingTemplate(true);
        try {
            const token = localStorage.getItem("token");
            const res = await fetch(`${API}/nilai/import-template?mapel_id=${selectedMapel}&kelas_id=${selectedKelas}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error((await parseBackendError(res)).message);
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a"); a.href = url;
            a.download = `Template_Nilai_Mapel_${selectedMapel}_Kelas_${selectedKelas}.xlsx`;
            document.body.appendChild(a); a.click(); window.URL.revokeObjectURL(url); document.body.removeChild(a);
            closeImport();
            showModal({ type: "success", title: "Template Diunduh", message: "Isi nilai, jangan ubah nama siswa, upload kembali." });
        } catch (err: any) {
            showModal({ type: "error", title: "Gagal", message: err.message });
        } finally { setDownloadingTemplate(false); }
    };

    const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0]; if (!f) return;
        if (!f.name.match(/\.(xlsx|xls)$/i)) return showModal({ type: "warning", title: "Format Salah", message: "Hanya Excel." });
        if (f.size > 10 * 1024 * 1024) return showModal({ type: "warning", title: "Terlalu Besar", message: "Maks 10MB." });
        setImportFile(f);
    };

    const executeImportNilai = async () => {
        if (!importFile || !selectedMapel || !selectedKelas) return;
        setImporting(true);
        try {
            const token = localStorage.getItem("token");
            const fd = new FormData(); fd.append("file", importFile);
            const res = await fetch(`${API}/nilai/import?mapel_id=${selectedMapel}&kelas_id=${selectedKelas}`, {
                method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd,
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message);

            const refRes = await fetch(`${API}/nilai/${selectedMapel}/${selectedKelas}`, { headers: { Authorization: `Bearer ${token}` } });
            if (refRes.ok) {
                const refData = await refRes.json();
                setBobotSudahDiatur(refData.bobot_sudah_diatur !== false);
                const mapped: SiswaNilai[] = (refData.siswaList || []).map((s: any) => ({
                    id: s.id, nama: s.nama, nis: s.nis || "-", nisn: s.nisn || "-", kelas: s.kelas || "-",
                    nilai_rapor_pts: roundNilai(s.nilai_rapor_pts), deskripsi_pts: s.deskripsi_pts, is_locked_pts: s.is_locked_pts,
                    nilai_rapor_pas: roundNilai(s.nilai_rapor_pas), deskripsi_pas: s.deskripsi_pas, is_locked_pas: s.is_locked_pas,
                    nilai: Object.fromEntries(Object.entries(s.nilai || {}).map(([k, v]) => [Number(k), roundNilai(v as number)])),
                }));
                setSiswaList(mapped); setFilteredSiswa(mapped);
            }
            closeImport();
            showModal({ type: "success", title: "Import Berhasil", message: data.message });
        } catch (err: any) {
            showModal({ type: "error", title: "Gagal Import", message: err.message });
        } finally { setImporting(false); }
    };

    // ====== RENDER ======
    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />
            {modal && <NotifModal modal={modal} onClose={closeModal} />}
            {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}

            <DetailModal isOpen={showDetail} closing={detailClosing} siswa={selectedSiswa} kelasList={kelasList} selectedKelas={selectedKelas} komponenList={komponenList} statusPTS={statusPTS} statusPAS={statusPAS} isReadOnly={isReadOnly} konfigurasiBelumLengkap={konfigurasiBelumLengkap} onClose={closeDetail} onEdit={handleEdit} />
            <EditModal isOpen={showEdit} closing={editClosing} siswa={editingSiswa} komponenList={komponenList} jenisPenilaianAktif={jenisPenilaianAktif} editingNilai={editingNilai} editingErrors={editingErrors} saving={saving} onClose={closeEdit} onNilaiChange={handleNilaiChange} onNilaiBlur={handleNilaiBlur} onConfirmSave={openConfirmSimpan} />
            <ImportModal isOpen={showImportModal} closing={importClosing} selectedMapel={selectedMapel} selectedKelas={selectedKelas} kelasList={kelasList} mapelList={mapelList} jenisPenilaianAktif={jenisPenilaianAktif} importFile={importFile} importing={importing} downloadingTemplate={downloadingTemplate} onClose={closeImport} onFileChange={handleImportFileChange} onDownloadTemplate={handleDownloadTemplate} onImport={executeImportNilai} fileInputRef={importFileInputRef} />

            <div className="p-3 sm:p-6">
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Input Nilai <span className="text-orange-600">Guru Bidang Studi</span></h1>
                    <p className="mt-1 text-sm text-gray-600">Kelola nilai komponen & rapor siswa per mata pelajaran dan kelas</p>
                </div>

                <FilterBar selectedMapel={selectedMapel} setSelectedMapel={setSelectedMapel} selectedKelas={selectedKelas} setSelectedKelas={setSelectedKelas} mapelList={mapelList} kelasList={kelasList} searchQuery={searchQuery} setSearchQuery={setSearchQuery} isReadOnly={isReadOnly} konfigurasiBelumLengkap={konfigurasiBelumLengkap} onImportClick={openImportModal} filteredSiswa={filteredSiswa} siswaList={siswaList} />

                <div className="mb-6 space-y-3">
                    {isReadOnly && (
                        <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100"><Lock className="h-4 w-4 text-gray-500" /></div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-gray-700">{readOnlyReason === "locked" ? "Periode Selesai" : "Periode Belum Aktif"}</p>
                                <p className="mt-0.5 text-xs text-gray-500">{readOnlyReason === "locked" ? "Data dikunci." : "Hubungi admin."}</p>
                            </div>
                        </div>
                    )}
                    {!bobotSudahDiatur && (
                        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-amber-100"><AlertTriangle className="h-4 w-4 text-amber-700" /></div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-amber-800">Bobot Belum Diatur</p>
                                <p className="mt-0.5 text-xs text-amber-700">Atur di menu <strong>Atur Penilaian → Bobot</strong>.</p>
                            </div>
                        </div>
                    )}
                    {jenisPenilaianAktif === "PTS" && (
                        <div className="flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100"><TrendingUp className="h-4 w-4 text-orange-700" /></div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-orange-800">Mode Input: PTS</p>
                                <p className="mt-0.5 text-xs text-gray-600">PTS = 100%. Hanya komponen PTS yang diisi.</p>
                            </div>
                        </div>
                    )}
                    {jenisPenilaianAktif === "PAS" && (
                        <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-green-100"><CheckCircle2 className="h-4 w-4 text-green-700" /></div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-green-800">Mode Input: PAS</p>
                                <p className="mt-0.5 text-xs text-gray-600">PTS terkunci. Hanya UH & PAS diisi.</p>
                            </div>
                        </div>
                    )}
                </div>

                <NilaiTable dataLoading={dataLoading} currentSiswa={filteredSiswa} komponenList={komponenList} jenisPenilaianAktif={jenisPenilaianAktif} isReadOnly={isReadOnly} konfigurasiBelumLengkap={konfigurasiBelumLengkap} searchQuery={searchQuery} onDetail={handleDetail} onEdit={handleEdit} />
            </div>
        </div>
    );
}