/**
 * Nama File: useAturPenilaian.ts
 * Fungsi: Custom hook untuk semua logic Atur Penilaian GK.
 *         FIX: contentKey di-increment di AKHIR fetch (bukan awal), agar
 *         animasi fade-in + row-in terjadi pada DATA (bukan spinner).
 *         Ini membuat animasi "ganti mapel/aspek" SAMA dengan "pertama muncul".
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    MapelItem, AspekItem, KomponenPenilaian,
    KategoriItem, KategoriKokurikulerItem, KategoriDeskripsiItem, BobotItem,
    CoverageInfo, CoverageAspekInfo,
    BatchKategoriItem, BatchKokurikulerItem, BatchDeskripsiItem,
} from "./types";
import type { ModalConfig } from "./notif_modal";

const API = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/guru-kelas`;

type TabType = "kategori" | "kokurikuler" | "deskripsi" | "bobot";
type StatusType = "aktif" | "nonaktif" | "selesai";
type JenisType = "PTS" | "PAS" | null;

const getHeaders = () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

const parseBackendError = async (res: Response): Promise<{ message: string }> => {
    try { const data = await res.json(); return { message: data.message || "Terjadi kesalahan" }; }
    catch { return { message: "Gagal memproses response dari server" }; }
};

export function useAturPenilaian(showModal: (cfg: ModalConfig) => void) {
    const router = useRouter();

    // ====== STATE: Periode ======
    const [jenisPenilaianAktif, setJenisPenilaianAktif] = useState<JenisType>(null);
    const [statusPTS, setStatusPTS] = useState<StatusType>("nonaktif");
    const [statusPAS, setStatusPAS] = useState<StatusType>("nonaktif");
    const [loading, setLoading] = useState(true);

    const isPeriodNotOpen = statusPTS === "nonaktif" && statusPAS === "nonaktif";
    const isPeriodLocked = (jenisPenilaianAktif === "PTS" && statusPTS === "selesai") || (jenisPenilaianAktif === "PAS" && statusPAS === "selesai");
    const isReadOnly = isPeriodNotOpen || isPeriodLocked;
    const isPeriodLockedFlag = isPeriodLocked;

    // ====== STATE: Tab & Data ======
    const [activeTab, setActiveTab] = useState<TabType>("kategori");
    const [mapelList, setMapelList] = useState<MapelItem[]>([]);
    const [aspekList, setAspekList] = useState<AspekItem[]>([]);
    const [komponenList, setKomponenList] = useState<KomponenPenilaian[]>([]);
    const [selectedMapel, setSelectedMapel] = useState<number | null>(null);
    const [selectedAspek, setSelectedAspek] = useState<number | null>(null);
    // ✅ Pemicu animasi — di-increment di AKHIR fetch (bukan awal)
    const [contentKey, setContentKey] = useState(0);

    // ====== STATE: Kategori Akademik ======
    const [kategoriList, setKategoriList] = useState<KategoriItem[]>([]);
    const [kategoriLoading, setKategoriLoading] = useState(false);
    const [coverageInfo, setCoverageInfo] = useState<CoverageInfo | null>(null);

    // ====== STATE: Kategori Kokurikuler ======
    const [kategoriKokurikulerList, setKategoriKokurikulerList] = useState<KategoriKokurikulerItem[]>([]);
    const [kokurikulerLoading, setKokurikulerLoading] = useState(false);
    const [coverageKokurikuler, setCoverageKokurikuler] = useState<CoverageAspekInfo | null>(null);

    // ====== STATE: Deskripsi ======
    const [kategoriDeskripsiList, setKategoriDeskripsiList] = useState<KategoriDeskripsiItem[]>([]);
    const [deskripsiLoading, setDeskripsiLoading] = useState(false);
    const [coverageDeskripsi, setCoverageDeskripsi] = useState<CoverageInfo | null>(null);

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

    const [showEditKokurikuler, setShowEditKokurikuler] = useState(false);
    const [editKokurikulerClosing, setEditKokurikulerClosing] = useState(false);
    const [editKategoriKokurikuler, setEditKategoriKokurikuler] = useState<BatchKokurikulerItem[]>([]);
    const [originalKategoriKokurikuler, setOriginalKategoriKokurikuler] = useState<BatchKokurikulerItem[]>([]);
    const [isSavingKokurikuler, setIsSavingKokurikuler] = useState(false);

    const [showEditDeskripsi, setShowEditDeskripsi] = useState(false);
    const [editDeskripsiClosing, setEditDeskripsiClosing] = useState(false);
    const [editKategoriDeskripsi, setEditKategoriDeskripsi] = useState<BatchDeskripsiItem[]>([]);
    const [originalKategoriDeskripsi, setOriginalKategoriDeskripsi] = useState<BatchDeskripsiItem[]>([]);
    const [isSavingDeskripsi, setIsSavingDeskripsi] = useState(false);

    // ====== EFFECT: Fetch Data Awal ======
    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) { router.replace("/"); return; }
                const headers = { Authorization: `Bearer ${token}` };
                const [taRes, komponenRes, mapelRes, aspekRes] = await Promise.all([
                    fetch(`${API}/tahun-ajaran/aktif`, { headers }),
                    fetch(`${API}/atur-penilaian/komponen`, { headers }),
                    fetch(`${API}/atur-penilaian/mapel-wajib`, { headers }),
                    fetch(`${API}/atur-penilaian/aspek-kokurikuler`, { headers }),
                ]);
                if (!taRes.ok || !komponenRes.ok) {
                    const errRes = !taRes.ok ? taRes : komponenRes;
                    const err = await parseBackendError(errRes);
                    throw new Error(err.message);
                }
                const [taData, komponenData, mapelData, aspekData] = await Promise.all([
                    taRes.json(), komponenRes.json(), mapelRes.json(), aspekRes.json(),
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
                setMapelList((mapelData.data || []).map((m: any) => ({
                    id_mata_pelajaran: m.id_mata_pelajaran ?? m.mapel_id ?? m.id,
                    nama_mapel: m.nama_mapel ?? m.nama ?? "",
                })));
                setAspekList((aspekData.data || []).map((a: any) => ({
                    id_aspek_kokurikuler: a.id_aspek_kokurikuler ?? a.id,
                    kode: a.kode ?? "",
                    nama: a.nama ?? "",
                })));
            } catch (err: any) {
                showModal({ type: "network", title: "Koneksi Gagal", message: err.message || "Gagal memuat data." });
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [router, showModal]);

    // ====== FETCH: Kategori Akademik ======
    const fetchKategori = useCallback(async () => {
        if (selectedMapel === null) { setKategoriList([]); setCoverageInfo(null); return; }
        setKategoriLoading(true); setCoverageInfo(null);
        try {
            const res = await fetch(`${API}/atur-penilaian/kategori-akademik?mapel_id=${selectedMapel}&jenis=${jenisPenilaianAktif || "PTS"}`, { headers: getHeaders() });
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
            setContentKey(prev => prev + 1); // ✅ ANIMASI: saat DATA siap (bukan saat loading)
        }
    }, [selectedMapel, jenisPenilaianAktif, showModal]);

    useEffect(() => { if (activeTab === "kategori") fetchKategori(); }, [activeTab, fetchKategori]);

    // ====== FETCH: Kategori Kokurikuler ======
    const fetchKategoriKokurikuler = useCallback(async () => {
        if (selectedAspek === null) { setKategoriKokurikulerList([]); setCoverageKokurikuler(null); return; }
        setKokurikulerLoading(true); setCoverageKokurikuler(null);
        try {
            const res = await fetch(`${API}/atur-penilaian/kategori-kokurikuler?jenis=${jenisPenilaianAktif || "PTS"}`, { headers: getHeaders() });
            if (!res.ok) { const err = await parseBackendError(res); throw new Error(err.message); }
            const data = await res.json();
            const allKategori = (data.data || []).map((item: any) => ({
                id: item.id, id_aspek_kokurikuler: item.id_aspek_kokurikuler,
                min_nilai: Math.round(parseFloat(item.min_nilai)), max_nilai: Math.round(parseFloat(item.max_nilai)),
                grade: item.grade, deskripsi: item.deskripsi, urutan: item.urutan,
            }));
            setKategoriKokurikulerList(allKategori.filter((k: KategoriKokurikulerItem) => k.id_aspek_kokurikuler === selectedAspek));
            setCoverageKokurikuler(data.coverage || null);
        } catch (err: any) { showModal({ type: "error", title: "Gagal Memuat", message: err.message }); }
        finally {
            setKokurikulerLoading(false);
            setContentKey(prev => prev + 1); // ✅ ANIMASI: saat DATA siap
        }
    }, [selectedAspek, jenisPenilaianAktif, showModal]);

    useEffect(() => {
        if (jenisPenilaianAktif === "PTS" && aspekList.length > 0) {
            const mutabaah = aspekList.find(a => a.kode === "MUTABAAH_YAUMIYAH");
            if (mutabaah && selectedAspek !== mutabaah.id_aspek_kokurikuler) {
                setSelectedAspek(mutabaah.id_aspek_kokurikuler);
            }
        }
    }, [jenisPenilaianAktif, aspekList, selectedAspek]);

    useEffect(() => { if (activeTab === "kokurikuler") fetchKategoriKokurikuler(); }, [activeTab, fetchKategoriKokurikuler]);

    // ====== FETCH: Deskripsi ======
    const fetchDeskripsi = useCallback(async () => {
        setDeskripsiLoading(true); setCoverageDeskripsi(null);
        try {
            const res = await fetch(`${API}/atur-penilaian/deskripsi-rata-rata`, { headers: getHeaders() });
            if (!res.ok) { const err = await parseBackendError(res); throw new Error(err.message); }
            const data = await res.json();
            setKategoriDeskripsiList((data.data || []).map((item: any) => ({
                id: item.id, min_nilai: parseFloat(item.min_nilai), max_nilai: parseFloat(item.max_nilai),
                deskripsi: item.deskripsi, urutan: item.urutan,
            })));
            setCoverageDeskripsi(data.coverage || null);
        } catch (err: any) { showModal({ type: "error", title: "Gagal Memuat", message: err.message }); }
        finally {
            setDeskripsiLoading(false);
            setContentKey(prev => prev + 1); // ✅ ANIMASI: saat DATA siap
        }
    }, [showModal]);

    useEffect(() => { if (activeTab === "deskripsi") fetchDeskripsi(); }, [activeTab, fetchDeskripsi]);

    // ====== FETCH: Bobot ======
    useEffect(() => {
        if (activeTab !== "bobot" || selectedMapel === null) { setBobotList([]); return; }
        const fetchBobot = async () => {
            setBobotLoading(true);
            try {
                const res = await fetch(`${API}/atur-penilaian/bobot/${selectedMapel}`, { headers: getHeaders() });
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
                setContentKey(prev => prev + 1); // ✅ ANIMASI: saat DATA siap
            }
        };
        fetchBobot();
    }, [activeTab, selectedMapel, jenisPenilaianAktif, komponenList, showModal]);

    // ====== HANDLER: Tab Change ======
    const handleTabChange = (tab: TabType) => {
        if (tab === activeTab) return;
        setKategoriList([]); setCoverageInfo(null);
        setKategoriKokurikulerList([]); setCoverageKokurikuler(null);
        setKategoriDeskripsiList([]); setCoverageDeskripsi(null);
        setBobotList([]);
        setActiveTab(tab);
        // ✅ Increment DIHAPUS di sini — biarkan fetch di akhir yang memicu animasi
        //    (supaya animasi terjadi pada DATA, bukan pada loading/guard)
    };

    // ====== HANDLER: Akademik ======
    const openEditAll = () => {
        if (isReadOnly) { showModal({ type: "warning", title: "Mode Baca Saja", message: "Periode penilaian belum aktif atau sudah selesai." }); return; }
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
            if (batch.length === 0) return { valid: false, errors: ["Minimal harus ada 1 kategori."] };
            batch.forEach((k, i) => {
                if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push(`Baris ${i + 1}: Nilai min/max harus angka.`);
                else {
                    if (k.min_nilai < 0 || k.max_nilai > 100) errors.push(`Baris ${i + 1}: Nilai harus 0-100.`);
                    if (k.min_nilai >= k.max_nilai) errors.push(`Baris ${i + 1}: Min harus < Max.`);
                    if (k.max_nilai - k.min_nilai < 3) errors.push(`Baris ${i + 1}: Range minimal 3 poin.`);
                }
                if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push(`Baris ${i + 1}: Deskripsi minimal 3 karakter.`);
            });
            const sorted = [...batch].sort((a, b) => a.min_nilai - b.min_nilai);
            const overlapDetails: string[] = [];
            for (let i = 0; i < sorted.length; i++) {
                for (let j = i + 1; j < sorted.length; j++) {
                    const a = sorted[i];
                    const b = sorted[j];
                    if (a.min_nilai <= b.max_nilai && a.max_nilai >= b.min_nilai) {
                        overlapDetails.push(`Baris ${i + 1} (${a.min_nilai}-${a.max_nilai}) dan baris ${j + 1} (${b.min_nilai}-${b.max_nilai})`);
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
        if (!v.valid) { showModal({ type: "warning", title: "Validasi Gagal", message: v.errors.join("\n") }); return; }
        const hasChanges = originalKategori.length === 0 || editKategori.length !== originalKategori.length ||
            editKategori.some((k, i) => k.min_nilai !== originalKategori[i].min_nilai || k.max_nilai !== originalKategori[i].max_nilai || k.deskripsi.trim() !== originalKategori[i].deskripsi.trim());
        if (!hasChanges) { showModal({ type: "warning", title: "Tidak Ada Perubahan", message: "Data sama dengan sebelumnya." }); return; }
        showModal({ type: "confirm", title: "Konfirmasi", message: `Simpan ${editKategori.length} kategori?`, onConfirm: executeSaveKategori });
    };

    const executeSaveKategori = async () => {
        if (selectedMapel === null) return;
        setIsSaving(true);
        try {
            const res = await fetch(`${API}/atur-penilaian/kategori-akademik/batch?jenis=${jenisPenilaianAktif || "PTS"}`, {
                method: "POST", headers: getHeaders(),
                body: JSON.stringify({ mapel_id: selectedMapel, categories: editKategori.map((k) => ({ min_nilai: k.min_nilai, max_nilai: k.max_nilai, deskripsi: k.deskripsi.trim() })) }),
            });
            const result = await res.json();
            if (!res.ok) throw new Error(result.message);
            closeEdit();
            setTimeout(() => showModal({ type: "success", title: "Berhasil!", message: `${editKategori.length} kategori disimpan.` }), 250);
            fetchKategori();
        } catch (err: any) { showModal({ type: "error", title: "Gagal", message: err.message }); }
        finally { setIsSaving(false); }
    };

    // ====== HANDLER: Kokurikuler ======
    const openEditKokurikuler = () => {
        if (isReadOnly) { showModal({ type: "warning", title: "Mode Baca Saja", message: "Periode belum aktif." }); return; }
        if (selectedAspek === null) { showModal({ type: "warning", title: "Pilih Aspek", message: "Pilih aspek terlebih dahulu." }); return; }
        const existing = kategoriKokurikulerList.map((k) => ({ id: k.id, min_nilai: Math.round(k.min_nilai), max_nilai: Math.round(k.max_nilai), grade: k.grade, deskripsi: k.deskripsi, isNew: false })).sort((a, b) => b.max_nilai - a.max_nilai);
        setEditKategoriKokurikuler(existing); setOriginalKategoriKokurikuler(JSON.parse(JSON.stringify(existing))); setShowEditKokurikuler(true);
    };
    const closeEditKokurikuler = () => { setEditKokurikulerClosing(true); setTimeout(() => { setShowEditKokurikuler(false); setEditKokurikulerClosing(false); setEditKategoriKokurikuler([]); setOriginalKategoriKokurikuler([]); }, 200); };
    const addKokurikulerRow = () => setEditKategoriKokurikuler((prev) => [...prev, { min_nilai: 0, max_nilai: 100, grade: "A", deskripsi: "", isNew: true }]);
    const removeKokurikulerRow = (index: number) => setEditKategoriKokurikuler((prev) => prev.filter((_, i) => i !== index));
    const updateKokurikulerRow = (index: number, field: keyof BatchKokurikulerItem, value: any) => setEditKategoriKokurikuler((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));

    const openConfirmSaveKokurikuler = () => {
        const validateBatch = (batch: BatchKokurikulerItem[]) => {
            const errors: string[] = [];
            const validGrades = ["A", "B", "C", "D", "E"];
            if (batch.length === 0) return { valid: false, errors: ["Minimal harus ada 1 grade."] };
            batch.forEach((k, i) => {
                if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push(`Baris ${i + 1}: Nilai min/max harus angka.`);
                else {
                    if (k.min_nilai < 0 || k.max_nilai > 100) errors.push(`Baris ${i + 1}: Nilai harus 0-100.`);
                    if (k.min_nilai >= k.max_nilai) errors.push(`Baris ${i + 1}: Min harus < Max.`);
                    if (k.max_nilai - k.min_nilai < 3) errors.push(`Baris ${i + 1}: Range minimal 3 poin.`);
                }
                if (!k.grade || !validGrades.includes(k.grade.toUpperCase())) errors.push(`Baris ${i + 1}: Grade harus A-E.`);
                if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push(`Baris ${i + 1}: Deskripsi minimal 3 karakter.`);
            });
            const gradeValues = batch.map(b => b.grade.toUpperCase());
            const duplicates = gradeValues.filter((g, i) => gradeValues.indexOf(g) !== i);
            if (duplicates.length > 0) errors.push(`Grade duplikat: ${[...new Set(duplicates)].join(", ")}`);
            const sorted = [...batch].sort((a, b) => a.min_nilai - b.min_nilai);
            const overlapDetails: string[] = [];
            for (let i = 0; i < sorted.length; i++) {
                for (let j = i + 1; j < sorted.length; j++) {
                    const a = sorted[i];
                    const b = sorted[j];
                    if (a.min_nilai <= b.max_nilai && a.max_nilai >= b.min_nilai) {
                        overlapDetails.push(`Baris ${i + 1} (${a.min_nilai}-${a.max_nilai}) dan baris ${j + 1} (${b.min_nilai}-${b.max_nilai})`);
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
        const v = validateBatch(editKategoriKokurikuler);
        if (!v.valid) { showModal({ type: "warning", title: "Validasi Gagal", message: v.errors.join("\n") }); return; }
        const hasChanges = originalKategoriKokurikuler.length === 0 || editKategoriKokurikuler.length !== originalKategoriKokurikuler.length ||
            editKategoriKokurikuler.some((k, i) => k.min_nilai !== originalKategoriKokurikuler[i].min_nilai || k.max_nilai !== originalKategoriKokurikuler[i].max_nilai || k.grade !== originalKategoriKokurikuler[i].grade || k.deskripsi.trim() !== originalKategoriKokurikuler[i].deskripsi.trim());
        if (!hasChanges) { showModal({ type: "warning", title: "Tidak Ada Perubahan", message: "Data sama." }); return; }
        showModal({ type: "confirm", title: "Konfirmasi", message: `Simpan ${editKategoriKokurikuler.length} grade?`, onConfirm: executeSaveKokurikuler });
    };

    const executeSaveKokurikuler = async () => {
        if (selectedAspek === null) return;
        setIsSavingKokurikuler(true);
        try {
            const res = await fetch(`${API}/atur-penilaian/kategori-kokurikuler/batch?jenis=${jenisPenilaianAktif || "PTS"}`, {
                method: "POST", headers: getHeaders(),
                body: JSON.stringify({ id_aspek_kokurikuler: selectedAspek, grades: editKategoriKokurikuler.map((g) => ({ min_nilai: g.min_nilai, max_nilai: g.max_nilai, grade: g.grade, deskripsi: g.deskripsi.trim() })) }),
            });
            const result = await res.json();
            if (!res.ok) throw new Error(result.message);
            closeEditKokurikuler();
            setTimeout(() => showModal({ type: "success", title: "Berhasil!", message: result.message }), 250);
            fetchKategoriKokurikuler();
        } catch (err: any) { showModal({ type: "error", title: "Gagal", message: err.message }); }
        finally { setIsSavingKokurikuler(false); }
    };

    // ====== HANDLER: Deskripsi ======
    const openEditDeskripsi = () => {
        if (isReadOnly) { showModal({ type: "warning", title: "Mode Baca Saja", message: "Periode belum aktif." }); return; }
        const existing = kategoriDeskripsiList.map((k) => ({ id: k.id, min_nilai: parseFloat(k.min_nilai.toFixed(2)), max_nilai: parseFloat(k.max_nilai.toFixed(2)), deskripsi: k.deskripsi, isNew: false })).sort((a, b) => b.max_nilai - a.max_nilai);
        setEditKategoriDeskripsi(existing); setOriginalKategoriDeskripsi(JSON.parse(JSON.stringify(existing))); setShowEditDeskripsi(true);
    };
    const closeEditDeskripsi = () => { setEditDeskripsiClosing(true); setTimeout(() => { setShowEditDeskripsi(false); setEditDeskripsiClosing(false); setEditKategoriDeskripsi([]); setOriginalKategoriDeskripsi([]); }, 200); };
    const addDeskripsiRow = () => setEditKategoriDeskripsi((prev) => [...prev, { min_nilai: 0, max_nilai: 100, deskripsi: "", isNew: true }]);
    const removeDeskripsiRow = (index: number) => setEditKategoriDeskripsi((prev) => prev.filter((_, i) => i !== index));
    const updateDeskripsiRow = (index: number, field: keyof BatchDeskripsiItem, value: any) => setEditKategoriDeskripsi((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)));

    const openConfirmSaveDeskripsi = () => {
        const validateBatch = (batch: BatchDeskripsiItem[]) => {
            const errors: string[] = [];
            if (batch.length === 0) return { valid: false, errors: ["Minimal harus ada 1 kategori."] };
            batch.forEach((k, i) => {
                if (isNaN(k.min_nilai) || isNaN(k.max_nilai)) errors.push(`Baris ${i + 1}: Nilai min/max harus angka.`);
                else {
                    if (k.min_nilai < 0 || k.max_nilai > 100) errors.push(`Baris ${i + 1}: Nilai harus 0-100.`);
                    if (k.min_nilai >= k.max_nilai) errors.push(`Baris ${i + 1}: Min harus < Max.`);
                }
                if (!k.deskripsi || k.deskripsi.trim().length < 3) errors.push(`Baris ${i + 1}: Deskripsi minimal 3 karakter.`);
            });
            const sorted = [...batch].sort((a, b) => a.min_nilai - b.min_nilai);
            const overlapDetails: string[] = [];
            for (let i = 0; i < sorted.length; i++) {
                for (let j = i + 1; j < sorted.length; j++) {
                    const a = sorted[i];
                    const b = sorted[j];
                    if (a.min_nilai <= b.max_nilai && a.max_nilai >= b.min_nilai) {
                        overlapDetails.push(`Baris ${i + 1} (${a.min_nilai}-${a.max_nilai}) dan baris ${j + 1} (${b.min_nilai}-${b.max_nilai})`);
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
        const v = validateBatch(editKategoriDeskripsi);
        if (!v.valid) { showModal({ type: "warning", title: "Validasi Gagal", message: v.errors.join("\n") }); return; }
        const hasChanges = originalKategoriDeskripsi.length === 0 || editKategoriDeskripsi.length !== originalKategoriDeskripsi.length ||
            editKategoriDeskripsi.some((k, i) => k.min_nilai !== originalKategoriDeskripsi[i].min_nilai || k.max_nilai !== originalKategoriDeskripsi[i].max_nilai || k.deskripsi.trim() !== originalKategoriDeskripsi[i].deskripsi.trim());
        if (!hasChanges) { showModal({ type: "warning", title: "Tidak Ada Perubahan", message: "Data sama." }); return; }
        showModal({ type: "confirm", title: "Konfirmasi", message: `Simpan ${editKategoriDeskripsi.length} deskripsi?`, onConfirm: executeSaveDeskripsi });
    };

    const executeSaveDeskripsi = async () => {
        setIsSavingDeskripsi(true);
        try {
            const res = await fetch(`${API}/atur-penilaian/deskripsi-rata-rata/batch`, {
                method: "POST", headers: getHeaders(),
                body: JSON.stringify({ categories: editKategoriDeskripsi.map((c) => ({ min_nilai: c.min_nilai, max_nilai: c.max_nilai, deskripsi: c.deskripsi.trim() })) }),
            });
            const result = await res.json();
            if (!res.ok) throw new Error(result.message);
            closeEditDeskripsi();
            setTimeout(() => showModal({ type: "success", title: "Berhasil!", message: result.message }), 250);
            fetchDeskripsi();
        } catch (err: any) { showModal({ type: "error", title: "Gagal", message: err.message }); }
        finally { setIsSavingDeskripsi(false); }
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
        if (jenisPenilaianAktif === "PTS") { showModal({ type: "warning", title: "PTS Aktif", message: "Bobot tidak dapat diubah saat PTS." }); return; }
        if (!isBobotValid) { showModal({ type: "warning", title: "Total Salah", message: `Total harus 100%. Saat ini: ${totalBobot.toFixed(2)}%` }); return; }
        showModal({ type: "confirm", title: "Konfirmasi", message: "Simpan bobot ini?", onConfirm: executeSaveBobot });
    };

    const executeSaveBobot = async () => {
        if (selectedMapel === null) return;
        setIsSavingBobot(true);
        try {
            const res = await fetch(`${API}/atur-penilaian/bobot/${selectedMapel}`, { method: "PUT", headers: getHeaders(), body: JSON.stringify({ bobot_list: bobotList }) });
            const result = await res.json();
            if (res.ok) showModal({ type: "success", title: "Berhasil!", message: result.message || "Bobot disimpan." });
            else showModal({ type: "error", title: "Gagal", message: result.message || "Gagal menyimpan." });
        } catch { showModal({ type: "network", title: "Gagal", message: "Gagal menyimpan bobot." }); }
        finally { setIsSavingBobot(false); }
    };

    // ====== COMPUTED ======
    const selectedAspekName = aspekList.find((a) => a.id_aspek_kokurikuler === selectedAspek)?.nama || "";

    // ====== RETURN ======
    return {
        jenisPenilaianAktif, statusPTS, statusPAS, loading, isReadOnly, isPeriodLocked: isPeriodLockedFlag,
        activeTab, mapelList, aspekList, komponenList, selectedMapel, selectedAspek,
        contentKey, // ✅ export untuk animasi
        setSelectedMapel, setSelectedAspek,
        kategoriList, kategoriLoading, coverageInfo,
        kategoriKokurikulerList, kokurikulerLoading, coverageKokurikuler,
        kategoriDeskripsiList, deskripsiLoading, coverageDeskripsi,
        bobotList, bobotLoading, isSavingBobot, totalBobot, isBobotValid,
        showEdit, editClosing, editKategori, isSaving,
        showEditKokurikuler, editKokurikulerClosing, editKategoriKokurikuler, isSavingKokurikuler,
        showEditDeskripsi, editDeskripsiClosing, editKategoriDeskripsi, isSavingDeskripsi,
        selectedAspekName,
        handleTabChange,
        openEditAll, closeEdit, addRow, removeRow, updateRow, openConfirmSave,
        openEditKokurikuler, closeEditKokurikuler, addKokurikulerRow, removeKokurikulerRow, updateKokurikulerRow, openConfirmSaveKokurikuler,
        openEditDeskripsi, closeEditDeskripsi, addDeskripsiRow, removeDeskripsiRow, updateDeskripsiRow, openConfirmSaveDeskripsi,
        handleBobotChange, openConfirmSaveBobot,
    };
}