/**
 * Nama File: kokurikuler_client.tsx
 * Fungsi: UI Kokurikuler GK — SERAGAM PERSIS dengan catatan_wali_client.tsx.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";

import { Lock, TrendingUp, CheckCircle2 } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal from "./components/notif_modal";
import { FilterBar } from "./components/filter_bar";
import { NilaiTable } from "./components/nilai_table";
import { EditModal, ImportModal, ProyekModal } from "./components/modals";
import { GlobalStyles } from "./components/ui";
import { useKokurikuler } from "./components/useKokurikuler";

export default function KokurikulerClient() {
    const { showSessionExpired, handleLogout } = useSession();
    const h = useKokurikuler();

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />
            {h.modal && <NotifModal modal={h.modal} onClose={h.closeModal} />}
            {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}

            <EditModal
                isOpen={h.editingRows.size > 0}
                closing={false}
                siswa={h.siswaList.find(s => h.editingRows.has(s.id)) || null}
                namaKelas={h.namaKelas}
                jenisPenilaian={h.jenisPenilaian}
                editedData={h.editedData[Array.from(h.editingRows)[0]] || {}}
                saving={h.savingRows.size > 0}
                onClose={() => h.handleCancelEdit(Array.from(h.editingRows)[0])}
                onNilaiChange={(aspekId, value) => {
                    const siswaId = Array.from(h.editingRows)[0];
                    h.handleInputChange(siswaId, aspekId, value);
                }}
                onConfirmSave={() => h.openConfirmSave(Array.from(h.editingRows)[0])}
            />

            <ImportModal
                isOpen={h.showImportModal}
                closing={h.importClosing}
                namaKelas={h.namaKelas}
                jenisPenilaian={h.jenisPenilaian}
                importFile={h.importFile}
                importing={h.importing}
                downloadingTemplate={h.downloadingTemplate}
                onClose={() => { h.setImportManualClose(true); h.closeImport(); }}
                onFileChange={h.handleImportFileChange}
                onDownloadTemplate={h.handleDownloadTemplate}
                onImport={h.executeImport}
                fileInputRef={h.importFileInputRef}
            />

            <ProyekModal
                isOpen={h.showProyekModal}
                closing={h.proyekClosing}
                judulProyek={h.proyekInput}
                saving={h.savingProyek}
                onClose={h.closeProyekModal}
                onChange={(value) => {}}
                onConfirmSave={h.executeSaveProyek}
            />

            <div className="p-3 sm:p-6">
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        Nilai <span className="text-orange-600">Kokurikuler</span>
                    </h1>
                    <p className="mt-1 text-sm text-gray-600">
                        Kelola nilai kokurikuler siswa kelas <strong>{h.namaKelas || "Anda"}</strong>
                    </p>
                </div>

                <FilterBar
                    searchQuery={h.searchQuery}
                    setSearchQuery={h.setSearchQuery}
                    isReadOnly={h.isReadOnly}
                    onImportClick={h.openImportModal}
                    onProyekClick={h.openProyekModal}
                    filteredSiswa={h.filteredSiswa}
                    siswaList={h.siswaList}
                    jenisPenilaian={h.jenisPenilaian}
                />

                <div className="mb-6 space-y-3">
                    {h.isReadOnly && (
                        <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100">
                                <Lock className="h-4 w-4 text-gray-500" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-gray-700">
                                    {h.readOnlyReason === "locked" ? "Periode Selesai" : "Periode Belum Aktif"}
                                </p>
                                <p className="mt-0.5 text-xs text-gray-500">
                                    {h.readOnlyReason === "locked" ? "Data dikunci." : "Hubungi admin."}
                                </p>
                            </div>
                        </div>
                    )}

                    {h.jenisPenilaian === "PTS" && h.statusPTS === "aktif" && !h.isReadOnly && (
                        <div className="flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100">
                                <TrendingUp className="h-4 w-4 text-orange-700" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-orange-800">Mode Input: PTS</p>
                                <p className="mt-0.5 text-xs text-gray-600">Hanya Mutaba'ah yang dapat diisi.</p>
                            </div>
                        </div>
                    )}
                    {h.jenisPenilaian === "PAS" && h.statusPAS === "aktif" && !h.isReadOnly && (
                        <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-green-100">
                                <CheckCircle2 className="h-4 w-4 text-green-700" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-green-800">Mode Input: PAS</p>
                                <p className="mt-0.5 text-xs text-gray-600">Semua aspek dapat diisi. Judul proyek bisa diatur.</p>
                            </div>
                        </div>
                    )}
                </div>

                <NilaiTable
                    key={`${h.namaKelas}-${h.jenisPenilaian}`}
                    dataLoading={h.dataLoading || h.loading}
                    currentSiswa={h.filteredSiswa}
                    jenisPenilaian={h.jenisPenilaian}
                    isReadOnly={h.isReadOnly}
                    searchQuery={h.searchQuery}
                    editingRows={h.editingRows}
                    editedData={h.editedData}
                    savingRows={h.savingRows}
                    onEdit={h.handleEdit}
                    onCancelEdit={h.handleCancelEdit}
                    onInputChange={h.handleInputChange}
                    onSave={h.openConfirmSave}
                />
            </div>
        </div>
    );
}