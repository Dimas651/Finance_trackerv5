import { Fragment, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  FileSpreadsheet,
  Download,
  Printer,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import type {
  Account,
  Budget,
  BudgetPlan,
  Transaction,
} from '../types/finance';
import {
  calculateAccountBalance,
  formatCompactIDR,
  formatDateID,
  formatIDR,
  formatMonthLabel,
  formatShortMonthLabel,
} from '../utils/format';
import {
  downloadFinancialReportXLSX,
  downloadSummaryCSV,
  downloadTransactionsCSV,
  type ReportExportPayload,
} from '../utils/exportReport';

interface ReportsViewProps {
  selectedMonth: string;
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  budgetPlans: BudgetPlan[];
}

export function ReportsView({
  selectedMonth,
  accounts,
  transactions,
  budgets,
  budgetPlans,
}: ReportsViewProps) {
  const [rangeMode, setRangeMode] = useState<'bulan' | 'tahun' | 'custom'>(
    'bulan'
  );
  const [customStart, setCustomStart] = useState(`${selectedMonth}-01`);
  const [customEnd, setCustomEnd] = useState(`${selectedMonth}-31`);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const selectedYear = selectedMonth.slice(0, 4);

  const accountNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of accounts) {
      map.set(acc.id, acc.nama);
    }
    return map;
  }, [accounts]);

  const { periodStart, periodEnd, periodLabel, filteredTx } = useMemo(() => {
    let start = `${selectedMonth}-01`;
    let end = `${selectedMonth}-31`;
    let label = formatMonthLabel(selectedMonth);

    if (rangeMode === 'tahun') {
      start = `${selectedYear}-01-01`;
      end = `${selectedYear}-12-31`;
      label = `Tahun ${selectedYear}`;
    } else if (rangeMode === 'custom') {
      start = customStart || '1970-01-01';
      end = customEnd || '2999-12-31';
      label = `${formatDateID(start)} - ${formatDateID(end)}`;
    }

    const list = transactions.filter(
      (t) => t.tanggal >= start && t.tanggal <= end
    );
    return {
      periodStart: start,
      periodEnd: end,
      periodLabel: label,
      filteredTx: list,
    };
  }, [rangeMode, selectedMonth, selectedYear, customStart, customEnd, transactions]);

  const metrics = useMemo(() => {
    const income = filteredTx
      .filter((t) => t.tipe === 'pemasukan')
      .reduce((s, t) => s + t.jumlah, 0);
    const expense = filteredTx
      .filter((t) => t.tipe === 'pengeluaran')
      .reduce((s, t) => s + t.jumlah, 0);
    const transfer = filteredTx
      .filter((t) => t.tipe === 'transfer')
      .reduce((s, t) => s + t.jumlah, 0);
    const net = income - expense;
    const savingsRate = income > 0 ? (net / income) * 100 : 0;
    return { income, expense, transfer, net, savingsRate };
  }, [filteredTx]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { income: number; expense: number; count: number; items: Transaction[] }
    >();
    for (const t of filteredTx) {
      if (t.tipe === 'transfer') continue;
      const prev = map.get(t.kategori) ?? {
        income: 0,
        expense: 0,
        count: 0,
        items: [],
      };
      if (t.tipe === 'pemasukan') prev.income += t.jumlah;
      if (t.tipe === 'pengeluaran') prev.expense += t.jumlah;
      prev.count += 1;
      prev.items.push(t);
      map.set(t.kategori, prev);
    }
    return Array.from(map.entries())
      .map(([kategori, v]) => ({
        kategori,
        ...v,
        items: v.items.sort((a, b) => {
          const cmp = b.tanggal.localeCompare(a.tanggal);
          return cmp !== 0 ? cmp : b.id.localeCompare(a.id);
        }),
        net: v.income - v.expense,
      }))
      .sort((a, b) => b.expense + b.income - (a.expense + a.income));
  }, [filteredTx]);

  const trendSeries = useMemo(() => {
    const byMonth = new Map<string, { pemasukan: number; pengeluaran: number }>();
    for (const t of filteredTx) {
      if (t.tipe === 'transfer') continue;
      const m = t.tanggal.slice(0, 7);
      const prev = byMonth.get(m) ?? { pemasukan: 0, pengeluaran: 0 };
      if (t.tipe === 'pemasukan') prev.pemasukan += t.jumlah;
      if (t.tipe === 'pengeluaran') prev.pengeluaran += t.jumlah;
      byMonth.set(m, prev);
    }
    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([m, v]) => ({
        bulan: formatShortMonthLabel(m),
        pemasukan: v.pemasukan,
        pengeluaran: v.pengeluaran,
        bersih: v.pemasukan - v.pengeluaran,
      }));
  }, [filteredTx]);

  const accountSummary = useMemo(
    () =>
      accounts.map((acc) => {
        const masuk = filteredTx
          .filter(
            (t) =>
              (t.tipe === 'pemasukan' && t.akunId === acc.id) ||
              (t.tipe === 'transfer' && t.tujuanAkunId === acc.id)
          )
          .reduce((s, t) => s + t.jumlah, 0);
        const keluar = filteredTx
          .filter(
            (t) =>
              (t.tipe === 'pengeluaran' && t.akunId === acc.id) ||
              (t.tipe === 'transfer' && t.akunId === acc.id)
          )
          .reduce((s, t) => s + t.jumlah, 0);
        return {
          account: acc,
          masuk,
          keluar,
          saldoAkhir: calculateAccountBalance(acc, transactions),
        };
      }),
    [accounts, filteredTx, transactions]
  );

  const exportPayload: ReportExportPayload = {
    periodLabel,
    periodStart,
    periodEnd,
    transactions: filteredTx,
    allTransactions: transactions,
    accounts,
    budgets,
    budgetPlans,
  };

  return (
    <div className="space-y-6 print-full">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between no-print">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Laporan Keuangan Realtime
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Dihitung langsung dari Google Sheets · {periodLabel}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadFinancialReportXLSX(exportPayload)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Unduh Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => downloadSummaryCSV(exportPayload)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            CSV Kategori
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTransactionsCSV(
                filteredTx,
                accounts,
                `transaksi-${periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            CSV Transaksi
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak / PDF
          </button>
        </div>
      </div>

      {/* Print-only header */}
      <div className="hidden print-only border-b border-slate-300 pb-4">
        <h1 className="text-xl font-bold text-slate-900">
          Laporan Keuangan KasKu
        </h1>
        <p className="text-sm text-slate-600">
          Periode: {periodLabel} · Dicetak pada{' '}
          {new Date().toLocaleString('id-ID')}
        </p>
      </div>

      {/* Period selector */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 no-print">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'bulan', label: formatMonthLabel(selectedMonth) },
              { id: 'tahun', label: `Tahun ${selectedYear}` },
              { id: 'custom', label: 'Rentang Kustom' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRangeMode(opt.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                rangeMode === opt.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {rangeMode === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
            />
            <span className="text-slate-400">s/d</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
            />
          </div>
        )}

        <span className="ml-auto text-xs text-slate-500 tabular-nums">
          {filteredTx.length} transaksi dalam periode
        </span>
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Pemasukan</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
            {formatIDR(metrics.income)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Pengeluaran</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-red-700 tabular-nums">
            {formatIDR(metrics.expense)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Arus Kas Bersih</p>
          <p
            className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
              metrics.net >= 0 ? 'text-teal-800' : 'text-red-700'
            }`}
          >
            {metrics.net >= 0 ? '+' : ''}
            {formatIDR(metrics.net)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Rasio Tabungan</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {metrics.income > 0 ? `${metrics.savingsRate.toFixed(1)}%` : '-'}
          </p>
        </div>
      </div>

      {/* Trend Chart */}
      {trendSeries.length > 1 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-900">
            Tren Pemasukan vs Pengeluaran
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={trendSeries}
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
                  formatter={(v) => formatIDR(Number(v))}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="pemasukan"
                  name="Pemasukan"
                  stroke="#0f766e"
                  fill="#0f766e"
                  fillOpacity={0.12}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="pengeluaran"
                  name="Pengeluaran"
                  stroke="#e11d48"
                  fill="#e11d48"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Breakdown by Category */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Rincian per Kategori
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 no-print">
            Ketuk kategori untuk melihat daftar transaksi di dalamnya
          </p>
        </div>
        {categoryBreakdown.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">
            Belum ada transaksi pemasukan atau pengeluaran pada periode ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-6 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Jumlah Transaksi</th>
                  <th className="px-4 py-3 text-right">Pemasukan</th>
                  <th className="px-4 py-3 text-right">Pengeluaran</th>
                  <th className="px-6 py-3 text-right">Arus Kas Bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categoryBreakdown.map((row) => {
                  const isExpanded = expandedCategory === row.kategori;
                  const toggleRow = () =>
                    setExpandedCategory((prev) =>
                      prev === row.kategori ? null : row.kategori
                    );
                  return (
                    <Fragment key={row.kategori}>
                      <tr
                        onClick={toggleRow}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleRow();
                          }
                        }}
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        className={`cursor-pointer transition-colors ${
                          isExpanded
                            ? 'bg-teal-50/60'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="px-6 py-3 font-medium text-slate-900">
                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 shrink-0 text-teal-700 no-print" />
                            ) : (
                              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 no-print" />
                            )}
                            <span>{row.kategori}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {row.count}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-emerald-700 tabular-nums">
                          {row.income > 0 ? formatIDR(row.income) : '-'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-red-700 tabular-nums">
                          {row.expense > 0 ? formatIDR(row.expense) : '-'}
                        </td>
                        <td
                          className={`px-6 py-3 text-right font-mono text-xs font-semibold tabular-nums ${
                            row.net >= 0 ? 'text-teal-800' : 'text-red-700'
                          }`}
                        >
                          {row.net >= 0 ? '+' : ''}
                          {formatIDR(row.net)}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={5} className="px-4 py-3 sm:px-8 sm:py-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
                              <p className="text-xs font-semibold text-slate-700">
                                Daftar Transaksi: {row.kategori} ({row.count})
                              </p>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  downloadTransactionsCSV(
                                    row.items,
                                    accounts,
                                    `transaksi-${row.kategori
                                      .toLowerCase()
                                      .replace(/[^a-z0-9]+/g, '-')}-${periodLabel
                                      .toLowerCase()
                                      .replace(/[^a-z0-9]+/g, '-')}`
                                  );
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap no-print"
                              >
                                <Download className="h-3 w-3" />
                                CSV Kategori Ini
                              </button>
                            </div>
                            <ul className="divide-y divide-slate-200/80 rounded-lg border border-slate-200 bg-white">
                              {row.items.map((tx) => {
                                const accName =
                                  accountNameMap.get(tx.akunId) ?? 'Akun';
                                const isIncome = tx.tipe === 'pemasukan';
                                return (
                                  <li
                                    key={tx.id}
                                    className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                                  >
                                    <div className="min-w-0">
                                      <p className="text-xs font-medium text-slate-900">
                                        {tx.deskripsi}
                                      </p>
                                      <p className="mt-0.5 text-xs text-slate-500">
                                        {formatDateID(tx.tanggal)} · {accName}
                                        {tx.catatan ? ` · ${tx.catatan}` : ''}
                                      </p>
                                    </div>
                                    <span
                                      className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                                        isIncome
                                          ? 'text-emerald-700'
                                          : 'text-red-700'
                                      }`}
                                    >
                                      {isIncome ? '+' : '-'}
                                      {formatIDR(tx.jumlah)}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Account Mutation Summary */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Ringkasan Mutasi & Saldo Akun
          </h2>
        </div>
        {accountSummary.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">
            Belum ada akun terdaftar.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-6 py-3">Akun</th>
                  <th className="px-4 py-3">Tipe</th>
                  <th className="px-4 py-3 text-right">Dana Masuk</th>
                  <th className="px-4 py-3 text-right">Dana Keluar</th>
                  <th className="px-6 py-3 text-right">Saldo Terkini</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accountSummary.map(({ account, masuk, keluar, saldoAkhir }) => (
                  <tr key={account.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3 font-medium text-slate-900">
                      {account.nama}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {account.tipe}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-emerald-700 tabular-nums">
                      {masuk > 0 ? formatIDR(masuk) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-red-700 tabular-nums">
                      {keluar > 0 ? formatIDR(keluar) : '-'}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {formatIDR(saldoAkhir)}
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
