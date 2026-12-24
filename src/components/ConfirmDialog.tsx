import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ConfirmState } from '../types/finance';
import { ModalShell } from './ModalShell';

interface ConfirmDialogProps {
  state: ConfirmState | null;
  onClose: () => void;
}

export function ConfirmDialog({ state, onClose }: ConfirmDialogProps) {
  const [submitting, setSubmitting] = useState(false);

  if (!state?.open) return null;

  const isDanger = state.tone === 'danger';

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await state.onConfirm();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={state.open}
      title={state.title}
      titleId="confirm-dialog-title"
      onClose={onClose}
      maxWidthClass="max-w-md"
      disableClose={submitting}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {state.cancelLabel ?? 'Batal'}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
              isDanger
                ? 'bg-red-700 hover:bg-red-800'
                : 'bg-teal-700 hover:bg-teal-800'
            }`}
          >
            {submitting ? 'Memproses...' : state.confirmLabel}
          </button>
        </div>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            isDanger ? 'bg-red-50 text-red-700' : 'bg-teal-50 text-teal-700'
          }`}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <p className="text-sm leading-relaxed text-slate-600">{state.message}</p>
      </div>

      {state.details && state.details.length > 0 && (
        <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-xs text-slate-600">
          {state.details.map((line, i) => (
            <li key={i} className="font-mono tabular-nums leading-snug break-words">
              {line}
            </li>
          ))}
        </ul>
      )}
    </ModalShell>
  );
}
