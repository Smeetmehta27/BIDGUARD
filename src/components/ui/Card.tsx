import React from 'react';

interface CardProps {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}

export function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
  noPadding = false,
}: CardProps) {
  return (
    <section
      className={`overflow-hidden ${className}`}
      style={{
        backgroundColor: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
      }}
    >
      {(title || action) && (
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--color-border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            {title && (
              <h2
                style={{
                  fontSize: 'var(--type-body-lg)',
                  fontWeight: 600,
                  color: 'var(--color-text-primary)',
                  lineHeight: 1.3,
                  margin: 0,
                }}
              >
                {title}
              </h2>
            )}
            {subtitle && (
              <p
                style={{
                  fontSize: 'var(--type-xs)',
                  color: 'var(--color-text-secondary)',
                  marginTop: 2,
                  marginBottom: 0,
                }}
              >
                {subtitle}
              </p>
            )}
          </div>
          {action && <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{action}</div>}
        </div>
      )}
      <div style={{ padding: noPadding ? 0 : 20 }}>{children}</div>
    </section>
  );
}

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
}

export function PageHeader({ title, description, actions, meta }: PageHeaderProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 16,
        paddingBottom: 16,
        borderBottom: '1px solid var(--color-border-subtle)',
      }}
    >
      <div style={{ minWidth: 240, flex: 1 }}>
        {meta && <div style={{ marginBottom: 6 }}>{meta}</div>}
        <h1 className="page-title">{title}</h1>
        {description && (
          <p
            style={{
              fontSize: 'var(--type-ui)',
              color: 'var(--color-text-secondary)',
              marginTop: 4,
              marginBottom: 0,
              maxWidth: '72ch',
            }}
          >
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {actions}
        </div>
      )}
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  highlightColor?: 'default' | 'emerald' | 'rose' | 'amber' | 'indigo';
}

export function StatCard({
  label,
  value,
  subtext,
  highlightColor = 'default',
}: StatCardProps) {
  let accentColor = 'var(--ink-950)';
  if (highlightColor === 'emerald') accentColor = 'var(--status-pass-text)';
  if (highlightColor === 'rose') accentColor = 'var(--status-fail-text)';
  if (highlightColor === 'amber') accentColor = 'var(--status-missing-text)';
  if (highlightColor === 'indigo') accentColor = 'var(--status-review-text)';

  return (
    <div
      style={{
        backgroundColor: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        padding: '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <span
        style={{
          fontSize: 'var(--type-xs)',
          fontWeight: 600,
          color: 'var(--color-text-secondary)',
          textTransform: 'uppercase',
          letterSpacing: '0.03em',
        }}
      >
        {label}
      </span>
      <div style={{ marginTop: 6 }}>
        <div
          className="tabular-nums"
          style={{
            fontSize: 'var(--type-h2)',
            fontWeight: 600,
            color: accentColor,
            lineHeight: 1.2,
          }}
        >
          {value}
        </div>
        {subtext && (
          <p
            style={{
              fontSize: 'var(--type-xs)',
              color: 'var(--color-text-muted)',
              marginTop: 4,
              marginBottom: 0,
            }}
          >
            {subtext}
          </p>
        )}
      </div>
    </div>
  );
}

export interface KpiMetricItem {
  label: string;
  value: string | number;
  subtext?: string;
  tone?: 'default' | 'pass' | 'fail' | 'missing' | 'conflict' | 'review';
  onClick?: () => void;
}

export function KpiStrip({ items }: { items: KpiMetricItem[] }) {
  const getToneColor = (tone?: KpiMetricItem['tone']) => {
    switch (tone) {
      case 'pass':
        return 'var(--status-pass-text)';
      case 'fail':
        return 'var(--status-fail-text)';
      case 'missing':
        return 'var(--status-missing-text)';
      case 'conflict':
        return 'var(--status-conflict-text)';
      case 'review':
        return 'var(--status-review-text)';
      default:
        return 'var(--ink-950)';
    }
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
        backgroundColor: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        overflow: 'hidden',
      }}
    >
      {items.map((item, idx) => {
        const Wrapper = item.onClick ? 'button' : 'div';
        return (
          <Wrapper
            key={item.label}
            type={item.onClick ? 'button' : undefined}
            onClick={item.onClick}
            style={{
              padding: '14px 18px',
              textAlign: 'left',
              backgroundColor: 'transparent',
              border: 'none',
              borderRight: idx < items.length - 1 ? '1px solid var(--color-border-subtle)' : 'none',
              borderBottom: '1px solid var(--color-border-subtle)',
              cursor: item.onClick ? 'pointer' : 'default',
            }}
          >
            <div
              style={{
                fontSize: 'var(--type-xs)',
                fontWeight: 600,
                color: 'var(--color-text-secondary)',
                textTransform: 'uppercase',
                letterSpacing: '0.03em',
              }}
            >
              {item.label}
            </div>
            <div
              className="tabular-nums"
              style={{
                fontSize: 'var(--type-h2)',
                fontWeight: 600,
                color: getToneColor(item.tone),
                marginTop: 4,
                lineHeight: 1.2,
              }}
            >
              {item.value}
            </div>
            {item.subtext && (
              <div
                style={{
                  fontSize: 'var(--type-xs)',
                  color: 'var(--color-text-muted)',
                  marginTop: 3,
                }}
              >
                {item.subtext}
              </div>
            )}
          </Wrapper>
        );
      })}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  return (
    <div
      style={{
        textAlign: 'center',
        padding: '36px 20px',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--color-border)',
        backgroundColor: 'var(--color-surface)',
      }}
    >
      {icon && (
        <div
          aria-hidden="true"
          style={{
            margin: '0 auto 12px',
            width: 40,
            height: 40,
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--surface-2)',
            border: '1px solid var(--color-border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--ink-650)',
          }}
        >
          {icon}
        </div>
      )}
      <h3
        style={{
          fontSize: 'var(--type-body)',
          fontWeight: 600,
          color: 'var(--color-text-primary)',
          margin: 0,
        }}
      >
        {title}
      </h3>
      <p
        style={{
          fontSize: 'var(--type-sm)',
          color: 'var(--color-text-secondary)',
          margin: '6px auto 0',
          maxWidth: 440,
        }}
      >
        {description}
      </p>
      {action && <div style={{ marginTop: 16 }}>{action}</div>}
    </div>
  );
}
