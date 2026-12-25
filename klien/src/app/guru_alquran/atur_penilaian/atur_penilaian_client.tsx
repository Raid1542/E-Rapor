/**
 * Nama File: atur_penilaian_client.tsx
 * Fungsi: UI Atur Penilaian Guru Al-Qur'an — Adaptasi dari GBS.
 *         Beda: 2 dropdown (Mapel → Kelompok) + 2 tab (Kategori + Bobot) + info jenis penilaian.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";

import { useState, useCallback } from "react";
import { BookOpen, TrendingUp, Lock, Award, CheckCircle2 } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal, { ModalConfig } from "./components/notif_modal";
import { KategoriEditModal } from "./components/modals";
import { KategoriTab } from "./components/kategori_tab";
import { BobotTab } from "./components/bobot_tab";
import { GlobalStyles } from "./components/ui";
import { useAturPenilaian } from "./components/useAturPenilaian";

export default function AturPenilaianAlquranClient() {
    const { showSessionExpired, handleLogout } = useSession();
    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    const hook = useAturPenilaian(showModal);

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />

            {modal && <NotifModal modal={modal} onClose={closeModal} />}
            {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}

            <KategoriEditModal isOpen={hook.showEdit} closing={hook.editClosing} kategoriList={hook.editKategori} isSaving={hook.isSaving} onClose={hook.closeEdit} onAdd={hook.addRow} onRemove={hook.removeRow} onUpdate={hook.updateRow} onConfirmSave={hook.openConfirmSave} />

            <div className="p-3 sm:p-6">
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Atur Penilaian <span className="text-orange-600">Guru Al-Qur'an</span></h1>
                    <p className="mt-1 text-sm text-gray-600">Kelola kategori dan bobot penilaian Al-Qur'an per mata pelajaran dan kelompok</p>
                </div>

                {hook.isReadOnly && (
                    <div className="mb-4 flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm anim-fade-up">
                        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100"><Lock className="h-4 w-4 text-gray-500" /></div>
                        <div className="flex-1">
                            <p className="text-sm font-bold text-gray-700">{hook.isPeriodLocked ? "Periode Penilaian Selesai" : "Periode Penilaian Belum Aktif"}</p>
                            <p className="mt-0.5 text-xs text-gray-500">{hook.isPeriodLocked ? "Konfigurasi sudah dikunci." : "Hubungi admin."}</p>
                        </div>
                    </div>
                )}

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

                <div className="mb-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm anim-fade-up">
                    <div className="border-b border-gray-100 bg-gradient-to-r from-orange-50 to-amber-50 px-4 py-5 sm:px-6">
                        {/* Dropdown Mapel — stabil (tanpa key/animasi) */}
                        <div className="mb-4">
                            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">Mata Pelajaran Al-Qur'an</label>
                            <select value={hook.selectedMapel ?? ""} onChange={(e) => { hook.setSelectedMapel(e.target.value ? Number(e.target.value) : null); hook.setSelectedKelompok(null); }} className="w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300">
                                <option value="">-- Pilih Mata Pelajaran --</option>
                                {hook.mapelList.map((m) => <option key={m.id_mata_pelajaran} value={m.id_mata_pelajaran}>{m.nama_mapel}</option>)}
                            </select>
                        </div>

                        {/* Dropdown Kelompok — muncul saat mapel dipilih */}
                        {hook.selectedMapel !== null && (
                            <div key={`kelompok-${hook.selectedMapel}`} className="mb-4 anim-fade-up">
                                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-700">Kelompok</label>
                                <select value={hook.selectedKelompok ?? ""} onChange={(e) => hook.setSelectedKelompok(e.target.value ? Number(e.target.value) : null)} className="w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all duration-200 focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 hover:border-gray-300">
                                    <option value="">-- Pilih Kelompok --</option>
                                    {hook.kelompokList
                                        .filter(k => !k.mapel_id || k.mapel_id === hook.selectedMapel)
                                        .map((k) => <option key={k.id_kelompok} value={k.id_kelompok}>{k.nama_kelompok}</option>)}
                                </select>
                                {hook.kelompokList.filter(k => !k.mapel_id || k.mapel_id === hook.selectedMapel).length === 0 && (
                                    <p className="mt-1 text-xs text-gray-500 italic">Tidak ada kelompok untuk mapel ini.</p>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="p-4 sm:p-6">
                        {/* Tab Selector */}
                        <div className="mb-6 inline-flex gap-1 rounded-xl border border-gray-200 bg-gray-50 p-1">
                            <button onClick={() => hook.handleTabChange("kategori")} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${hook.activeTab === "kategori" ? "bg-orange-600 text-white shadow-sm" : "text-gray-700 hover:bg-gray-100"}`}><BookOpen size={15} /> Kategori</button>
                            <button onClick={() => hook.handleTabChange("bobot")} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${hook.activeTab === "bobot" ? "bg-orange-600 text-white shadow-sm" : "text-gray-700 hover:bg-gray-100"}`}><TrendingUp size={15} /> Bobot</button>
                        </div>

                        {/* Content — fade-in saat ganti tab/mapel/kelompok */}
                        <div key={`${hook.activeTab}-${hook.selectedMapel ?? 'none'}-${hook.selectedKelompok ?? 'none'}`} className="anim-fade-up">
                            {hook.activeTab === "kategori" && <KategoriTab selectedMapel={hook.selectedMapel} selectedKelompok={hook.selectedKelompok} jenisPenilaian={hook.jenisPenilaianAktif} isReadOnly={hook.isReadOnly} kategoriList={hook.kategoriList} kategoriLoading={hook.kategoriLoading} coverageInfo={hook.coverageInfo} onEditAll={hook.openEditAll} />}
                            {hook.activeTab === "bobot" && <BobotTab selectedMapel={hook.selectedMapel} selectedKelompok={hook.selectedKelompok} jenisPenilaian={hook.jenisPenilaianAktif} isReadOnly={hook.isReadOnly} komponenList={hook.komponenList} bobotList={hook.bobotList} bobotLoading={hook.bobotLoading} isLocked={hook.isBobotLocked} onBobotChange={hook.handleBobotChange} onSave={hook.openConfirmSaveBobot} isSaving={hook.isSavingBobot} totalBobot={hook.totalBobot} isBobotValid={hook.isBobotValid} />}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}