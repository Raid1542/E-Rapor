/**
 * Nama File: input_nilai_client.tsx
 * Fungsi: UI Input Nilai Guru Bidang Studi.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 10 Juli 2026
 */

"use client";

import { Lock, TrendingUp, CheckCircle2, AlertTriangle } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal from "./components/notif_modal";
import { FilterBar } from "./components/filter_bar";
import { NilaiTable } from "./components/nilai_table";
import { DetailModal, EditModal, ImportModal } from "./components/modals";
import { GlobalStyles } from "./components/ui";
import { useInputNilai } from "./components/useInputNilai";

export default function InputNilaiGBSClient() {
    const { showSessionExpired, handleLogout } = useSession();
    const h = useInputNilai();

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />
            {h.modal && <NotifModal modal={h.modal} onClose={h.closeModal} />}
            {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}

            <DetailModal isOpen={h.showDetail} closing={h.detailClosing} siswa={h.selectedSiswa} kelasList={h.kelasList} selectedKelas={h.selectedKelas} komponenList={h.komponenList} statusPTS={h.statusPTS} statusPAS={h.statusPAS} isReadOnly={h.isReadOnly} konfigurasiBelumLengkap={h.konfigurasiBelumLengkap} onClose={h.closeDetail} onEdit={h.handleEdit} />
            <EditModal isOpen={h.showEdit} closing={h.editClosing} siswa={h.editingSiswa} komponenList={h.komponenList} jenisPenilaianAktif={h.jenisPenilaianAktif} editingNilai={h.editingNilai} editingErrors={h.editingErrors} saving={h.saving} onClose={h.closeEdit} onNilaiChange={h.handleNilaiChange} onNilaiBlur={h.handleNilaiBlur} onConfirmSave={h.openConfirmSimpan} />
            <ImportModal
                isOpen={h.showImportModal}
                closing={h.importClosing}
                selectedMapel={h.selectedMapel}
                selectedKelas={h.selectedKelas}
                kelasList={h.kelasList}
                mapelList={h.mapelList}
                jenisPenilaianAktif={h.jenisPenilaianAktif}
                importFile={h.importFile}
                importing={h.importing}
                downloadingTemplate={h.downloadingTemplate}
                onClose={() => { h.setImportManualClose(true); h.closeImport(); }}
                onFileChange={h.handleImportFileChange}
                onDownloadTemplate={h.handleDownloadTemplate}
                onImport={h.executeImportNilai}
                fileInputRef={h.importFileInputRef}
            />

            <div className="p-3 sm:p-6">
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">Input Nilai <span className="text-orange-600">Guru Bidang Studi</span></h1>
                    <p className="mt-1 text-sm text-gray-600">Kelola nilai komponen & rapor siswa per mata pelajaran dan kelas</p>
                </div>

                <FilterBar
                    selectedMapel={h.selectedMapel}
                    setSelectedMapel={h.setSelectedMapel}
                    selectedKelas={h.selectedKelas}
                    setSelectedKelas={h.setSelectedKelas}
                    mapelList={h.mapelList}
                    kelasList={h.kelasList}
                    searchQuery={h.searchQuery}
                    setSearchQuery={h.setSearchQuery}
                    isReadOnly={h.isReadOnly}
                    konfigurasiBelumLengkap={h.konfigurasiBelumLengkap}
                    onImportClick={h.openImportModal}
                    filteredSiswa={h.filteredSiswa}
                    siswaList={h.siswaList}
                />

                <div className="mb-6 space-y-3">
                    {h.isReadOnly && (
                        <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100"><Lock className="h-4 w-4 text-gray-500" /></div>
                            <div className="flex-1"><p className="text-sm font-bold text-gray-700">{h.readOnlyReason === "locked" ? "Periode Selesai" : "Periode Belum Aktif"}</p><p className="mt-0.5 text-xs text-gray-500">{h.readOnlyReason === "locked" ? "Data dikunci." : "Hubungi admin."}</p></div>
                        </div>
                    )}
                    {!h.bobotSudahDiatur && (
                        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-amber-100"><AlertTriangle className="h-4 w-4 text-amber-700" /></div>
                            <div className="flex-1"><p className="text-sm font-bold text-amber-800">Bobot Belum Diatur</p><p className="mt-0.5 text-xs text-amber-700">Atur di menu <strong>Atur Penilaian → Bobot</strong>.</p></div>
                        </div>
                    )}
                    {h.jenisPenilaianAktif === "PTS" && (
                        <div className="flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100"><TrendingUp className="h-4 w-4 text-orange-700" /></div>
                            <div className="flex-1"><p className="text-sm font-bold text-orange-800">Mode Input: PTS</p><p className="mt-0.5 text-xs text-gray-600">PTS = 100%. Hanya komponen PTS yang diisi.</p></div>
                        </div>
                    )}
                    {h.jenisPenilaianAktif === "PAS" && (
                        <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-green-100"><CheckCircle2 className="h-4 w-4 text-green-700" /></div>
                            <div className="flex-1"><p className="text-sm font-bold text-green-800">Mode Input: PAS</p><p className="mt-0.5 text-xs text-gray-600">PTS terkunci. Hanya UH & PAS diisi.</p></div>
                        </div>
                    )}
                </div>

                <NilaiTable dataLoading={h.dataLoading} currentSiswa={h.filteredSiswa} komponenList={h.komponenList} jenisPenilaianAktif={h.jenisPenilaianAktif} isReadOnly={h.isReadOnly} konfigurasiBelumLengkap={h.konfigurasiBelumLengkap} searchQuery={h.searchQuery} onDetail={h.handleDetail} onEdit={h.handleEdit} />
            </div>
        </div>
    );
}