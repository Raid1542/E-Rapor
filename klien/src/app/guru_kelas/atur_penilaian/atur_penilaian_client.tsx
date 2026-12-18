/**
 * Nama File: atur_penilaian_client.tsx
 * Fungsi: UI Component untuk Atur Penilaian GK.
 *         Hanya berisi JSX, semua logic dipindah ke useAturPenilaian hook.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 */

"use client";

import { useState, useCallback } from "react";
import { BookOpen, TrendingUp, Lock, Award, CheckCircle2, FileText } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal, { ModalConfig } from "./components/notif_modal";
import { KategoriEditModal, KokurikulerEditModal, DeskripsiEditModal } from "./components/modals";
import { KategoriTab } from "./components/kategori_tab";
import { KokurikulerTab } from "./components/kokurikuler_tab";
import { DeskripsiTab } from "./components/deskripsi_tab";
import { BobotTab } from "./components/bobot_tab";
import { GlobalStyles } from "./components/ui";
import { useAturPenilaian } from "./components/useAturPenilaian";

export default function AturPenilaianGKClient() {
    const { showSessionExpired, handleLogout } = useSession();
    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    // ====== SEMUA LOGIC DI HOOK ======
    const hook = useAturPenilaian(showModal);

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />

            {modal && <NotifModal modal={modal} onClose={closeModal} />}
            {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}

            {/* ====== MODALS ====== */}
            <KategoriEditModal isOpen={hook.showEdit} closing={hook.editClosing} kategoriList={hook.editKategori} isSaving={hook.isSaving} onClose={hook.closeEdit} onAdd={hook.addRow} onRemove={hook.removeRow} onUpdate={hook.updateRow} onConfirmSave={hook.openConfirmSave} />
            <KokurikulerEditModal isOpen={hook.showEditKokurikuler} closing={hook.editKokurikulerClosing} kategoriList={hook.editKategoriKokurikuler} aspekName={hook.selectedAspekName} isSaving={hook.isSavingKokurikuler} onClose={hook.closeEditKokurikuler} onAdd={hook.addKokurikulerRow} onRemove={hook.removeKokurikulerRow} onUpdate={hook.updateKokurikulerRow} onConfirmSave={hook.openConfirmSaveKokurikuler} />
            <DeskripsiEditModal isOpen={hook.showEditDeskripsi} closing={hook.editDeskripsiClosing} kategoriList={hook.editKategoriDeskripsi} isSaving={hook.isSavingDeskripsi} onClose={hook.closeEditDeskripsi} onAdd={hook.addDeskripsiRow} onRemove={hook.removeDeskripsiRow} onUpdate={hook.updateDeskripsiRow} onConfirmSave={hook.openConfirmSaveDeskripsi} />

            <div className="p-3 sm:p-6">
                {/* ====== HEADER ====== */}
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Atur Penilaian <span className="text-orange-600">Guru Kelas</span></h1>
                    <p className="mt-1 text-sm text-gray-600">Kelola kategori, bobot, dan deskripsi penilaian untuk kelas Anda</p>
                </div>

                {/* ====== READ-ONLY BANNER ====== */}
                {hook.isReadOnly && (
                    <div className="mb-4 flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm anim-fade-up">
                        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100"><Lock className="h-4 w-4 text-gray-500" /></div>
                        <div className="flex-1">
                            <p className="text-sm font-bold text-gray-700">{hook.isPeriodLocked ? "Periode Penilaian Selesai" : "Periode Penilaian Belum Aktif"}</p>
                            <p className="mt-0.5 text-xs text-gray-500">{hook.isPeriodLocked ? "Konfigurasi sudah dikunci." : "Hubungi admin."}</p>
                        </div>
                    </div>
                )}

                {/* ====== PERIODE BANNER ====== */}
                {hook.jenisPenilaianAktif && (
                    <div className="mb-4 flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 anim-fade-up">
                        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100">
                            {hook.jenisPenilaianAktif === "PTS" ? <Award className="h-4 w-4 text-orange-700" /> : <CheckCircle2 className="h-4 w-4 text-green-600" />}
                        </div>
                        <div className="flex-1">
                            <p className="text-sm font-bold text-orange-800">Mode: {hook.jenisPenilaianAktif === "PTS" ? "PTS (Tengah Semester)" : "PAS (Akhir Semester)"}</p>
                            <p className="mt-0.5 text-xs text-gray-600">Konfigurasi untuk {hook.jenisPenilaianAktif}</p>
                        </div>
                    </div>
                )}

                {/* ====== MAIN CARD ====== */}
                <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
                    {/* Header: Dropdown */}
                    <div className="border-b border-gray-100 bg-gradient-to-r from-orange-50 to-amber-50 px-4 py-5 sm:px-6">
                        {(hook.activeTab === "kategori" || hook.activeTab === "bobot") && (
                            <div>
                                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">Mata Pelajaran</label>
                                <select value={hook.selectedMapel ?? ""} onChange={(e) => { hook.setSelectedMapel(e.target.value ? Number(e.target.value) : null); hook.setSelectedAspek(null); }} className="w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300">
                                    <option value="">-- Pilih Mata Pelajaran --</option>
                                    {hook.mapelList.map((m) => <option key={m.id_mata_pelajaran} value={m.id_mata_pelajaran}>{m.nama_mapel}</option>)}
                                </select>
                            </div>
                        )}
                        {hook.activeTab === "kokurikuler" && hook.jenisPenilaianAktif === "PAS" && (
                            <div>
                                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">Aspek Kokurikuler</label>
                                <select value={hook.selectedAspek ?? ""} onChange={(e) => hook.setSelectedAspek(e.target.value ? Number(e.target.value) : null)} className="w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300">
                                    <option value="">-- Pilih Aspek --</option>
                                    {hook.aspekList.map((a) => <option key={a.id_aspek_kokurikuler} value={a.id_aspek_kokurikuler}>{a.nama}</option>)}
                                </select>
                            </div>
                        )}
                    </div>

                    {/* Body: Tabs + Content */}
                    <div className="p-4 sm:p-6">
                        {/* Tab Buttons */}
                        <div className="mb-6 inline-flex gap-1 rounded-xl border border-gray-200 bg-gray-50 p-1">
                            <button onClick={() => hook.handleTabChange("kategori")} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${hook.activeTab === "kategori" ? "bg-orange-600 text-white shadow-sm" : "text-gray-700 hover:bg-gray-100"}`}><BookOpen size={15} /> Kategori</button>
                            <button onClick={() => hook.handleTabChange("kokurikuler")} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${hook.activeTab === "kokurikuler" ? "bg-orange-600 text-white shadow-sm" : "text-gray-700 hover:bg-gray-100"}`}><Award size={15} /> Kokurikuler</button>
                            <button onClick={() => hook.handleTabChange("deskripsi")} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${hook.activeTab === "deskripsi" ? "bg-orange-600 text-white shadow-sm" : "text-gray-700 hover:bg-gray-100"}`}><FileText size={15} /> Deskripsi</button>
                            <button onClick={() => hook.handleTabChange("bobot")} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${hook.activeTab === "bobot" ? "bg-orange-600 text-white shadow-sm" : "text-gray-700 hover:bg-gray-100"}`}><TrendingUp size={15} /> Bobot</button>
                        </div>

                        {/* Tab Content */}
                        {hook.activeTab === "kategori" && <KategoriTab selectedMapel={hook.selectedMapel} isReadOnly={hook.isReadOnly} kategoriList={hook.kategoriList} kategoriLoading={hook.kategoriLoading} coverageInfo={hook.coverageInfo} onEditAll={hook.openEditAll} />}
                        {hook.activeTab === "kokurikuler" && <KokurikulerTab selectedAspek={hook.selectedAspek} aspekList={hook.aspekList} setSelectedAspek={hook.setSelectedAspek} isReadOnly={hook.isReadOnly} kategoriList={hook.kategoriKokurikulerList} kategoriLoading={hook.kokurikulerLoading} coverageInfo={hook.coverageKokurikuler} onEditAll={hook.openEditKokurikuler} isPTSActive={hook.jenisPenilaianAktif === "PTS"} />}
                        {hook.activeTab === "deskripsi" && <DeskripsiTab isReadOnly={hook.isReadOnly} kategoriList={hook.kategoriDeskripsiList} kategoriLoading={hook.deskripsiLoading} coverageInfo={hook.coverageDeskripsi} onEditAll={hook.openEditDeskripsi} />}
                        {hook.activeTab === "bobot" && <BobotTab selectedMapel={hook.selectedMapel} jenisPenilaianAktif={hook.jenisPenilaianAktif} isReadOnly={hook.isReadOnly} komponenList={hook.komponenList} bobotList={hook.bobotList} bobotLoading={hook.bobotLoading} onBobotChange={hook.handleBobotChange} onSave={hook.openConfirmSaveBobot} isSaving={hook.isSavingBobot} totalBobot={hook.totalBobot} isBobotValid={hook.isBobotValid} />}
                    </div>
                </div>
            </div>
        </div>
    );
}