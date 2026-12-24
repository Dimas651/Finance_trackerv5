import type {
  Account,
  AccountType,
  Budget,
  BudgetPlan,
  BudgetPlanStatus,
  BudgetPlanType,
  FinanceData,
  SpreadsheetMeta,
  Transaction,
  TransactionType,
} from '../types/finance';
import { sanitizeTextCell } from '../utils/format';

export const SHEET_TABS = {
  accounts: 'Akun',
  transactions: 'Transaksi',
  budgets: 'Budget',
  budgetPlans: 'RencanaAnggaran',
} as const;

export const SHEET_HEADERS = {
  [SHEET_TABS.accounts]: [
    'id',
    'nama',
    'tipe',
    'saldoAwal',
    'nomorRef',
    'warna',
    'catatan',
    'aktif',
  ],
  [SHEET_TABS.transactions]: [
    'id',
    'tanggal',
    'tipe',
    'kategori',
    'akunId',
    'deskripsi',
    'jumlah',
    'catatan',
    'tujuanAkunId',
  ],
  [SHEET_TABS.budgets]: ['id', 'kategori', 'bulan', 'batas', 'catatan'],
  [SHEET_TABS.budgetPlans]: [
    'id',
    'nama',
    'periode',
    'tipe',
    'kategori',
    'target',
    'realisasiManual',
    'jatuhTempo',
    'status',
    'catatan',
  ],
} as const;

const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets';

export class AuthExpiredError extends Error {
  constructor(message = 'Sesi Google berakhir. Silakan masuk kembali.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

const parseApiError = async (res: Response): Promise<never> => {
  if (res.status === 401) {
    throw new AuthExpiredError();
  }
  let detail = `Permintaan Google Sheets gagal (${res.status}).`;
  try {
    const body = await res.json();
    if (body?.error?.message) {
      detail = body.error.message;
    }
  } catch {
    // ignore JSON parse failure
  }
  if (res.status === 403) {
    detail =
      'Akses ke spreadsheet ditolak. Pastikan akun Google kamu memiliki izin edit pada spreadsheet tersebut.';
  } else if (res.status === 404) {
    detail =
      'Spreadsheet tidak ditemukan. Periksa kembali URL atau ID Google Sheets yang dimasukkan.';
  }
  throw new SheetsApiError(detail, res.status);
};

const apiFetch = async (
  url: string,
  accessToken: string,
  options: RequestInit = {}
) => {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });
  if (!res.ok) {
    await parseApiError(res);
  }
  return res.json();
};

const parseNumber = (value: unknown): number => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[^0-9.-]/g, '');
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const parseBool = (value: unknown): boolean => {
  if (typeof value === 'boolean') return value;
  const s = String(value ?? '').trim().toLowerCase();
  return s !== 'false' && s !== '0' && s !== 'tidak' && s !== 'arsip';
};

const rowsToObjects = (values?: unknown[][]): Record<string, string>[] => {
  if (!values || values.length < 2) return [];
  const headers = values[0].map((h) => String(h ?? '').trim());
  const out: Record<string, string>[] = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (!row || row.every((cell) => String(cell ?? '').trim() === '')) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = String(row[idx] ?? '');
    });
    if (obj.id) out.push(obj);
  }
  return out;
};

export const createFinanceSpreadsheet = async (
  accessToken: string,
  title = 'KasKu - Finance Tracker'
): Promise<SpreadsheetMeta> => {
  const payload = {
    properties: {
      title,
      locale: 'id_ID',
    },
    sheets: [
      { properties: { title: SHEET_TABS.accounts, index: 0, gridProperties: { frozenRowCount: 1 } } },
      { properties: { title: SHEET_TABS.transactions, index: 1, gridProperties: { frozenRowCount: 1 } } },
      { properties: { title: SHEET_TABS.budgets, index: 2, gridProperties: { frozenRowCount: 1 } } },
      { properties: { title: SHEET_TABS.budgetPlans, index: 3, gridProperties: { frozenRowCount: 1 } } },
    ],
  };

  const created = await apiFetch(SHEETS_BASE_URL, accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  const spreadsheetId: string = created.spreadsheetId;

  // Populate headers in all 4 tabs in one batchUpdate
  await apiFetch(`${SHEETS_BASE_URL}/${spreadsheetId}/values:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: [
        { range: `'${SHEET_TABS.accounts}'!A1:H1`, values: [[...SHEET_HEADERS[SHEET_TABS.accounts]]] },
        { range: `'${SHEET_TABS.transactions}'!A1:I1`, values: [[...SHEET_HEADERS[SHEET_TABS.transactions]]] },
        { range: `'${SHEET_TABS.budgets}'!A1:E1`, values: [[...SHEET_HEADERS[SHEET_TABS.budgets]]] },
        { range: `'${SHEET_TABS.budgetPlans}'!A1:J1`, values: [[...SHEET_HEADERS[SHEET_TABS.budgetPlans]]] },
      ],
    }),
  });

  // Format header rows boldly for readability in Google Sheets
  const sheetIds: number[] = (created.sheets ?? []).map(
    (s: { properties: { sheetId: number } }) => s.properties.sheetId
  );
  if (sheetIds.length > 0) {
    await apiFetch(`${SHEETS_BASE_URL}/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: sheetIds.map((sheetId) => ({
          repeatCell: {
            range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.06, green: 0.46, blue: 0.43 },
                textFormat: {
                  foregroundColor: { red: 1, green: 1, blue: 1 },
                  bold: true,
                },
              },
            },
            fields: 'userEnteredFormat(backgroundColor,textFormat)',
          },
        })),
      }),
    }).catch(() => {
      // Non-fatal cosmetic formatting failure
    });
  }

  return {
    spreadsheetId,
    title: created.properties?.title ?? title,
    url:
      created.spreadsheetUrl ??
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheetNames: [
      SHEET_TABS.accounts,
      SHEET_TABS.transactions,
      SHEET_TABS.budgets,
      SHEET_TABS.budgetPlans,
    ],
    lastSyncedAt: new Date().toISOString(),
  };
};

export const fetchSpreadsheetMeta = async (
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> => {
  const data = await apiFetch(
    `${SHEETS_BASE_URL}/${spreadsheetId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
    accessToken
  );
  const sheetNames: string[] = (data.sheets ?? []).map(
    (s: { properties?: { title?: string } }) => s.properties?.title ?? ''
  ).filter(Boolean);

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? 'Spreadsheet Keuangan',
    url:
      data.spreadsheetUrl ??
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheetNames,
    lastSyncedAt: new Date().toISOString(),
  };
};

export const ensureRequiredTabs = async (
  accessToken: string,
  meta: SpreadsheetMeta
): Promise<SpreadsheetMeta> => {
  const required = Object.values(SHEET_TABS);
  const missing = required.filter((name) => !meta.sheetNames.includes(name));

  if (missing.length > 0) {
    await apiFetch(`${SHEETS_BASE_URL}/${meta.spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: missing.map((title) => ({
          addSheet: {
            properties: {
              title,
              gridProperties: { frozenRowCount: 1 },
            },
          },
        })),
      }),
    });

    await apiFetch(
      `${SHEETS_BASE_URL}/${meta.spreadsheetId}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: missing.map((tab) => ({
            range: `'${tab}'!A1`,
            values: [[...SHEET_HEADERS[tab]]],
          })),
        }),
      }
    );
  }

  return fetchSpreadsheetMeta(accessToken, meta.spreadsheetId);
};

export const readAllFinanceData = async (
  accessToken: string,
  spreadsheetId: string
): Promise<{ data: FinanceData; meta: SpreadsheetMeta }> => {
  const meta = await fetchSpreadsheetMeta(accessToken, spreadsheetId);
  const requiredTabs = Object.values(SHEET_TABS);
  const existingRequired = requiredTabs.filter((t) => meta.sheetNames.includes(t));

  if (existingRequired.length === 0) {
    return {
      meta,
      data: { accounts: [], transactions: [], budgets: [], budgetPlans: [] },
    };
  }

  const rangesQuery = existingRequired
    .map((tab) => `ranges=${encodeURIComponent(`'${tab}'!A1:J`)}`)
    .join('&');

  const res = await apiFetch(
    `${SHEETS_BASE_URL}/${spreadsheetId}/values:batchGet?${rangesQuery}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
    accessToken
  );

  const valueMap = new Map<string, unknown[][]>();
  (res.valueRanges ?? []).forEach((vr: { range?: string; values?: unknown[][] }, idx: number) => {
    const tabName = existingRequired[idx];
    if (tabName) valueMap.set(tabName, vr.values ?? []);
  });

  const accounts: Account[] = rowsToObjects(valueMap.get(SHEET_TABS.accounts)).map((r) => ({
    id: r.id,
    nama: r.nama || 'Akun Tanpa Nama',
    tipe: (r.tipe as AccountType) || 'Bank',
    saldoAwal: parseNumber(r.saldoAwal),
    nomorRef: r.nomorRef || '',
    warna: r.warna || '#0f766e',
    catatan: r.catatan || '',
    aktif: parseBool(r.aktif),
  }));

  const transactions: Transaction[] = rowsToObjects(valueMap.get(SHEET_TABS.transactions))
    .map((r) => ({
      id: r.id,
      tanggal: r.tanggal || '',
      tipe: (['pemasukan', 'pengeluaran', 'transfer'].includes(r.tipe)
        ? r.tipe
        : 'pengeluaran') as TransactionType,
      kategori: r.kategori || 'Lainnya',
      akunId: r.akunId || '',
      tujuanAkunId: r.tujuanAkunId || '',
      deskripsi: r.deskripsi || '',
      jumlah: Math.abs(parseNumber(r.jumlah)),
      catatan: r.catatan || '',
    }))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  const budgets: Budget[] = rowsToObjects(valueMap.get(SHEET_TABS.budgets)).map((r) => ({
    id: r.id,
    kategori: r.kategori || 'Lainnya',
    bulan: r.bulan || '',
    batas: Math.max(0, parseNumber(r.batas)),
    catatan: r.catatan || '',
  }));

  const budgetPlans: BudgetPlan[] = rowsToObjects(valueMap.get(SHEET_TABS.budgetPlans)).map(
    (r) => ({
      id: r.id,
      nama: r.nama || 'Rencana Tanpa Nama',
      periode: r.periode || '',
      tipe: (['pengeluaran', 'pemasukan', 'tabungan'].includes(r.tipe)
        ? r.tipe
        : 'pengeluaran') as BudgetPlanType,
      kategori: r.kategori || 'Lainnya',
      target: Math.max(0, parseNumber(r.target)),
      realisasiManual: Math.max(0, parseNumber(r.realisasiManual)),
      jatuhTempo: r.jatuhTempo || '',
      status: (['Direncanakan', 'Berjalan', 'Tercapai', 'Ditunda'].includes(r.status)
        ? r.status
        : 'Direncanakan') as BudgetPlanStatus,
      catatan: r.catatan || '',
    })
  );

  return {
    meta: { ...meta, lastSyncedAt: new Date().toISOString() },
    data: { accounts, transactions, budgets, budgetPlans },
  };
};

const replaceTabValues = async (
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  headers: readonly string[],
  rows: (string | number | boolean)[][]
) => {
  // Clear old rows first to avoid stale trailing rows after deletions
  await apiFetch(
    `${SHEETS_BASE_URL}/${spreadsheetId}/values/${encodeURIComponent(`'${tabName}'!A1:J`)}:clear`,
    accessToken,
    { method: 'POST', body: JSON.stringify({}) }
  );

  await apiFetch(
    `${SHEETS_BASE_URL}/${spreadsheetId}/values/${encodeURIComponent(`'${tabName}'!A1`)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range: `'${tabName}'!A1`,
        values: [[...headers], ...rows],
      }),
    }
  );
};

export const saveAccountsToSheet = async (
  accessToken: string,
  spreadsheetId: string,
  accounts: Account[]
) => {
  const rows = accounts.map((a) => [
    sanitizeTextCell(a.id),
    sanitizeTextCell(a.nama),
    sanitizeTextCell(a.tipe),
    Number(a.saldoAwal) || 0,
    sanitizeTextCell(a.nomorRef),
    sanitizeTextCell(a.warna),
    sanitizeTextCell(a.catatan),
    a.aktif ? 'TRUE' : 'FALSE',
  ]);
  await replaceTabValues(
    accessToken,
    spreadsheetId,
    SHEET_TABS.accounts,
    SHEET_HEADERS[SHEET_TABS.accounts],
    rows
  );
};

export const saveTransactionsToSheet = async (
  accessToken: string,
  spreadsheetId: string,
  transactions: Transaction[]
) => {
  const rows = transactions.map((t) => [
    sanitizeTextCell(t.id),
    sanitizeTextCell(t.tanggal),
    sanitizeTextCell(t.tipe),
    sanitizeTextCell(t.kategori),
    sanitizeTextCell(t.akunId),
    sanitizeTextCell(t.deskripsi),
    Number(t.jumlah) || 0,
    sanitizeTextCell(t.catatan),
    sanitizeTextCell(t.tujuanAkunId ?? ''),
  ]);
  await replaceTabValues(
    accessToken,
    spreadsheetId,
    SHEET_TABS.transactions,
    SHEET_HEADERS[SHEET_TABS.transactions],
    rows
  );
};

export const saveBudgetsToSheet = async (
  accessToken: string,
  spreadsheetId: string,
  budgets: Budget[]
) => {
  const rows = budgets.map((b) => [
    sanitizeTextCell(b.id),
    sanitizeTextCell(b.kategori),
    sanitizeTextCell(b.bulan),
    Number(b.batas) || 0,
    sanitizeTextCell(b.catatan),
  ]);
  await replaceTabValues(
    accessToken,
    spreadsheetId,
    SHEET_TABS.budgets,
    SHEET_HEADERS[SHEET_TABS.budgets],
    rows
  );
};

export const saveBudgetPlansToSheet = async (
  accessToken: string,
  spreadsheetId: string,
  plans: BudgetPlan[]
) => {
  const rows = plans.map((p) => [
    sanitizeTextCell(p.id),
    sanitizeTextCell(p.nama),
    sanitizeTextCell(p.periode),
    sanitizeTextCell(p.tipe),
    sanitizeTextCell(p.kategori),
    Number(p.target) || 0,
    Number(p.realisasiManual) || 0,
    sanitizeTextCell(p.jatuhTempo),
    sanitizeTextCell(p.status),
    sanitizeTextCell(p.catatan),
  ]);
  await replaceTabValues(
    accessToken,
    spreadsheetId,
    SHEET_TABS.budgetPlans,
    SHEET_HEADERS[SHEET_TABS.budgetPlans],
    rows
  );
};
