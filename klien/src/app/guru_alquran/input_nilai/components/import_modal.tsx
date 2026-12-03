/*
 * Nama File: import_modal.tsx
 * Fungsi: Modal import nilai dari Excel untuk Guru Al-Qur'an.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 1 Desember 2026
 */

'use client';

import { useState, useRef } from 'react';
import { X, Upload, Download, AlertCircle, CheckCircle2, Info } from 'lucide-react';

const API = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/guru-al-quran`;

const getHeaders = (): Record<string, string> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return token ? { Authorization: `Bearer ${token}` } : {};
};

const BRAND_GRADIENT = 'linear-gradient(135deg,#c95b08 0%,#e8690a 55%,#f5a623 100%)';

interface ImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    mapel: any;
    kelompok: any;
    komponenList: any[];
    siswaList: any[];
    onSuccess: () => void;
    onError: (msg: string) => void;
}

interface ImportResult {
    total_baris: number;
    berhasil: number;
    gagal: number;
    dilewati: number;
    total_nilai_disimpan: number;
    total_nilai_diupdate: number;
    errors: Array<{ row: number; message: string }> | null;
    warnings: Array<{ row: number; message: string }> | null;
}

export default function ImportModal({ isOpen, onClose, mapel, kelompok, komponenList, siswaList, onSuccess, onError }: ImportModalProps) {
    const [file, setFile] = useState<File | null>(null);
    const [importing, setImporting] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [importResult, setImportResult] = useState<ImportResult | null>(null);
    const [showResult, setShowResult] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    if (!isOpen) return null;

    // Download template Excel dari backend
    const downloadTemplate = async () => {
        if (!mapel || !kelompok) return;
        setDownloading(true);
        try {
            const res = await fetch(
                `${API}/nilai/import-template?mapel_id=${mapel.id_mapel}&kelompok_id=${kelompok.id_kelompok}`,
                { headers: getHeaders() }
            );
            if (!res.ok) throw new Error('Gagal download template');
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = res.headers.get('content-disposition')?.split('filename=')[1]?.replace(/"/g, '') || `Template_Nilai_${mapel.nama_mapel}_${kelompok.nama_kelompok}.xlsx`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        } catch (err: any) {
            onError(err.message || 'Gagal download template');
        } finally {
            setDownloading(false);
        }
    };

    // Handle pilih file
    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        if (!f) return;
        if (!/\.(xlsx|xls)$/i.test(f.name)) { onError('Format tidak valid. Gunakan .xlsx atau .xls'); return; }
        if (f.size > 10 * 1024 * 1024) { onError('Ukuran file maksimal 10MB'); return; }
        setFile(f);
        setImportResult(null);
        setShowResult(false);
    };

    // Upload & import ke backend
    const executeImport = async () => {
        if (!file || !mapel || !kelompok) return;
        setImporting(true);
        setImportResult(null);
        setShowResult(false);
        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('mapel_id', String(mapel.id_mapel));
            formData.append('kelompok_id', String(kelompok.id_kelompok));
            const res = await fetch(`${API}/nilai/import`, { method: 'POST', headers: getHeaders(), body: formData });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Gagal import nilai');
            setImportResult(data.data);
            setShowResult(true);
            setFile(null);
            if (inputRef.current) inputRef.current.value = '';
        } catch (err: any) {
            onError(err.message || 'Gagal import nilai');
        } finally {
            setImporting(false);
        }
    };

    const handleClose = () => {
        if (importing) return;
        setFile(null); setImportResult(null); setShowResult(false);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 fade-in" onClick={(e) => { if (e.target === e.currentTarget && !importing) handleClose(); }}>
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 scale-in">
                <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center flex-shrink-0">
                            <Upload size={24} className="text-green-600" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">Import Nilai</h3>
                            <p className="text-xs text-gray-500">{mapel?.nama_mapel} • {kelompok?.nama_kelompok}</p>
                        </div>
                    </div>
                    <button onClick={handleClose} disabled={importing} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 transition-colors">
                        <X size={18} className="text-gray-500" />
                    </button>
                </div>

                {/* Petunjuk */}
                <div className="mb-5 p-4 rounded-xl bg-blue-50 border border-blue-200">
                    <p className="text-sm text-blue-900 font-semibold mb-2 flex items-center gap-2">
                        <AlertCircle size={16} className="text-blue-600" /> Langkah Import:
                    </p>
                    <ol className="text-xs text-blue-800 space-y-1 list-decimal list-inside">
                        <li>Download template Excel</li>
                        <li>Isi nilai (0-100)</li>
                        <li>Kosongkan sel jika nilai belum ada</li>
                        <li>Upload kembali file ini</li>
                    </ol>
                </div>

                {/* Download template */}
                <div className="mb-5">
                    <button onClick={downloadTemplate} disabled={downloading} className="w-full px-4 py-3 rounded-xl text-sm font-bold text-white transition-all flex items-center justify-center gap-2 disabled:opacity-50" style={{ background: 'linear-gradient(135deg,#f59e0b,#d97706)' }}>
                        {downloading ? 'Mengunduh...' : <><Download size={16} /> Download Template Excel</>}
                    </button>
                </div>

                {/* Upload file */}
                <div className="mb-5">
                    <label className="block text-sm font-semibold mb-2" style={{ color: '#7a3a0a' }}>Upload File <span className="text-red-500">*</span></label>
                    <div className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${file ? 'border-green-400 bg-green-50' : 'border-orange-300 bg-orange-50 hover:bg-orange-100'}`} onClick={() => inputRef.current?.click()}>
                        <input ref={inputRef} type="file" accept=".xlsx,.xls" onChange={handleFileChange} className="hidden" />
                        {file ? (
                            <div className="flex flex-col items-center gap-2">
                                <CheckCircle2 size={32} className="text-green-600" />
                                <p className="text-sm font-bold text-green-900">{file.name}</p>
                                <p className="text-xs text-green-700">{(file.size / 1024).toFixed(1)} KB</p>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-2">
                                <Upload size={32} className="text-orange-400" />
                                <p className="text-sm font-bold text-orange-900">Klik untuk pilih file</p>
                                <p className="text-xs text-orange-700">Format: .xlsx atau .xls (Maks 10MB)</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Import result */}
                {showResult && importResult && (
                    <div className="mb-5 p-4 rounded-xl" style={{ background: importResult.gagal > 0 ? '#fef2f2' : '#f0fdf4', border: `1px solid ${importResult.gagal > 0 ? '#fecaca' : '#86efac'}` }}>
                        <div className="flex items-start gap-2 mb-2">
                            <Info size={18} className={importResult.gagal > 0 ? 'text-red-600' : 'text-green-600'} />
                            <p className={`text-sm font-bold ${importResult.gagal > 0 ? 'text-red-800' : 'text-green-800'}`}>
                                {importResult.gagal > 0 ? 'Import Selesai dengan Error' : 'Import Berhasil!'}
                            </p>
                        </div>
                        <div className="text-xs space-y-1" style={{ color: importResult.gagal > 0 ? '#991b1b' : '#166534' }}>
                            <p>✅ Berhasil: <strong>{importResult.berhasil}</strong> siswa</p>
                            <p>📊 Nilai disimpan/diupdate: <strong>{importResult.total_nilai_disimpan}</strong></p>
                            {importResult.gagal > 0 && <p>❌ Gagal: <strong>{importResult.gagal}</strong> baris</p>}
                            {importResult.dilewati > 0 && <p>⏭️ Dilewati: <strong>{importResult.dilewati}</strong> baris</p>}
                        </div>
                        {importResult.errors && importResult.errors.length > 0 && (
                            <div className="mt-3 max-h-32 overflow-y-auto">
                                <p className="text-xs font-bold mb-1" style={{ color: '#991b1b' }}>Error detail:</p>
                                <ul className="text-xs space-y-0.5" style={{ color: '#991b1b' }}>
                                    {importResult.errors.slice(0, 10).map((e, i) => <li key={i}>• {e.message}</li>)}
                                    {importResult.errors.length > 10 && <li className="italic">...dan {importResult.errors.length - 10} error lainnya</li>}
                                </ul>
                            </div>
                        )}
                    </div>
                )}

                {/* Action buttons */}
                <div className="flex gap-3">
                    <button onClick={handleClose} disabled={importing} className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold border transition-colors disabled:opacity-50" style={{ borderColor: '#fde0c8', color: '#7a3a0a', background: '#fff' }}>
                        {showResult ? 'Selesai' : 'Batal'}
                    </button>
                    {!showResult && (
                        <button onClick={executeImport} disabled={!file || importing} className="flex-1 px-4 py-3 rounded-xl text-sm font-bold text-white disabled:opacity-50 flex items-center justify-center gap-2" style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
                            {importing ? 'Mengimport...' : <><Upload size={16} /> Import Nilai</>}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}