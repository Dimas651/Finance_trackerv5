import { useMemo, useState, FormEvent } from 'react';
import { Plus, Pencil, Trash2, Archive, RotateCcw } from 'lucide-react';
import { ModalShell } from './ModalShell';
import {
  ACCOUNT_COLORS,
  ACCOUNT_TYPES,
  type Account,
  type AccountType,
  type Transaction,
} from '../types/finance';
import { calculateAccountBalance, formatIDR, generateId } from '../utils/format';

interface AccountsViewProps {
  accounts: Account[];
  transactions: Transaction[];
  onSaveAccount: (account: Account, isEdit: boolean) => void;
  onToggleArchive: (account: Account) => void;
  onDeleteAccount: (account: Account) => void;
}

export function AccountsView({
  accounts,
  transactions,
  onSaveAccount,
  onToggleArchive,
  onDeleteAccount,
}: AccountsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [nama, setNama] = useState('');
  const [tipe, setTipe] = useState<AccountType>('Bank');
  const [saldoAwal, setSaldoAwal] = useState('0');
  const [nomorRef, setNomorRef] = useState('');
  const [warna, setWarna] = useState<string>(ACCOUNT_COLORS[0]);
  const [catatan, setCatatan] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enriched = useMemo(() => {
    return accounts.map((a) => ({
      account: a,
      saldo: calculateAccountBalance(a, transactions),
      txCount: transactions.filter(
        (t) => t.akunId === a.id || t.tujuanAkunId === a.id
      ).length,
    }));
  }, [accounts, transactions]);

  const activeItems = enriched.filter((x) => x.account.aktif);
  const archivedItems = enriched.filter((x) => !x.account.aktif);
  const totalActiveBalance = activeItems.reduce((s, x) => s + x.saldo, 0);

  const openNew = () => {
    setEditing(null);
    setNama('');
    setTipe('Bank');
    setSaldoAwal('0');
    setNomorRef('');
    setWarna(ACCOUNT_COLORS[0]);
    setCatatan('');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditing(acc);
    setNama(acc.nama);
    setTipe(acc.tipe);
    setSaldoAwal(String(acc.saldoAwal));
    setNomorRef(acc.nomorRef);
    setWarna(acc.warna || ACCOUNT_COLORS[0]);
    setCatatan(acc.catatan);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!nama.trim()) {
      setError('Nama akun wajib diisi.');
      return;
    }
    const parsedInitial = Number(saldoAwal);
    if (!Number.isFinite(parsedInitial)) {
      setError('Saldo awal harus berupa angka valid.');
      return;
    }
    onSaveAccount(
      {
        id: editing?.id ?? generateId('acc'),
        nama: nama.trim(),
        tipe,
        saldoAwal: Math.round(parsedInitial),
        nomorRef: nomorRef.trim(),
        warna,
        catatan: catatan.trim(),
        aktif: editing ? editing.aktif : true,
      },
      Boolean(editing)
    );
    setModalOpen(false);
  };

  const visibleList = showArchived ? archivedItems : activeItems;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Custom Akun
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Kelola rekening bank, e-wallet, dompet tunai, kartu kredit, hingga
            akun investasi
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Akun
        </button>
      </div>

      {/* Summary & view switcher */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Total Saldo Akun Aktif
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatIDR(totalActiveBalance)}
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              !showArchived
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Aktif ({activeItems.length})
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              showArchived
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Arsip ({archivedItems.length})
          </button>
        </div>
      </div>

      {visibleList.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-800">
            {showArchived ? 'Tidak ada akun yang diarsipkan' : 'Belum ada akun'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {showArchived
              ? 'Akun yang diarsipkan akan tampil di sini.'
              : 'Tambahkan akun seperti BCA, Mandiri, GoPay, OVO, atau Tunai untuk mulai mencatat saldo.'}
          </p>
          {!showArchived && (
            <button
              type="button"
              onClick={openNew}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Akun Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleList.map(({ account, saldo, txCount }) => (
            <div
              key={account.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: account.warna || '#0f766e' }}
                    />
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-slate-900 truncate">
                        {account.nama}
                      </h2>
                      <p className="text-xs text-slate-500 truncate">
                        {account.tipe}
                        {account.nomorRef ? ` · ${account.nomorRef}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(account)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                      aria-label="Ubah akun"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleArchive(account)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                      aria-label={account.aktif ? 'Arsipkan akun' : 'Aktifkan akun'}
                      title={account.aktif ? 'Arsipkan akun' : 'Aktifkan akun'}
                    >
                      {account.aktif ? (
                        <Archive className="h-3.5 w-3.5" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAccount(account)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                      aria-label="Hapus akun"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p
                  className={`mt-5 font-mono text-xl font-semibold tabular-nums ${
                    saldo < 0 ? 'text-red-700' : 'text-slate-900'
                  }`}
                >
                  {formatIDR(saldo)}
                </p>
                <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  Saldo awal: {formatIDR(account.saldoAwal)} · {txCount}{' '}
                  transaksi
                </p>
              </div>

              {account.catatan && (
                <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  {account.catatan}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <ModalShell
        open={modalOpen}
        title={editing ? 'Ubah Akun' : 'Tambah Akun Custom'}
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
              form="account-form"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              {editing ? 'Simpan Perubahan' : 'Simpan Akun'}
            </button>
          </div>
        }
      >
        <form id="account-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Nama Akun
            </label>
            <input
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: BCA Utama, GoPay, Dompet Tunai"
              required
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Jenis Akun
              </label>
              <select
                value={tipe}
                onChange={(e) => setTipe(e.target.value as AccountType)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 outline-none focus:border-teal-600"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Saldo Awal (Rp)
              </label>
              <input
                type="number"
                inputMode="numeric"
                step={1}
                value={saldoAwal}
                onChange={(e) => setSaldoAwal(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-base sm:text-sm tabular-nums text-slate-900 outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Nomor / Referensi (opsional)
            </label>
            <input
              type="text"
              value={nomorRef}
              onChange={(e) => setNomorRef(e.target.value)}
              placeholder="Contoh: •••• 4821 atau 0812xxxx"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-base sm:text-xs text-slate-900 outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Warna Penanda
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {ACCOUNT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setWarna(hex)}
                  className={`h-7 w-7 rounded-full border-2 transition-transform ${
                    warna === hex
                      ? 'scale-110 border-slate-900'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Pilih warna ${hex}`}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Catatan (opsional)
            </label>
            <input
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Kegunaan akun, misalnya dana operasional"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm text-slate-900 outline-none focus:border-teal-600"
            />
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
