import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalShellProps {
  open: boolean;
  title: string;
  onClose: () => void;
  maxWidthClass?: string;
  children: ReactNode;
  footer?: ReactNode;
  disableClose?: boolean;
  titleId?: string;
}

interface ViewportMetrics {
  height: number;
  offsetTop: number;
}

let activeScrollLocks = 0;
let savedBodyOverflow = '';

function lockBodyScroll() {
  if (activeScrollLocks === 0) {
    const current = document.body.style.overflow;
    savedBodyOverflow = current === 'hidden' ? '' : current;
    document.body.style.overflow = 'hidden';
  }
  activeScrollLocks += 1;
}

function unlockBodyScroll() {
  if (activeScrollLocks <= 0) return;
  activeScrollLocks -= 1;
  if (activeScrollLocks === 0) {
    document.body.style.overflow = savedBodyOverflow;
    savedBodyOverflow = '';
  }
}

/**
 * Keyboard-safe responsive modal wrapper.
 * Tracks window.visualViewport so content never gets clipped behind mobile
 * soft keyboards (including inside embedded iframes).
 */
export function ModalShell({
  open,
  title,
  onClose,
  maxWidthClass = 'max-w-lg',
  children,
  footer,
  disableClose = false,
  titleId,
}: ModalShellProps) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);
  const [viewport, setViewport] = useState<ViewportMetrics | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
    disableCloseRef.current = disableClose;
  }, [onClose, disableClose]);

  useEffect(() => {
    if (!open) return;

    const updateViewport = () => {
      const vv = window.visualViewport;
      if (vv) {
        setViewport({
          height: Math.round(vv.height),
          offsetTop: Math.round(vv.offsetTop),
        });
      } else {
        setViewport({
          height: window.innerHeight,
          offsetTop: 0,
        });
      }
    };

    updateViewport();

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', updateViewport);
      vv.addEventListener('scroll', updateViewport);
    }
    window.addEventListener('resize', updateViewport);

    lockBodyScroll();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableCloseRef.current) {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      if (vv) {
        vv.removeEventListener('resize', updateViewport);
        vv.removeEventListener('scroll', updateViewport);
      }
      window.removeEventListener('resize', updateViewport);
      unlockBodyScroll();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const container = bodyRef.current;
    if (!container) return;

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        // Wait briefly for Android/iOS soft keyboard animation to finish
        window.setTimeout(() => {
          target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }, 180);
      }
    };

    container.addEventListener('focusin', handleFocusIn);
    return () => container.removeEventListener('focusin', handleFocusIn);
  }, [open]);

  if (!open) return null;

  const isCompactKeyboard = viewport !== null && viewport.height < 520;

  return (
    <div
      className="fixed inset-x-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/45 p-2.5 sm:p-4 no-print"
      style={{
        top: viewport ? `${viewport.offsetTop}px` : 0,
        height: viewport ? `${viewport.height}px` : '100dvh',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className={`flex w-full ${maxWidthClass} flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl`}
        style={{
          maxHeight: viewport
            ? `${Math.max(220, viewport.height - 20)}px`
            : 'calc(100dvh - 24px)',
        }}
      >
        {/* Header - stays pinned */}
        <div
          className={`flex shrink-0 items-center justify-between border-b border-slate-200 px-4 sm:px-6 ${
            isCompactKeyboard ? 'py-2.5' : 'py-3.5 sm:py-4'
          }`}
        >
          <h2
            id={titleId}
            className="text-sm sm:text-base font-semibold text-slate-900 truncate pr-2"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={disableClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 shrink-0"
            aria-label="Tutup dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body - automatically scrolls focused input into view */}
        <div
          ref={bodyRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {children}
        </div>

        {/* Footer - stays pinned when provided */}
        {footer && (
          <div
            className={`shrink-0 border-t border-slate-200 bg-white px-4 sm:px-6 ${
              isCompactKeyboard ? 'py-2.5' : 'py-3.5'
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
