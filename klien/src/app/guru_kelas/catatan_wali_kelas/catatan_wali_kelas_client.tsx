/**
 * Nama File: catatan_wali_client.tsx
 * Fungsi: UI Catatan Wali GK — SERAGAM PERSIS dengan input_nilai_client.tsx.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 20 Desember 2026
 */

"use client";

import { Lock, TrendingUp, CheckCircle2, Info } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import SessionExpiredModal from "@/components/SessionExpiredModal";
import NotifModal from "./components/notif_modal";
import { FilterBar } from "./components/filter_bar";
import { CatatanTable } from "./components/catatan_table";
import { EditModal, ImportModal } from "./components/modals";
import { GlobalStyles } from "./components/ui";
import { useCatatanWali } from "./components/useCatatanWali";

export default function CatatanWaliClient() {
    const { showSessionExpired, handleLogout } = useSession();
    const h = useCatatanWali();

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />
            {h.modal && <NotifModal modal={h.modal} onClose={h.closeModal} />}
            {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}

            <EditModal
                isOpen={h.showEdit}
                closing={h.editClosing}
                siswa={h.editingSiswa}
                namaKelas={h.namaKelas}
                jenisPenilaian={h.jenisPenilaian}
                semester={h.semesterAktif}
                editData={h.editData}
                saving={h.saving}
                onClose={h.closeEdit}
                onChange={h.handleChange}
                onConfirmSave={h.openConfirmSave}
            />

            <ImportModal
                isOpen={h.showImportModal}
                closing={h.importClosing}
                namaKelas={h.namaKelas}
                jenisPenilaian={h.jenisPenilaian}
                semester={h.semesterAktif}
                importFile={h.importFile}
                importing={h.importing}
                downloadingTemplate={h.downloadingTemplate}
                onClose={() => { h.setImportManualClose(true); h.closeImport(); }}
                onFileChange={h.handleImportFileChange}
                onDownloadTemplate={h.handleDownloadTemplate}
                onImport={h.executeImport}
                fileInputRef={h.importFileInputRef}
            />

            <div className="p-3 sm:p-6">
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        Catatan <span className="text-orange-600">Wali Kelas</span>
                    </h1>
                    <p className="mt-1 text-sm text-gray-600">
                        Kelola catatan perkembangan siswa kelas <strong>{h.namaKelas || "Anda"}</strong>
                    </p>
                </div>

                <FilterBar
                    searchQuery={h.searchQuery}
                    setSearchQuery={h.setSearchQuery}
                    isReadOnly={h.isReadOnly}
                    onImportClick={h.openImportModal}
                    filteredSiswa={h.filteredSiswa}
                    siswaList={h.siswaList}
                />

                <div className="mb-6 space-y-3">
                    {/* Periode terkunci / belum aktif */}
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

                    {/* Info mode PTS */}
                    {h.jenisPenilaian === "PTS" && h.statusPTS === "aktif" && !h.isReadOnly && (
                        <div className="flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100">
                                <TrendingUp className="h-4 w-4 text-orange-700" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-orange-800">Mode Input: PTS</p>
                                <p className="mt-0.5 text-xs text-gray-600">Input catatan wali kelas periode tengah semester.</p>
                            </div>
                        </div>
                    )}
                    {/* Info mode PAS */}
                    {h.jenisPenilaian === "PAS" && h.statusPAS === "aktif" && !h.isReadOnly && (
                        <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-green-100">
                                <CheckCircle2 className="h-4 w-4 text-green-700" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-green-800">Mode Input: PAS</p>
                                <p className="mt-0.5 text-xs text-gray-600">
                                    {h.semesterAktif === "Genap"
                                        ? "Input catatan + keputusan naik tingkat."
                                        : "Input catatan wali kelas periode akhir semester."}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Info PAS Genap - Naik Tingkat */}
                    {h.isPASGenap && !h.isReadOnly && (
                        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 anim-fade-up">
                            <Info size={18} className="flex-shrink-0 mt-0.5 text-amber-700" />
                            <div className="flex-1">
                                <p className="text-sm font-bold text-amber-800">Periode PAS Semester Genap</p>
                                <p className="mt-0.5 text-xs text-amber-700">
                                    Selain catatan, Anda juga wajib mengisi <strong>keputusan naik tingkat</strong> (Ya/Tidak) untuk setiap siswa.
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* ✅ Tabel Catatan — SERAGAM dengan nilai_table.tsx */}
                <CatatanTable
                    key={`${h.namaKelas}-${h.jenisPenilaian}-${h.semesterAktif}`}
                    dataLoading={h.dataLoading || h.loading}
                    currentSiswa={h.filteredSiswa}
                    jenisPenilaian={h.jenisPenilaian}
                    semester={h.semesterAktif}
                    isReadOnly={h.isReadOnly}
                    searchQuery={h.searchQuery}
                    onEdit={h.handleEdit}
                />
            </div>
        </div>
    );
}