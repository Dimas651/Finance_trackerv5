import { useState, FormEvent } from 'react';
import {
  ExternalLink,
  RefreshCw,
  FilePlus2,
  Link2,
  Unlink,
  Copy,
  Check,
  Users,
  Smartphone,
} from 'lucide-react';
import type { SpreadsheetMeta, FinanceData } from '../types/finance';
import { SHEET_TABS } from '../lib/sheetsApi';
import { extractSpreadsheetId } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';
import { DailyReminderCard } from './DailyReminderCard';
import type { ReminderSettings } from '../utils/reminder';

interface SpreadsheetSettingsViewProps {
  meta: SpreadsheetMeta;
  data: FinanceData;
  syncing: boolean;
  reminderSettings: ReminderSettings;
  onChangeReminderSettings: (next: ReminderSettings) => void;
  onRefresh: () => void;
  onCreateNew: (title: string) => Promise<void>;
  onSwitchSpreadsheet: (spreadsheetId: string) => Promise<void>;
  onDisconnect: () => void;
}

export function SpreadsheetSettingsView({
  meta,
  data,
  syncing,
  reminderSettings,
  onChangeReminderSettings,
  onRefresh,
  onCreateNew,
  onSwitchSpreadsheet,
  onDisconnect,
}: SpreadsheetSettingsViewProps) {
  const [newTitle, setNewTitle] = useState('KasKu - Finance Tracker');
  const [linkInput, setLinkInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(meta.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Tidak dapat menyalin otomatis. Silakan salin URL dari tombol Buka di Sheets.');
    }
  };

  const tabStats = [
    { name: SHEET_TABS.accounts, count: data.accounts.length, label: 'akun' },
    {
      name: SHEET_TABS.transactions,
      count: data.transactions.length,
      label: 'transaksi',
    },
    { name: SHEET_TABS.budgets, count: data.budgets.length, label: 'budget' },
    {
      name: SHEET_TABS.budgetPlans,
      count: data.budgetPlans.length,
      label: 'rencana',
    },
  ];

  const handleSwitch = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const id = extractSpreadsheetId(linkInput);
    if (!id) {
      setError('Masukkan URL Google Sheets atau ID spreadsheet yang valid.');
      return;
    }
    await onSwitchSpreadsheet(id);
    setLinkInput('');
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!newTitle.trim()) {
      setError('Masukkan judul spreadsheet baru.');
      return;
    }
    await onCreateNew(newTitle.trim());
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Integrasi Google Sheets
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Kelola spreadsheet yang terhubung, sinkronisasi ulang data, atau ganti
          file penyimpanan
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      {/* Active Sheet Info */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium text-teal-800">
              Spreadsheet Terhubung
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900 truncate">
              {meta.title}
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-500 break-all">
              ID: {meta.spreadsheetId}
            </p>
            {meta.lastSyncedAt && (
              <p className="mt-1 text-xs text-slate-500">
                Terakhir disinkronkan:{' '}
                {new Date(meta.lastSyncedAt).toLocaleString('id-ID')}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
              />
              {syncing ? 'Menyinkronkan...' : 'Muat Ulang dari Sheets'}
            </button>
            <a
              href={meta.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Buka di Sheets
            </a>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
          {tabStats.map((t) => {
            const exists = meta.sheetNames.includes(t.name);
            return (
              <div key={t.name}>
                <p className="font-mono text-xs font-medium text-slate-800">
                  {t.name}
                </p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {t.count}{' '}
                  <span className="font-sans text-xs font-normal text-slate-500">
                    {t.label}
                  </span>
                </p>
                <p
                  className={`mt-0.5 text-xs ${
                    exists ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {exists ? 'Tab tersedia' : 'Belum dibuat'}
                </p>
              </div>
            );
          })}
        </div>

        <p className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-600">
          Mode berbagi aman aktif · Gabung Otomatis & Auto-Sinkron (setiap 45
          detik & saat kembali ke tab) melindungi data agar tidak saling
          menimpa saat digunakan oleh 2 akun Google atau lebih.
        </p>
      </section>

      {/* Shared / Couple Usage Guide */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Pakai Berdua dengan Pasangan / Email Lain
              </h2>
              <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600 list-decimal list-inside">
                <li>
                  Buka file di Google Sheets, klik <strong>Bagikan</strong>,
                  lalu tambahkan email pasangan sebagai <strong>Editor</strong>.
                </li>
                <li>
                  Salin link spreadsheet di bawah dan kirim ke pasangan kamu.
                </li>
                <li>
                  Pasangan masuk dengan akun Google-nya, lalu pilih{' '}
                  <strong>Hubungkan Spreadsheet Ada</strong> dan tempel link
                  tersebut.
                </li>
              </ol>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 self-start"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                Link Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Salin Link Sheets
              </>
            )}
          </button>
        </div>
      </section>

      {/* PWA Install Guide */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Pasang Aplikasi di HP (PWA)
              </h2>
              <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-slate-600">
                Tambahkan <strong>KasKu</strong> ke layar utama Android atau
                iPhone agar bisa dibuka layar penuh seperti aplikasi biasa tanpa
                kolom alamat browser. Untuk memasang dalam satu ketukan, buka
                link aplikasi yang sudah dibagikan langsung di{' '}
                <strong>Chrome</strong> (Android) atau <strong>Safari</strong>{' '}
                (iOS), bukan di dalam preview Google AI Studio.
              </p>
            </div>
          </div>
          <div className="shrink-0 self-start">
            <PWAInstallButton
              variant="primary"
              showManualGuideFallback
              label="Pasang KasKu di HP"
            />
          </div>
        </div>
      </section>

      {/* Daily Transaction Reminder */}
      <DailyReminderCard
        settings={reminderSettings}
        onChange={onChangeReminderSettings}
      />

      {/* Switch or Create New */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <form
          onSubmit={handleSwitch}
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center gap-2.5">
            <Link2 className="h-4 w-4 text-slate-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Ganti ke Spreadsheet Lain
            </h3>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Hubungkan file Google Sheets lain menggunakan URL atau Spreadsheet
            ID.
          </p>
          <input
            type="text"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/..."
            className="mt-4 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-base sm:text-xs outline-none focus:border-teal-600"
          />
          <button
            type="submit"
            disabled={syncing}
            className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
          >
            Hubungkan Spreadsheet
          </button>
        </form>

        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center gap-2.5">
            <FilePlus2 className="h-4 w-4 text-teal-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Buat Spreadsheet Baru
            </h3>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Buat buku keuangan baru yang bersih dengan format 4 tab otomatis.
          </p>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="KasKu - Finance Tracker"
            className="mt-4 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base sm:text-sm outline-none focus:border-teal-600"
          />
          <button
            type="submit"
            disabled={syncing}
            className="mt-4 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            Buat & Alihkan
          </button>
        </form>
      </div>

      {/* Disconnect */}
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Putuskan Koneksi Spreadsheet Ini
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            File di Google Drive kamu tidak akan dihapus. Kamu hanya melepas
            tautan dari aplikasi ini.
          </p>
        </div>
        <button
          type="button"
          onClick={onDisconnect}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
        >
          <Unlink className="h-3.5 w-3.5" />
          Putuskan
        </button>
      </div>
    </div>
  );
}
