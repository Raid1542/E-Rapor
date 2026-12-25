/**
 * Nama File: useAturPenilaian.ts
 * Fungsi: Custom hook untuk Atur Penilaian GBS.
 *         Flow: Pilih Mapel → Pilih Kelas → Tampilkan Data
 *         FIX: Jeda transisi notif diperpanjang (400ms) agar tidak nge-flash,
 *              pesan success/error diperjelas dengan konteks mapel & kelas.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    API, getHeaders, parseBackendError,
    MapelItem, KelasItem, KomponenPenilaian,
    KategoriItem, BobotItem, CoverageInfo,
    BatchKategoriItem,
} from "./types";
import type { ModalConfig } from "./notif_modal";

export function useAturPenilaian(showModal: (cfg: ModalConfig) => void) {
    const router = useRouter();

    // ====== STATE: Periode ======
    const [jenisPenilaianAktif, setJenisPenilaianAktif] = useState<"PTS" | "PAS" | null>(null);
    const [statusPTS, setStatusPTS] = useState<"aktif" | "nonaktif" | "selesai">("nonaktif");
    const [statusPAS, setStatusPAS] = useState<"aktif" | "nonaktif" | "selesai">("nonaktif");
    const [loading, setLoading] = useState(true);

    const isPeriodNotOpen = statusPTS === "nonaktif" && statusPAS === "nonaktif";
    const isPeriodLocked = (jenisPenilaianAktif === "PTS" && statusPTS === "selesai") || (jenisPenilaianAktif === "PAS" && statusPAS === "selesai");
    const isReadOnly = isPeriodNotOpen || isPeriodLocked;
    const isPeriodLockedFlag = isPeriodLocked;

    // ====== STATE: Tab & Data ======
    const [activeTab, setActiveTab] = useState<"kategori" | "bobot">("kategori");
    const [mapelList, setMapelList] = useState<MapelItem[]>([]);
    const [kelasList, setKelasList] = useState<KelasItem[]>([]);
    const [komponenList, setKomponenList] = useState<KomponenPenilaian[]>([]);
    const [selectedMapel, setSelectedMapel] = useState<number | null>(null);
    const [selectedKelas, setSelectedKelas] = useState<number | null>(null);
    const [contentKey, setContentKey] = useState(0);

    // ====== STATE: Kategori ======
    const [kategoriList, setKategoriList] = useState<KategoriItem[]>([]);
    const [kategoriLoading, setKategoriLoading] = useState(false);
    const [coverageInfo, setCoverageInfo] = useState<CoverageInfo | null>(null);

    // ====== STATE: Bobot ======
    const [bobotList, setBobotList] = useState<BobotItem[]>([]);
    const [bobotLoading, setBobotLoading] = useState(false);
    const [isSavingBobot, setIsSavingBobot] = useState(false);

    // ====== STATE: Modal Edit ======
    const [showEdit, setShowEdit] = useState(false);
    const [editClosing, setEditClosing] = useState(false);
    const [editKategori, setEditKategori] = useState<BatchKategoriItem[]>([]);
    const [originalKategori, setOriginalKategori] = useState<BatchKategoriItem[]>([]);
    const [isSaving, setIsSaving] = useState(false);

    // ====== HELPER: nama mapel & kelas untuk pesan ======
    const namaMapel = mapelList.find(m => m.id_mata_pelajaran === selectedMapel)?.nama_mapel || "mapel ini";
    const namaKelas = kelasList.find(k => k.id_kelas === selectedKelas)?.nama_kelas || "kelas ini";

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
                if (!taRes.ok || !komponenRes.ok || !mapelRes.ok) {
                    const errRes = !taRes.ok ? taRes : !komponenRes.ok ? komponenRes : mapelRes;
                    const err = await parseBackendError(errRes);
                    throw new Error(err.message);
                }
                const [taJson, kompJson, mapelJson] = await Promise.all([
                    taRes.json(), komponenRes.json(), mapelRes.json(),
                ]);
                if (taJson.success) {
                    const d = taJson.data;
                    setStatusPTS(d.status_pts || "nonaktif");
                    setStatusPAS(d.status_pas || "nonaktif");
                    if (d.status_pts === "aktif") setJenisPenilaianAktif("PTS");
                    else if (d.status_pas === "aktif") setJenisPenilaianAktif("PAS");
                    else if (d.status_pts === "selesai") setJenisPenilaianAktif("PTS");
                    else if (d.status_pas === "selesai") setJenisPenilaianAktif("PAS");
                    else setJenisPenilaianAktif(null);
                }
                setKomponenList(kompJson.data || []);
                setMapelList((mapelJson.data || []).map((m: any) => ({
                    id_mata_pelajaran: m.id_mata_pelajaran, nama_mapel: m.nama_mapel,
                    kode_mapel: m.kode_mapel, jenis: m.jenis,
                })));
            } catch (err: any) {
                showModal({ type: "network", title: "Koneksi Gagal", message: err.message || "Gagal memuat data." });
            } finally { setLoading(false); }
        };
        fetchData();
    }, [router, showModal]);

    // ====== EFFECT: Fetch Kelas saat Mapel Berubah ======
    useEffect(() => {
        if (!selectedMapel) { setKelasList([]); setSelectedKelas(null); return; }
        const fetchKelas = async () => {
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(`${API}/atur-penilaian/kelas-by-mapel?mapel_id=${selectedMapel}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (!res.ok) {
                    const err = await parseBackendError(res);
                    if (res.status === 403) { setKelasList([]); return; }
                    throw new Error(err.message);
                }
                const data = await res.json();
                setKelasList(data.data || []);
                setSelectedKelas(null);
            } catch (err: any) {
                showModal({ type: "error", title: "Gagal Memuat", message: err.message });
            }
        };
        fetchKelas();
    }, [selectedMapel, showModal]);

    // ====== FETCH: Kategori ======
    const fetchKategori = useCallback(async () => {
        if (selectedMapel === null || selectedKelas === null) { setKategoriList([]); setCoverageInfo(null); return; }
        setKategoriLoading(true); setCoverageInfo(null);
        try {
            const res = await fetch(`${API}/atur-penilaian/kategori?mapel_id=${selectedMapel}&kelas_id=${selectedKelas}`, { headers: getHeaders() });
            if (!res.ok) { const err = await parseBackendError(res); throw new Error(err.message); }
            const data = await res.json();
            setKategoriList((data.data || []).map((item: any) => ({
                id: item.id, min_nilai: Math.round(parseFloat(item.min_nilai)), max_nilai: Math.round(parseFloat(item.max_nilai)),
                deskripsi: item.deskripsi, urutan: item.urutan,
            })));
            setCoverageInfo(data.coverage || null);
        } catch (err: any) { showModal({ type: "error", title: "Gagal Memuat", message: err.message }); }
        finally {
            setKategoriLoading(false);
            setContentKey(prev => prev + 1);
        }
    }, [selectedMapel, selectedKelas, showModal]);

    useEffect(() => { if (activeTab === "kategori") fetchKategori(); }, [activeTab, fetchKategori]);

    // ====== FETCH: Bobot ======
    useEffect(() => {
        if (activeTab !== "bobot" || selectedMapel === null || selectedKelas === null) { setBobotList([]); return; }
        const fetchBobot = async () => {
            setBobotLoading(true);
            try {
                const res = await fetch(`${API}/atur-penilaian/bobot/${selectedMapel}?kelas_id=${selectedKelas}`, { headers: getHeaders() });
                if (!res.ok) { const err = await parseBackendError(res); throw new Error(err.message); }
                const result = await res.json();
                const list = (result.data || []).map((b: any) => ({
                    komponen_id: b.komponen_id, bobot: typeof b.bobot === "number" ? b.bobot : parseFloat(b.bobot) || 0,
                }));
                const finalList = jenisPenilaianAktif === "PTS" && list.length === 0
                    ? komponenList.map((k) => ({ komponen_id: k.id_komponen, bobot: /^PTS$/i.test(k.nama_komponen) ? 100 : 0 }))
                    : list;
                setBobotList(finalList);
            } catch (err: any) { showModal({ type: "network", title: "Koneksi Gagal", message: err.message }); }
            finally {
                setBobotLoading(false);
                setContentKey(prev => prev + 1);
            }
        };
        fetchBobot();
    }, [activeTab, selectedMapel, selectedKelas, jenisPenilaianAktif, komponenList, showModal]);

    // ====== HANDLER: Tab Change ======
    const handleTabChange = (tab: "kategori" | "bobot") => {
        if (tab === activeTab) return;
        setKategoriList([]); setCoverageInfo(null);
        setBobotList([]);
        setActiveTab(tab);
    };

    // ====== HANDLER: Kategori ======
    const openEditAll = () => {
        if (isReadOnly) { showModal({ type: "warning", title: "Mode Baca Saja", message: "Periode penilaian belum aktif atau sudah selesai, sehingga konfigurasi dikunci." }); return; }
        const existing = kategoriList.map((k) => ({ id: k.id, min_nilai: Math.round(k.min_nilai), max_nilai: Math.round(k.max_nilai), deskripsi: k.deskripsi, isNew: false })).sort((a, b) => b.max_nilai - a.max_nilai);
        setEditKategori(existing); setOriginalKategori(JSON.parse(JSON.stringify(existing))); setShowEdit(true);
    };
    const closeEdit = () => { setEditClosing(true); setTimeout(() => { setShowEdit(false); setEditClosing(false); setEditKategori([]); setOriginalKategori([]); }, 200); };
    const addRow = () => setEditKategori((prev) => [...prev, { min_nilai: 0, max_nilai: 100, deskripsi: "", isNew: true }]);
    const removeRow = (index: number) => setEditKategori((prev) => prev.filter((_, i) => i !== index));
    const updateRow = (index: number, field: keyof BatchKategoriItem, value: any) => setEditKategori((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));

    const openConfirmSave = () => {
        const validateBatch = (batch: BatchKategoriItem[]) => {
            const errors: string[] = [];
            if (batch.length === 0) return { valid: false, errors: ["Tambahkan minimal 1 kategori."] };
            batch.forEach((k, i) => {
                if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push(`Baris ${i + 1}: Nilai min/max harus angka.`);
                else {
                    if (k.min_nilai < 0 || k.max_nilai > 100) errors.push(`Baris ${i + 1}: Nilai harus di antara 0 dan 100.`);
                    if (k.min_nilai >= k.max_nilai) errors.push(`Baris ${i + 1}: Min (${k.min_nilai}) harus < Max (${k.max_nilai}).`);
                    else if (k.max_nilai - k.min_nilai < 3) errors.push(`Baris ${i + 1}: Rentang terlalu sempit (selisih minimal 3, mis. 0–3).`);
                }
                if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push(`Baris ${i + 1}: Deskripsi minimal 3 karakter.`);
            });
            const sorted = [...batch].sort((a, b) => a.min_nilai - b.min_nilai);
            const overlapDetails: string[] = [];
            for (let i = 0; i < sorted.length; i++) {
                for (let j = i + 1; j < sorted.length; j++) {
                    const a = sorted[i]; const b = sorted[j];
                    if (a.min_nilai <= b.max_nilai && a.max_nilai >= b.min_nilai) {
                        overlapDetails.push(`Baris ${i + 1} (${a.min_nilai}–${a.max_nilai}) dan baris ${j + 1} (${b.min_nilai}–${b.max_nilai})`);
                    }
                }
            }
            if (overlapDetails.length > 0) {
                const contoh = overlapDetails.slice(0, 3).join("\n");
                const lebihBanyak = overlapDetails.length > 3 ? `\n... dan ${overlapDetails.length - 3} konflik lainnya` : "";
                errors.push(`Rentang nilai saling tumpang tindih:\n${contoh}${lebihBanyak}`);
            }
            return { valid: errors.length === 0, errors };
        };
        const v = validateBatch(editKategori);
        if (!v.valid) { showModal({ type: "warning", title: "Ada Masalah", message: v.errors.join("\n") }); return; }
        const hasChanges = originalKategori.length === 0 || editKategori.length !== originalKategori.length ||
            editKategori.some((k, i) => k.min_nilai !== originalKategori[i].min_nilai || k.max_nilai !== originalKategori[i].max_nilai || k.deskripsi.trim() !== originalKategori[i].deskripsi.trim());
        if (!hasChanges) { showModal({ type: "warning", title: "Tidak Ada Perubahan", message: "Data yang kamu masukkan sama persis dengan data sebelumnya." }); return; }
        showModal({ type: "confirm", title: "Konfirmasi Simpan", message: `Simpan ${editKategori.length} kategori untuk ${namaMapel} – ${namaKelas}?`, onConfirm: executeSaveKategori });
    };

    const executeSaveKategori = async () => {
        if (selectedMapel === null || selectedKelas === null) return;
        const jumlah = editKategori.length;
        setIsSaving(true);
        try {
            const res = await fetch(`${API}/atur-penilaian/kategori/batch`, {
                method: "POST", headers: getHeaders(),
                body: JSON.stringify({ mapel_id: selectedMapel, kelas_id: selectedKelas, categories: editKategori.map((k) => ({ min_nilai: k.min_nilai, max_nilai: k.max_nilai, deskripsi: k.deskripsi.trim() })) }),
            });
            const result = await res.json();
            if (!res.ok) throw new Error(result.message || "Server menolak permintaan. Silakan coba lagi.");
            closeEdit();
            // ✅ Jeda diperpanjang (400ms) agar transisi confirm→success tidak nge-flash
            setTimeout(() => showModal({ type: "success", title: "Berhasil Disimpan!", message: `${jumlah} kategori untuk ${namaMapel} – ${namaKelas} berhasil disimpan.` }), 400);
            fetchKategori();
        } catch (err: any) {
            closeEdit();
            setTimeout(() => showModal({ type: "error", title: "Gagal Menyimpan", message: err.message || "Terjadi kesalahan saat menyimpan kategori." }), 400);
        }
        finally { setIsSaving(false); }
    };

    // ====== HANDLER: Bobot ======
    const handleBobotChange = (komponenId: number, value: string) => {
        let num = parseFloat(value);
        if (isNaN(num)) num = 0; if (num < 0) num = 0; if (num > 100) num = 100;
        num = Math.round(num * 100) / 100;
        setBobotList((prev) => prev.map((b) => (b.komponen_id === komponenId ? { ...b, bobot: num } : b)));
    };

    const totalBobot = jenisPenilaianAktif === "PTS" ? 100 : bobotList.reduce((sum, b) => sum + b.bobot, 0);
    const isBobotValid = jenisPenilaianAktif === "PTS" ? true : Math.abs(totalBobot - 100) < 0.01;

    const openConfirmSaveBobot = () => {
        if (jenisPenilaianAktif === "PTS") { showModal({ type: "warning", title: "PTS Aktif", message: "Saat periode PTS aktif, bobot otomatis PTS = 100% dan tidak bisa diubah." }); return; }
        if (!isBobotValid) { showModal({ type: "warning", title: "Total Bobot Salah", message: `Total bobot harus tepat 100%. Saat ini ${totalBobot.toFixed(2)}%. Kurangi atau tambah nilai bobot agar pas 100%.` }); return; }
        showModal({ type: "confirm", title: "Konfirmasi Simpan", message: `Simpan bobot untuk ${namaMapel} – ${namaKelas}?`, onConfirm: executeSaveBobot });
    };

    const executeSaveBobot = async () => {
        if (selectedMapel === null || selectedKelas === null) return;
        setIsSavingBobot(true);
        try {
            const res = await fetch(`${API}/atur-penilaian/bobot/${selectedMapel}`, { method: "PUT", headers: getHeaders(), body: JSON.stringify({ kelas_id: selectedKelas, bobot_list: bobotList }) });
            const result = await res.json();
            // ✅ Jeda diperpanjang agar transisi notif lebih smooth
            setTimeout(() => {
                if (res.ok) showModal({ type: "success", title: "Berhasil Disimpan!", message: `Bobot untuk ${namaMapel} – ${namaKelas} berhasil disimpan.` });
                else showModal({ type: "error", title: "Gagal Menyimpan", message: result.message || "Terjadi kesalahan saat menyimpan bobot." });
            }, 400);
        } catch {
            setTimeout(() => showModal({ type: "network", title: "Koneksi Gagal", message: "Tidak dapat terhubung ke server. Periksa koneksi internet Anda." }), 400);
        }
        finally { setIsSavingBobot(false); }
    };

    // ====== RETURN ======
    return {
        jenisPenilaianAktif, statusPTS, statusPAS, loading, isReadOnly, isPeriodLocked: isPeriodLockedFlag,
        activeTab, mapelList, kelasList, komponenList, selectedMapel, selectedKelas,
        contentKey,
        setSelectedMapel, setSelectedKelas,
        kategoriList, kategoriLoading, coverageInfo,
        bobotList, bobotLoading, isSavingBobot, totalBobot, isBobotValid,
        showEdit, editClosing, editKategori, isSaving,
        handleTabChange,
        openEditAll, closeEdit, addRow, removeRow, updateRow, openConfirmSave,
        handleBobotChange, openConfirmSaveBobot,
    };
}