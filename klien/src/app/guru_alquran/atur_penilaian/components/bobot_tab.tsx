/*
 * Nama File: bobot_tab.tsx
 * Fungsi: Tab Bobot — input bobot per komponen + progress bar total.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

"use client";

import { useRef } from "react";
import { TrendingUp, Info, Save } from "lucide-react";
import { API, getHeaders, parseBackendError, KomponenPenilaian, BobotItem } from "./ui";
import NotifModal, { ModalConfig } from "./notif_modal";

interface BobotTabProps {
    selectedKelompok: number | null;
    selectedMapel: number | null;
    jenisPenilaianAktif: "PTS" | "PAS" | null;
    isReadOnly: boolean;
    komponenList: KomponenPenilaian[];
    bobotList: BobotItem[];
    bobotLoading: boolean;
    onBobotChange: (komponenId: number, value: string) => void;
    onSave: () => void;
    isSaving: boolean;
    totalBobot: number;
    isBobotValid: boolean;
    setModal: (cfg: ModalConfig | null) => void;
}

const inputCls = "w-full border rounded-xl px-3.5 py-2.5 text-sm text-gray-800 outline-none transition-all focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200";

export const BobotTab = ({ selectedKelompok, selectedMapel, jenisPenilaianAktif, isReadOnly, komponenList, bobotList, bobotLoading, onBobotChange, onSave, isSaving, totalBobot, isBobotValid, setModal }: BobotTabProps) => {
    const initialBobotListRef = useRef<BobotItem[]>(bobotList);

    if (selectedKelompok === null || selectedMapel === null) {
        return (
            <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 py-12 text-center">
                <TrendingUp size={48} className="mx-auto mb-3 text-gray-300" />
                <p className="text-sm font-bold text-gray-500">{selectedKelompok === null ? "Pilih Kelompok" : "Pilih Mata Pelajaran"}</p>
            </div>
        );
    }

    const isPTSActive = jenisPenilaianAktif === "PTS";

    return (
        <div>
            {isPTSActive && (
                <div className="mb-5 flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 anim-fade-in">
                    <Info size={18} className="mt-0.5 flex-shrink-0 text-orange-700" />
                    <div>
                        <p className="mb-1 text-sm font-bold text-orange-800">Periode PTS Sedang Aktif</p>
                        <p className="text-xs text-gray-600">Sistem otomatis menetapkan <strong>PTS = 100%</strong>. Anda tidak perlu mengatur bobot manual.</p>
                    </div>
                </div>
            )}

            {bobotLoading ? (
                <div className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-200 border-t-orange-500" />
                        <p className="text-sm text-gray-500">Memuat bobot...</p>
                    </div>
                </div>
            ) : (
                <div className="space-y-3">
                    {bobotList.map((bobot) => {
                        const komponen = komponenList.find((k) => k.id_komponen === bobot.komponen_id);
                        const isPTS = komponen && /^PTS$/i.test(komponen.nama_komponen);
                        const displayBobot = isPTSActive ? (isPTS ? 100 : 0) : bobot.bobot;
                        const isEditable = !isPTSActive && !isReadOnly;
                        return (
                            <div key={bobot.komponen_id} className={`flex flex-col gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center ${isPTSActive && isPTS ? "border-orange-200 bg-orange-50" : isEditable ? "border-gray-200 bg-white" : "border-gray-200 bg-gray-50"}`}>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold text-gray-900">{komponen?.nama_komponen || "Komponen"}</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <input type="text" inputMode="decimal" pattern="[0-9]*" value={displayBobot}
                                        onChange={(e) => { if (isEditable) { const v = e.target.value; if (v === "" || /^\d*\.?\d*$/.test(v)) onBobotChange(bobot.komponen_id, v); } }}
                                        onBlur={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) { if (v < 0) onBobotChange(bobot.komponen_id, "0"); else if (v > 100) onBobotChange(bobot.komponen_id, "100"); } }}
                                        disabled={!isEditable} maxLength={5} readOnly={!isEditable} placeholder="0"
                                        className={`h-11 w-24 rounded-xl border-2 px-3 text-center text-base font-bold outline-none transition-all ${isEditable ? "border-gray-200 bg-white text-gray-800 focus:border-orange-400 focus:ring-4 focus:ring-orange-100" : "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-500"}`} />
                                    <span className="text-base font-bold text-gray-700">%</span>
                                </div>
                            </div>
                        );
                    })}

                    <div className={`mt-4 rounded-xl border p-5 ${isBobotValid ? "border-green-200 bg-green-50" : "border-amber-200 bg-amber-50"}`}>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${isBobotValid ? "bg-green-100" : "bg-amber-100"}`}>
                                    <TrendingUp size={16} className={isBobotValid ? "text-green-700" : "text-amber-700"} />
                                </div>
                                <span className={`text-sm font-bold ${isBobotValid ? "text-green-800" : "text-amber-800"}`}>Total Bobot</span>
                            </div>
                            <span className={`text-2xl font-bold ${isBobotValid ? "text-green-700" : "text-amber-700"}`}>{totalBobot.toFixed(2)}%</span>
                        </div>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/50">
                            <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(totalBobot, 100)}%`, background: isBobotValid ? "linear-gradient(90deg, #16a34a, #22c55e)" : "linear-gradient(90deg, #eab308, #facc15)" }} />
                        </div>
                        <p className={`mt-2 text-xs ${isBobotValid ? "text-green-700" : "text-amber-700"}`}>
                            {isBobotValid ? "✓ Bobot sudah tepat 100%" : `Total harus tepat 100% (saat ini ${totalBobot.toFixed(2)}%)`}
                        </p>
                    </div>

                    {!isPTSActive && !isReadOnly && (
                        <div className="mt-4 flex justify-end border-t border-gray-100 pt-4">
                            <button onClick={onSave} disabled={isSaving || !isBobotValid} className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-orange-700 disabled:opacity-50">
                                {isSaving ? (<><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Menyimpan...</>) : (<><Save size={16} /> Simpan Bobot</>)}
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};