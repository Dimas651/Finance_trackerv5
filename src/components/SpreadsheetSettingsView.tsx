import { useState, FormEvent } from 'react';
import {
  ExternalLink,
  RefreshCw,
  FilePlus2,
  Link2,
  Unlink,
} from 'lucide-react';
import type { SpreadsheetMeta, FinanceData } from '../types/finance';
import { SHEET_TABS } from '../lib/sheetsApi';
import { extractSpreadsheetId } from '../utils/format';

interface SpreadsheetSettingsViewProps {
  meta: SpreadsheetMeta;
  data: FinanceData;
  syncing: boolean;
  onRefresh: () => void;
  onCreateNew: (title: string) => Promise<void>;
  onSwitchSpreadsheet: (spreadsheetId: string) => Promise<void>;
  onDisconnect: () => void;
}

export function SpreadsheetSettingsView({
  meta,
  data,
  syncing,
  onRefresh,
  onCreateNew,
  onSwitchSpreadsheet,
  onDisconnect,
}: SpreadsheetSettingsViewProps) {
  const [newTitle, setNewTitle] = useState('KasKu - Finance Tracker');
  const [linkInput, setLinkInput] = useState('');
  const [error, setError] = useState<string | null>(null);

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
      </section>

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
            className="mt-4 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs outline-none focus:border-teal-600"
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
            className="mt-4 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-teal-600"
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
