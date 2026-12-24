import { useEffect, useState, FormEvent } from 'react';
import { ModalShell } from './ModalShell';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type Account,
  type Transaction,
  type TransactionType,
} from '../types/finance';
import { generateId, getTodayISO } from '../utils/format';

interface TransactionModalProps {
  open: boolean;
  initial?: Transaction | null;
  defaultType?: TransactionType;
  accounts: Account[];
  existingCategories: string[];
  onClose: () => void;
  onSave: (tx: Transaction, isEdit: boolean) => void;
  onGoToAccounts: () => void;
}

export function TransactionModal({
  open,
  initial,
  defaultType = 'pengeluaran',
  accounts,
  existingCategories,
  onClose,
  onSave,
  onGoToAccounts,
}: TransactionModalProps) {
  const activeAccounts = accounts.filter((a) => a.aktif);
  const [tipe, setTipe] = useState<TransactionType>(defaultType);
  const [tanggal, setTanggal] = useState(getTodayISO());
  const [kategori, setKategori] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [useCustomCat, setUseCustomCat] = useState(false);
  const [akunId, setAkunId] = useState('');
  const [tujuanAkunId, setTujuanAkunId] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initial) {
      setTipe(initial.tipe);
      setTanggal(initial.tanggal || getTodayISO());
      setAkunId(initial.akunId || activeAccounts[0]?.id || '');
      setTujuanAkunId(initial.tujuanAkunId || '');
      setDeskripsi(initial.deskripsi);
      setJumlah(String(initial.jumlah));
      setCatatan(initial.catatan);
      const presetList =
        initial.tipe === 'pemasukan'
          ? [...INCOME_CATEGORIES]
          : [...EXPENSE_CATEGORIES];
      if (initial.tipe !== 'transfer' && !presetList.includes(initial.kategori as never)) {
        setUseCustomCat(true);
        setCustomCategory(initial.kategori);
        setKategori('');
      } else {
        setUseCustomCat(false);
        setKategori(initial.kategori);
        setCustomCategory('');
      }
    } else {
      setTipe(defaultType);
      setTanggal(getTodayISO());
      setAkunId(activeAccounts[0]?.id || '');
      setTujuanAkunId(activeAccounts[1]?.id || '');
      setDeskripsi('');
      setJumlah('');
      setCatatan('');
      setUseCustomCat(false);
      setCustomCategory('');
      setKategori(
        defaultType === 'pemasukan'
          ? INCOME_CATEGORIES[0]
          : defaultType === 'transfer'
          ? 'Transfer Akun'
          : EXPENSE_CATEGORIES[0]
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, defaultType]);

  if (!open) return null;

  const baseCategories =
    tipe === 'pemasukan' ? [...INCOME_CATEGORIES] : [...EXPENSE_CATEGORIES];
  const mergedCategories = Array.from(
    new Set([...baseCategories, ...existingCategories.filter(Boolean)])
  );

  const handleTypeChange = (next: TransactionType) => {
    setTipe(next);
    setUseCustomCat(false);
    setCustomCategory('');
    if (next === 'pemasukan') {
      setKategori(INCOME_CATEGORIES[0]);
    } else if (next === 'pengeluaran') {
      setKategori(EXPENSE_CATEGORIES[0]);
    } else {
      setKategori('Transfer Akun');
      if (!tujuanAkunId || tujuanAkunId === akunId) {
        const other = activeAccounts.find((a) => a.id !== akunId);
        setTujuanAkunId(other?.id ?? '');
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (activeAccounts.length === 0) {
      setError('Buat minimal satu akun aktif terlebih dahulu.');
      return;
    }

    const amountNum = Number(jumlah.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setError('Nominal transaksi harus lebih dari Rp0.');
      return;
    }
    if (!tanggal) {
      setError('Pilih tanggal transaksi.');
      return;
    }
    if (!akunId) {
      setError('Pilih akun sumber.');
      return;
    }
    if (tipe === 'transfer') {
      if (!tujuanAkunId) {
        setError('Pilih akun tujuan transfer.');
        return;
      }
      if (tujuanAkunId === akunId) {
        setError('Akun asal dan akun tujuan transfer harus berbeda.');
        return;
      }
    }

    const finalCategory =
      tipe === 'transfer'
        ? 'Transfer Akun'
        : useCustomCat
        ? customCategory.trim() || 'Lainnya'
        : kategori.trim() || 'Lainnya';

    if (!deskripsi.trim()) {
      setError('Masukkan deskripsi singkat transaksi.');
      return;
    }

    onSave(
      {
        id: initial?.id ?? generateId('tx'),
        tanggal,
        tipe,
        kategori: finalCategory,
        akunId,
        tujuanAkunId: tipe === 'transfer' ? tujuanAkunId : '',
        deskripsi: deskripsi.trim(),
        jumlah: Math.round(amountNum),
        catatan: catatan.trim(),
      },
      Boolean(initial)
    );
  };

  return (
    <ModalShell
      open={open}
      title={initial ? 'Ubah Transaksi' : 'Catat Transaksi Baru'}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      footer={
        activeAccounts.length === 0 ? (
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToAccounts();
              }}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              Buat Akun Pertama
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              form="transaction-form"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              {initial ? 'Simpan Perubahan' : 'Simpan ke Sheets'}
            </button>
          </div>
        )
      }
    >
      {activeAccounts.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-600">
          Kamu belum memiliki akun aktif (Bank, E-Wallet, atau Tunai) untuk
          mencatat transaksi.
        </p>
      ) : (
        <form id="transaction-form" onSubmit={handleSubmit} className="space-y-4">
          {/* Segmented type selector */}
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'pengeluaran', label: 'Pengeluaran' },
                { id: 'pemasukan', label: 'Pemasukan' },
                { id: 'transfer', label: 'Transfer' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTypeChange(tab.id)}
                className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tipe === tab.id
                    ? tab.id === 'pemasukan'
                      ? 'bg-white text-emerald-800 shadow-sm'
                      : tab.id === 'pengeluaran'
                      ? 'bg-white text-red-700 shadow-sm'
                      : 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Nominal (Rp)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                placeholder="50000"
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-base sm:text-sm tabular-nums text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Tanggal
              </label>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-base sm:text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Deskripsi
            </label>
            <input
              type="text"
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder={
                tipe === 'pemasukan'
                  ? 'Contoh: Gaji bulanan, proyek desain'
                  : tipe === 'transfer'
                  ? 'Contoh: Top up e-wallet, pindah ke tabungan'
                  : 'Contoh: Belanja mingguan, bayar listrik'
              }
              required
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {tipe === 'transfer' ? 'Akun Asal' : 'Akun'}
              </label>
              <select
                value={akunId}
                onChange={(e) => setAkunId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
              >
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nama} ({a.tipe})
                  </option>
                ))}
              </select>
            </div>

            {tipe === 'transfer' ? (
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Akun Tujuan
                </label>
                <select
                  value={tujuanAkunId}
                  onChange={(e) => setTujuanAkunId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
                >
                  <option value="">Pilih akun tujuan</option>
                  {activeAccounts
                    .filter((a) => a.id !== akunId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nama} ({a.tipe})
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700">
                    Kategori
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
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
                  />
                ) : (
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
                  >
                    {mergedCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Catatan (opsional)
            </label>
            <textarea
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Nomor nota, keterangan tambahan, atau referensi"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base sm:text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </form>
      )}
    </ModalShell>
  );
}
