import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  PieChart,
  Target,
  FileBarChart2,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
  Bell,
} from 'lucide-react';
import {
  initAuth,
  googleSignIn,
  googleSignInWithRedirect,
  isInIframe,
  isStandalonePWA,
  logout,
  clearAccessToken,
} from './lib/firebaseAuth';
import {
  AuthExpiredError,
  SHEET_TABS,
  createFinanceSpreadsheet,
  ensureRequiredTabs,
  fetchSpreadsheetMeta,
  mergeAccountsInSheet,
  mergeBudgetPlansInSheet,
  mergeBudgetsInSheet,
  mergeTransactionsInSheet,
  readAllFinanceData,
} from './lib/sheetsApi';
import type {
  Account,
  Budget,
  BudgetPlan,
  ConfirmState,
  FinanceData,
  NavSection,
  SpreadsheetMeta,
  Transaction,
  TransactionType,
} from './types/finance';
import {
  formatIDR,
  formatMonthLabel,
  generateId,
  getCurrentMonthKey,
  getTodayISO,
} from './utils/format';
import {
  isReminderTimePassed,
  loadReminderSettings,
  saveReminderSettings,
  sendBrowserReminderNotification,
  type ReminderSettings,
} from './utils/reminder';
import { SignedOutLanding } from './components/SignedOutLanding';
import { SpreadsheetSetupView } from './components/SpreadsheetSetupView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { TransactionModal } from './components/TransactionModal';
import { OverviewView } from './components/OverviewView';
import { TransactionsView } from './components/TransactionsView';
import { AccountsView } from './components/AccountsView';
import { BudgetsView } from './components/BudgetsView';
import { BudgetPlansView } from './components/BudgetPlansView';
import { ReportsView } from './components/ReportsView';
import { SpreadsheetSettingsView } from './components/SpreadsheetSettingsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineBanner } from './components/OfflineBanner';

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'ringkasan', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'transaksi', label: 'Transaksi', icon: ArrowLeftRight },
  { id: 'akun', label: 'Akun', icon: Wallet },
  { id: 'budget', label: 'Budget', icon: PieChart },
  { id: 'rencana', label: 'Rencana Anggaran', icon: Target },
  { id: 'laporan', label: 'Laporan', icon: FileBarChart2 },
  { id: 'spreadsheet', label: 'Google Sheets', icon: FileSpreadsheet },
];

const EMPTY_DATA: FinanceData = {
  accounts: [],
  transactions: [],
  budgets: [],
  budgetPlans: [],
};

const getSheetStorageKey = (uid: string) => `kasku_linked_sheet_${uid}`;

interface ToastMessage {
  kind: 'success' | 'error';
  text: string;
}

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [rememberedEmail, setRememberedEmail] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [sheetMeta, setSheetMeta] = useState<SpreadsheetMeta | null>(null);
  const [data, setData] = useState<FinanceData>(EMPTY_DATA);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<NavSection>('ringkasan');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txDefaultType, setTxDefaultType] =
    useState<TransactionType>('pengeluaran');

  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(
    () => loadReminderSettings()
  );
  const [reminderNowTick, setReminderNowTick] = useState<number>(() => Date.now());

  const updateReminderSettings = useCallback((next: ReminderSettings) => {
    setReminderSettings(next);
    saveReminderSettings(next);
  }, []);

  const lastSyncAtRef = useRef<number>(0);
  const isBusySyncRef = useRef<boolean>(false);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const sheetMetaRef = useRef<SpreadsheetMeta | null>(null);
  useEffect(() => {
    sheetMetaRef.current = sheetMeta;
  }, [sheetMeta]);

  const todayISO = getTodayISO();
  const hasTodayTransaction = useMemo(
    () => data.transactions.some((tx) => tx.tanggal === todayISO),
    [data.transactions, todayISO]
  );

  // Check daily reminder every 30s and when app becomes visible
  useEffect(() => {
    if (!reminderSettings.enabled) return;

    const tick = () => setReminderNowTick(Date.now());
    const intervalId = window.setInterval(tick, 30_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [reminderSettings.enabled]);

  const reminderIsDue = useMemo(() => {
    if (!sheetMeta || !reminderSettings.enabled) return false;
    if (hasTodayTransaction) return false;
    if (reminderSettings.lastDismissedDate === todayISO) return false;
    return isReminderTimePassed(
      reminderSettings.time,
      new Date(reminderNowTick)
    );
  }, [
    sheetMeta,
    reminderSettings.enabled,
    reminderSettings.lastDismissedDate,
    reminderSettings.time,
    hasTodayTransaction,
    todayISO,
    reminderNowTick,
  ]);

  // Fire browser/PWA notification once per day when reminder time arrives
  useEffect(() => {
    if (!reminderIsDue) return;
    if (reminderSettings.lastNotifiedDate === todayISO) return;
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      Notification.permission !== 'granted'
    ) {
      return;
    }

    const updated: ReminderSettings = {
      ...reminderSettings,
      lastNotifiedDate: todayISO,
    };
    setReminderSettings(updated);
    saveReminderSettings(updated);
    void sendBrowserReminderNotification(
      'Waktunya Catat Transaksi — KasKu',
      `Pengingat pukul ${reminderSettings.time}: belum ada transaksi yang tercatat hari ini.`
    );
  }, [reminderIsDue, reminderSettings, todayISO]);

  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setToken(null);
    if (sheetMetaRef.current) {
      // Keep the loaded workspace visible with an inline one-tap reconnect prompt
      setSessionExpired(true);
      return;
    }
    setNeedsAuth(true);
    setAuthNotice(
      'Sesi Google berakhir. Silakan masuk kembali untuk melanjutkan sinkronisasi Google Sheets.'
    );
  }, []);

  const loadSpreadsheet = useCallback(
    async (
      accessToken: string,
      spreadsheetId: string,
      options?: { silent?: boolean }
    ) => {
      if (isBusySyncRef.current) return;
      isBusySyncRef.current = true;
      const silent = Boolean(options?.silent);
      if (!silent) {
        setLoadingSheet(true);
        setSetupError(null);
      }
      try {
        const result = await readAllFinanceData(accessToken, spreadsheetId);
        setSheetMeta(result.meta);
        setData(result.data);
        lastSyncAtRef.current = Date.now();
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          handleAuthExpired();
          return;
        }
        if (!silent) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Gagal memuat data dari Google Sheets.';
          setSetupError(msg);
          showToast('error', msg);
        }
      } finally {
        isBusySyncRef.current = false;
        if (!silent) {
          setLoadingSheet(false);
        }
      }
    },
    [handleAuthExpired, showToast]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setRememberedEmail(signedInUser.email ?? null);
        setSessionExpired(false);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      (persistedUser, redirectError) => {
        setToken(null);
        if (sheetMetaRef.current && persistedUser) {
          // If user already loaded data in this session, prompt inline reconnect
          setUser(persistedUser);
          setRememberedEmail(persistedUser.email ?? null);
          setSessionExpired(true);
          setIsCheckingAuth(false);
          return;
        }
        setUser(null);
        setRememberedEmail(persistedUser?.email ?? null);
        setSheetMeta(null);
        setData(EMPTY_DATA);
        setSessionExpired(false);
        if (redirectError) {
          const msg = formatAuthError(redirectError);
          if (msg) setAuthNotice(msg);
        }
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // Auto-load previously linked spreadsheet ID for the authenticated user
  useEffect(() => {
    if (!user || !token || sheetMeta) return;
    const savedId = window.localStorage.getItem(getSheetStorageKey(user.uid));
    if (savedId) {
      loadSpreadsheet(token, savedId);
    }
  }, [user, token, sheetMeta, loadSpreadsheet]);

  // Auto-sync when returning to the tab and periodically while active
  useEffect(() => {
    if (!token || !sheetMeta || sessionExpired) return;
    const spreadsheetId = sheetMeta.spreadsheetId;

    const triggerSilentSync = (minAgeMs: number) => {
      if (document.visibilityState !== 'visible') return;
      if (confirmState?.open) return;
      if (isBusySyncRef.current) return;
      if (Date.now() - lastSyncAtRef.current < minAgeMs) return;
      loadSpreadsheet(token, spreadsheetId, { silent: true });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerSilentSync(15_000);
      }
    };
    const onFocus = () => triggerSilentSync(20_000);
    const intervalId = window.setInterval(() => triggerSilentSync(45_000), 45_000);

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(intervalId);
    };
  }, [token, sheetMeta, sessionExpired, confirmState?.open, loadSpreadsheet]);

  const formatAuthError = (err: unknown): string | null => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    const message = err instanceof Error ? err.message : '';
    const host =
      typeof window !== 'undefined' ? window.location.hostname : '';

    if (
      code === 'auth/popup-closed-by-user' ||
      message.includes('popup-closed-by-user')
    ) {
      return 'Proses masuk dibatalkan. Silakan coba lagi.';
    }
    if (
      code === 'auth/cancelled-popup-request' ||
      message.includes('cancelled-popup-request')
    ) {
      return null;
    }
    if (
      code === 'auth/unauthorized-domain' ||
      message.includes('unauthorized-domain')
    ) {
      return `Domain "${host}" belum diizinkan untuk login Google. Tambahkan domain tersebut di Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    if (
      code === 'auth/popup-blocked' ||
      message.includes('popup-blocked')
    ) {
      return 'Pop-up login diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.';
    }
    if (
      code === 'auth/network-request-failed' ||
      message.includes('network-request-failed')
    ) {
      return 'Koneksi jaringan bermasalah saat menghubungi Google. Periksa internet lalu coba lagi.';
    }
    if (code) {
      return `Tidak dapat masuk ke Google (${code}).`;
    }
    if (message) {
      return message;
    }
    return 'Tidak dapat masuk ke Google. Pastikan pop-up diizinkan lalu coba lagi.';
  };

  const handleLogin = async (forceAccountPicker = false) => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn({
        loginHint: forceAccountPicker ? null : rememberedEmail,
        forceAccountPicker,
      });
      if (!result) {
        // Redirect flow started on standalone PWA
        return;
      }
      setUser(result.user);
      setToken(result.accessToken);
      setRememberedEmail(result.user.email ?? null);
      setSessionExpired(false);
      setNeedsAuth(false);
    } catch (err) {
      const msg = formatAuthError(err);
      if (msg) setAuthNotice(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleRedirectLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      await googleSignInWithRedirect({
        loginHint: rememberedEmail,
      });
    } catch (err) {
      const msg = formatAuthError(err);
      if (msg) setAuthNotice(msg);
      setIsLoggingIn(false);
    }
  };

  const handleReconnect = useCallback(async () => {
    setIsReconnecting(true);
    try {
      const result = await googleSignIn({
        loginHint: user?.email ?? rememberedEmail,
      });
      if (!result) {
        // Redirect flow started on standalone PWA
        return;
      }
      setUser(result.user);
      setToken(result.accessToken);
      setRememberedEmail(result.user.email ?? null);
      setSessionExpired(false);
      setNeedsAuth(false);
      showToast('success', 'Sesi Google Sheets berhasil disambungkan kembali.');
      if (sheetMeta) {
        await loadSpreadsheet(result.accessToken, sheetMeta.spreadsheetId, {
          silent: true,
        });
      }
    } catch (err) {
      const msg = formatAuthError(err);
      if (msg && !msg.includes('dibatalkan')) {
        showToast('error', msg);
      }
    } finally {
      setIsReconnecting(false);
    }
  }, [user?.email, rememberedEmail, sheetMeta, loadSpreadsheet, showToast]);

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setRememberedEmail(null);
    setSessionExpired(false);
    setSheetMeta(null);
    setData(EMPTY_DATA);
    setNeedsAuth(true);
    setActiveNav('ringkasan');
  };

  const persistLinkedSheet = (uid: string, spreadsheetId: string) => {
    window.localStorage.setItem(getSheetStorageKey(uid), spreadsheetId);
  };

  const handleCreateSpreadsheet = async (title: string) => {
    if (!user || !token) return;
    setSetupBusy(true);
    setSetupError(null);
    try {
      const meta = await createFinanceSpreadsheet(token, title);
      persistLinkedSheet(user.uid, meta.spreadsheetId);
      setSheetMeta(meta);
      setData(EMPTY_DATA);
      setActiveNav('ringkasan');
      showToast('success', `Spreadsheet "${meta.title}" berhasil dibuat.`);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        handleAuthExpired();
        return;
      }
      const msg =
        err instanceof Error ? err.message : 'Gagal membuat spreadsheet baru.';
      setSetupError(msg);
      showToast('error', msg);
    } finally {
      setSetupBusy(false);
    }
  };

  const handleConnectExisting = async (spreadsheetId: string) => {
    if (!user || !token) return;
    setSetupBusy(true);
    setSetupError(null);
    try {
      const meta = await fetchSpreadsheetMeta(token, spreadsheetId);
      const requiredTabs = Object.values(SHEET_TABS);
      const missingTabs = requiredTabs.filter(
        (tab) => !meta.sheetNames.includes(tab)
      );

      if (missingTabs.length > 0) {
        setSetupBusy(false);
        setConfirmState({
          open: true,
          title: 'Siapkan Tab pada Spreadsheet?',
          message: `Spreadsheet "${meta.title}" belum memiliki semua tab standar KasKu. Izinkan aplikasi menambahkan tab yang kurang beserta baris header?`,
          details: missingTabs.map((t) => `+ Tambah tab: ${t}`),
          confirmLabel: 'Tambahkan & Hubungkan',
          onConfirm: async () => {
            try {
              const updatedMeta = await ensureRequiredTabs(token, meta);
              persistLinkedSheet(user.uid, updatedMeta.spreadsheetId);
              await loadSpreadsheet(token, updatedMeta.spreadsheetId);
              setActiveNav('ringkasan');
              showToast(
                'success',
                `Terhubung ke "${updatedMeta.title}".`
              );
            } catch (err) {
              if (err instanceof AuthExpiredError) {
                handleAuthExpired();
                return;
              }
              const msg =
                err instanceof Error
                  ? err.message
                  : 'Gagal menyiapkan tab di spreadsheet.';
              setSetupError(msg);
              showToast('error', msg);
            }
          },
        });
        return;
      }

      persistLinkedSheet(user.uid, meta.spreadsheetId);
      await loadSpreadsheet(token, meta.spreadsheetId);
      setActiveNav('ringkasan');
      showToast('success', `Terhubung ke "${meta.title}".`);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        handleAuthExpired();
        return;
      }
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menghubungkan ke spreadsheet.';
      setSetupError(msg);
      showToast('error', msg);
    } finally {
      setSetupBusy(false);
    }
  };

  const handleDisconnectSheet = () => {
    if (!user || !sheetMeta) return;
    setConfirmState({
      open: true,
      title: 'Putuskan Koneksi Spreadsheet?',
      message: `Tautan ke "${sheetMeta.title}" akan dilepas dari KasKu. File asli di Google Drive kamu tidak akan dihapus.`,
      confirmLabel: 'Putuskan Koneksi',
      tone: 'danger',
      onConfirm: () => {
        window.localStorage.removeItem(getSheetStorageKey(user.uid));
        setSheetMeta(null);
        setData(EMPTY_DATA);
        showToast('success', 'Koneksi spreadsheet diputuskan.');
      },
    });
  };

  const handleRefresh = useCallback(() => {
    if (!sheetMeta) return;
    if (!token || sessionExpired) {
      void handleReconnect();
      return;
    }
    loadSpreadsheet(token, sheetMeta.spreadsheetId);
  }, [token, sheetMeta, sessionExpired, handleReconnect, loadSpreadsheet]);

  const executeSheetMutation = useCallback(
    async <T,>(
      runner: (accessToken: string, spreadsheetId: string) => Promise<T>,
      successMsg: string | ((result: T) => string),
      syncAllAfter?: (result: T) => boolean
    ) => {
      if (!sheetMeta) return;
      if (!token || sessionExpired) {
        setSessionExpired(true);
        showToast(
          'error',
          'Sesi Google Sheets berakhir. Ketuk "Sambungkan Ulang" di atas lalu coba simpan kembali.'
        );
        return;
      }
      isBusySyncRef.current = true;
      setLoadingSheet(true);
      let shouldSyncAll = false;
      try {
        const result = await runner(token, sheetMeta.spreadsheetId);
        lastSyncAtRef.current = Date.now();
        setSheetMeta((prev) =>
          prev ? { ...prev, lastSyncedAt: new Date().toISOString() } : prev
        );
        const msg =
          typeof successMsg === 'function' ? successMsg(result) : successMsg;
        showToast('success', msg);
        shouldSyncAll = Boolean(syncAllAfter?.(result));
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          handleAuthExpired();
          return;
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan perubahan ke Google Sheets.';
        showToast('error', msg);
      } finally {
        isBusySyncRef.current = false;
        setLoadingSheet(false);
      }
      if (shouldSyncAll) {
        // Silently pull updates from other tabs as well (e.g., partner added new accounts)
        void loadSpreadsheet(token, sheetMeta.spreadsheetId, { silent: true });
      }
    },
    [token, sheetMeta, sessionExpired, handleAuthExpired, showToast, loadSpreadsheet]
  );

  // Transaction CRUD with automatic read-merge-write for shared spreadsheets
  const handleSaveTransaction = (tx: Transaction, isEdit: boolean) => {
    const accName =
      data.accounts.find((a) => a.id === tx.akunId)?.nama ?? 'Akun';

    setConfirmState({
      open: true,
      title: isEdit
        ? 'Perbarui Transaksi di Google Sheets?'
        : 'Simpan Transaksi ke Google Sheets?',
      message: `Perubahan akan digabung otomatis dengan data terbaru di tab "${SHEET_TABS.transactions}" pada spreadsheet "${sheetMeta?.title}".`,
      details: [
        `${tx.tipe.toUpperCase()} · ${tx.deskripsi}`,
        `Nominal: ${formatIDR(tx.jumlah)} · Tanggal: ${tx.tanggal}`,
        `Akun: ${accName} · Kategori: ${tx.kategori}`,
      ],
      confirmLabel: isEdit ? 'Perbarui di Sheets' : 'Simpan ke Sheets',
      onConfirm: async () => {
        await executeSheetMutation(
          async (tk, id) => {
            const res = await mergeTransactionsInSheet(tk, id, data.transactions, {
              type: 'upsert',
              item: tx,
            });
            setData((prev) => ({ ...prev, transactions: res.items }));
            setTxModalOpen(false);
            setEditingTx(null);
            return res;
          },
          (res) =>
            res.partnerChanged
              ? isEdit
                ? 'Transaksi diperbarui & otomatis digabung dengan data terbaru.'
                : 'Transaksi ditambahkan & otomatis digabung dengan data terbaru.'
              : isEdit
              ? 'Transaksi diperbarui di Google Sheets.'
              : 'Transaksi ditambahkan ke Google Sheets.',
          (res) => res.partnerChanged
        );
      },
    });
  };

  const handleDeleteTransaction = (tx: Transaction) => {
    setConfirmState({
      open: true,
      title: 'Hapus Transaksi dari Google Sheets?',
      message: `Hanya baris transaksi ini yang akan dihapus dari tab "${SHEET_TABS.transactions}" tanpa menimpa catatan lain.`,
      details: [
        `${tx.deskripsi} · ${formatIDR(tx.jumlah)}`,
        `Tanggal: ${tx.tanggal} · Kategori: ${tx.kategori}`,
      ],
      confirmLabel: 'Hapus Transaksi',
      tone: 'danger',
      onConfirm: async () => {
        await executeSheetMutation(
          async (tk, id) => {
            const res = await mergeTransactionsInSheet(tk, id, data.transactions, {
              type: 'delete',
              id: tx.id,
            });
            setData((prev) => ({ ...prev, transactions: res.items }));
            return res;
          },
          (res) =>
            res.partnerChanged
              ? 'Transaksi dihapus & data terbaru telah digabung.'
              : 'Transaksi dihapus dari Google Sheets.',
          (res) => res.partnerChanged
        );
      },
    });
  };

  // Accounts CRUD
  const handleSaveAccount = (account: Account, isEdit: boolean) => {
    setConfirmState({
      open: true,
      title: isEdit
        ? 'Perbarui Akun di Google Sheets?'
        : 'Tambah Akun ke Google Sheets?',
      message: `Data akan digabung otomatis dengan tab "${SHEET_TABS.accounts}" pada spreadsheet "${sheetMeta?.title}".`,
      details: [
        `${account.nama} (${account.tipe})`,
        `Saldo Awal: ${formatIDR(account.saldoAwal)}`,
      ],
      confirmLabel: isEdit ? 'Perbarui Akun' : 'Simpan Akun',
      onConfirm: async () => {
        await executeSheetMutation(
          async (tk, id) => {
            const res = await mergeAccountsInSheet(tk, id, data.accounts, {
              type: 'upsert',
              item: account,
            });
            setData((prev) => ({ ...prev, accounts: res.items }));
            return res;
          },
          (res) =>
            res.partnerChanged
              ? isEdit
                ? 'Akun diperbarui & digabung dengan data terbaru.'
                : 'Akun ditambahkan & digabung dengan data terbaru.'
              : isEdit
              ? 'Akun diperbarui di Google Sheets.'
              : 'Akun baru disimpan ke Google Sheets.',
          (res) => res.partnerChanged
        );
      },
    });
  };

  const handleToggleArchiveAccount = (account: Account) => {
    const nextActive = !account.aktif;
    const updatedAccount: Account = { ...account, aktif: nextActive };
    setConfirmState({
      open: true,
      title: nextActive ? 'Aktifkan Kembali Akun?' : 'Arsipkan Akun?',
      message: `Status akun "${account.nama}" di tab "${SHEET_TABS.accounts}" akan diubah menjadi ${
        nextActive ? 'Aktif' : 'Arsip'
      }.`,
      confirmLabel: nextActive ? 'Aktifkan' : 'Arsipkan',
      onConfirm: async () => {
        await executeSheetMutation(
          async (tk, id) => {
            const res = await mergeAccountsInSheet(tk, id, data.accounts, {
              type: 'upsert',
              item: updatedAccount,
            });
            setData((prev) => ({ ...prev, accounts: res.items }));
            return res;
          },
          nextActive ? 'Akun diaktifkan kembali.' : 'Akun diarsipkan.'
        );
      },
    });
  };

  const handleDeleteAccount = (account: Account) => {
    const usedCount = data.transactions.filter(
      (t) => t.akunId === account.id || t.tujuanAkunId === account.id
    ).length;
    setConfirmState({
      open: true,
      title: 'Hapus Akun dari Google Sheets?',
      message:
        usedCount > 0
          ? `Akun "${account.nama}" masih dirujuk oleh ${usedCount} transaksi. Menghapus akun tidak menghapus transaksinya, atau kamu bisa memilih Arsipkan saja.`
          : `Akun "${account.nama}" akan dihapus permanen dari tab "${SHEET_TABS.accounts}".`,
      confirmLabel: 'Hapus Akun',
      tone: 'danger',
      onConfirm: async () => {
        await executeSheetMutation(
          async (tk, id) => {
            const res = await mergeAccountsInSheet(tk, id, data.accounts, {
              type: 'delete',
              id: account.id,
            });
            setData((prev) => ({ ...prev, accounts: res.items }));
            return res;
          },
          'Akun dihapus dari Google Sheets.'
        );
      },
    });
  };

  // Budgets CRUD
  const handleSaveBudget = (budget: Budget, isEdit: boolean) => {
    setConfirmState({
      open: true,
      title: isEdit
        ? 'Perbarui Budget di Google Sheets?'
        : 'Simpan Budget ke Google Sheets?',
      message: `Data akan digabung otomatis dengan tab "${SHEET_TABS.budgets}".`,
      details: [
        `${budget.kategori} · ${formatMonthLabel(budget.bulan)}`,
        `Batas: ${formatIDR(budget.batas)}`,
      ],
      confirmLabel: isEdit ? 'Perbarui Budget' : 'Simpan Budget',
      onConfirm: async () => {
        await executeSheetMutation(
          async (tk, id) => {
            const res = await mergeBudgetsInSheet(tk, id, data.budgets, {
              type: 'upsert',
              item: budget,
            });
            setData((prev) => ({ ...prev, budgets: res.items }));
            return res;
          },
          (res) =>
            res.partnerChanged
              ? 'Budget tersimpan & digabung dengan data terbaru.'
              : 'Budget tersimpan ke Google Sheets.'
        );
      },
    });
  };

  const handleDeleteBudget = (budget: Budget) => {
    setConfirmState({
      open: true,
      title: 'Hapus Budget?',
      message: `Batas budget "${budget.kategori}" (${formatMonthLabel(
        budget.bulan
      )}) akan dihapus dari tab "${SHEET_TABS.budgets}".`,
      confirmLabel: 'Hapus Budget',
      tone: 'danger',
      onConfirm: async () => {
        await executeSheetMutation(
          async (tk, id) => {
            const res = await mergeBudgetsInSheet(tk, id, data.budgets, {
              type: 'delete',
              id: budget.id,
            });
            setData((prev) => ({ ...prev, budgets: res.items }));
            return res;
          },
          'Budget dihapus dari Google Sheets.'
        );
      },
    });
  };

  const handleCopyBudgets = (fromMonth: string, toMonth: string) => {
    const source = data.budgets.filter((b) => b.bulan === fromMonth);
    const existingCats = new Set(
      data.budgets
        .filter((b) => b.bulan === toMonth)
        .map((b) => b.kategori.toLowerCase())
    );
    const toAdd: Budget[] = source
      .filter((b) => !existingCats.has(b.kategori.toLowerCase()))
      .map((b) => ({
        ...b,
        id: generateId('bdg'),
        bulan: toMonth,
      }));

    if (toAdd.length === 0) {
      showToast(
        'error',
        'Semua kategori dari bulan sebelumnya sudah memiliki budget di bulan ini.'
      );
      return;
    }

    setConfirmState({
      open: true,
      title: 'Salin Budget Bulan Sebelumnya?',
      message: `${toAdd.length} pos budget dari ${formatMonthLabel(
        fromMonth
      )} akan digabung ke ${formatMonthLabel(toMonth)} pada tab "${
        SHEET_TABS.budgets
      }". Duplikat akan dilewati otomatis.`,
      details: toAdd.map((b) => `${b.kategori}: ${formatIDR(b.batas)}`),
      confirmLabel: `Salin ${toAdd.length} Budget`,
      onConfirm: async () => {
        await executeSheetMutation(
          async (tk, id) => {
            const res = await mergeBudgetsInSheet(tk, id, data.budgets, {
              type: 'upsertMany',
              items: toAdd,
              dedupeKey: (b) => `${b.bulan}__${b.kategori.toLowerCase()}`,
            });
            setData((prev) => ({ ...prev, budgets: res.items }));
            return res;
          },
          (res) => {
            const added = toAdd.length - res.skippedDuplicates;
            if (res.skippedDuplicates > 0) {
              return `${added} budget disalin (${res.skippedDuplicates} duplikat dilewati otomatis).`;
            }
            return `${added} budget berhasil disalin.`;
          }
        );
      },
    });
  };

  // Budget Plans CRUD
  const handleSavePlan = (plan: BudgetPlan, isEdit: boolean) => {
    setConfirmState({
      open: true,
      title: isEdit
        ? 'Perbarui Rencana Anggaran?'
        : 'Simpan Rencana Anggaran ke Sheets?',
      message: `Data akan digabung otomatis dengan tab "${SHEET_TABS.budgetPlans}".`,
      details: [
        `${plan.nama} (${plan.periode})`,
        `Target: ${formatIDR(plan.target)} · Realisasi: ${formatIDR(
          plan.realisasiManual
        )}`,
      ],
      confirmLabel: isEdit ? 'Perbarui Rencana' : 'Simpan Rencana',
      onConfirm: async () => {
        await executeSheetMutation(
          async (tk, id) => {
            const res = await mergeBudgetPlansInSheet(tk, id, data.budgetPlans, {
              type: 'upsert',
              item: plan,
            });
            setData((prev) => ({ ...prev, budgetPlans: res.items }));
            return res;
          },
          (res) =>
            res.partnerChanged
              ? 'Rencana anggaran tersimpan & digabung dengan data terbaru.'
              : 'Rencana anggaran tersimpan ke Google Sheets.'
        );
      },
    });
  };

  const handleDeletePlan = (plan: BudgetPlan) => {
    setConfirmState({
      open: true,
      title: 'Hapus Rencana Anggaran?',
      message: `Rencana "${plan.nama}" akan dihapus permanen dari tab "${SHEET_TABS.budgetPlans}".`,
      confirmLabel: 'Hapus Rencana',
      tone: 'danger',
      onConfirm: async () => {
        await executeSheetMutation(
          async (tk, id) => {
            const res = await mergeBudgetPlansInSheet(tk, id, data.budgetPlans, {
              type: 'delete',
              id: plan.id,
            });
            setData((prev) => ({ ...prev, budgetPlans: res.items }));
            return res;
          },
          'Rencana anggaran dihapus dari Google Sheets.'
        );
      },
    });
  };

  const existingCategories = useMemo(
    () => Array.from(new Set(data.transactions.map((t) => t.kategori))),
    [data.transactions]
  );

  const openAddTxModal = (type: TransactionType = 'pengeluaran') => {
    setEditingTx(null);
    setTxDefaultType(type);
    setTxModalOpen(true);
  };

  const openEditTxModal = (tx: Transaction) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  // Auth loading state
  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <RefreshCw className="h-4 w-4 animate-spin text-teal-700" />
          <span>Memeriksa sesi Google...</span>
        </div>
      </div>
    );
  }

  // Signed-out state (no fake data)
  if (needsAuth) {
    return (
      <>
        <SignedOutLanding
          onSignIn={() => handleLogin(false)}
          onRedirectSignIn={handleRedirectLogin}
          onSwitchAccount={() => handleLogin(true)}
          isSigningIn={isLoggingIn}
          notice={authNotice}
          rememberedEmail={rememberedEmail}
          showRedirectOption={!isInIframe() && (isStandalonePWA() || Boolean(authNotice))}
        />
        <OfflineBanner />
      </>
    );
  }

  // Authenticated, but no spreadsheet linked yet
  if (!sheetMeta) {
    if (loadingSheet) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="flex items-center gap-3 text-sm text-slate-600">
            <RefreshCw className="h-4 w-4 animate-spin text-teal-700" />
            <span>Memuat data dari Google Sheets...</span>
          </div>
        </div>
      );
    }
    return (
      <>
        <SpreadsheetSetupView
          userEmail={user?.email ?? null}
          userName={user?.displayName ?? null}
          busy={setupBusy}
          error={setupError}
          onCreateNew={handleCreateSpreadsheet}
          onConnectExisting={handleConnectExisting}
          onLogout={handleLogout}
        />
        <ConfirmDialog
          state={confirmState}
          onClose={() => setConfirmState(null)}
        />
        <OfflineBanner />
      </>
    );
  }

  const activeNavLabel =
    NAV_ITEMS.find((i) => i.id === activeNav)?.label ?? 'Ringkasan';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 no-print ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <span className="text-lg font-bold tracking-tight text-slate-900">
            KasKu
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveNav(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-900">
              {user?.displayName || 'Pengguna Google'}
            </p>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
          </div>
          <PWAInstallButton variant="sidebar" label="Pasang di HP" />
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="lg:pl-60 flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">KasKu</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loadingSheet}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
              title="Muat ulang dari Google Sheets"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingSheet ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Sinkron</span>
            </button>
            <button
              type="button"
              onClick={() => openAddTxModal('pengeluaran')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Catat Transaksi
            </button>
          </div>
        </header>

        {/* Inline Session Expired Reconnect Banner */}
        {sessionExpired && (
          <div className="mx-4 mt-4 sm:mx-6 lg:mx-8 no-print">
            <div className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 sm:items-center">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 sm:mt-0" />
                <span>
                  Sesi Google Sheets berakhir (otomatis setiap ±1 jam untuk
                  keamanan). Data kamu tetap tampil — ketuk{' '}
                  <strong>Sambungkan Ulang</strong> untuk melanjutkan simpan &
                  sinkronisasi.
                </span>
              </div>
              <button
                type="button"
                onClick={handleReconnect}
                disabled={isReconnecting}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-900 disabled:opacity-60 whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    isReconnecting ? 'animate-spin' : ''
                  }`}
                />
                {isReconnecting ? 'Menyambungkan...' : 'Sambungkan Ulang'}
              </button>
            </div>
          </div>
        )}

        {/* Inline Toast Banner */}
        {toast && (
          <div className="mx-4 mt-4 sm:mx-6 lg:mx-8 no-print">
            <div
              className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs font-medium ${
                toast.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              <div className="flex items-center gap-2">
                {toast.kind === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
                )}
                <span>{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-slate-500 hover:text-slate-900"
                aria-label="Tutup notifikasi"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Inline Daily Reminder Banner */}
        {reminderIsDue && (
          <div className="mx-4 mt-4 sm:mx-6 lg:mx-8 no-print">
            <div className="flex flex-col gap-3 rounded-lg border border-teal-200 bg-teal-50/80 px-4 py-3 text-xs text-teal-950 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 sm:items-center">
                <Bell className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 sm:mt-0" />
                <span>
                  Pengingat pukul <strong>{reminderSettings.time}</strong>: belum
                  ada transaksi yang dicatat hari ini. Yuk catat pemasukan atau
                  pengeluaranmu!
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openAddTxModal('pengeluaran')}
                  className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                >
                  Catat Sekarang
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateReminderSettings({
                      ...reminderSettings,
                      lastDismissedDate: todayISO,
                    })
                  }
                  className="rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-50 whitespace-nowrap"
                >
                  Ingatkan Besok
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeNav === 'ringkasan' && (
            <OverviewView
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              accounts={data.accounts}
              transactions={data.transactions}
              budgets={data.budgets}
              budgetPlans={data.budgetPlans}
              loading={loadingSheet && data.accounts.length === 0 && data.transactions.length === 0}
              onAddTransaction={openAddTxModal}
              onNavigate={setActiveNav}
            />
          )}

          {activeNav === 'transaksi' && (
            <TransactionsView
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              accounts={data.accounts}
              transactions={data.transactions}
              onAdd={() => openAddTxModal('pengeluaran')}
              onEdit={openEditTxModal}
              onDelete={handleDeleteTransaction}
            />
          )}

          {activeNav === 'akun' && (
            <AccountsView
              accounts={data.accounts}
              transactions={data.transactions}
              onSaveAccount={handleSaveAccount}
              onToggleArchive={handleToggleArchiveAccount}
              onDeleteAccount={handleDeleteAccount}
            />
          )}

          {activeNav === 'budget' && (
            <BudgetsView
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              budgets={data.budgets}
              transactions={data.transactions}
              onSaveBudget={handleSaveBudget}
              onDeleteBudget={handleDeleteBudget}
              onCopyFromPreviousMonth={handleCopyBudgets}
            />
          )}

          {activeNav === 'rencana' && (
            <BudgetPlansView
              plans={data.budgetPlans}
              onSavePlan={handleSavePlan}
              onDeletePlan={handleDeletePlan}
            />
          )}

          {activeNav === 'laporan' && (
            <ReportsView
              selectedMonth={selectedMonth}
              accounts={data.accounts}
              transactions={data.transactions}
              budgets={data.budgets}
              budgetPlans={data.budgetPlans}
            />
          )}

          {activeNav === 'spreadsheet' && (
            <SpreadsheetSettingsView
              meta={sheetMeta}
              data={data}
              syncing={loadingSheet || setupBusy}
              reminderSettings={reminderSettings}
              onChangeReminderSettings={updateReminderSettings}
              onRefresh={handleRefresh}
              onCreateNew={handleCreateSpreadsheet}
              onSwitchSpreadsheet={handleConnectExisting}
              onDisconnect={handleDisconnectSheet}
            />
          )}
        </main>
      </div>

      <TransactionModal
        open={txModalOpen}
        initial={editingTx}
        defaultType={txDefaultType}
        accounts={data.accounts}
        existingCategories={existingCategories}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
        onGoToAccounts={() => setActiveNav('akun')}
      />

      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(null)}
      />
      <OfflineBanner />
    </div>
  );
}
