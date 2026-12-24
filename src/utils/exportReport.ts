import * as XLSX from 'xlsx';
import type {
  Account,
  Budget,
  BudgetPlan,
  Transaction,
} from '../types/finance';
import {
  calculateAccountBalance,
  escapeCsvCell,
  formatMonthLabel,
} from './format';

export interface ReportExportPayload {
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  transactions: Transaction[];
  allTransactions: Transaction[];
  accounts: Account[];
  budgets: Budget[];
  budgetPlans: BudgetPlan[];
}

const triggerDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const downloadTransactionsCSV = (
  transactions: Transaction[],
  accounts: Account[],
  filenamePrefix: string
) => {
  const accountMap = new Map(accounts.map((a) => [a.id, a.nama]));
  const headers = [
    'Tanggal',
    'Tipe',
    'Kategori',
    'Akun',
    'Akun Tujuan',
    'Deskripsi',
    'Jumlah (IDR)',
    'Catatan',
  ];
  const rows = transactions.map((tx) => [
    escapeCsvCell(tx.tanggal),
    escapeCsvCell(tx.tipe),
    escapeCsvCell(tx.kategori),
    escapeCsvCell(accountMap.get(tx.akunId) ?? tx.akunId),
    escapeCsvCell(tx.tujuanAkunId ? accountMap.get(tx.tujuanAkunId) ?? tx.tujuanAkunId : ''),
    escapeCsvCell(tx.deskripsi),
    escapeCsvCell(tx.jumlah),
    escapeCsvCell(tx.catatan),
  ]);
  const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${filenamePrefix}.csv`);
};

export const downloadFinancialReportXLSX = (payload: ReportExportPayload) => {
  const wb = XLSX.utils.book_new();
  const accountMap = new Map(payload.accounts.map((a) => [a.id, a.nama]));

  const totalIncome = payload.transactions
    .filter((t) => t.tipe === 'pemasukan')
    .reduce((acc, t) => acc + t.jumlah, 0);
  const totalExpense = payload.transactions
    .filter((t) => t.tipe === 'pengeluaran')
    .reduce((acc, t) => acc + t.jumlah, 0);
  const netCashflow = totalIncome - totalExpense;
  const totalBalance = payload.accounts
    .filter((a) => a.aktif)
    .reduce((acc, a) => acc + calculateAccountBalance(a, payload.allTransactions), 0);

  // Sheet 1: Ringkasan
  const summaryRows = [
    ['Laporan Keuangan KasKu', payload.periodLabel],
    ['Rentang Tanggal', `${payload.periodStart} s/d ${payload.periodEnd}`],
    ['Waktu Unduh', new Date().toLocaleString('id-ID')],
    [],
    ['Metrik', 'Nilai (IDR)'],
    ['Total Pemasukan', totalIncome],
    ['Total Pengeluaran', totalExpense],
    ['Arus Kas Bersih', netCashflow],
    ['Total Saldo Seluruh Akun Aktif', totalBalance],
    ['Jumlah Transaksi', payload.transactions.length],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 32 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

  // Sheet 2: Transaksi
  const txRows = payload.transactions.map((t) => ({
    Tanggal: t.tanggal,
    Tipe: t.tipe,
    Kategori: t.kategori,
    Akun: accountMap.get(t.akunId) ?? t.akunId,
    'Akun Tujuan': t.tujuanAkunId ? accountMap.get(t.tujuanAkunId) ?? t.tujuanAkunId : '',
    Deskripsi: t.deskripsi,
    'Jumlah (IDR)': t.jumlah,
    Catatan: t.catatan,
  }));
  const wsTx = XLSX.utils.json_to_sheet(
    txRows.length
      ? txRows
      : [{ Tanggal: '', Tipe: '', Kategori: '', Akun: '', 'Akun Tujuan': '', Deskripsi: 'Tidak ada transaksi', 'Jumlah (IDR)': 0, Catatan: '' }]
  );
  wsTx['!cols'] = [
    { wch: 12 },
    { wch: 14 },
    { wch: 22 },
    { wch: 18 },
    { wch: 18 },
    { wch: 28 },
    { wch: 16 },
    { wch: 26 },
  ];
  XLSX.utils.book_append_sheet(wb, wsTx, 'Transaksi');

  // Sheet 3: Akun
  const accRows = payload.accounts.map((a) => ({
    Nama: a.nama,
    Tipe: a.tipe,
    'Nomor / Referensi': a.nomorRef,
    'Saldo Awal (IDR)': a.saldoAwal,
    'Saldo Akhir (IDR)': calculateAccountBalance(a, payload.allTransactions),
    Status: a.aktif ? 'Aktif' : 'Arsip',
    Catatan: a.catatan,
  }));
  const wsAcc = XLSX.utils.json_to_sheet(
    accRows.length ? accRows : [{ Nama: 'Belum ada akun', Tipe: '', 'Saldo Akhir (IDR)': 0 }]
  );
  wsAcc['!cols'] = [
    { wch: 22 },
    { wch: 16 },
    { wch: 20 },
    { wch: 18 },
    { wch: 18 },
    { wch: 10 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsAcc, 'Saldo Akun');

  // Sheet 4: Budget
  const expenseByCategoryMonth = new Map<string, number>();
  for (const t of payload.allTransactions) {
    if (t.tipe !== 'pengeluaran') continue;
    const key = `${t.tanggal.slice(0, 7)}__${t.kategori}`;
    expenseByCategoryMonth.set(key, (expenseByCategoryMonth.get(key) ?? 0) + t.jumlah);
  }
  const budgetRows = payload.budgets.map((b) => {
    const spent = expenseByCategoryMonth.get(`${b.bulan}__${b.kategori}`) ?? 0;
    const remaining = b.batas - spent;
    return {
      Bulan: formatMonthLabel(b.bulan),
      Kategori: b.kategori,
      'Batas Budget (IDR)': b.batas,
      'Realisasi (IDR)': spent,
      'Sisa (IDR)': remaining,
      'Pemakaian (%)': b.batas > 0 ? Number(((spent / b.batas) * 100).toFixed(1)) : 0,
      Catatan: b.catatan,
    };
  });
  const wsBudget = XLSX.utils.json_to_sheet(
    budgetRows.length ? budgetRows : [{ Bulan: '-', Kategori: 'Belum ada budget', 'Batas Budget (IDR)': 0 }]
  );
  wsBudget['!cols'] = [
    { wch: 18 },
    { wch: 22 },
    { wch: 18 },
    { wch: 18 },
    { wch: 16 },
    { wch: 14 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsBudget, 'Budget');

  // Sheet 5: Rencana Anggaran
  const planRows = payload.budgetPlans.map((p) => ({
    'Nama Rencana': p.nama,
    Periode: p.periode,
    Tipe: p.tipe,
    Kategori: p.kategori,
    'Target (IDR)': p.target,
    'Realisasi (IDR)': p.realisasiManual,
    'Selisih (IDR)': p.target - p.realisasiManual,
    'Jatuh Tempo': p.jatuhTempo,
    Status: p.status,
    Catatan: p.catatan,
  }));
  const wsPlan = XLSX.utils.json_to_sheet(
    planRows.length ? planRows : [{ 'Nama Rencana': 'Belum ada rencana', 'Target (IDR)': 0 }]
  );
  wsPlan['!cols'] = [
    { wch: 26 },
    { wch: 16 },
    { wch: 14 },
    { wch: 20 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 26 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPlan, 'Rencana Anggaran');

  const safeSlug = payload.periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  XLSX.writeFile(wb, `laporan-kasku-${safeSlug}.xlsx`);
};

export const downloadSummaryCSV = (payload: ReportExportPayload) => {
  const categoryTotals = new Map<string, { income: number; expense: number }>();
  for (const t of payload.transactions) {
    if (t.tipe === 'transfer') continue;
    const prev = categoryTotals.get(t.kategori) ?? { income: 0, expense: 0 };
    if (t.tipe === 'pemasukan') prev.income += t.jumlah;
    if (t.tipe === 'pengeluaran') prev.expense += t.jumlah;
    categoryTotals.set(t.kategori, prev);
  }
  const headers = ['Periode', 'Kategori', 'Pemasukan (IDR)', 'Pengeluaran (IDR)', 'Bersih (IDR)'];
  const rows = Array.from(categoryTotals.entries()).map(([cat, val]) => [
    escapeCsvCell(payload.periodLabel),
    escapeCsvCell(cat),
    escapeCsvCell(val.income),
    escapeCsvCell(val.expense),
    escapeCsvCell(val.income - val.expense),
  ]);
  const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const safeSlug = payload.periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownload(blob, `ringkasan-kategori-kasku-${safeSlug}.csv`);
};
