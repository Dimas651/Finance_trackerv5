import {
  FileSpreadsheet,
  Wallet,
  PieChart,
  Download,
  Target,
  ArrowLeftRight,
} from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';

interface SignedOutLandingProps {
  onSignIn: () => void;
  onRedirectSignIn?: () => void;
  onSwitchAccount?: () => void;
  isSigningIn: boolean;
  notice?: string | null;
  rememberedEmail?: string | null;
  showRedirectOption?: boolean;
}

const FEATURES = [
  {
    icon: ArrowLeftRight,
    title: 'Pemasukan, Pengeluaran & Transfer',
    desc: 'Catat arus kas harian per kategori dan pantau mutasi antar rekening dengan cepat.',
  },
  {
    icon: Wallet,
    title: 'Custom Akun Fleksibel',
    desc: 'Buat akun Bank, E-Wallet, Tunai, Kartu Kredit, atau Investasi dengan saldo otomatis.',
  },
  {
    icon: PieChart,
    title: 'Pengatur Budget Bulanan',
    desc: 'Tetapkan batas pengeluaran per kategori dan pantau sisa anggaran secara langsung.',
  },
  {
    icon: Target,
    title: 'Rencana Anggaran',
    desc: 'Susun target tabungan, dana darurat, atau alokasi proyek beserta tenggat waktu.',
  },
  {
    icon: Download,
    title: 'Laporan Realtime & Unduh',
    desc: 'Ekspor laporan keuangan multi-sheet ke Excel (.xlsx), CSV, atau cetak PDF.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Tersinkron ke Google Sheets',
    desc: 'Seluruh data tersimpan langsung di Google Spreadsheet milikmu dengan aman.',
  },
];

export function SignedOutLanding({
  onSignIn,
  onRedirectSignIn,
  onSwitchAccount,
  isSigningIn,
  notice,
  rememberedEmail,
  showRedirectOption = false,
}: SignedOutLandingProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            KasKu
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#fitur" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Fitur
            </a>
            <a href="#integrasi" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Google Sheets
            </a>
            <a href="#laporan" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Laporan
            </a>
          </nav>
          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {isSigningIn ? 'Menghubungkan...' : 'Hubungkan Google'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium tracking-wide text-teal-800">
              Finance Tracker · Integrasi Google Sheets
            </p>
            <h1
              className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl lg:leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              Kelola keuangan pribadi langsung di Google Sheets kamu.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              Masuk dengan akun Google untuk menghubungkan atau membuat
              spreadsheet keuangan baru. Semua catatan pemasukan, pengeluaran,
              akun custom, budget bulanan, dan rencana anggaran tersimpan
              langsung di file milikmu sendiri.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isSigningIn}
                label={
                  isSigningIn
                    ? 'Menghubungkan...'
                    : rememberedEmail
                    ? 'Lanjutkan dengan Google'
                    : 'Masuk dengan Google'
                }
              />
              <PWAInstallButton variant="outline" showManualGuideFallback />
            </div>

            {rememberedEmail && !notice && (
              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                <span>
                  Terakhir masuk sebagai{' '}
                  <strong className="font-medium text-slate-900">
                    {rememberedEmail}
                  </strong>
                  . Ketuk tombol di atas untuk menyambungkan ulang akses Google
                  Sheets.
                </span>
                {onSwitchAccount && (
                  <button
                    type="button"
                    onClick={onSwitchAccount}
                    disabled={isSigningIn}
                    className="font-semibold text-teal-700 hover:underline disabled:opacity-50 whitespace-nowrap"
                  >
                    Ganti akun
                  </button>
                )}
              </div>
            )}

            {notice && (
              <p className="mt-4 max-w-lg text-sm font-medium text-red-700">
                {notice}
              </p>
            )}

            {showRedirectOption && onRedirectSignIn && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={onRedirectSignIn}
                  disabled={isSigningIn}
                  className="text-xs font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-800 disabled:opacity-50"
                >
                  Login tanpa pop-up (Mode Redirect untuk Aplikasi HP)
                </button>
              </div>
            )}

            <p className="mt-5 text-xs text-slate-500">
              Akses digunakan hanya untuk membuat, membaca, dan memperbarui
              spreadsheet keuangan dengan izin dari kamu.
            </p>
          </div>

          <div
            id="integrasi"
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-7"
          >
            <h2 className="text-base font-semibold text-slate-900">
              Struktur Spreadsheet Otomatis
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              KasKu menyiapkan 4 tab rapi di dalam Google Sheets yang kamu
              hubungkan:
            </p>
            <div className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
              {[
                { name: 'Akun', cols: 'Nama, tipe, saldo awal, status aktif' },
                {
                  name: 'Transaksi',
                  cols: 'Tanggal, tipe, kategori, akun, nominal',
                },
                { name: 'Budget', cols: 'Bulan, kategori, batas anggaran' },
                {
                  name: 'RencanaAnggaran',
                  cols: 'Periode, target, realisasi, tenggat',
                },
              ].map((tab) => (
                <div
                  key={tab.name}
                  className="flex items-baseline justify-between gap-4 py-3.5"
                >
                  <span className="font-mono text-sm font-medium text-teal-800 whitespace-nowrap">
                    {tab.name}
                  </span>
                  <span className="text-right text-xs text-slate-500">
                    {tab.cols}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <section
          id="fitur"
          className="mt-20 border-t border-slate-200 pt-14"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Semua alat pencatatan dalam satu tempat
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Tidak ada data contoh palsu — seluruh angka berasal dari
                spreadsheet kamu sendiri.
              </p>
            </div>
          </div>

          <div
            id="laporan"
            className="mt-10 grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3"
          >
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="space-y-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-teal-700">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 text-xs text-slate-500">
          <span>KasKu · Pencatat Keuangan Terintegrasi Google Sheets</span>
          <span>Data tersimpan di Google Drive milikmu</span>
        </div>
      </footer>
    </div>
  );
}
