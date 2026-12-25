/**
 * Nama File: useAturPenilaian.ts
 * Fungsi: Custom hook untuk Atur Penilaian Guru Al-Qur'an.
 *         Flow: Pilih Mapel → Pilih Kelompok → Tampilkan Data
 *         Adaptasi dari GBS: kelompok_id bukan kelas_id, tambah parameter jenis.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    API, getHeaders, parseBackendError,
    MapelAlquranItem, KelompokItem, KomponenPenilaian,
    KategoriItem, BobotItem, CoverageInfo,
    BatchKategoriItem, JenisPenilaian,
} from "./types";
import type { ModalConfig } from "./notif_modal";

export function useAturPenilaian(showModal: (cfg: ModalConfig) => void) {
    const router = useRouter();

    // ====== STATE: Periode ======
    const [jenisPenilaianAktif, setJenisPenilaianAktif] = useState<JenisPenilaian | null>(null);
    const [statusPTS, setStatusPTS] = useState<"aktif" | "nonaktif" | "selesai">("nonaktif");
    const [statusPAS, setStatusPAS] = useState<"aktif" | "nonaktif" | "selesai">("nonaktif");
    const [loading, setLoading] = useState(true);

    const isPeriodNotOpen = statusPTS === "nonaktif" && statusPAS === "nonaktif";
    const isPeriodLocked = (jenisPenilaianAktif === "PTS" && statusPTS === "selesai") || (jenisPenilaianAktif === "PAS" && statusPAS === "selesai");
    const isReadOnly = isPeriodNotOpen || isPeriodLocked;
    const isPeriodLockedFlag = isPeriodLocked;

    // ====== STATE: Tab & Data ======
    const [activeTab, setActiveTab] = useState<"kategori" | "bobot">("kategori");
    const [mapelList, setMapelList] = useState<MapelAlquranItem[]>([]);
    const [kelompokList, setKelompokList] = useState<KelompokItem[]>([]);
    const [komponenList, setKomponenList] = useState<KomponenPenilaian[]>([]);
    const [selectedMapel, setSelectedMapel] = useState<number | null>(null);
    const [selectedKelompok, setSelectedKelompok] = useState<number | null>(null);

    // ====== STATE: Kategori ======
    const [kategoriList, setKategoriList] = useState<KategoriItem[]>([]);
    const [kategoriLoading, setKategoriLoading] = useState(false);
    const [coverageInfo, setCoverageInfo] = useState<CoverageInfo | null>(null);

    // ====== STATE: Bobot ======
    const [bobotList, setBobotList] = useState<BobotItem[]>([]);
    const [bobotLoading, setBobotLoading] = useState(false);
    const [isSavingBobot, setIsSavingBobot] = useState(false);
    const [isBobotLocked, setIsBobotLocked] = useState(false);

    // ====== STATE: Modal Edit ======
    const [showEdit, setShowEdit] = useState(false);
    const [editClosing, setEditClosing] = useState(false);
    const [editKategori, setEditKategori] = useState<BatchKategoriItem[]>([]);
    const [originalKategori, setOriginalKategori] = useState<BatchKategoriItem[]>([]);
    const [isSaving, setIsSaving] = useState(false);

    // ====== HELPER: nama mapel & kelompok untuk pesan ======
    const namaMapel = mapelList.find(m => m.id_mata_pelajaran === selectedMapel)?.nama_mapel || "mapel ini";
    const namaKelompok = kelompokList.find(k => k.id_kelompok === selectedKelompok)?.nama_kelompok || "kelompok ini";

    // ====== EFFECT: Fetch Data Awal ======
    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) { router.replace("/"); return; }
                const headers = { Authorization: `Bearer ${token}` };
                const [taRes, komponenRes, mapelRes, kelompokRes] = await Promise.all([
                    fetch(`${API}/periode-aktif`, { headers }),
                    fetch(`${API}/atur-penilaian/komponen`, { headers }),
                    fetch(`${API}/mapel-alquran`, { headers }),
                    fetch(`${API}/kelompok`, { headers }),
                ]);
                if (!taRes.ok || !komponenRes.ok || !mapelRes.ok || !kelompokRes.ok) {
                    const errRes = !taRes.ok ? taRes : !komponenRes.ok ? komponenRes : !mapelRes.ok ? mapelRes : kelompokRes;
                    const err = await parseBackendError(errRes);
                    throw new Error(err.message);
                }
                const [taJson, kompJson, mapelJson, kelompokJson] = await Promise.all([
                    taRes.json(), komponenRes.json(), mapelRes.json(), kelompokRes.json(),
                ]);
                if (taJson.success) {
                    const d = taJson.data;
                    setStatusPTS(d.status_pts || "nonaktif");
                    setStatusPAS(d.status_pas || "nonaktif");
                    if (d.jenis_penilaian_aktif) setJenisPenilaianAktif(d.jenis_penilaian_aktif);
                    else if (d.status_pts === "aktif") setJenisPenilaianAktif("PTS");
                    else if (d.status_pas === "aktif") setJenisPenilaianAktif("PAS");
                    else setJenisPenilaianAktif(null);
                }
                setKomponenList(kompJson.data || []);
                setMapelList((mapelJson.data || []).map((m: any) => ({
                    id_mata_pelajaran: m.id_mata_pelajaran, nama_mapel: m.nama_mapel, kode_mapel: m.kode_mapel,
                })));
                setKelompokList((kelompokJson.data || []).map((k: any) => ({
                    id_kelompok: k.id_kelompok, nama_kelompok: k.nama_kelompok, mapel_id: k.mapel_id,
                })));
            } catch (err: any) {
                showModal({ type: "network", title: "Koneksi Gagal", message: err.message || "Gagal memuat data." });
            } finally { setLoading(false); }
        };
        fetchData();
    }, [router, showModal]);

    // ====== FETCH: Kategori ======
    const fetchKategori = useCallback(async () => {
        if (selectedMapel === null || selectedKelompok === null || !jenisPenilaianAktif) { setKategoriList([]); setCoverageInfo(null); return; }
        setKategoriLoading(true); setCoverageInfo(null);
        try {
            const res = await fetch(`${API}/atur-penilaian/kategori?mapel_id=${selectedMapel}&kelompok_id=${selectedKelompok}&jenis=${jenisPenilaianAktif}`, { headers: getHeaders() });
            if (!res.ok) { const err = await parseBackendError(res); throw new Error(err.message); }
            const data = await res.json();
            setKategoriList((data.data || []).map((item: any) => ({
                id_kategori: item.id_kategori, min_nilai: Math.round(parseFloat(item.min_nilai)), max_nilai: Math.round(parseFloat(item.max_nilai)),
                deskripsi: item.deskripsi, urutan: item.urutan,
            })));
            setCoverageInfo(data.coverage || null);
        } catch (err: any) { showModal({ type: "error", title: "Gagal Memuat", message: err.message }); }
        finally { setKategoriLoading(false); }
    }, [selectedMapel, selectedKelompok, jenisPenilaianAktif, showModal]);

    useEffect(() => { if (activeTab === "kategori") fetchKategori(); }, [activeTab, fetchKategori]);

    // ====== FETCH: Bobot ======
    useEffect(() => {
        if (activeTab !== "bobot" || selectedMapel === null || selectedKelompok === null || !jenisPenilaianAktif) { setBobotList([]); setIsBobotLocked(false); return; }
        const fetchBobot = async () => {
            setBobotLoading(true);
            try {
                const res = await fetch(`${API}/atur-penilaian/bobot?mapel_id=${selectedMapel}&kelompok_id=${selectedKelompok}&jenis=${jenisPenilaianAktif}`, { headers: getHeaders() });
                if (!res.ok) { const err = await parseBackendError(res); throw new Error(err.message); }
                const result = await res.json();
                setBobotList(result.data || []);
                setIsBobotLocked(result.is_locked || false);
            } catch (err: any) { showModal({ type: "network", title: "Koneksi Gagal", message: err.message }); }
            finally { setBobotLoading(false); }
        };
        fetchBobot();
    }, [activeTab, selectedMapel, selectedKelompok, jenisPenilaianAktif, showModal]);

    // ====== HANDLER: Tab Change ======
    const handleTabChange = (tab: "kategori" | "bobot") => {
        if (tab === activeTab) return;
        setKategoriList([]); setCoverageInfo(null);
        setBobotList([]); setIsBobotLocked(false);
        setActiveTab(tab);
    };

    // ====== HANDLER: Kategori ======
    const openEditAll = () => {
        if (isReadOnly) { showModal({ type: "warning", title: "Mode Baca Saja", message: "Periode penilaian belum aktif atau sudah selesai." }); return; }
        const existing = kategoriList.map((k) => ({ id: k.id_kategori, min_nilai: Math.round(k.min_nilai), max_nilai: Math.round(k.max_nilai), deskripsi: k.deskripsi, isNew: false })).sort((a, b) => b.max_nilai - a.max_nilai);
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
                    if (k.min_nilai < 0 || k.max_nilai > 100) errors.push(`Baris ${i + 1}: Nilai harus 0-100.`);
                    if (k.min_nilai >= k.max_nilai) errors.push(`Baris ${i + 1}: Min < Max.`);
                    else if (k.max_nilai - k.min_nilai < 3) errors.push(`Baris ${i + 1}: Rentang minimal 3 poin.`);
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
        if (!hasChanges) { showModal({ type: "warning", title: "Tidak Ada Perubahan", message: "Data sama dengan sebelumnya." }); return; }
        showModal({ type: "confirm", title: "Konfirmasi Simpan", message: `Simpan ${editKategori.length} kategori ${jenisPenilaianAktif} untuk ${namaMapel} – ${namaKelompok}?`, onConfirm: executeSaveKategori });
    };

    const executeSaveKategori = async () => {
        if (selectedMapel === null || selectedKelompok === null || !jenisPenilaianAktif) return;
        const jumlah = editKategori.length;
        setIsSaving(true);
        try {
            const res = await fetch(`${API}/atur-penilaian/kategori-batch?mapel_id=${selectedMapel}&kelompok_id=${selectedKelompok}&jenis=${jenisPenilaianAktif}`, {
                method: "POST", headers: getHeaders(),
                body: JSON.stringify({ categories: editKategori.map((k) => ({ min_nilai: k.min_nilai, max_nilai: k.max_nilai, deskripsi: k.deskripsi.trim() })) }),
            });
            const result = await res.json();
            if (!res.ok) throw new Error(result.message || "Server menolak permintaan.");
            closeEdit();
            setTimeout(() => showModal({ type: "success", title: "Berhasil Disimpan!", message: `${jumlah} kategori ${jenisPenilaianAktif} untuk ${namaMapel} – ${namaKelompok} berhasil disimpan.` }), 400);
            fetchKategori();
        } catch (err: any) {
            closeEdit();
            setTimeout(() => showModal({ type: "error", title: "Gagal Menyimpan", message: err.message || "Terjadi kesalahan." }), 400);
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

    const totalBobot = jenisPenilaianAktif === "PTS" && isBobotLocked ? 100 : bobotList.reduce((sum, b) => sum + b.bobot, 0);
    const isBobotValid = jenisPenilaianAktif === "PTS" && isBobotLocked ? true : Math.abs(totalBobot - 100) < 0.01;

    const openConfirmSaveBobot = () => {
        if (isBobotLocked) { showModal({ type: "warning", title: "Bobot Terkunci", message: "Bobot terkunci otomatis. Tidak bisa diubah." }); return; }
        if (isReadOnly) { showModal({ type: "warning", title: "Mode Baca Saja", message: "Periode belum aktif atau sudah selesai." }); return; }
        if (!isBobotValid) { showModal({ type: "warning", title: "Total Bobot Salah", message: `Total harus 100%. Saat ini ${totalBobot.toFixed(2)}%.` }); return; }
        showModal({ type: "confirm", title: "Konfirmasi Simpan", message: `Simpan bobot ${jenisPenilaianAktif} untuk ${namaMapel} – ${namaKelompok}?`, onConfirm: executeSaveBobot });
    };

    const executeSaveBobot = async () => {
        if (selectedMapel === null || selectedKelompok === null || !jenisPenilaianAktif) return;
        setIsSavingBobot(true);
        try {
            const res = await fetch(`${API}/atur-penilaian/bobot?mapel_id=${selectedMapel}&kelompok_id=${selectedKelompok}&jenis=${jenisPenilaianAktif}`, {
                method: "PUT", headers: getHeaders(),
                body: JSON.stringify({ bobot: bobotList }),
            });
            const result = await res.json();
            setTimeout(() => {
                if (res.ok) showModal({ type: "success", title: "Berhasil Disimpan!", message: `Bobot ${jenisPenilaianAktif} untuk ${namaMapel} – ${namaKelompok} berhasil disimpan.` });
                else showModal({ type: "error", title: "Gagal Menyimpan", message: result.message || "Terjadi kesalahan." });
            }, 400);
        } catch {
            setTimeout(() => showModal({ type: "network", title: "Koneksi Gagal", message: "Tidak dapat terhubung ke server." }), 400);
        }
        finally { setIsSavingBobot(false); }
    };

    // ====== RETURN ======
    return {
        jenisPenilaianAktif, statusPTS, statusPAS, loading, isReadOnly, isPeriodLocked: isPeriodLockedFlag,
        activeTab, mapelList, kelompokList, komponenList, selectedMapel, selectedKelompok,
        setSelectedMapel, setSelectedKelompok,
        kategoriList, kategoriLoading, coverageInfo,
        bobotList, bobotLoading, isSavingBobot, isBobotLocked, totalBobot, isBobotValid,
        showEdit, editClosing, editKategori, isSaving,
        handleTabChange,
        openEditAll, closeEdit, addRow, removeRow, updateRow, openConfirmSave,
        handleBobotChange, openConfirmSaveBobot,
    };
}