export interface ReminderSettings {
  enabled: boolean;
  /** 24-hour HH:MM format, e.g. "20:00" */
  time: string;
  /** YYYY-MM-DD when the in-app reminder banner was dismissed */
  lastDismissedDate: string;
  /** YYYY-MM-DD when a browser notification was last fired */
  lastNotifiedDate: string;
}

const STORAGE_KEY = 'kasku_daily_reminder_v1';

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: false,
  time: '20:00',
  lastDismissedDate: '',
  lastNotifiedDate: '',
};

export function loadReminderSettings(): ReminderSettings {
  if (typeof window === 'undefined') return DEFAULT_REMINDER_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_REMINDER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
    const validTime =
      typeof parsed.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time)
        ? parsed.time
        : DEFAULT_REMINDER_SETTINGS.time;
    return {
      enabled: Boolean(parsed.enabled),
      time: validTime,
      lastDismissedDate:
        typeof parsed.lastDismissedDate === 'string'
          ? parsed.lastDismissedDate
          : '',
      lastNotifiedDate:
        typeof parsed.lastNotifiedDate === 'string'
          ? parsed.lastNotifiedDate
          : '',
    };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

export function saveReminderSettings(settings: ReminderSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function isReminderTimePassed(time: string, now = new Date()): boolean {
  const [hStr, mStr] = time.split(':');
  const targetH = Number(hStr);
  const targetM = Number(mStr);
  if (!Number.isFinite(targetH) || !Number.isFinite(targetM)) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetH * 60 + targetM;
  return nowMinutes >= targetMinutes;
}

export async function sendBrowserReminderNotification(
  title: string,
  body: string
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const options: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: 'kasku-daily-reminder',
    renotify: true,
  } as NotificationOptions;

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, options);
        return true;
      }
    }
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

const pad2 = (n: number) => String(n).padStart(2, '0');

function formatLocalICSDate(date: Date, hour: number, minute: number): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(
    date.getDate()
  )}T${pad2(hour)}${pad2(minute)}00`;
}

function formatUTCStamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(
    date.getUTCDate()
  )}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(
    date.getUTCSeconds()
  )}Z`;
}

/**
 * Generates and downloads a recurring daily .ics calendar event with a 0-minute alarm.
 * Works natively in Google Calendar, Apple Calendar, and Android Calendar so reminders
 * fire reliably even when the browser or PWA is completely closed.
 */
export function downloadDailyReminderICS(time: string, appUrl?: string): void {
  const [hStr, mStr] = time.split(':');
  const hour = Number.isFinite(Number(hStr)) ? Number(hStr) : 20;
  const minute = Number.isFinite(Number(mStr)) ? Number(mStr) : 0;

  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dtStart = formatLocalICSDate(startDate, hour, minute);

  const endTotalMinutes = hour * 60 + minute + 10;
  const endHour = Math.floor(endTotalMinutes / 60) % 24;
  const endMinute = endTotalMinutes % 60;
  const endDate = new Date(startDate);
  if (endTotalMinutes >= 24 * 60) {
    endDate.setDate(endDate.getDate() + 1);
  }
  const dtEnd = formatLocalICSDate(endDate, endHour, endMinute);

  const resolvedUrl =
    appUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  const description = resolvedUrl
    ? `Waktunya mencatat pemasukan dan pengeluaran hari ini di KasKu.\\nBuka aplikasi: ${resolvedUrl}`
    : 'Waktunya mencatat pemasukan dan pengeluaran hari ini di KasKu.';

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KasKu//Daily Transaction Reminder//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:kasku-daily-reminder-${pad2(hour)}${pad2(minute)}@kasku.app`,
    `DTSTAMP:${formatUTCStamp(now)}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:Catat Transaksi Harian — KasKu',
    `DESCRIPTION:${description}`,
    ...(resolvedUrl ? [`URL:${resolvedUrl}`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Waktunya mencatat transaksi hari ini di KasKu!',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `pengingat-kasku-${pad2(hour)}${pad2(minute)}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
