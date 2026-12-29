import { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ModalShell } from './ModalShell';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'outline' | 'sidebar';
  showManualGuideFallback?: boolean;
  label?: string;
}

export function PWAInstallButton({
  variant = 'outline',
  showManualGuideFallback = false,
  label = 'Pasang di HP',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const buttonClasses =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0'
      : variant === 'sidebar'
      ? 'flex w-full items-center justify-center gap-2 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 whitespace-nowrap'
      : 'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0';

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  if (!isInstallable && !isIOS && !showManualGuideFallback) {
    return null;
  }

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        {isInstallable ? (
          <Download className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>{isInstallable ? label : 'Cara Pasang di HP'}</span>
      </button>

      <ModalShell
        open={showGuide}
        title="Pasang KasKu di Layar Utama HP"
        onClose={() => setShowGuide(false)}
        maxWidthClass="max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Mengerti
          </button>
        }
      >
        {isIOS ? (
          <ol className="space-y-2.5 text-sm leading-relaxed text-slate-700 list-decimal list-inside">
            <li>
              Pastikan aplikasi dibuka langsung di <strong>Safari</strong>{' '}
              (bukan di dalam preview aplikasi lain).
            </li>
            <li>
              Ketuk ikon <strong>Bagikan (Share)</strong> di bilah bawah Safari.
            </li>
            <li>
              Gulir ke bawah lalu pilih{' '}
              <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
            </li>
            <li>
              Ketuk <strong>Tambah</strong>, ikon <strong>KasKu</strong> akan
              muncul seperti aplikasi biasa.
            </li>
          </ol>
        ) : (
          <div className="space-y-3 text-sm leading-relaxed text-slate-700">
            <p>
              Untuk memasang <strong>KasKu</strong> di HP Android lewat Chrome:
            </p>
            <ol className="space-y-2 list-decimal list-inside">
              <li>
                Buka <strong>link aplikasi KasKu</strong> langsung di tab
                Chrome (bukan di dalam preview Google AI Studio).
              </li>
              <li>
                Ketuk ikon menu <strong>⋮ (titik tiga)</strong> di kanan atas
                Chrome.
              </li>
              <li>
                Pilih <strong>Instal aplikasi</strong> atau{' '}
                <strong>Tambahkan ke layar utama</strong>.
              </li>
            </ol>
            <p className="text-xs text-slate-500">
              Jika tombol Instal sudah muncul otomatis di aplikasi, kamu bisa
              langsung menekannya tanpa membuka menu Chrome.
            </p>
          </div>
        )}
      </ModalShell>
    </>
  );
}
