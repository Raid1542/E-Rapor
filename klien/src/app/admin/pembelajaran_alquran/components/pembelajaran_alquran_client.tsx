'use client';

/**
 * Nama File: pembelajaran_alquran_client.tsx
 * Fungsi: Komponen client halaman Pembelajaran Al-Quran (admin).
 *         Menampilkan kartu per guru Al-Quran beserta 3 kelompoknya (A pagi, B siang, C sore),
 *         lengkap dengan modal Tambah guru, Ganti guru, dan Tambah siswa.
 *         Kelompok berlaku per tahun ajaran (tidak ada filter semester).
 * Pembuat: Frima Rizky Lianda - NIM: 3312401016
 * Tanggal: 25 November 2026
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search, X, CalendarRange, Lock, Users, RefreshCw, ArrowRight } from 'lucide-react';
import { useSession } from '@/hooks/useSession';
import SessionExpiredModal from '@/components/SessionExpiredModal';
import {
    ACCENT, ACCENT_DARK, BRAND_GRADIENT, CARD_STYLE, PAGE_BG,
    GlobalStyles, ActionButton, NotifModal, ModalFrame, MapelChips, PeringatanBanner,
    inputCls, inputErrCls, labelCls, labelColor,
    KAPASITAS_MAKS, MAPEL_QURAN, TAHUN_AJARAN_CONTOH, fasePerKelas, cekMapelQuran,
} from './alquran_ui';
import type { ModalConfig, PeringatanItem } from './alquran_ui';

// ─── TYPES ────────────────────────────────────────────────────────────────────

type NamaKelompok = 'A' | 'B' | 'C';

type Kelompok = {
    id: number;
    nama: NamaKelompok;
    sesi: string;
    kelas: string;
    kapasitas: number;
    siswaIds: number[];
};

type GuruQuran = {
    id: number;
    nama: string;
    kelompok: Kelompok[];
};

type GuruOpsi = { id: number; nama: string };
type Siswa = { id: number; nis: string; nama: string; rombel: string };

type ModalState =
    | { tipe: 'tambahGuru' }
    | { tipe: 'gantiGuru'; guruId: number }
    | { tipe: 'tambahSiswa'; guruId: number; kelompokId: number }
    | null;

// ─── KONSTANTA & DATA CONTOH ──────────────────────────────────────────────────

const GRID_COLS = 'minmax(110px,1.1fr) minmax(80px,0.8fr) minmax(100px,1fr) minmax(70px,0.6fr) minmax(130px,1.1fr) minmax(220px,1.9fr)';

const TEMPLATE_KELOMPOK: { nama: NamaKelompok; sesi: string; kelas: string }[] = [
    { nama: 'A', sesi: 'Pagi', kelas: '1 dan 2' },
    { nama: 'B', sesi: 'Siang', kelas: '3 dan 4' },
    { nama: 'C', sesi: 'Sore', kelas: '5 dan 6' },
];

// TODO: ganti data contoh di bawah dengan data dari API
// Guru yang punya peran Guru Al-Quran (dari Data Guru)
const DAFTAR_GURU_QURAN_CONTOH: GuruOpsi[] = [
    { id: 1, nama: 'Guru Al-Quran 1' },
    { id: 2, nama: 'Guru Al-Quran 2' },
    { id: 3, nama: 'Guru Al-Quran 3' },
    { id: 4, nama: 'Guru Al-Quran 4' },
];

// ─── KONDISI UJI (sementara) ──────────────────────────────────────────────────
// Ubah nilai KONDISI_UJI untuk melihat setiap peringatan di halaman:
// 'normal' | 'mapel_kosong' | 'mapel_sebagian' | 'semester_kosong' | 'guru_kosong'
// TODO: hapus bagian ini setelah tersambung API. Nilai di bawah nanti berasal dari:
//   - guru   : Data Guru yang punya role Guru Al-Qur'an
//   - semester aktif : semester aktif milik tahun ajaran terpilih
//   - mapel  : Data Mata Pelajaran berjenis 'alquran' pada semester aktif tersebut
type KondisiUji = 'normal' | 'mapel_kosong' | 'mapel_sebagian' | 'semester_kosong' | 'guru_kosong';
const KONDISI_UJI = 'normal' as KondisiUji;

const DAFTAR_GURU_QURAN: GuruOpsi[] = KONDISI_UJI === 'guru_kosong' ? [] : DAFTAR_GURU_QURAN_CONTOH;
const SEMESTER_AKTIF: string | null = KONDISI_UJI === 'semester_kosong' ? null : 'Ganjil 2028/2029';
const MAPEL_SEMESTER: { kode: string; nama: string }[] =
    SEMESTER_AKTIF === null || KONDISI_UJI === 'mapel_kosong'
        ? []
        : KONDISI_UJI === 'mapel_sebagian'
          ? MAPEL_QURAN.filter((m) => m.nama === 'Tilawah')
          : MAPEL_QURAN;
const MAPEL_KURANG: string[] = SEMESTER_AKTIF === null ? [] : cekMapelQuran(MAPEL_SEMESTER);

// Siswa yang bisa ditempatkan (dari Data Siswa per kelas)
const DAFTAR_SISWA: Siswa[] = [
    { id: 1, nis: '1001', nama: 'Aisyah Rahma', rombel: '1 B' },
    { id: 2, nis: '1002', nama: 'Fauzan Pratama', rombel: '1 C' },
    { id: 3, nis: '1003', nama: 'Naura Salsabila', rombel: '2 A' },
    { id: 4, nis: '1004', nama: 'Khalid Ramadhan', rombel: '2 D' },
    { id: 5, nis: '1005', nama: 'Zahra Aulia', rombel: '2 D' },
    { id: 6, nis: '1006', nama: 'Rafi Alvaro', rombel: '1 B' },
    { id: 7, nis: '1007', nama: 'Syifa Nabila', rombel: '3 A' },
    { id: 8, nis: '1008', nama: 'Hanif Maulana', rombel: '3 A' },
    { id: 9, nis: '1009', nama: 'Alya Putri', rombel: '4 B' },
    { id: 10, nis: '1010', nama: 'Dzaky Firmansyah', rombel: '5 A' },
];

const DATA_AWAL: GuruQuran[] = [
    {
        id: 1,
        nama: 'Guru Al-Quran 1',
        kelompok: [
            { id: 1, nama: 'A', sesi: 'Pagi', kelas: '1 dan 2', kapasitas: 15, siswaIds: [1, 2, 3] },
            { id: 2, nama: 'B', sesi: 'Siang', kelas: '3 dan 4', kapasitas: 15, siswaIds: [7] },
            { id: 3, nama: 'C', sesi: 'Sore', kelas: '5 dan 6', kapasitas: 15, siswaIds: [] },
        ],
    },
];

const PesanError = ({ pesan }: { pesan?: string }) =>
    pesan ? <p className="text-red-600 text-xs font-semibold mt-0.5">{pesan}</p> : null;

const PesanKosongGuru = ({ pesan, onBukaDataGuru }: { pesan: string; onBukaDataGuru: () => void }) => (
    <div className="rounded-xl px-3.5 py-3 flex flex-col gap-2" style={{ background: '#fffbeb', border: '1px solid #fcd34d' }}>
        <p className="text-xs font-medium leading-relaxed" style={{ color: '#92400e' }}>{pesan}</p>
        <div>
            <ActionButton size="sm" variant="primary" onClick={onBukaDataGuru}>
                Buka Data Guru <ArrowRight size={13} />
            </ActionButton>
        </div>
    </div>
);

// ─── MODAL: TAMBAH GURU ───────────────────────────────────────────────────────

function ModalTambahGuru({
    guruTersedia, tidakAdaRole, onBukaDataGuru, onClose, onSimpan,
}: {
    guruTersedia: GuruOpsi[];
    tidakAdaRole: boolean;
    onBukaDataGuru: () => void;
    onClose: () => void;
    onSimpan: (guruId: number, kapasitas: number, dipilih: NamaKelompok[]) => void;
}) {
    const [guruId, setGuruId] = useState('');
    const [kapasitas, setKapasitas] = useState(String(KAPASITAS_MAKS));
    const [dipilih, setDipilih] = useState<NamaKelompok[]>(['A', 'B', 'C']);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const toggleKelompok = (nama: NamaKelompok) => {
        setDipilih((prev) => (prev.includes(nama) ? prev.filter((n) => n !== nama) : [...prev, nama]));
        setErrors((prev) => ({ ...prev, kelompok: '' }));
    };

    const validasi = (): boolean => {
        const ne: Record<string, string> = {};
        const kap = Number(kapasitas);
        if (!guruId) ne.guruId = 'Guru pengajar wajib dipilih';
        if (!kapasitas.trim() || !Number.isInteger(kap) || kap < 1 || kap > KAPASITAS_MAKS) {
            ne.kapasitas = `Kapasitas harus bilangan bulat 1-${KAPASITAS_MAKS}`;
        }
        if (dipilih.length === 0) ne.kelompok = 'Pilih minimal satu kelompok';
        setErrors(ne);
        return Object.keys(ne).length === 0;
    };

    const handleSimpan = () => {
        if (validasi()) onSimpan(Number(guruId), Number(kapasitas), dipilih);
    };

    return (
        <ModalFrame
            judul="Tambah Guru Al-Quran"
            subjudul="Kelompok dibuat otomatis untuk guru yang dipilih."
            onClose={onClose}
            footer={
                <>
                    <ActionButton variant="neutral" onClick={onClose}>Batal</ActionButton>
                    <ActionButton variant="primary" onClick={handleSimpan} disabled={guruTersedia.length === 0}>
                        Simpan Data
                    </ActionButton>
                </>
            }
        >
            <div className="flex flex-col gap-1">
                <label className={labelCls} style={labelColor}>
                    Guru Pengajar <span className="text-red-500">*</span>
                </label>
                {guruTersedia.length === 0 ? (
                    <PesanKosongGuru
                        pesan={
                            tidakAdaRole
                                ? "Belum ada guru dengan role Guru Al-Qur'an. Beri role tersebut pada guru yang bersangkutan di Data Guru terlebih dahulu."
                                : "Semua guru Al-Quran sudah ditugaskan pada tahun ajaran ini. Beri role Guru Al-Qur'an pada guru lain di Data Guru untuk menambah pilihan."
                        }
                        onBukaDataGuru={onBukaDataGuru}
                    />
                ) : (
                    <select
                        value={guruId}
                        onChange={(e) => { setGuruId(e.target.value); setErrors((p) => ({ ...p, guruId: '' })); }}
                        className={errors.guruId ? inputErrCls : inputCls}
                    >
                        <option value="">-- Pilih Guru --</option>
                        {guruTersedia.map((g) => (
                            <option key={g.id} value={g.id}>{g.nama}</option>
                        ))}
                    </select>
                )}
                <PesanError pesan={errors.guruId} />
            </div>

            <div className="flex flex-col gap-1">
                <label className={labelCls} style={labelColor}>Kapasitas per Kelompok</label>
                <input
                    type="number"
                    min={1}
                    max={KAPASITAS_MAKS}
                    value={kapasitas}
                    onChange={(e) => { setKapasitas(e.target.value); setErrors((p) => ({ ...p, kapasitas: '' })); }}
                    className={errors.kapasitas ? inputErrCls : inputCls}
                    style={{ maxWidth: '160px' }}
                />
                <PesanError pesan={errors.kapasitas} />
            </div>

            <div className="flex flex-col gap-1">
                <span className={labelCls} style={labelColor}>Kelompok yang Dibuat</span>
                <div className="overflow-hidden rounded-xl" style={{ border: '1px solid #f0e0d0' }}>
                    {TEMPLATE_KELOMPOK.map((t, i) => (
                        <label
                            key={t.nama}
                            className="flex cursor-pointer items-center gap-3 px-3.5 py-2.5 text-sm hover:bg-orange-50"
                            style={i > 0 ? { borderTop: '1px solid #f0e0d0' } : undefined}
                        >
                            <input
                                type="checkbox"
                                checked={dipilih.includes(t.nama)}
                                onChange={() => toggleKelompok(t.nama)}
                                className="h-4 w-4 accent-orange-600"
                            />
                            <span className="flex-1 font-bold text-gray-800">Kelompok {t.nama}</span>
                            <span className="text-xs text-gray-500">{t.sesi}, kelas {t.kelas}</span>
                        </label>
                    ))}
                </div>
                <PesanError pesan={errors.kelompok} />
            </div>
        </ModalFrame>
    );
}

// ─── MODAL: GANTI GURU ────────────────────────────────────────────────────────

function ModalGantiGuru({
    guruSaatIni, guruTersedia, onBukaDataGuru, onClose, onSimpan,
}: {
    guruSaatIni: GuruQuran;
    guruTersedia: GuruOpsi[];
    onBukaDataGuru: () => void;
    onClose: () => void;
    onSimpan: (penggantiId: number) => void;
}) {
    const [penggantiId, setPenggantiId] = useState('');
    const [error, setError] = useState('');

    const handleSimpan = () => {
        if (!penggantiId) return setError('Guru pengganti wajib dipilih');
        onSimpan(Number(penggantiId));
    };

    return (
        <ModalFrame
            judul="Ganti Guru"
            subjudul={`Ketiga kelompok milik ${guruSaatIni.nama} beserta siswanya dipindahkan ke guru pengganti.`}
            onClose={onClose}
            footer={
                <>
                    <ActionButton variant="neutral" onClick={onClose}>Batal</ActionButton>
                    <ActionButton variant="primary" onClick={handleSimpan} disabled={guruTersedia.length === 0}>
                        Simpan Data
                    </ActionButton>
                </>
            }
        >
            <div className="flex flex-col gap-1">
                <label className={labelCls} style={labelColor}>
                    Guru Pengganti <span className="text-red-500">*</span>
                </label>
                {guruTersedia.length === 0 ? (
                    <PesanKosongGuru
                        pesan="Tidak ada guru Al-Quran lain yang tersedia. Beri role Guru Al-Qur'an pada guru lain di Data Guru untuk menambah pilihan."
                        onBukaDataGuru={onBukaDataGuru}
                    />
                ) : (
                    <select
                        value={penggantiId}
                        onChange={(e) => { setPenggantiId(e.target.value); setError(''); }}
                        className={error ? inputErrCls : inputCls}
                    >
                        <option value="">-- Pilih Guru --</option>
                        {guruTersedia.map((g) => (
                            <option key={g.id} value={g.id}>{g.nama}</option>
                        ))}
                    </select>
                )}
                <PesanError pesan={error} />
            </div>
        </ModalFrame>
    );
}

// ─── MODAL: TAMBAH SISWA ──────────────────────────────────────────────────────
// Hanya menampilkan siswa dari kelas yang sesuai kelompok (A: kelas 1 dan 2, B: 3 dan 4, C: 5 dan 6),
// dikelompokkan per rombel. Anggota yang sudah ada di kelompok ini ditandai "sudah" dan tidak bisa
// dicentang ulang. Mengeluarkan siswa dilakukan di halaman Detail kelompok.

function ModalTambahSiswa({
    guru, kelompok, penempatan, onClose, onSimpan,
}: {
    guru: GuruQuran;
    kelompok: Kelompok;
    penempatan: Map<number, string>;
    onClose: () => void;
    onSimpan: (siswaIds: number[]) => void;
}) {
    const [cari, setCari] = useState('');
    const [terpilih, setTerpilih] = useState<number[]>([]);
    const [error, setError] = useState('');

    // Contoh: "1 dan 2" menjadi [1, 2]
    const kelasBoleh = useMemo(
        () => (kelompok.kelas.match(/\d+/g) ?? []).map(Number),
        [kelompok.kelas]
    );

    // Siswa yang sesuai kelas kelompok dan cocok dengan pencarian, dikelompokkan per rombel
    const grupRombel = useMemo(() => {
        const kata = cari.trim().toLowerCase();
        const peta = new Map<string, Siswa[]>();
        DAFTAR_SISWA
            .filter((s) => kelasBoleh.includes(parseInt(s.rombel, 10)))
            .filter((s) => s.nama.toLowerCase().includes(kata) || s.nis.includes(kata))
            .forEach((s) => peta.set(s.rombel, [...(peta.get(s.rombel) ?? []), s]));
        return Array.from(peta.entries()).sort(([a], [b]) => a.localeCompare(b));
    }, [kelasBoleh, cari]);

    const sisaSlot = kelompok.kapasitas - kelompok.siswaIds.length - terpilih.length;
    const totalSiswa = kelompok.siswaIds.length + terpilih.length;

    const toggleSiswa = (id: number) => {
        setError('');
        if (terpilih.includes(id)) {
            setTerpilih((prev) => prev.filter((x) => x !== id));
            return;
        }
        if (sisaSlot <= 0) {
            setError(`Kapasitas kelompok penuh (maksimal ${kelompok.kapasitas} siswa).`);
            return;
        }
        setTerpilih((prev) => [...prev, id]);
    };

    // Pilih atau batalkan semua siswa baru dalam satu rombel (sesuai sisa slot)
    const pilihSemuaRombel = (daftar: Siswa[]) => {
        setError('');
        const kandidat = daftar.filter((s) => !penempatan.has(s.id));
        const sudahTerpilihSemua = kandidat.length > 0 && kandidat.every((s) => terpilih.includes(s.id));
        if (sudahTerpilihSemua) {
            setTerpilih((prev) => prev.filter((id) => !kandidat.some((s) => s.id === id)));
            return;
        }
        const belumDipilih = kandidat.filter((s) => !terpilih.includes(s.id));
        const tambah = belumDipilih.slice(0, Math.max(sisaSlot, 0)).map((s) => s.id);
        if (tambah.length < belumDipilih.length) {
            setError('Sebagian siswa tidak dipilih karena kapasitas kelompok penuh.');
        }
        setTerpilih((prev) => [...prev, ...tambah]);
    };

    const handleSimpan = () => {
        if (terpilih.length === 0) return setError('Pilih minimal satu siswa baru.');
        onSimpan(terpilih);
    };

    return (
        <ModalFrame
            judul={`Kelompok ${kelompok.nama} — ${guru.nama}`}
            subjudul={`Fase ${fasePerKelas(kelompok.kelas)} (Kelas ${kelompok.kelas.replace(' dan ', ' & ')}), sesi ${kelompok.sesi.toLowerCase()}. Centang siswa yang akan belajar Al-Quran di kelompok ini.`}
            onClose={onClose}
            footer={
                <>
                    <span className="mr-auto text-xs font-medium text-gray-500">
                        Total: <span className="font-bold" style={{ color: ACCENT_DARK }}>{totalSiswa}</span> siswa
                        {terpilih.length > 0 && `, ${terpilih.length} baru`}
                    </span>
                    <ActionButton variant="neutral" onClick={onClose}>Batal</ActionButton>
                    <ActionButton variant="primary" onClick={handleSimpan}>Simpan Data</ActionButton>
                </>
            }
        >
            <div className="relative">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                    <Search className="w-3.5 h-3.5" style={{ color: ACCENT }} />
                </div>
                <input
                    type="text"
                    value={cari}
                    onChange={(e) => setCari(e.target.value)}
                    placeholder="Cari nama atau NIS..."
                    className="w-full border rounded-lg pl-8 pr-3 py-2 text-xs outline-none transition-all focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 placeholder:text-gray-400"
                />
            </div>

            <div className="space-y-3">
                {grupRombel.length === 0 ? (
                    <p className="rounded-xl p-4 text-center text-sm text-gray-400" style={{ background: '#fafafa', border: '2px dashed #e5e5e5' }}>
                        Tidak ada siswa kelas {kelompok.kelas} yang cocok
                    </p>
                ) : (
                    grupRombel.map(([rombel, daftar]) => {
                        const jumlahDipilih = daftar.filter(
                            (s) => kelompok.siswaIds.includes(s.id) || terpilih.includes(s.id)
                        ).length;
                        const adaKandidat = daftar.some((s) => !penempatan.has(s.id));

                        return (
                            <div key={rombel}>
                                <div className="mb-1.5 flex items-center justify-between">
                                    <span className="text-sm font-bold text-gray-800">
                                        Kelas {rombel}{' '}
                                        <span className="font-normal text-gray-400">({jumlahDipilih}/{daftar.length} dipilih)</span>
                                    </span>
                                    {adaKandidat && (
                                        <button
                                            type="button"
                                            onClick={() => pilihSemuaRombel(daftar)}
                                            className="text-xs font-bold hover:underline"
                                            style={{ color: ACCENT }}
                                        >
                                            Pilih semua kelas ini
                                        </button>
                                    )}
                                </div>

                                <div className="overflow-hidden rounded-xl" style={{ border: '1px solid #f0e0d0' }}>
                                    {daftar.map((s, i) => {
                                        const diKelompokIni = kelompok.siswaIds.includes(s.id);
                                        const diKelompokLain = penempatan.has(s.id) && !diKelompokIni;
                                        const tidakBisa = diKelompokIni || diKelompokLain;

                                        return (
                                            <label
                                                key={s.id}
                                                className={`flex items-center gap-3 px-3 py-2.5 text-sm ${
                                                    tidakBisa ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-orange-50'
                                                } ${diKelompokLain ? 'text-gray-400' : 'text-gray-800'}`}
                                                style={{
                                                    ...(i > 0 ? { borderTop: '1px solid #f0e0d0' } : {}),
                                                    ...(diKelompokIni ? { background: '#fff8f2' } : {}),
                                                }}
                                            >
                                                <input
                                                    type="checkbox"
                                                    disabled={tidakBisa}
                                                    checked={diKelompokIni || terpilih.includes(s.id)}
                                                    onChange={() => toggleSiswa(s.id)}
                                                    className="h-4 w-4 accent-orange-600"
                                                />
                                                <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-bold text-gray-500">{s.nis}</span>
                                                <span className="flex-1 font-semibold">{s.nama}</span>
                                                {diKelompokIni ? (
                                                    <span className="inline-flex items-center rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[11px] font-bold text-green-700">sudah</span>
                                                ) : diKelompokLain ? (
                                                    <span className="text-[11px] font-medium">{penempatan.get(s.id)}</span>
                                                ) : (
                                                    <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-500">baru</span>
                                                )}
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            <p className="text-xs font-medium text-gray-500">
                Sisa slot {Math.max(sisaSlot, 0)} dari {kelompok.kapasitas}
            </p>
            <PesanError pesan={error} />
        </ModalFrame>
    );
}

// ─── HALAMAN UTAMA ────────────────────────────────────────────────────────────

export default function PembelajaranAlquranClient() {
    const router = useRouter();
    const { showSessionExpired, handleLogout } = useSession();
    const idBerikut = useRef(100); // id sementara untuk kelompok baru, nanti dari database

    const [daftarGuru, setDaftarGuru] = useState<GuruQuran[]>(DATA_AWAL);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedTaId, setSelectedTaId] = useState<number>(TAHUN_AJARAN_CONTOH[0].id);
    const [modalForm, setModalForm] = useState<ModalState>(null);

    const [modal, setModal] = useState<ModalConfig | null>(null);
    const showModal = useCallback((cfg: ModalConfig) => setModal(cfg), []);
    const closeModal = useCallback(() => setModal(null), []);

    // TODO: ganti dengan fetch ke API (kelompok per tahun ajaran); setLoading(false) di finally
    useEffect(() => {
        const t = setTimeout(() => setLoading(false), 500);
        return () => clearTimeout(t);
    }, []);

    const tahunAjaran = TAHUN_AJARAN_CONTOH.find((t) => t.id === selectedTaId) ?? TAHUN_AJARAN_CONTOH[0];
    const bisaUbah = tahunAjaran.aktif; // tahun ajaran tidak aktif: data terkunci (read-only)

    // Guru Al-Quran yang belum punya kelompok pada tahun ajaran ini
    const guruTersedia = DAFTAR_GURU_QURAN.filter((g) => !daftarGuru.some((d) => d.id === g.id));

    // Peta siswa -> kelompok tempat siswa berada (satu siswa satu kelompok per tahun ajaran)
    const penempatan = useMemo(() => {
        const peta = new Map<number, string>();
        daftarGuru.forEach((g) =>
            g.kelompok.forEach((k) =>
                k.siswaIds.forEach((id) => peta.set(id, `Sudah di Kelompok ${k.nama} (${g.nama})`))
            )
        );
        return peta;
    }, [daftarGuru]);

    const guruTampil = daftarGuru.filter((g) =>
        g.nama.toLowerCase().includes(searchQuery.toLowerCase().trim())
    );

    // ── Peringatan kesiapan: kesalahan kecil yang sering terlewat oleh admin ──
    const peringatan: PeringatanItem[] = [];
    if (bisaUbah && !loading) {
        if (SEMESTER_AKTIF === null) {
            peringatan.push({
                id: 'semester',
                judul: 'Semester aktif belum diatur',
                pesan: `Tahun ajaran ${tahunAjaran.label} belum punya semester aktif, jadi mapel Al-Quran tidak bisa diperiksa. Aktifkan semester di menu Tahun Ajaran terlebih dahulu.`,
            });
        } else if (MAPEL_SEMESTER.length === 0) {
            peringatan.push({
                id: 'mapel',
                judul: 'Mapel Al-Quran belum ditambahkan',
                pesan: `Semester ${SEMESTER_AKTIF} belum memiliki mapel Tilawah dan Tahfidz, sehingga guru Al-Quran belum bisa menginput nilai. Tambahkan di Data Mata Pelajaran dengan Jenis "Al-Quran". Mapel perlu ditambahkan lagi setiap semester baru.`,
                aksiLabel: 'Buka Data Mata Pelajaran',
                aksiHref: '/admin/data_mata_pelajaran',
            });
        } else if (MAPEL_KURANG.length > 0) {
            peringatan.push({
                id: 'mapel',
                judul: `Mapel ${MAPEL_KURANG.join(' dan ')} belum ditambahkan`,
                pesan: `Semester ${SEMESTER_AKTIF} baru memiliki ${MAPEL_SEMESTER.map((m) => m.nama).join(' dan ')}. Tambahkan ${MAPEL_KURANG.join(' dan ')} di Data Mata Pelajaran dengan Jenis "Al-Quran" supaya guru bisa menilai keduanya.`,
                aksiLabel: 'Buka Data Mata Pelajaran',
                aksiHref: '/admin/data_mata_pelajaran',
            });
        }
        if (DAFTAR_GURU_QURAN.length === 0) {
            peringatan.push({
                id: 'guru',
                judul: "Belum ada guru dengan role Guru Al-Qur'an",
                pesan: "Pilihan guru diambil dari Data Guru. Beri role Guru Al-Qur'an pada guru yang bersangkutan terlebih dahulu.",
                aksiLabel: 'Buka Data Guru',
                aksiHref: '/admin/data_guru',
            });
        }
    }

    // Notifikasi awal: tampil sekali per sesi browser untuk tiap jenis peringatan, bukan di setiap kunjungan
    const notifAwalSelesai = useRef(false);
    useEffect(() => {
        if (loading || notifAwalSelesai.current) return;
        notifAwalSelesai.current = true;
        const utama = peringatan.find((p) => p.aksiHref);
        if (!utama || !utama.aksiHref) return;
        const kunci = `alquran_peringatan_${utama.id}_${tahunAjaran.id}`;
        try {
            if (sessionStorage.getItem(kunci)) return;
            sessionStorage.setItem(kunci, '1');
        } catch {
            // penyimpanan sesi tidak tersedia: tampilkan saja
        }
        const tujuan = utama.aksiHref;
        showModal({
            type: 'confirm',
            title: utama.judul,
            message: `${utama.pesan}\n\nBuka halaman yang diperlukan sekarang?`,
            onConfirm: () => router.push(tujuan),
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading]);

    // ── Aksi: konfirmasi lalu eksekusi (TODO: ganti isi execute dengan panggilan API) ──

    const executeTambahGuru = async (guruId: number, kapasitas: number, dipilih: NamaKelompok[]) => {
        const guru = DAFTAR_GURU_QURAN.find((g) => g.id === guruId);
        if (!guru) return;
        // TODO: await fetch(`${API_BASE_URL}/api/admin/...`, { method: 'POST', ... })
        await Promise.resolve();
        const kelompokBaru: Kelompok[] = TEMPLATE_KELOMPOK
            .filter((t) => dipilih.includes(t.nama))
            .map((t) => ({ id: idBerikut.current++, ...t, kapasitas, siswaIds: [] }));
        setDaftarGuru((prev) => [...prev, { id: guru.id, nama: guru.nama, kelompok: kelompokBaru }]);
        setModalForm(null);
        showModal({ type: 'success', title: 'Berhasil Ditambahkan!', message: `${guru.nama} berhasil ditambahkan beserta ${kelompokBaru.length} kelompoknya.` });
    };

    const konfirmasiTambahGuru = (guruId: number, kapasitas: number, dipilih: NamaKelompok[]) => {
        const guru = DAFTAR_GURU_QURAN.find((g) => g.id === guruId);
        showModal({
            type: 'confirm',
            title: 'Konfirmasi Penambahan Data',
            message: `Apakah Anda yakin ingin menambahkan ${guru?.nama ?? 'guru ini'} beserta ${dipilih.length} kelompoknya?${
                peringatan.some((p) => p.id === 'mapel')
                    ? '\n\nPerhatian: mapel Al-Quran belum lengkap di semester ini. Guru belum bisa menginput nilai sebelum mapel ditambahkan.'
                    : ''
            }`,
            onConfirm: () => { executeTambahGuru(guruId, kapasitas, dipilih); },
        });
    };

    const executeGantiGuru = async (guruLamaId: number, penggantiId: number) => {
        const pengganti = DAFTAR_GURU_QURAN.find((g) => g.id === penggantiId);
        if (!pengganti) return;
        // TODO: await fetch(...) ubah guru_id pada ketiga kelompok
        await Promise.resolve();
        setDaftarGuru((prev) =>
            prev.map((g) => (g.id === guruLamaId ? { ...g, id: pengganti.id, nama: pengganti.nama } : g))
        );
        setModalForm(null);
        showModal({ type: 'success', title: 'Data Diperbarui!', message: `Guru berhasil diganti dengan ${pengganti.nama}.` });
    };

    const konfirmasiGantiGuru = (guruLama: GuruQuran, penggantiId: number) => {
        const pengganti = DAFTAR_GURU_QURAN.find((g) => g.id === penggantiId);
        showModal({
            type: 'confirm',
            title: 'Konfirmasi Penggantian Guru',
            message: `Apakah Anda yakin ingin mengganti ${guruLama.nama} dengan ${pengganti?.nama ?? 'guru ini'}? Semua kelompok dan siswanya ikut berpindah.`,
            onConfirm: () => { executeGantiGuru(guruLama.id, penggantiId); },
        });
    };

    const executeTambahSiswa = async (guruId: number, kelompokId: number, siswaIds: number[]) => {
        // TODO: await fetch(...) simpan anggota kelompok
        await Promise.resolve();
        setDaftarGuru((prev) =>
            prev.map((g) =>
                g.id !== guruId
                    ? g
                    : {
                          ...g,
                          kelompok: g.kelompok.map((k) =>
                              k.id === kelompokId ? { ...k, siswaIds: [...k.siswaIds, ...siswaIds] } : k
                          ),
                      }
            )
        );
        setModalForm(null);
        showModal({ type: 'success', title: 'Berhasil Ditambahkan!', message: `${siswaIds.length} siswa berhasil ditambahkan ke kelompok.` });
    };

    const konfirmasiTambahSiswa = (guruId: number, kelompok: Kelompok, siswaIds: number[]) => {
        showModal({
            type: 'confirm',
            title: 'Konfirmasi Penambahan Data',
            message: `Apakah Anda yakin ingin menambahkan ${siswaIds.length} siswa ke Kelompok ${kelompok.nama}?`,
            onConfirm: () => { executeTambahSiswa(guruId, kelompok.id, siswaIds); },
        });
    };

    const handleDetail = (kelompok: Kelompok) => {
        router.push(`/admin/pembelajaran_alquran/${kelompok.id}`);
    };

    // ── Data modal yang sedang terbuka ──
    const guruModal =
        modalForm && modalForm.tipe !== 'tambahGuru' ? daftarGuru.find((g) => g.id === modalForm.guruId) : undefined;
    const kelompokModal =
        modalForm?.tipe === 'tambahSiswa' ? guruModal?.kelompok.find((k) => k.id === modalForm.kelompokId) : undefined;

    return (
        <div className="flex-1 min-h-screen p-3 sm:p-6" style={PAGE_BG}>
            <GlobalStyles />
            {modal && <NotifModal modal={modal} onClose={closeModal} />}
            {showSessionExpired && <SessionExpiredModal onConfirm={handleLogout} />}

            {/* Judul halaman */}
            <div className="mb-4 sm:mb-5 anim-in d1">
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Pembelajaran Al-Quran</h1>
                <p className="text-xs sm:text-sm mt-1 text-gray-500">Kelola penugasan guru Al-Quran dan kelompok belajar per tahun ajaran</p>
            </div>

            {/* Kartu 1: filter tahun ajaran */}
            <div className="card-flat bg-white rounded-2xl px-4 sm:px-5 py-3.5 mb-4 flex flex-wrap items-center gap-x-5 gap-y-3 anim-in d2" style={CARD_STYLE}>
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: '#fff5eb', border: '1px solid #fde0c8' }}>
                        <CalendarRange size={16} style={{ color: ACCENT_DARK }} />
                    </div>
                    <div className="flex items-center gap-3">
                        <label className="text-sm font-bold whitespace-nowrap" style={labelColor}>Tahun Ajaran</label>
                        <select
                            value={selectedTaId}
                            onChange={(e) => setSelectedTaId(Number(e.target.value))}
                            className="border rounded-lg px-3 py-1.5 text-sm font-semibold outline-none transition-all focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-orange-200 min-w-[200px]"
                        >
                            {TAHUN_AJARAN_CONTOH.map((ta) => (
                                <option key={ta.id} value={ta.id}>{ta.label} {ta.aktif ? '(Aktif)' : ''}</option>
                            ))}
                        </select>
                    </div>
                </div>
                {tahunAjaran.aktif ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap bg-green-50 text-green-700 border border-green-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" /> Aktif
                    </span>
                ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap bg-gray-100 text-gray-500 border border-gray-200">
                        <Lock size={11} /> Nonaktif
                    </span>
                )}
            </div>

            {/* Peringatan kesiapan */}
            <PeringatanBanner daftar={peringatan} onAksi={(href) => router.push(href)} />

            {/* Kartu 2: toolbar */}
            <div className="card-flat bg-white rounded-2xl px-3 sm:px-4 py-3 sm:py-3.5 mb-4 anim-in d3" style={CARD_STYLE}>
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="flex-shrink-0">
                        {bisaUbah ? (
                            <ActionButton variant="primary" onClick={() => setModalForm({ tipe: 'tambahGuru' })}>
                                <Plus size={16} /> <span className="hidden sm:inline">Tambah Guru</span><span className="sm:hidden">Tambah</span>
                            </ActionButton>
                        ) : (
                            <span className="text-xs text-gray-400 italic">Tahun ajaran ini tidak aktif</span>
                        )}
                    </div>

                    <div className="relative w-full sm:w-56 flex-shrink-0">
                        <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                            <Search className="w-3.5 h-3.5" style={{ color: ACCENT }} />
                        </div>
                        <input
                            type="text"
                            placeholder="Cari guru..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full border rounded-lg pl-8 pr-8 py-2 text-xs outline-none transition-all focus:ring-4 focus:ring-orange-100 focus:border-orange-400 bg-white border-gray-200 placeholder:text-gray-400"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                aria-label="Bersihkan pencarian"
                                onClick={() => setSearchQuery('')}
                                className="absolute inset-y-0 right-2.5 flex items-center"
                                style={{ color: ACCENT }}
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Kartu per guru */}
            {loading ? (
                Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="card-flat bg-white rounded-2xl overflow-hidden mb-4" style={CARD_STYLE}>
                        <div className="px-5 py-4" style={{ background: BRAND_GRADIENT }}>
                            <div className="dg-shimmer h-4 rounded w-40 opacity-60" />
                        </div>
                        {Array.from({ length: 3 }).map((__, r) => (
                            <div key={r} className="grid border-b" style={{ gridTemplateColumns: GRID_COLS, borderColor: '#f0f0f0' }}>
                                {Array.from({ length: 6 }).map((___, c) => (
                                    <div key={c} className="px-4 py-4 flex items-center justify-center">
                                        <div className="dg-shimmer h-4 rounded w-full" style={{ maxWidth: '55%' }} />
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                ))
            ) : guruTampil.length === 0 ? (
                <div className="card-flat bg-white rounded-2xl overflow-hidden anim-in d4" style={CARD_STYLE}>
                    <div className="m-5 sm:m-6 py-12 text-center rounded-2xl flex flex-col items-center gap-2" style={{ background: '#fafafa', border: '2px dashed #e5e5e5' }}>
                        <Users size={30} className="text-gray-300" />
                        <p className="text-sm font-bold text-gray-500">
                            {daftarGuru.length === 0 ? 'Belum ada guru Al-Quran yang ditugaskan' : 'Tidak ada guru yang cocok'}
                        </p>
                        {daftarGuru.length === 0 && bisaUbah && (
                            <p className="text-xs text-gray-400">Klik Tambah Guru untuk memulai</p>
                        )}
                        {searchQuery && daftarGuru.length > 0 && <p className="text-xs text-gray-400">Coba kata kunci lain</p>}
                    </div>
                </div>
            ) : (
                guruTampil.map((guru, gi) => {
                    const totalSiswa = guru.kelompok.reduce((total, k) => total + k.siswaIds.length, 0);

                    return (
                        <div
                            key={guru.id}
                            className="card-flat bg-white rounded-2xl overflow-hidden mb-4 anim-in"
                            style={{ ...CARD_STYLE, animationDelay: `${0.14 + gi * 0.05}s` }}
                        >
                            {/* Header kartu guru: kiri = identitas guru + aksi Ganti Guru, kanan = label mapel (statis) */}
                            <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3" style={{ background: BRAND_GRADIENT }}>
                                <div className="flex flex-wrap items-center gap-3">
                                    <div>
                                        <h2 className="text-sm sm:text-base font-bold text-white">{guru.nama}</h2>
                                        <p className="text-xs text-white/85 mt-0.5">{guru.kelompok.length} kelompok, {totalSiswa} siswa</p>
                                    </div>
                                    {bisaUbah && (
                                        <ActionButton
                                            size="sm"
                                            variant="light"
                                            title="Ganti guru pengajar kelompok ini"
                                            onClick={() => setModalForm({ tipe: 'gantiGuru', guruId: guru.id })}
                                        >
                                            <RefreshCw size={13} /> Ganti Guru
                                        </ActionButton>
                                    )}
                                </div>
                                <MapelChips mapel={MAPEL_SEMESTER} kurang={MAPEL_KURANG} />
                            </div>

                            {/* Tabel 3 kelompok */}
                            <div className="overflow-x-auto">
                                <div style={{ width: '100%', minWidth: '760px' }}>
                                    <div className="grid" style={{ gridTemplateColumns: GRID_COLS, background: '#fff5eb', borderBottom: '1px solid #fde0c8' }}>
                                        {['Kelompok', 'Sesi', 'Kelas', 'Fase', 'Siswa', 'Aksi'].map((judul, i) => (
                                            <div
                                                key={judul}
                                                className={`px-4 py-3 text-xs font-bold uppercase tracking-wide whitespace-nowrap flex items-center ${i === 0 ? 'justify-start' : 'justify-center'}`}
                                                style={{ color: ACCENT_DARK }}
                                            >
                                                {judul}
                                            </div>
                                        ))}
                                    </div>

                                    {guru.kelompok.map((kelompok, index) => {
                                        const penuh = kelompok.siswaIds.length >= kelompok.kapasitas;
                                        return (
                                            <div
                                                key={kelompok.id}
                                                className="grid row-in row-hover border-b transition-colors"
                                                style={{ gridTemplateColumns: GRID_COLS, borderColor: '#f0f0f0', background: '#fff', animationDelay: `${index * 0.03}s` }}
                                                onMouseEnter={(e) => (e.currentTarget.style.background = '#fff8f2')}
                                                onMouseLeave={(e) => (e.currentTarget.style.background = '#fff')}
                                            >
                                                <div className="px-4 py-4 flex items-center font-bold text-gray-900">Kelompok {kelompok.nama}</div>
                                                <div className="px-4 py-4 flex items-center justify-center text-gray-600">{kelompok.sesi}</div>
                                                <div className="px-4 py-4 flex items-center justify-center text-gray-600">{kelompok.kelas}</div>
                                                <div className="px-4 py-4 flex items-center justify-center">
                                                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-bold" style={{ background: '#fff5eb', color: ACCENT_DARK, border: '1px solid #fde0c8' }}>
                                                        {fasePerKelas(kelompok.kelas)}
                                                    </span>
                                                </div>
                                                <div className="px-4 py-4 flex flex-wrap items-center justify-center gap-1.5 text-gray-600">
                                                    {kelompok.siswaIds.length} / {kelompok.kapasitas}
                                                    {kelompok.siswaIds.length === 0 && (
                                                        <span
                                                            className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                                                            style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' }}
                                                            title="Kelompok belum punya siswa, guru belum bisa menginput nilai"
                                                        >
                                                            Kosong
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="px-4 py-4 flex items-center justify-center">
                                                    {bisaUbah ? (
                                                        <div className="flex justify-center gap-1.5">
                                                            <ActionButton
                                                                size="sm"
                                                                variant="primary"
                                                                disabled={penuh}
                                                                title={penuh ? 'Kelompok sudah penuh' : 'Tambah siswa ke kelompok'}
                                                                onClick={() => setModalForm({ tipe: 'tambahSiswa', guruId: guru.id, kelompokId: kelompok.id })}
                                                            >
                                                                <Plus size={13} /> Tambah Siswa
                                                            </ActionButton>
                                                            <ActionButton size="sm" variant="success" title="Lihat detail kelompok" onClick={() => handleDetail(kelompok)}>
                                                                Detail
                                                            </ActionButton>
                                                        </div>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap" style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' }} title="Data terkunci karena tahun ajaran tidak aktif">
                                                            <Lock size={11} /> Terkunci
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    );
                })
            )}

            {/* Modal form */}
            {modalForm?.tipe === 'tambahGuru' && (
                <ModalTambahGuru
                    guruTersedia={guruTersedia}
                    tidakAdaRole={DAFTAR_GURU_QURAN.length === 0}
                    onBukaDataGuru={() => router.push('/admin/data_guru')}
                    onClose={() => setModalForm(null)}
                    onSimpan={konfirmasiTambahGuru}
                />
            )}

            {modalForm?.tipe === 'gantiGuru' && guruModal && (
                <ModalGantiGuru
                    guruSaatIni={guruModal}
                    guruTersedia={guruTersedia}
                    onBukaDataGuru={() => router.push('/admin/data_guru')}
                    onClose={() => setModalForm(null)}
                    onSimpan={(penggantiId) => konfirmasiGantiGuru(guruModal, penggantiId)}
                />
            )}

            {modalForm?.tipe === 'tambahSiswa' && guruModal && kelompokModal && (
                <ModalTambahSiswa
                    guru={guruModal}
                    kelompok={kelompokModal}
                    penempatan={penempatan}
                    onClose={() => setModalForm(null)}
                    onSimpan={(siswaIds) => konfirmasiTambahSiswa(guruModal.id, kelompokModal, siswaIds)}
                />
            )}
        </div>
    );
}