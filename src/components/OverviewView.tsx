import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Plus,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type {
  Account,
  Budget,
  BudgetPlan,
  NavSection,
  Transaction,
} from '../types/finance';
import {
  calculateAccountBalance,
  formatCompactIDR,
  formatDateID,
  formatIDR,
  formatMonthLabel,
  formatShortMonthLabel,
  shiftMonthKey,
} from '../utils/format';

interface OverviewViewProps {
  selectedMonth: string;
  onChangeMonth: (month: string) => void;
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  budgetPlans: BudgetPlan[];
  loading: boolean;
  onAddTransaction: (type?: 'pemasukan' | 'pengeluaran' | 'transfer') => void;
  onNavigate: (section: NavSection) => void;
}

export function OverviewView({
  selectedMonth,
  onChangeMonth,
  accounts,
  transactions,
  budgets,
  budgetPlans,
  loading,
  onAddTransaction,
  onNavigate,
}: OverviewViewProps) {
  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.nama])),
    [accounts]
  );

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.aktif),
    [accounts]
  );

  const accountBalances = useMemo(
    () =>
      activeAccounts.map((acc) => ({
        ...acc,
        saldo: calculateAccountBalance(acc, transactions),
      })),
    [activeAccounts, transactions]
  );

  const totalBalance = useMemo(
    () => accountBalances.reduce((sum, a) => sum + a.saldo, 0),
    [accountBalances]
  );

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.tanggal.startsWith(selectedMonth)),
    [transactions, selectedMonth]
  );

  const monthIncome = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.tipe === 'pemasukan')
        .reduce((sum, t) => sum + t.jumlah, 0),
    [monthTransactions]
  );

  const monthExpense = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.tipe === 'pengeluaran')
        .reduce((sum, t) => sum + t.jumlah, 0),
    [monthTransactions]
  );

  const netCashflow = monthIncome - monthExpense;

  // 6-month cashflow series ending on selectedMonth
  const sixMonthSeries = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) =>
      shiftMonthKey(selectedMonth, i - 5)
    );
    return months.map((m) => {
      let pemasukan = 0;
      let pengeluaran = 0;
      for (const tx of transactions) {
        if (!tx.tanggal.startsWith(m)) continue;
        if (tx.tipe === 'pemasukan') pemasukan += tx.jumlah;
        if (tx.tipe === 'pengeluaran') pengeluaran += tx.jumlah;
      }
      return {
        bulan: formatShortMonthLabel(m),
        pemasukan,
        pengeluaran,
      };
    });
  }, [transactions, selectedMonth]);

  // Top expense categories in selectedMonth
  const topExpenseCategories = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of monthTransactions) {
      if (tx.tipe !== 'pengeluaran') continue;
      map.set(tx.kategori, (map.get(tx.kategori) ?? 0) + tx.jumlah);
    }
    return Array.from(map.entries())
      .map(([kategori, total]) => ({
        kategori,
        total,
        pct: monthExpense > 0 ? (total / monthExpense) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [monthTransactions, monthExpense]);

  // Budget status in selectedMonth
  const monthBudgetProgress = useMemo(() => {
    const monthBudgets = budgets.filter((b) => b.bulan === selectedMonth);
    const spentMap = new Map<string, number>();
    for (const tx of monthTransactions) {
      if (tx.tipe !== 'pengeluaran') continue;
      spentMap.set(tx.kategori, (spentMap.get(tx.kategori) ?? 0) + tx.jumlah);
    }
    return monthBudgets
      .map((b) => {
        const spent = spentMap.get(b.kategori) ?? 0;
        const pct = b.batas > 0 ? (spent / b.batas) * 100 : 0;
        return { ...b, spent, pct };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [budgets, selectedMonth, monthTransactions]);

  const activePlansCount = budgetPlans.filter(
    (p) => p.status === 'Berjalan' || p.status === 'Direncanakan'
  ).length;

  const recentTransactions = monthTransactions.slice(0, 6);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((k) => (
            <div
              key={k}
              className="h-24 rounded-xl border border-slate-200 bg-white p-5 animate-pulse"
            />
          ))}
        </div>
        <div className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Workspace Period Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Ringkasan Keuangan
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {formatMonthLabel(selectedMonth)} · {monthTransactions.length}{' '}
            transaksi tercatat · {activeAccounts.length} akun aktif
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, -1))}
              className="p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-l-lg"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums min-w-[120px] text-center">
              {formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthKey(selectedMonth, 1))}
              className="p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-r-lg"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty onboarding banner when user has no accounts yet */}
      {accounts.length === 0 && transactions.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            Spreadsheet kamu siap digunakan
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Mulai dengan menambahkan akun keuangan pertamamu (seperti rekening
            bank, e-wallet, atau dompet tunai), lalu catat pemasukan dan
            pengeluaran.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('akun')}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tambah Akun Pertama
            </button>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Saldo Akun</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatIDR(totalBalance)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Dari {activeAccounts.length} akun aktif
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Pemasukan Bulan Ini</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums">
            {formatIDR(monthIncome)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {monthTransactions.filter((t) => t.tipe === 'pemasukan').length}{' '}
            transaksi masuk
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">
            Pengeluaran Bulan Ini
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-red-700 tabular-nums">
            {formatIDR(monthExpense)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {monthTransactions.filter((t) => t.tipe === 'pengeluaran').length}{' '}
            transaksi keluar
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Arus Kas Bersih</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              netCashflow >= 0 ? 'text-teal-800' : 'text-red-700'
            }`}
          >
            {netCashflow >= 0 ? '+' : ''}
            {formatIDR(netCashflow)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {activePlansCount} rencana anggaran aktif
          </p>
        </div>
      </div>

      {/* Main Chart + Expense Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Arus Kas 6 Bulan Terakhir
              </h2>
              <p className="text-xs text-slate-500">
                Perbandingan pemasukan dan pengeluaran bulanan
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-teal-700" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" />
                Pengeluaran
              </span>
            </div>
          </div>

          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sixMonthSeries}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="bulan"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748b', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={68}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  tickFormatter={(v) => formatCompactIDR(Number(v))}
                />
                <Tooltip
                  formatter={(value) => formatIDR(Number(value))}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="pemasukan"
                  name="Pemasukan"
                  fill="#0f766e"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                />
                <Bar
                  dataKey="pengeluaran"
                  name="Pengeluaran"
                  fill="#e11d48"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Pengeluaran per Kategori
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap"
            >
              Lihat laporan
            </button>
          </div>

          {topExpenseCategories.length === 0 ? (
            <p className="mt-10 text-center text-xs text-slate-500">
              Belum ada pengeluaran pada bulan ini.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {topExpenseCategories.map((cat) => (
                <div key={cat.kategori}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 truncate">
                      {cat.kategori}
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 shrink-0">
                      {formatIDR(cat.total)} · {cat.pct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-rose-600"
                      style={{ width: `${Math.min(100, cat.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Accounts + Budgets */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Saldo Akun</h2>
            <button
              type="button"
              onClick={() => onNavigate('akun')}
              className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap"
            >
              Kelola akun
            </button>
          </div>

          {accountBalances.length === 0 ? (
            <p className="mt-8 text-center text-xs text-slate-500">
              Belum ada akun terdaftar.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {accountBalances.slice(0, 6).map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {acc.nama}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {acc.tipe}
                      {acc.nomorRef ? ` · ${acc.nomorRef}` : ''}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                      acc.saldo < 0 ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {formatIDR(acc.saldo)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Status Budget Bulan Ini
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('budget')}
              className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap"
            >
              Atur budget
            </button>
          </div>

          {monthBudgetProgress.length === 0 ? (
            <div className="mt-8 text-center">
              <p className="text-xs text-slate-500">
                Belum ada batas budget untuk {formatMonthLabel(selectedMonth)}.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('budget')}
                className="mt-3 text-xs font-semibold text-teal-700 hover:underline"
              >
                Tetapkan budget kategori
              </button>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {monthBudgetProgress.slice(0, 5).map((b) => {
                const isOver = b.pct > 100;
                const isWarn = b.pct >= 80 && b.pct <= 100;
                const statusLabel = isOver
                  ? 'Melebihi batas'
                  : isWarn
                  ? 'Mendekati batas'
                  : 'Aman';
                const statusClass = isOver
                  ? 'text-red-700'
                  : isWarn
                  ? 'text-amber-700'
                  : 'text-emerald-700';
                const barClass = isOver
                  ? 'bg-red-600'
                  : isWarn
                  ? 'bg-amber-500'
                  : 'bg-teal-600';

                return (
                  <div key={b.id} className="py-3">
                    <div className="flex items-baseline justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <span className="font-medium text-slate-900">
                          {b.kategori}
                        </span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className={`font-medium ${statusClass}`}>
                          {statusLabel}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-slate-600 shrink-0">
                        {formatIDR(b.spent)} / {formatIDR(b.batas)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${barClass}`}
                        style={{ width: `${Math.min(100, b.pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recent Transactions */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Transaksi Terbaru
          </h2>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onAddTransaction('pengeluaran')}
              className="text-xs font-semibold text-teal-700 hover:underline whitespace-nowrap"
            >
              + Tambah cepat
            </button>
            <button
              type="button"
              onClick={() => onNavigate('transaksi')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              Lihat semua
            </button>
          </div>
        </div>

        {recentTransactions.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">
            Belum ada transaksi pada {formatMonthLabel(selectedMonth)}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-slate-100">
                {recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            tx.tipe === 'pemasukan'
                              ? 'bg-emerald-50 text-emerald-700'
                              : tx.tipe === 'transfer'
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {tx.tipe === 'pemasukan' ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : tx.tipe === 'transfer' ? (
                            <ArrowLeftRight className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">
                            {tx.deskripsi}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {tx.kategori} ·{' '}
                            {accountMap.get(tx.akunId) ?? 'Akun tidak ditemukan'}
                            {tx.tipe === 'transfer' && tx.tujuanAkunId
                              ? ` → ${accountMap.get(tx.tujuanAkunId) ?? '-'}`
                              : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden sm:table-cell px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {formatDateID(tx.tanggal)}
                    </td>
                    <td
                      className={`px-6 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
