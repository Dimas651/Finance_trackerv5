import { useState } from 'react';
import { Bell, CalendarPlus, CheckCircle2 } from 'lucide-react';
import {
  downloadDailyReminderICS,
  sendBrowserReminderNotification,
  type ReminderSettings,
} from '../utils/reminder';

interface DailyReminderCardProps {
  settings: ReminderSettings;
  onChange: (next: ReminderSettings) => void;
}

export function DailyReminderCard({
  settings,
  onChange,
}: DailyReminderCardProps) {
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const supportsNotification =
    typeof window !== 'undefined' && 'Notification' in window;
  const permission = supportsNotification
    ? Notification.permission
    : 'unsupported';

  const handleToggle = () => {
    setFeedback(null);
    onChange({
      ...settings,
      enabled: !settings.enabled,
    });
  };

  const handleTimeChange = (nextTime: string) => {
    setFeedback(null);
    onChange({
      ...settings,
      time: nextTime || '20:00',
    });
  };

  const handleRequestOrTestNotification = async () => {
    setFeedback(null);
    if (!supportsNotification) {
      setFeedback({
        kind: 'error',
        text: 'Browser ini belum mendukung notifikasi web. Gunakan tombol Tambahkan ke Kalender HP di sebelah kanan.',
      });
      return;
    }

    let perm: NotificationPermission = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }

    if (perm !== 'granted') {
      setFeedback({
        kind: 'error',
        text: 'Izin notifikasi ditolak di browser. Kamu bisa mengaktifkannya di pengaturan situs Chrome, atau pakai Pengingat Kalender HP.',
      });
      return;
    }

    if (!settings.enabled) {
      onChange({ ...settings, enabled: true });
    }

    const ok = await sendBrowserReminderNotification(
      'Pengingat KasKu Aktif',
      `Pengingat harian akan muncul pukul ${settings.time} saat aplikasi dibuka atau aktif di browser.`
    );
    if (ok) {
      setFeedback({
        kind: 'success',
        text: 'Notifikasi tes berhasil dikirim! Pastikan izin notifikasi browser tetap aktif.',
      });
    } else {
      setFeedback({
        kind: 'error',
        text: 'Browser membatasi notifikasi langsung. Gunakan tombol Tambahkan ke Kalender HP agar pengingat selalu berbunyi tepat waktu.',
      });
    }
  };

  const handleDownloadICS = () => {
    downloadDailyReminderICS(settings.time);
    setFeedback({
      kind: 'success',
      text: `File pengingat harian pukul ${settings.time} diunduh. Buka file tersebut untuk menyimpannya ke Google Calendar / Kalender HP.`,
    });
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Pengingat Harian Catat Transaksi
            </h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-600">
              Atur jam pengingat setiap hari (bawaan pukul <strong>20:00</strong>
              ). Pengingat di dalam aplikasi & notifikasi browser aktif saat
              KasKu dibuka. Agar alarm <strong>pasti berbunyi di HP</strong>{' '}
              meskipun aplikasi sedang ditutup, tambahkan juga ke Kalender HP.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggle}
          className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start ${
            settings.enabled
              ? 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {settings.enabled ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Pengingat Aktif
            </>
          ) : (
            'Aktifkan Pengingat'
          )}
        </button>
      </div>

      <div className="mt-5 flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label
              htmlFor="reminder-time-input"
              className="block text-xs font-medium text-slate-700"
            >
              Jam Pengingat (Harian)
            </label>
            <input
              id="reminder-time-input"
              type="time"
              value={settings.time}
              onChange={(e) => handleTimeChange(e.target.value)}
              className="mt-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <button
            type="button"
            onClick={handleRequestOrTestNotification}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Bell className="h-3.5 w-3.5" />
            {permission === 'granted'
              ? 'Kirim Tes Notifikasi'
              : 'Izinkan Notifikasi Browser'}
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownloadICS}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <CalendarPlus className="h-3.5 w-3.5" />
          Tambahkan ke Kalender HP (.ics)
        </button>
      </div>

      {feedback && (
        <p
          className={`mt-3 text-xs font-medium ${
            feedback.kind === 'success' ? 'text-emerald-700' : 'text-red-700'
          }`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}
