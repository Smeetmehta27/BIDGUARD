import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ type, title, message }: Omit<ToastMessage, 'id'>) => {
      const id = 'toast-' + Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { id, type, title, message }]);

      setTimeout(() => {
        removeToast(id);
      }, 4500);
    },
    [removeToast]
  );

  const success = useCallback(
    (title: string, message?: string) => showToast({ type: 'success', title, message }),
    [showToast]
  );
  const error = useCallback(
    (title: string, message?: string) => showToast({ type: 'error', title, message }),
    [showToast]
  );
  const warning = useCallback(
    (title: string, message?: string) => showToast({ type: 'warning', title, message }),
    [showToast]
  );
  const info = useCallback(
    (title: string, message?: string) => showToast({ type: 'info', title, message }),
    [showToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, success, error, warning, info }}>
      {children}
      {/* Polite live region for toasts; never steals focus */}
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      >
        {toasts.map((toast) => {
          let icon = <Info size={17} color="var(--status-review-text)" />;
          let borderColor = 'var(--status-review-border)';
          let accentBar = 'var(--status-review-text)';

          if (toast.type === 'success') {
            icon = <CheckCircle2 size={17} color="var(--status-pass-text)" />;
            borderColor = 'var(--status-pass-border)';
            accentBar = 'var(--status-pass-text)';
          } else if (toast.type === 'error') {
            icon = <AlertCircle size={17} color="var(--status-fail-text)" />;
            borderColor = 'var(--status-fail-border)';
            accentBar = 'var(--status-fail-text)';
          } else if (toast.type === 'warning') {
            icon = <AlertTriangle size={17} color="var(--status-missing-text)" />;
            borderColor = 'var(--status-missing-border)';
            accentBar = 'var(--status-missing-text)';
          }

          return (
            <div
              key={toast.id}
              role="status"
              className="pointer-events-auto flex items-start gap-3"
              style={{
                backgroundColor: 'var(--color-surface)',
                border: `1px solid ${borderColor}`,
                borderLeft: `4px solid ${accentBar}`,
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-popover)',
                padding: '12px 14px',
              }}
            >
              <div className="shrink-0 mt-0.5" aria-hidden="true">
                {icon}
              </div>
              <div className="flex-1 min-w-0">
                <div
                  style={{
                    fontSize: 'var(--type-sm)',
                    fontWeight: 600,
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {toast.title}
                </div>
                {toast.message && (
                  <p
                    style={{
                      fontSize: 'var(--type-xs)',
                      color: 'var(--color-text-secondary)',
                      marginTop: 2,
                      marginBottom: 0,
                    }}
                  >
                    {toast.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                aria-label="Dismiss notification"
                style={{
                  backgroundColor: 'transparent',
                  border: 'none',
                  color: 'var(--ink-500)',
                  padding: 2,
                  cursor: 'pointer',
                }}
              >
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}
