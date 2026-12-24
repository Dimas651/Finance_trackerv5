import { useState, FormEvent } from 'react';
import { FilePlus2, Link2, LogOut } from 'lucide-react';
import { extractSpreadsheetId } from '../utils/format';

interface SpreadsheetSetupViewProps {
  userEmail: string | null;
  userName: string | null;
  busy: boolean;
  error: string | null;
  onCreateNew: (title: string) => Promise<void>;
  onConnectExisting: (spreadsheetId: string) => Promise<void>;
  onLogout: () => void;
}

export function SpreadsheetSetupView({
  userEmail,
  userName,
  busy,
  error,
  onCreateNew,
  onConnectExisting,
  onLogout,
}: SpreadsheetSetupViewProps) {
  const [newTitle, setNewTitle] = useState('KasKu - Finance Tracker');
  const [sheetInput, setSheetInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const trimmed = newTitle.trim();
    if (!trimmed) {
      setLocalError('Nama spreadsheet tidak boleh kosong.');
      return;
    }
    await onCreateNew(trimmed);
  };

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const id = extractSpreadsheetId(sheetInput);
    if (!id) {
      setLocalError(
        'Masukkan URL Google Sheets atau Spreadsheet ID yang valid.'
      );
      return;
    }
    await onConnectExisting(id);
  };

  const shownError = localError || error;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            KasKu
          </span>
          <div className="flex items-center gap-4 text-sm text-slate-600">
            <span className="hidden sm:inline truncate max-w-[220px]">
              {userEmail || userName}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-14">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-teal-800">
            Langkah Awal · Koneksi Google Sheets
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Pilih Google Spreadsheet untuk menyimpan data keuanganmu
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            Buat spreadsheet baru yang otomatis dilengkapi tab Akun, Transaksi,
            Budget, dan RencanaAnggaran — atau hubungkan spreadsheet yang sudah
            ada.
          </p>
        </div>

        {shownError && (
          <div className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {shownError}
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <form
            onSubmit={handleCreate}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <FilePlus2 className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Buat Spreadsheet Baru
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Direkomendasikan untuk pengguna baru. Empat tab terstruktur akan
                dibuat langsung di akun Google kamu.
              </p>

              <label className="mt-5 block text-xs font-medium text-slate-700">
                Judul Spreadsheet
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="KasKu - Finance Tracker"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-6 w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
            >
              {busy ? 'Membuat Spreadsheet...' : 'Buat & Mulai Pakai'}
            </button>
          </form>

          <form
            onSubmit={handleConnect}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <Link2 className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Hubungkan Spreadsheet Ada
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Tempel URL lengkap atau Spreadsheet ID dari Google Sheets yang
                sudah pernah kamu gunakan.
              </p>

              <label className="mt-5 block text-xs font-medium text-slate-700">
                URL atau Spreadsheet ID
              </label>
              <input
                type="text"
                value={sheetInput}
                onChange={(e) => setSheetInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-6 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              {busy ? 'Menghubungkan...' : 'Hubungkan Spreadsheet'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
