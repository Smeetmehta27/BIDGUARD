import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'lg',
}: ModalProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
      setTimeout(() => {
        const firstInput = dialogRef.current?.querySelector<HTMLElement>(
          'input, select, textarea, button:not([data-close-modal])'
        );
        if (firstInput) {
          firstInput.focus();
        } else {
          dialogRef.current?.focus();
        }
      }, 10);
    } else {
      document.body.style.overflow = '';
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  let widthClass = 'max-w-lg';
  if (maxWidth === 'sm') widthClass = 'max-w-sm';
  if (maxWidth === 'md') widthClass = 'max-w-md';
  if (maxWidth === 'xl') widthClass = 'max-w-xl';
  if (maxWidth === '2xl') widthClass = 'max-w-2xl';
  if (maxWidth === '4xl') widthClass = 'max-w-4xl';

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 transition-opacity"
        style={{ backgroundColor: 'rgba(23, 42, 50, 0.5)' }}
        onClick={onClose}
      />

      <div className="flex min-h-full items-center justify-center p-4">
        <div
          ref={dialogRef}
          tabIndex={-1}
          className={`relative overflow-hidden text-left w-full ${widthClass}`}
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-dialog)',
            outline: 'none',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid var(--color-border-subtle)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <h2
                id={titleId}
                style={{
                  fontSize: 'var(--type-h3)',
                  fontWeight: 600,
                  color: 'var(--color-text-primary)',
                  margin: 0,
                  lineHeight: 1.3,
                }}
              >
                {title}
              </h2>
              {description && (
                <p
                  id={descId}
                  style={{
                    fontSize: 'var(--type-sm)',
                    color: 'var(--color-text-secondary)',
                    marginTop: 4,
                    marginBottom: 0,
                  }}
                >
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              data-close-modal="true"
              onClick={onClose}
              aria-label="Close dialog"
              title="Close (Esc)"
              style={{
                padding: 6,
                borderRadius: 'var(--radius-sm)',
                border: '1px solid transparent',
                backgroundColor: 'transparent',
                color: 'var(--ink-650)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>

          {/* Body */}
          <div
            style={{
              padding: '20px',
              maxHeight: '78vh',
              overflowY: 'auto',
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
