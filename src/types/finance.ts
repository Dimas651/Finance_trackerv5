export type TransactionType = 'pemasukan' | 'pengeluaran' | 'transfer';

export type AccountType =
  | 'Bank'
  | 'E-Wallet'
  | 'Tunai'
  | 'Kartu Kredit'
  | 'Investasi'
  | 'Lainnya';

export type BudgetPlanType = 'pengeluaran' | 'pemasukan' | 'tabungan';

export type BudgetPlanStatus =
  | 'Direncanakan'
  | 'Berjalan'
  | 'Tercapai'
  | 'Ditunda';

export interface Account {
  id: string;
  nama: string;
  tipe: AccountType;
  saldoAwal: number;
  nomorRef: string;
  warna: string;
  catatan: string;
  aktif: boolean;
}

export interface Transaction {
  id: string;
  tanggal: string; // YYYY-MM-DD
  tipe: TransactionType;
  kategori: string;
  akunId: string;
  tujuanAkunId?: string; // used for transfer
  deskripsi: string;
  jumlah: number;
  catatan: string;
}

export interface Budget {
  id: string;
  kategori: string;
  bulan: string; // YYYY-MM
  batas: number;
  catatan: string;
}

export interface BudgetPlan {
  id: string;
  nama: string;
  periode: string; // e.g., "2027 Q1", "Jan 2027", "Tahunan 2027"
  tipe: BudgetPlanType;
  kategori: string;
  target: number;
  realisasiManual: number;
  jatuhTempo: string; // YYYY-MM-DD or ''
  status: BudgetPlanStatus;
  catatan: string;
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  url: string;
  sheetNames: string[];
  lastSyncedAt: string | null;
}

export interface FinanceData {
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  budgetPlans: BudgetPlan[];
}

export type NavSection =
  | 'ringkasan'
  | 'transaksi'
  | 'akun'
  | 'budget'
  | 'rencana'
  | 'laporan'
  | 'spreadsheet';

export interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  details?: string[];
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  onConfirm: () => Promise<void> | void;
}

export const EXPENSE_CATEGORIES = [
  'Makanan & Minuman',
  'Transportasi',
  'Belanja Harian',
  'Tagihan & Utilitas',
  'Rumah & Sewa',
  'Kesehatan',
  'Pendidikan',
  'Hiburan & Langganan',
  'Cicilan & Utang',
  'Sosial & Hadiah',
  'Pajak & Admin',
  'Lainnya',
] as const;

export const INCOME_CATEGORIES = [
  'Gaji',
  'Freelance & Proyek',
  'Usaha & Penjualan',
  'Bonus & THR',
  'Dividen & Bunga',
  'Cashback & Refund',
  'Hibah & Hadiah',
  'Lainnya',
] as const;

export const ACCOUNT_TYPES: AccountType[] = [
  'Bank',
  'E-Wallet',
  'Tunai',
  'Kartu Kredit',
  'Investasi',
  'Lainnya',
];

export const ACCOUNT_COLORS = [
  '#0f766e',
  '#1d4ed8',
  '#334155',
  '#b45309',
  '#0369a1',
  '#6d28d9',
  '#be123c',
  '#15803d',
] as const;
