import React from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)]"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';

        const boxStyle = isSuccess
          ? 'bg-surface border-escrow-600/40 text-ink'
          : isError
          ? 'bg-surface border-crimson-600/40 text-ink'
          : 'bg-surface border-cobalt-600/40 text-ink';

        const iconColor = isSuccess
          ? 'text-escrow-700 bg-escrow-50'
          : isError
          ? 'text-crimson-700 bg-crimson-50'
          : 'text-cobalt-700 bg-cobalt-50';

        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            className={`border rounded-lg shadow-lg p-3.5 flex items-start gap-3 transition-all ${boxStyle}`}
          >
            <div className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${iconColor}`}>
              {isSuccess ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : isError ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <Info className="w-4 h-4" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-ink">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-ink-muted mt-0.5 leading-relaxed break-words">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Đóng thông báo"
              className="text-ink-soft hover:text-ink p-0.5 rounded transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
