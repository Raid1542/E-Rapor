/**
 * Nama File: input_nilai_client.tsx
 * Fungsi: UI Input Nilai Guru Kelas.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 18 Desember 2026
 * Update: 20 Des 2026 - Tambah banner peringatan konfigurasi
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

export default function InputNilaiGKClient() {
    const { showSessionExpired, handleLogout } = useSession();
    const h = useInputNilai();

    return (
        <div className="min-h-screen bg-gray-50">
            <GlobalStyles />
            {h.modal && <NotifModal modal={h.modal} onClose={h.closeModal} />}
            {showSessionExpired && (
                <SessionExpiredModal onConfirm={handleLogout} />
            )}

            <DetailModal
                isOpen={h.showDetail}
                closing={h.detailClosing}
                siswa={h.selectedSiswa}
                namaKelas={h.namaKelas}
                komponenList={h.komponenList}
                statusPTS={h.statusPTS}
                statusPAS={h.statusPAS}
                isReadOnly={h.isReadOnly}
                konfigurasiBelumLengkap={h.konfigurasiBelumLengkap}
                onClose={h.closeDetail}
                onEdit={h.handleEdit}
            />

            <EditModal
                isOpen={h.showEdit}
                closing={h.editClosing}
                siswa={h.editingSiswa}
                komponenList={h.komponenList}
                jenisPenilaianAktif={h.jenisPenilaianAktif}
                editingNilai={h.editingNilai}
                editingErrors={h.editingErrors}
                saving={h.saving}
                onClose={h.closeEdit}
                onNilaiChange={h.handleNilaiChange}
                onNilaiBlur={h.handleNilaiBlur}
                onConfirmSave={h.openConfirmSimpan}
            />

            <ImportModal
                isOpen={h.showImportModal}
                closing={h.importClosing}
                selectedMapel={h.selectedMapel}
                mapelList={h.mapelList}
                namaKelas={h.namaKelas}
                jenisPenilaianAktif={h.jenisPenilaianAktif}
                importFile={h.importFile}
                importing={h.importing}
                downloadingTemplate={h.downloadingTemplate}
                onClose={() => {
                    h.setImportManualClose(true);
                    h.closeImport();
                }}
                onFileChange={h.handleImportFileChange}
                onDownloadTemplate={h.handleDownloadTemplate}
                onImport={h.executeImportNilai}
                fileInputRef={h.importFileInputRef}
            />

            <div className="p-3 sm:p-6">
                <div className="mb-6 anim-fade-up">
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                        Input Nilai{" "}
                        <span className="text-orange-600">Guru Kelas</span>
                    </h1>
                    <p className="mt-1 text-sm text-gray-600">
                        Kelola nilai komponen & rapor siswa per mata pelajaran
                    </p>
                </div>

                <FilterBar
                    selectedMapel={h.selectedMapel}
                    setSelectedMapel={h.setSelectedMapel}
                    mapelList={h.mapelList}
                    searchQuery={h.searchQuery}
                    setSearchQuery={h.setSearchQuery}
                    isReadOnly={h.isReadOnly}
                    konfigurasiBelumLengkap={h.konfigurasiBelumLengkap}
                    onImportClick={h.openImportModal}
                    filteredSiswa={h.filteredSiswa}
                    siswaList={h.siswaList}
                    selectedMapelData={h.selectedMapelData}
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
                                    {h.readOnlyReason === "locked"
                                        ? "Periode Selesai"
                                        : "Periode Belum Aktif"}
                                </p>
                                <p className="mt-0.5 text-xs text-gray-500">
                                    {h.readOnlyReason === "locked"
                                        ? "Data dikunci."
                                        : "Hubungi admin."}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Bobot belum diatur */}
                    {h.selectedMapelData?.bisa_input && !h.bobotSudahDiatur && (
                        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-amber-100">
                                <Lock className="h-4 w-4 text-amber-700" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-amber-800">
                                    Input Nilai Belum Bisa Dilakukan
                                </p>
                                <p className="mt-1 text-xs text-amber-800/90">
                                    Pembobotan belum 100% (saat ini{" "}
                                    <strong>
                                        {h.statusKategori?.bobot?.total ?? 0}%
                                    </strong>
                                    ). Lengkapi di{" "}
                                    <strong>
                                        Atur Penilaian → Bobot Akademik
                                    </strong>
                                    .
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Kategori belum lengkap */}
                    {h.kategoriBelumLengkap && (
                        <div className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-red-100">
                                <Lock className="h-4 w-4 text-red-700" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-red-800">
                                    Input Nilai Belum Bisa Dilakukan
                                </p>
                                <p className="mt-1 text-xs text-red-800/90">
                                    Kategori rapor belum lengkap (rentang{" "}
                                    <strong>{h.celahAktif.join(", ")}</strong>{" "}
                                    kosong). Lengkapi di{" "}
                                    <strong>
                                        Atur Penilaian → Kategori Akademik
                                    </strong>
                                    .
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Info mode PTS */}
                    {h.jenisPenilaianAktif === "PTS" && (
                        <div className="flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-orange-100">
                                <TrendingUp className="h-4 w-4 text-orange-700" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-orange-800">
                                    Mode Input: PTS
                                </p>
                                <p className="mt-0.5 text-xs text-gray-600">
                                    PTS = 100%. Hanya komponen PTS yang diisi.
                                </p>
                            </div>
                        </div>
                    )}
                    {/* Info mode PAS */}
                    {h.jenisPenilaianAktif === "PAS" && (
                        <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 anim-fade-up">
                            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-green-100">
                                <CheckCircle2 className="h-4 w-4 text-green-700" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-bold text-green-800">
                                    Mode Input: PAS
                                </p>
                                <p className="mt-0.5 text-xs text-gray-600">
                                    PTS terkunci. Hanya UH & PAS diisi.
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                <NilaiTable
                    key={h.selectedMapel}
                    dataLoading={h.dataLoading}
                    currentSiswa={h.filteredSiswa}
                    komponenList={h.komponenList}
                    jenisPenilaianAktif={h.jenisPenilaianAktif}
                    isReadOnly={h.isReadOnly}
                    konfigurasiBelumLengkap={h.konfigurasiBelumLengkap}
                    searchQuery={h.searchQuery}
                    onDetail={h.handleDetail}
                    onEdit={h.handleEdit}
                    selectedMapelData={h.selectedMapelData}
                />
            </div>
        </div>
    );
}
