import { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  Download,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { Account, Transaction } from '../types/finance';
import {
  formatDateID,
  formatIDR,
  formatMonthLabel,
  shiftMonthKey,
} from '../utils/format';
import { downloadTransactionsCSV } from '../utils/exportReport';

interface TransactionsViewProps {
  selectedMonth: string;
  onChangeMonth: (month: string) => void;
  accounts: Account[];
  transactions: Transaction[];
  onAdd: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

export function TransactionsView({
  selectedMonth,
  onChangeMonth,
  accounts,
  transactions,
  onAdd,
  onEdit,
  onDelete,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<
    'semua' | 'pemasukan' | 'pengeluaran' | 'transfer'
  >('semua');
  const [accountFilter, setAccountFilter] = useState('semua');
  const [categoryFilter, setCategoryFilter] = useState('semua');
  const [scope, setScope] = useState<'bulan' | 'semua'>('bulan');

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.nama])),
    [accounts]
  );

  const categories = useMemo(
    () => Array.from(new Set(transactions.map((t) => t.kategori))).sort(),
    [transactions]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (scope === 'bulan' && !tx.tanggal.startsWith(selectedMonth)) return false;
      if (typeFilter !== 'semua' && tx.tipe !== typeFilter) return false;
      if (
        accountFilter !== 'semua' &&
        tx.akunId !== accountFilter &&
        tx.tujuanAkunId !== accountFilter
      )
        return false;
      if (categoryFilter !== 'semua' && tx.kategori !== categoryFilter)
        return false;
      if (q) {
        const hay = `${tx.deskripsi} ${tx.kategori} ${tx.catatan} ${
          accountMap.get(tx.akunId) ?? ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    transactions,
    scope,
    selectedMonth,
    typeFilter,
    accountFilter,
    categoryFilter,
    search,
    accountMap,
  ]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) {
      if (t.tipe === 'pemasukan') income += t.jumlah;
      if (t.tipe === 'pengeluaran') expense += t.jumlah;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Transaksi
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Catat dan filter seluruh pemasukan, pengeluaran, serta transfer antar
            akun
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadTransactionsCSV(
                filtered,
                accounts,
                `transaksi-kasku-${scope === 'bulan' ? selectedMonth : 'semua'}`
              )
            }
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Catat Transaksi
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'bulan', label: 'Bulanan' },
                  { id: 'semua', label: 'Semua Waktu' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    scope === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {scope === 'bulan' && (
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, -1))}
                  className="p-1.5 text-slate-600 hover:bg-slate-50 rounded-l-lg"
                  aria-label="Bulan sebelumnya"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2.5 text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums min-w-[112px] text-center">
                  {formatMonthLabel(selectedMonth)}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, 1))}
                  className="p-1.5 text-slate-600 hover:bg-slate-50 rounded-r-lg"
                  aria-label="Bulan berikutnya"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'semua', label: 'Semua' },
                  { id: 'pemasukan', label: 'Masuk' },
                  { id: 'pengeluaran', label: 'Keluar' },
                  { id: 'transfer', label: 'Transfer' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    typeFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari deskripsi, kategori, catatan..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-xs">
          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-teal-600"
          >
            <option value="semua">Semua Akun</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nama}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-teal-600"
          >
            <option value="semua">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="ml-auto flex flex-wrap items-center gap-4 text-xs text-slate-600 font-mono tabular-nums">
            <span>{filtered.length} baris</span>
            <span className="text-emerald-700">
              Masuk: {formatIDR(totals.income)}
            </span>
            <span className="text-red-700">
              Keluar: {formatIDR(totals.expense)}
            </span>
            <span className="font-semibold text-slate-900">
              Bersih: {formatIDR(totals.net)}
            </span>
          </div>
        </div>
      </div>

      {/* Data grid */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-800">
              Tidak ada transaksi yang cocok
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Coba ubah filter periode/pencarian atau tambahkan transaksi baru.
            </p>
            <button
              type="button"
              onClick={onAdd}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Catat Transaksi
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-4 py-3 whitespace-nowrap">Tanggal</th>
                  <th className="px-4 py-3">Deskripsi</th>
                  <th className="px-4 py-3 whitespace-nowrap">Kategori</th>
                  <th className="px-4 py-3 whitespace-nowrap">Akun</th>
                  <th className="px-4 py-3 whitespace-nowrap">Tipe</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    Jumlah
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateID(tx.tanggal)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {tx.deskripsi}
                      </p>
                      {tx.catatan && (
                        <p className="text-xs text-slate-500 truncate max-w-xs">
                          {tx.catatan}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {tx.kategori}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {accountMap.get(tx.akunId) ?? '-'}
                      {tx.tipe === 'transfer' && tx.tujuanAkunId
                        ? ` → ${accountMap.get(tx.tujuanAkunId) ?? '-'}`
                        : ''}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <span
                        className={
                          tx.tipe === 'pemasukan'
                            ? 'font-medium text-emerald-700'
                            : tx.tipe === 'transfer'
                            ? 'font-medium text-slate-600'
                            : 'font-medium text-red-700'
                        }
                      >
                        {tx.tipe === 'pemasukan'
                          ? 'Pemasukan'
                          : tx.tipe === 'transfer'
                          ? 'Transfer'
                          : 'Pengeluaran'}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                        tx.tipe === 'pemasukan'
                          ? 'text-emerald-700'
                          : tx.tipe === 'transfer'
                          ? 'text-slate-700'
                          : 'text-red-700'
                      }`}
                    >
                      {tx.tipe === 'pemasukan'
                        ? '+'
                        : tx.tipe === 'pengeluaran'
                        ? '-'
                        : ''}
                      {formatIDR(tx.jumlah)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          aria-label="Ubah transaksi"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tx)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          aria-label="Hapus transaksi"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
