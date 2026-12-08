/*
 * Nama File: Footer.tsx
 * Fungsi: Footer dengan copyright dan credit developer.
 * Pembuat: Raid Aqil Athallah - NIM: 3312401022
 * Tanggal: 5 Desember 2026
 */

const Footer = () => {
    const tahun = new Date().getFullYear();

    return (
        <footer className="border-t-2 border-orange-500 bg-white text-gray-500">
            <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 sm:flex-row sm:px-6">
                {/* Kiri: copyright */}
                <p className="text-xs text-center sm:text-left">
                    © {tahun}{" "}
                    <span className="font-semibold text-gray-700">
                        e-Rapor{" "}
                        <span className="text-orange-600">SDIT Ulil Albab Batam</span>
                    </span>
                    . All Rights Reserved.
                </p>

                {/* Kanan: credit */}
                <p className="text-xs text-center sm:text-right">
                    Developed by{" "}
                    <span className="font-medium text-gray-700">
                        Tim{" "}
                        <span className="text-orange-600">E-Rapor</span>
                    </span>
                </p>
            </div>
        </footer>
    );
};

export default Footer;