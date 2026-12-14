/**
 * Nama File: left_panel.tsx
 * Fungsi: Panel kiri login — foto + gradasi hangat, animasi masuk berurutan.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 14 Desember 2026
 */
"use client";

export default function LeftPanel() {
    return (
        <div className="relative hidden overflow-hidden lg:block">
            {/* Foto — fade-in dulu supaya tidak "pop" mendadak */}
            <img
                src="/images/bg-sekolah.jpg"
                alt="SDIT Ulil Albab Batam"
                className="absolute inset-0 h-full w-full object-cover anim-fade-in"
            />

            {/* Gradasi hangat */}
            <div className="absolute inset-0 bg-gradient-to-t from-orange-950/85 via-orange-900/40 to-transparent" />

            {/* Konten: muncul berurutan setelah foto */}
            <div className="relative z-10 flex h-full flex-col justify-end p-10 xl:p-14">
                <div className="mb-5 h-1 w-10 rounded-full bg-orange-400 anim-fade-up" style={{ animationDelay: "0.3s" }} />

                <h2 className="max-w-md text-4xl font-bold leading-tight text-white anim-fade-up" style={{ animationDelay: "0.4s" }}>
                    Sistem Informasi<br />
                    <span className="text-orange-300">Rapor Digital</span>
                </h2>

                <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75 anim-fade-up" style={{ animationDelay: "0.5s" }}>
                    Platform terintegrasi untuk pengelolaan nilai, rapor, dan
                    administrasi akademik SDIT Ulil Albab Batam.
                </p>
            </div>
        </div>
    );
}