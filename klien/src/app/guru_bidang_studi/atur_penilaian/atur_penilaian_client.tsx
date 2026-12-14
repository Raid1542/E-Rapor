/**
 * Nama File: atur_penilaian_client.tsx
 * Fungsi: Induk Atur Penilaian GBS — state, fetch, layout, modal top-level.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Desember 2026
 */

"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, TrendingUp, Lock, Award, CheckCircle2 } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal, { ModalConfig } from "./components/notif_modal";
import { KategoriEditModal } from "./components/modals";
import { KategoriTab } from "./components/kategori_tab";
import { BobotTab } from "./components/bobot_tab";
import { GlobalStyles } from "./components/ui";
import {
    API,
    getHeaders,
    parseBackendError,
    validateBatchKategori,
    hasBatchChanges,
    MapelItem,
    KelasItem,
    KomponenPenilaian,
    KategoriItem,
    BobotItem,
    CoverageInfo,
    BatchKategoriItem,
} from "./components/types";

export default function AturPenilaianGBSClient() {
    const router = useRouter();
    const { showSessionExpired, handleLogout } = useSession();

    // ====== STATE: Periode ======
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

    // ====== STATE: Tab & Data ======
    const [activeTab, setActiveTab] = useState<"kategori" | "bobot">(
        "kategori",
    );
    const [kelasList, setKelasList] = useState<KelasItem[]>([]);
    const [mapelList, setMapelList] = useState<MapelItem[]>([]);
    const [komponenList, setKomponenList] = useState<KomponenPenilaian[]>([]);
    const [selectedMapel, setSelectedMapel] = useState<number | null>(null);
    const [selectedKelas, setSelectedKelas] = useState<number | null>(null);

    // ====== STATE: Kategori ======
    const [kategoriList, setKategoriList] = useState<KategoriItem[]>([]);
    const [kategoriLoading, setKategoriLoading] = useState(false);
    const [coverageInfo, setCoverageInfo] = useState<CoverageInfo | null>(null);

    // ====== STATE: Bobot ======
    const [bobotList, setBobotList] = useState<BobotItem[]>([]);
    const [bobotLoading, setBobotLoading] = useState(false);
    const [isSavingBobot, setIsSavingBobot] = useState(false);

    // ====== STATE: Modal ======
    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    const [showEdit, setShowEdit] = useState(false);
    const [editClosing, setEditClosing] = useState(false);
    const [editKategori, setEditKategori] = useState<BatchKategoriItem[]>([]);
    const [originalKategori, setOriginalKategori] = useState<
        BatchKategoriItem[]
    >([]);
    const [isSaving, setIsSaving] = useState(false);

    // ====== EFFECT: Fetch Data Awal ======
    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem("token");
                if (!token) {
                    router.replace("/");
                    return;
                }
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
                    taRes.json(),
                    komponenRes.json(),
                    mapelRes.json(),
                ]);

                if (taData.success) {
                    const d = taData.data;
                    setStatusPTS(d.status_pts || "nonaktif");
                    setStatusPAS(d.status_pas || "nonaktif");
                    if (d.status_pts === "aktif") setJenisPenilaianAktif("PTS");
                    else if (d.status_pas === "aktif")
                        setJenisPenilaianAktif("PAS");
                    else if (d.status_pts === "selesai")
                        setJenisPenilaianAktif("PTS");
                    else if (d.status_pas === "selesai")
                        setJenisPenilaianAktif("PAS");
                    else setJenisPenilaianAktif(null);
                }
                setKomponenList(komponenData.data || []);

                const rawMapel = mapelData.data || [];
                setMapelList(
                    rawMapel.map((m: any) => ({
                        id_mata_pelajaran:
                            m.id_mata_pelajaran ?? m.mapel_id ?? m.id,
                        nama_mapel: m.nama_mapel ?? m.nama ?? "",
                    })),
                );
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
    }, [router, showModal]);

    // ====== EFFECT: Fetch Kelas per Mapel ======
    useEffect(() => {
        if (selectedMapel === null) {
            setKelasList([]);
            setSelectedKelas(null);
            return;
        }
        const fetchKelas = async () => {
            try {
                const token = localStorage.getItem("token");
                if (!token) return;
                const res = await fetch(
                    `${API}/atur-penilaian/kelas-by-mapel?mapel_id=${selectedMapel}`,
                    {
                        headers: { Authorization: `Bearer ${token}` },
                    },
                );
                if (res.ok) {
                    const data = await res.json();
                    setKelasList(
                        (data.data || []).map((k: any) => ({
                            id_kelas: k.id_kelas ?? k.kelas_id ?? k.id,
                            nama_kelas: k.nama_kelas ?? k.nama ?? "",
                        })),
                    );
                    setSelectedKelas(null);
                } else {
                    setKelasList([]);
                }
            } catch (err) {
                setKelasList([]);
            }
        };
        fetchKelas();
    }, [selectedMapel]);

    // ====== EFFECT: Fetch Kategori ======
    const fetchKategori = useCallback(async () => {
        if (selectedMapel === null || selectedKelas === null) {
            setKategoriList([]);
            setCoverageInfo(null);
            return;
        }
        setKategoriLoading(true);
        setCoverageInfo(null);
        try {
            const res = await fetch(
                `${API}/atur-penilaian/kategori?mapel_id=${selectedMapel}&kelas_id=${selectedKelas}`,
                { headers: getHeaders() },
            );
            if (!res.ok) {
                const err = await parseBackendError(res);
                throw new Error(err.message);
            }
            const data = await res.json();
            setKategoriList(
                (data.data || []).map((item: any) => ({
                    id: item.id,
                    min_nilai: Math.round(parseFloat(item.min_nilai)),
                    max_nilai: Math.round(parseFloat(item.max_nilai)),
                    deskripsi: item.deskripsi,
                    urutan: item.urutan,
                })),
            );
            setCoverageInfo(data.coverage || null);
        } catch (err: any) {
            showModal({
                type: "error",
                title: "Gagal Memuat",
                message: err.message,
            });
        } finally {
            setKategoriLoading(false);
        }
    }, [selectedMapel, selectedKelas, showModal]);

    useEffect(() => {
        if (activeTab === "kategori") fetchKategori();
    }, [activeTab, fetchKategori]);

    // ====== EFFECT: Fetch Bobot ======
    useEffect(() => {
        if (
            activeTab !== "bobot" ||
            selectedMapel === null ||
            selectedKelas === null
        ) {
            setBobotList([]);
            return;
        }
        const fetchBobot = async () => {
            setBobotLoading(true);
            try {
                const res = await fetch(
                    `${API}/atur-penilaian/bobot/${selectedMapel}?kelas_id=${selectedKelas}`,
                    { headers: getHeaders() },
                );
                if (!res.ok) {
                    const err = await parseBackendError(res);
                    throw new Error(err.message);
                }
                const result = await res.json();
                const list = (result.data || []).map((b: any) => ({
                    komponen_id: b.komponen_id,
                    bobot:
                        typeof b.bobot === "number"
                            ? b.bobot
                            : parseFloat(b.bobot) || 0,
                }));
                const finalList =
                    jenisPenilaianAktif === "PTS" && list.length === 0
                        ? komponenList.map((k) => ({
                              komponen_id: k.id_komponen,
                              bobot: /^PTS$/i.test(k.nama_komponen) ? 100 : 0,
                          }))
                        : list;
                setBobotList(finalList);
            } catch (err: any) {
                showModal({
                    type: "network",
                    title: "Koneksi Gagal",
                    message: err.message,
                });
            } finally {
                setBobotLoading(false);
            }
        };
        fetchBobot();
    }, [
        activeTab,
        selectedMapel,
        selectedKelas,
        jenisPenilaianAktif,
        komponenList,
        showModal,
    ]);

    // ====== HANDLER: Edit Kategori ======
    const openEditAll = () => {
        if (isReadOnly) {
            showModal({
                type: "warning",
                title: "Mode Baca Saja",
                message:
                    "Periode penilaian belum aktif atau sudah selesai.\n\nAnda tidak dapat mengedit kategori.",
            });
            return;
        }
        const existing = kategoriList
            .map((k) => ({
                id: k.id,
                min_nilai: Math.round(k.min_nilai),
                max_nilai: Math.round(k.max_nilai),
                deskripsi: k.deskripsi,
                isNew: false,
            }))
            .sort((a, b) => b.max_nilai - a.max_nilai);
        setEditKategori(existing);
        setOriginalKategori(JSON.parse(JSON.stringify(existing)));
        setShowEdit(true);
    };
    const closeEdit = () => {
        setEditClosing(true);
        setTimeout(() => {
            setShowEdit(false);
            setEditClosing(false);
            setEditKategori([]);
            setOriginalKategori([]);
        }, 200);
    };
    const addRow = () =>
        setEditKategori((prev) => [
            ...prev,
            { min_nilai: 0, max_nilai: 100, deskripsi: "", isNew: true },
        ]);
    const removeRow = (index: number) =>
        setEditKategori((prev) => prev.filter((_, i) => i !== index));
    const updateRow = (
        index: number,
        field: keyof BatchKategoriItem,
        value: any,
    ) =>
        setEditKategori((prev) =>
            prev.map((item, i) =>
                i === index ? { ...item, [field]: value } : item,
            ),
        );

    const openConfirmSave = () => {
        const v = validateBatchKategori(editKategori);
        if (!v.valid) {
            showModal({
                type: "warning",
                title: "Validasi Gagal",
                message: v.errors.join("\n"),
            });
            return;
        }
        if (!hasBatchChanges(editKategori, originalKategori)) {
            showModal({
                type: "warning",
                title: "Tidak Ada Perubahan",
                message:
                    "Data yang Anda masukkan sama dengan data yang sudah ada.",
            });
            return;
        }
        showModal({
            type: "confirm",
            title: "Konfirmasi Penyimpanan",
            message: `Simpan ${editKategori.length} kategori ini?\n\nSemua kategori lama akan dihapus dan diganti.`,
            onConfirm: executeSaveKategori,
        });
    };

    const executeSaveKategori = async () => {
    if (selectedMapel === null || selectedKelas === null) return;
    setIsSaving(true);
    try {
        // Hapus semua kategori lama
        for (const k of kategoriList) {
            await fetch(`${API}/atur-penilaian/kategori/${k.id}`, {
                method: "DELETE",
                headers: getHeaders(),
            });
        }
        // Insert kategori baru satu per satu
        for (const cat of editKategori) {
            const res = await fetch(
                `${API}/atur-penilaian/kategori`,
                {
                    method: "POST",
                    headers: getHeaders(),
                    body: JSON.stringify({
                        mapel_id: selectedMapel,
                        kelas_id: selectedKelas,
                        min_nilai: Math.round(cat.min_nilai),
                        max_nilai: Math.round(cat.max_nilai),
                        deskripsi: cat.deskripsi.trim(),
                    }),
                },
            );
            if (!res.ok) {
                const err = await parseBackendError(res);
                throw new Error(err.message);
            }
        }
        closeEdit();
        setTimeout(
            () =>
                showModal({
                    type: "success",
                    title: "Berhasil Disimpan!",
                    message: `${editKategori.length} kategori berhasil disimpan.`,
                }),
            250,
        );
        fetchKategori();
    } catch (err: any) {
        showModal({
            type: "network",
            title: "Gagal Menyimpan",
            message: "Gagal menyimpan: " + err.message,
        });
    } finally {
        setIsSaving(false);
    }
};

    // ====== HANDLER: Bobot ======
    const handleBobotChange = (komponenId: number, value: string) => {
        let num = parseFloat(value);
        if (isNaN(num)) num = 0;
        if (num < 0) num = 0;
        if (num > 100) num = 100;
        num = Math.round(num * 100) / 100;
        setBobotList((prev) =>
            prev.map((b) =>
                b.komponen_id === komponenId ? { ...b, bobot: num } : b,
            ),
        );
    };

    const totalBobot =
        jenisPenilaianAktif === "PTS"
            ? 100
            : bobotList.reduce((sum, b) => sum + b.bobot, 0);
    const isBobotValid =
        jenisPenilaianAktif === "PTS"
            ? true
            : Math.abs(totalBobot - 100) < 0.01;

    const openConfirmSaveBobot = () => {
        if (jenisPenilaianAktif === "PTS") {
            showModal({
                type: "warning",
                title: "Periode PTS Aktif",
                message: "Bobot tidak dapat diubah saat periode PTS aktif.",
            });
            return;
        }
        if (!isBobotValid) {
            showModal({
                type: "warning",
                title: "Total Bobot Salah",
                message: `Total bobot harus tepat 100%.\nSaat ini: ${totalBobot.toFixed(2)}%`,
            });
            return;
        }
        showModal({
            type: "confirm",
            title: "Konfirmasi Penyimpanan",
            message: "Apakah Anda yakin ingin menyimpan bobot ini?",
            onConfirm: executeSaveBobot,
        });
    };

    const executeSaveBobot = async () => {
        if (selectedMapel === null || selectedKelas === null) return;
        setIsSavingBobot(true);
        try {
            const res = await fetch(
                `${API}/atur-penilaian/bobot/${selectedMapel}`,
                {
                    method: "PUT",
                    headers: getHeaders(),
                    body: JSON.stringify({
                        kelas_id: selectedKelas,
                        bobot_list: bobotList,
                    }),
                },
            );
            const result = await res.json();
            if (res.ok)
                showModal({
                    type: "success",
                    title: "Bobot Disimpan!",
                    message: result.message || "Bobot berhasil disimpan.",
                });
            else
                showModal({
                    type: "error",
                    title: "Gagal Menyimpan",
                    message: result.message || "Gagal menyimpan bobot.",
                });
        } catch {
            showModal({
                type: "network",
                title: "Koneksi Gagal",
                message: "Gagal menyimpan bobot.",
            });
        } finally {
            setIsSavingBobot(false);
        }
    };

    const handleTabChange = (tab: "kategori" | "bobot") => {
        if (tab === activeTab) return;
        setKategoriList([]);
        setCoverageInfo(null);
        setBobotList([]);
        setActiveTab(tab);
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />

            {modal && <NotifModal modal={modal} onClose={closeModal} />}
            {showSessionExpired && (
                <SessionExpiredModal onConfirm={handleLogout} />
            )}
            <KategoriEditModal
                isOpen={showEdit}
                closing={editClosing}
                kategoriList={editKategori}
                isSaving={isSaving}
                onClose={closeEdit}
                onAdd={addRow}
                onRemove={removeRow}
                onUpdate={updateRow}
                onConfirmSave={openConfirmSave}
            />

            <div className="p-3 sm:p-6">
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        Atur Penilaian{" "}
                        <span className="text-orange-600">
                            Guru Bidang Studi
                        </span>
                    </h1>
                    <p className="mt-1 text-sm text-gray-600">
                        Kelola kategori dan bobot penilaian per mata pelajaran
                        dan kelas
                    </p>
                </div>

                {isReadOnly && (
                    <div className="mb-4 flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm anim-fade-up">
                        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100">
                            <Lock className="h-4 w-4 text-gray-500" />
                        </div>
                        <div className="flex-1">
                            <p className="text-sm font-bold text-gray-700">
                                {isPeriodLocked
                                    ? "Periode Penilaian Selesai"
                                    : "Periode Penilaian Belum Aktif"}
                            </p>
                            <p className="mt-0.5 text-xs text-gray-500">
                                {isPeriodLocked
                                    ? "Konfigurasi kategori dan bobot sudah dikunci."
                                    : "Periode penilaian belum aktif. Silakan hubungi admin."}
                            </p>
                        </div>
                    </div>
                )}

                {jenisPenilaianAktif && (
                    <div className="mb-4 flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 anim-fade-up">
                        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100">
                            {jenisPenilaianAktif === "PTS" ? (
                                <Award className="h-4 w-4 text-orange-700" />
                            ) : (
                                <CheckCircle2 className="h-4 w-4 text-green-600" />
                            )}
                        </div>
                        <div className="flex-1">
                            <p className="text-sm font-bold text-orange-800">
                                Mode Konfigurasi:{" "}
                                {jenisPenilaianAktif === "PTS"
                                    ? "PTS (Penilaian Tengah Semester)"
                                    : "PAS (Penilaian Akhir Semester)"}
                            </p>
                            <p className="mt-0.5 text-xs text-gray-600">
                                {jenisPenilaianAktif === "PTS"
                                    ? "Anda sedang mengatur konfigurasi untuk PTS"
                                    : "Anda sedang mengatur konfigurasi untuk PAS"}
                            </p>
                        </div>
                    </div>
                )}

                <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
                    <div className="border-b border-gray-100 bg-gradient-to-r from-orange-50 to-amber-50 px-4 py-5 sm:px-6">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">
                                    Mata Pelajaran
                                </label>
                                <select
                                    value={selectedMapel ?? ""}
                                    onChange={(e) => {
                                        setSelectedMapel(
                                            e.target.value
                                                ? Number(e.target.value)
                                                : null,
                                        );
                                        setSelectedKelas(null);
                                    }}
                                    className="w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300"
                                >
                                    <option value="">
                                        -- Pilih Mata Pelajaran --
                                    </option>
                                    {mapelList.map((m) => (
                                        <option
                                            key={m.id_mata_pelajaran}
                                            value={m.id_mata_pelajaran}
                                        >
                                            {m.nama_mapel}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            {selectedMapel !== null && (
                                <div className="anim-slide-right">
                                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">
                                        Kelas
                                    </label>
                                    <select
                                        value={selectedKelas ?? ""}
                                        onChange={(e) =>
                                            setSelectedKelas(
                                                e.target.value
                                                    ? Number(e.target.value)
                                                    : null,
                                            )
                                        }
                                        className="w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300"
                                    >
                                        <option value="">
                                            -- Pilih Kelas --
                                        </option>
                                        {kelasList.map((k) => (
                                            <option
                                                key={k.id_kelas}
                                                value={k.id_kelas}
                                            >
                                                {k.nama_kelas}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="p-4 sm:p-6">
                        <div className="mb-6 inline-flex gap-1 rounded-xl border border-gray-200 bg-gray-50 p-1">
                            <button
                                onClick={() => handleTabChange("kategori")}
                                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${activeTab === "kategori" ? "bg-orange-600 text-white shadow-sm" : "text-gray-700 hover:bg-gray-100"}`}
                            >
                                <BookOpen size={15} /> Kategori
                            </button>
                            <button
                                onClick={() => handleTabChange("bobot")}
                                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${activeTab === "bobot" ? "bg-orange-600 text-white shadow-sm" : "text-gray-700 hover:bg-gray-100"}`}
                            >
                                <TrendingUp size={15} /> Bobot
                            </button>
                        </div>

                        {activeTab === "kategori" && (
                            <KategoriTab
                                selectedKelas={selectedKelas}
                                selectedMapel={selectedMapel}
                                isReadOnly={isReadOnly}
                                kategoriList={kategoriList}
                                kategoriLoading={kategoriLoading}
                                coverageInfo={coverageInfo}
                                onEditAll={openEditAll}
                            />
                        )}
                        {activeTab === "bobot" && (
                            <BobotTab
                                selectedKelas={selectedKelas}
                                selectedMapel={selectedMapel}
                                jenisPenilaianAktif={jenisPenilaianAktif}
                                isReadOnly={isReadOnly}
                                komponenList={komponenList}
                                bobotList={bobotList}
                                bobotLoading={bobotLoading}
                                onBobotChange={handleBobotChange}
                                onSave={openConfirmSaveBobot}
                                isSaving={isSavingBobot}
                                totalBobot={totalBobot}
                                isBobotValid={isBobotValid}
                            />
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
