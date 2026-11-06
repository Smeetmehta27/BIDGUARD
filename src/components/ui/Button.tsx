import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  icon,
  className = '',
  disabled,
  style,
  ...props
}: ButtonProps) {
  let variantStyle: React.CSSProperties = {};
  switch (variant) {
    case 'primary':
      variantStyle = {
        backgroundColor: 'var(--color-action-primary)',
        color: 'var(--white)',
        border: '1px solid var(--color-action-primary)',
      };
      break;
    case 'secondary':
    case 'outline':
      variantStyle = {
        backgroundColor: 'var(--color-surface)',
        color: 'var(--ink-950)',
        border: '1px solid var(--color-border)',
      };
      break;
    case 'danger':
      variantStyle = {
        backgroundColor: 'var(--status-fail-text)',
        color: 'var(--white)',
        border: '1px solid var(--status-fail-text)',
      };
      break;
    case 'ghost':
      variantStyle = {
        backgroundColor: 'transparent',
        color: 'var(--ink-800)',
        border: '1px solid transparent',
      };
      break;
  }

  let sizeStyle: React.CSSProperties = {};
  switch (size) {
    case 'sm':
      sizeStyle = {
        minHeight: 'var(--btn-height-sm)',
        padding: '5px 10px',
        fontSize: 'var(--type-sm)',
      };
      break;
    case 'md':
      sizeStyle = {
        minHeight: 'var(--btn-height-md)',
        padding: '7px 14px',
        fontSize: 'var(--type-ui)',
      };
      break;
    case 'lg':
      sizeStyle = {
        minHeight: 'var(--btn-height-lg)',
        padding: '9px 18px',
        fontSize: 'var(--type-body)',
      };
      break;
  }

  return (
    <button
      aria-busy={isLoading || undefined}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center font-medium transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${className}`}
      style={{
        borderRadius: 'var(--radius-sm)',
        gap: 7,
        lineHeight: 1.3,
        whiteSpace: 'nowrap',
        ...variantStyle,
        ...sizeStyle,
        ...style,
      }}
      onMouseEnter={(e) => {
        if (disabled || isLoading) return;
        const el = e.currentTarget;
        if (variant === 'primary') {
          el.style.backgroundColor = 'var(--color-action-primary-hover)';
          el.style.borderColor = 'var(--color-action-primary-hover)';
        } else if (variant === 'secondary' || variant === 'outline') {
          el.style.backgroundColor = 'var(--surface-2)';
        } else if (variant === 'ghost') {
          el.style.backgroundColor = 'var(--surface-2)';
        } else if (variant === 'danger') {
          el.style.opacity = '0.92';
        }
        props.onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        if (disabled || isLoading) return;
        const el = e.currentTarget;
        if (variant === 'primary') {
          el.style.backgroundColor = 'var(--color-action-primary)';
          el.style.borderColor = 'var(--color-action-primary)';
        } else if (variant === 'secondary' || variant === 'outline') {
          el.style.backgroundColor = 'var(--color-surface)';
        } else if (variant === 'ghost') {
          el.style.backgroundColor = 'transparent';
        } else if (variant === 'danger') {
          el.style.opacity = '1';
        }
        props.onMouseLeave?.(e);
      }}
      {...props}
    >
      {isLoading ? (
        <svg
          className="animate-spin h-4 w-4 text-current shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="3.5"
          />
          <path
            className="opacity-80"
            fill="currentColor"
            d="M4 12a8 8 0 018-8v8H4z"
          />
        </svg>
      ) : icon ? (
        <span className="inline-flex items-center shrink-0" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {children}
    </button>
  );
}
