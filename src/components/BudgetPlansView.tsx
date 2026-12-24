import { useMemo, useState, FormEvent } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { ModalShell } from './ModalShell';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type BudgetPlan,
  type BudgetPlanStatus,
  type BudgetPlanType,
} from '../types/finance';
import {
  formatCompactIDR,
  formatDateID,
  formatIDR,
  generateId,
} from '../utils/format';

interface BudgetPlansViewProps {
  plans: BudgetPlan[];
  onSavePlan: (plan: BudgetPlan, isEdit: boolean) => void;
  onDeletePlan: (plan: BudgetPlan) => void;
}

const PLAN_STATUSES: BudgetPlanStatus[] = [
  'Direncanakan',
  'Berjalan',
  'Tercapai',
  'Ditunda',
];

export function BudgetPlansView({
  plans,
  onSavePlan,
  onDeletePlan,
}: BudgetPlansViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetPlan | null>(null);
  const [typeFilter, setTypeFilter] = useState<'semua' | BudgetPlanType>('semua');

  const [nama, setNama] = useState('');
  const [periode, setPeriode] = useState('Q1 2027');
  const [tipe, setTipe] = useState<BudgetPlanType>('tabungan');
  const [kategori, setKategori] = useState('Tabungan & Dana Darurat');
  const [target, setTarget] = useState('');
  const [realisasiManual, setRealisasiManual] = useState('0');
  const [jatuhTempo, setJatuhTempo] = useState('');
  const [status, setStatus] = useState<BudgetPlanStatus>('Direncanakan');
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      plans.filter((p) => (typeFilter === 'semua' ? true : p.tipe === typeFilter)),
    [plans, typeFilter]
  );

  const totals = useMemo(() => {
    const totalTarget = filtered.reduce((s, p) => s + p.target, 0);
    const totalRealisasi = filtered.reduce((s, p) => s + p.realisasiManual, 0);
    const pct = totalTarget > 0 ? (totalRealisasi / totalTarget) * 100 : 0;
    return { totalTarget, totalRealisasi, pct };
  }, [filtered]);

  const chartData = useMemo(
    () =>
      filtered.slice(0, 8).map((p) => ({
        nama: p.nama.length > 16 ? `${p.nama.slice(0, 14)}…` : p.nama,
        target: p.target,
        realisasi: p.realisasiManual,
      })),
    [filtered]
  );

  const openNew = () => {
    setEditing(null);
    setNama('');
    setPeriode('Q1 2027');
    setTipe('tabungan');
    setKategori('Dana Darurat');
    setTarget('');
    setRealisasiManual('0');
    setJatuhTempo('');
    setStatus('Direncanakan');
    setCatatan('');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (p: BudgetPlan) => {
    setEditing(p);
    setNama(p.nama);
    setPeriode(p.periode);
    setTipe(p.tipe);
    setKategori(p.kategori);
    setTarget(String(p.target));
    setRealisasiManual(String(p.realisasiManual));
    setJatuhTempo(p.jatuhTempo);
    setStatus(p.status);
    setCatatan(p.catatan);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!nama.trim()) {
      setError('Nama rencana anggaran wajib diisi.');
      return;
    }
    const numTarget = Number(target);
    const numRealisasi = Number(realisasiManual);
    if (!Number.isFinite(numTarget) || numTarget <= 0) {
      setError('Target anggaran harus lebih dari Rp0.');
      return;
    }
    if (!Number.isFinite(numRealisasi) || numRealisasi < 0) {
      setError('Nominal realisasi tidak boleh negatif.');
      return;
    }

    onSavePlan(
      {
        id: editing?.id ?? generateId('plan'),
        nama: nama.trim(),
        periode: periode.trim() || '-',
        tipe,
        kategori: kategori.trim() || 'Umum',
        target: Math.round(numTarget),
        realisasiManual: Math.round(numRealisasi),
        jatuhTempo,
        status,
        catatan: catatan.trim(),
      },
      Boolean(editing)
    );
    setModalOpen(false);
  };

  const categoryHints =
    tipe === 'pemasukan'
      ? [...INCOME_CATEGORIES]
      : tipe === 'tabungan'
      ? ['Dana Darurat', 'Investasi', 'Liburan', 'Pendidikan', 'Rumah', 'Kendaraan', 'Lainnya']
      : [...EXPENSE_CATEGORIES];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Rencana Anggaran
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Susun target alokasi dana, proyek, pemasukan, dan tabungan beserta
            tenggat waktunya
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Rencana
        </button>
      </div>

      {/* Summary & Filter */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Target</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatIDR(totals.totalTarget)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Realisasi</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-teal-800 tabular-nums">
            {formatIDR(totals.totalRealisasi)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">
            Progres Keseluruhan
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totals.pct.toFixed(1)}%
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'semua', label: 'Semua' },
              { id: 'tabungan', label: 'Tabungan' },
              { id: 'pengeluaran', label: 'Pengeluaran' },
              { id: 'pemasukan', label: 'Pemasukan' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                typeFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          {filtered.length} rencana
        </span>
      </div>

      {chartData.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-900">
            Perbandingan Target vs Realisasi
          </h2>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="nama"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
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
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="target"
                  name="Target"
                  fill="#94a3b8"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="realisasi"
                  name="Realisasi"
                  fill="#0f766e"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-800">
            Belum ada rencana anggaran
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Buat rencana untuk dana darurat, renovasi, liburan, target omzet,
            atau kebutuhan besar lainnya.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Buat Rencana Pertama
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-4 py-3">Rencana</th>
                  <th className="px-4 py-3 whitespace-nowrap">Periode</th>
                  <th className="px-4 py-3 whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    Realisasi
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    Target
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    Progres
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const pct = p.target > 0 ? (p.realisasiManual / p.target) * 100 : 0;
                  const statusColor =
                    p.status === 'Tercapai'
                      ? 'text-emerald-700'
                      : p.status === 'Berjalan'
                      ? 'text-teal-800'
                      : p.status === 'Ditunda'
                      ? 'text-amber-700'
                      : 'text-slate-600';

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{p.nama}</p>
                        <p className="text-xs text-slate-500">
                          {p.tipe === 'tabungan'
                            ? 'Tabungan'
                            : p.tipe === 'pemasukan'
                            ? 'Pemasukan'
                            : 'Pengeluaran'}{' '}
                          · {p.kategori}
                          {p.jatuhTempo
                            ? ` · Tenggat ${formatDateID(p.jatuhTempo)}`
                            : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {p.periode}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${statusColor}`}
                      >
                        {p.status}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-800 tabular-nums whitespace-nowrap">
                        {formatIDR(p.realisasiManual)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatIDR(p.target)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-teal-600"
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                          <span className="w-10 text-slate-600">
                            {pct.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            aria-label="Ubah rencana"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePlan(p)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                            aria-label="Hapus rencana"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ModalShell
        open={modalOpen}
        title={editing ? 'Ubah Rencana Anggaran' : 'Tambah Rencana Anggaran'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-lg"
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
              form="budget-plan-form"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              {editing ? 'Simpan Perubahan' : 'Simpan Rencana'}
            </button>
          </div>
        }
      >
        <form id="budget-plan-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Nama Rencana
            </label>
            <input
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Dana Darurat 6 Bulan, Liburan Keluarga"
              required
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base sm:text-sm outline-none focus:border-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Jenis Rencana
              </label>
              <select
                value={tipe}
                onChange={(e) => setTipe(e.target.value as BudgetPlanType)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm outline-none focus:border-teal-600"
              >
                <option value="tabungan">Tabungan / Target Dana</option>
                <option value="pengeluaran">Rencana Pengeluaran</option>
                <option value="pemasukan">Target Pemasukan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BudgetPlanStatus)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm outline-none focus:border-teal-600"
              >
                {PLAN_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Periode
              </label>
              <input
                type="text"
                value={periode}
                onChange={(e) => setPeriode(e.target.value)}
                placeholder="Contoh: 2027, Q1 2027"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base sm:text-sm outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Kategori
              </label>
              <input
                type="text"
                list="plan-category-hints"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base sm:text-sm outline-none focus:border-teal-600"
              />
              <datalist id="plan-category-hints">
                {categoryHints.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Target Anggaran (Rp)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-base sm:text-sm tabular-nums outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Realisasi Saat Ini (Rp)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={realisasiManual}
                onChange={(e) => setRealisasiManual(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-base sm:text-sm tabular-nums outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Target Tanggal / Tenggat (opsional)
            </label>
            <input
              type="date"
              value={jatuhTempo}
              onChange={(e) => setJatuhTempo(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-base sm:text-sm outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Catatan (opsional)
            </label>
            <textarea
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Strategi pencapaian atau rincian biaya"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-base sm:text-sm outline-none focus:border-teal-600"
            />
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
