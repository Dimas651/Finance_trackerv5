import { useMemo, useState, FormEvent } from 'react';
import {
  Plus,
  Copy,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ModalShell } from './ModalShell';
import {
  EXPENSE_CATEGORIES,
  type Budget,
  type Transaction,
} from '../types/finance';
import {
  formatIDR,
  formatMonthLabel,
  generateId,
  shiftMonthKey,
} from '../utils/format';

interface BudgetsViewProps {
  selectedMonth: string;
  onChangeMonth: (month: string) => void;
  budgets: Budget[];
  transactions: Transaction[];
  onSaveBudget: (budget: Budget, isEdit: boolean) => void;
  onDeleteBudget: (budget: Budget) => void;
  onCopyFromPreviousMonth: (fromMonth: string, toMonth: string) => void;
}

export function BudgetsView({
  selectedMonth,
  onChangeMonth,
  budgets,
  transactions,
  onSaveBudget,
  onDeleteBudget,
  onCopyFromPreviousMonth,
}: BudgetsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [kategori, setKategori] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [useCustomCat, setUseCustomCat] = useState(false);
  const [batas, setBatas] = useState('');
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState<string | null>(null);

  const prevMonth = shiftMonthKey(selectedMonth, -1);
  const prevMonthCount = budgets.filter((b) => b.bulan === prevMonth).length;

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.tipe !== 'pengeluaran') continue;
      if (!tx.tanggal.startsWith(selectedMonth)) continue;
      map.set(tx.kategori, (map.get(tx.kategori) ?? 0) + tx.jumlah);
    }
    return map;
  }, [transactions, selectedMonth]);

  const monthBudgets = useMemo(
    () =>
      budgets
        .filter((b) => b.bulan === selectedMonth)
        .map((b) => {
          const spent = spentByCategory.get(b.kategori) ?? 0;
          const remaining = b.batas - spent;
          const pct = b.batas > 0 ? (spent / b.batas) * 100 : 0;
          return { ...b, spent, remaining, pct };
        })
        .sort((a, b) => b.pct - a.pct),
    [budgets, selectedMonth, spentByCategory]
  );

  const totalLimit = monthBudgets.reduce((s, b) => s + b.batas, 0);
  const totalSpentBudgeted = monthBudgets.reduce((s, b) => s + b.spent, 0);
  const totalRemaining = totalLimit - totalSpentBudgeted;

  const allCategories = useMemo(() => {
    const extra = transactions
      .filter((t) => t.tipe === 'pengeluaran')
      .map((t) => t.kategori);
    return Array.from(new Set([...EXPENSE_CATEGORIES, ...extra]));
  }, [transactions]);

  const openNew = () => {
    setEditing(null);
    const used = new Set(monthBudgets.map((b) => b.kategori));
    const firstUnused = allCategories.find((c) => !used.has(c)) ?? allCategories[0];
    setKategori(firstUnused);
    setUseCustomCat(false);
    setCustomCategory('');
    setBatas('');
    setCatatan('');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (b: Budget) => {
    setEditing(b);
    if (allCategories.includes(b.kategori)) {
      setUseCustomCat(false);
      setKategori(b.kategori);
      setCustomCategory('');
    } else {
      setUseCustomCat(true);
      setCustomCategory(b.kategori);
    }
    setBatas(String(b.batas));
    setCatatan(b.catatan);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const finalCat = useCustomCat ? customCategory.trim() : kategori.trim();
    if (!finalCat) {
      setError('Pilih atau masukkan nama kategori.');
      return;
    }
    const numLimit = Number(batas);
    if (!Number.isFinite(numLimit) || numLimit <= 0) {
      setError('Batas budget harus lebih dari Rp0.');
      return;
    }

    const duplicate = budgets.find(
      (b) =>
        b.bulan === selectedMonth &&
        b.kategori.toLowerCase() === finalCat.toLowerCase() &&
        b.id !== editing?.id
    );
    if (duplicate) {
      setError(
        `Budget untuk kategori "${finalCat}" pada bulan ini sudah ada. Silakan ubah budget tersebut.`
      );
      return;
    }

    onSaveBudget(
      {
        id: editing?.id ?? generateId('bdg'),
        kategori: finalCat,
        bulan: selectedMonth,
        batas: Math.round(numLimit),
        catatan: catatan.trim(),
      },
      Boolean(editing)
    );
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Pengatur Budget
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Atur batas pengeluaran bulanan per kategori dan pantau realisasinya
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, -1))}
              className="p-2 text-slate-600 hover:bg-slate-50 rounded-l-lg"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums min-w-[116px] text-center">
              {formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, 1))}
              className="p-2 text-slate-600 hover:bg-slate-50 rounded-r-lg"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {prevMonthCount > 0 && (
            <button
              type="button"
              onClick={() => onCopyFromPreviousMonth(prevMonth, selectedMonth)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5" />
              Salin dari {formatMonthLabel(prevMonth).split(' ')[0]}
            </button>
          )}

          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Budget
          </button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">
            Total Budget Dialokasikan
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatIDR(totalLimit)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Sudah Terpakai</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-rose-700 tabular-nums">
            {formatIDR(totalSpentBudgeted)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Sisa Budget</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              totalRemaining < 0 ? 'text-red-700' : 'text-teal-800'
            }`}
          >
            {totalRemaining < 0 ? '-' : ''}
            {formatIDR(Math.abs(totalRemaining))}
          </p>
        </div>
      </div>

      {monthBudgets.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-800">
            Belum ada budget untuk {formatMonthLabel(selectedMonth)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tambahkan batas anggaran per kategori agar pengeluaran tetap
            terkendali.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Atur Budget Pertama
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {monthBudgets.map((b) => {
            const isOver = b.pct > 100;
            const isWarn = b.pct >= 80 && b.pct <= 100;
            const statusText = isOver
              ? 'Melebihi batas'
              : isWarn
              ? 'Mendekati batas'
              : 'Aman';
            const statusColor = isOver
              ? 'text-red-700'
              : isWarn
              ? 'text-amber-700'
              : 'text-emerald-700';
            const barColor = isOver
              ? 'bg-red-600'
              : isWarn
              ? 'bg-amber-500'
              : 'bg-teal-600';

            return (
              <div key={b.id} className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <h2 className="text-sm font-semibold text-slate-900">
                        {b.kategori}
                      </h2>
                      <span className="text-slate-300">·</span>
                      <span className={`text-xs font-medium ${statusColor}`}>
                        {statusText} ({b.pct.toFixed(0)}%)
                      </span>
                    </div>
                    {b.catatan && (
                      <p className="mt-0.5 text-xs text-slate-500">{b.catatan}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-sm font-semibold text-slate-900">
                        {formatIDR(b.spent)}{' '}
                        <span className="font-normal text-slate-400">
                          / {formatIDR(b.batas)}
                        </span>
                      </p>
                      <p
                        className={`text-xs ${
                          b.remaining < 0 ? 'text-red-700' : 'text-slate-500'
                        }`}
                      >
                        {b.remaining < 0
                          ? `Lebih ${formatIDR(Math.abs(b.remaining))}`
                          : `Sisa ${formatIDR(b.remaining)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(b)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                        aria-label="Ubah budget"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBudget(b)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        aria-label="Hapus budget"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${Math.min(100, b.pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalShell
        open={modalOpen}
        title={editing ? 'Ubah Budget' : 'Tambah Budget Bulanan'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
        footer={
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              form="budget-form"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              {editing ? 'Simpan Perubahan' : 'Simpan Budget'}
            </button>
          </div>
        }
      >
        <form id="budget-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          <p className="text-xs text-slate-500">
            Periode:{' '}
            <strong className="text-slate-800">
              {formatMonthLabel(selectedMonth)}
            </strong>
          </p>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">
                Kategori Pengeluaran
              </label>
              <button
                type="button"
                onClick={() => setUseCustomCat((v) => !v)}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                {useCustomCat ? 'Pilih daftar' : 'Kategori baru'}
              </button>
            </div>
            {useCustomCat ? (
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="Nama kategori custom"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm outline-none focus:border-teal-600"
              />
            ) : (
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm outline-none focus:border-teal-600"
              >
                {allCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Batas Budget (Rp)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={batas}
              onChange={(e) => setBatas(e.target.value)}
              placeholder="1500000"
              required
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-base sm:text-sm tabular-nums outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Catatan (opsional)
            </label>
            <input
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Maksimal makan di luar 2x/minggu"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm outline-none focus:border-teal-600"
            />
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
