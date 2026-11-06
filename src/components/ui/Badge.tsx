import React from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  GitCompare,
  HelpCircle,
  MinusCircle,
} from 'lucide-react';
import type { ComplianceStatus } from '../../types/index.ts';

interface BadgeProps {
  children?: React.ReactNode;
  variant?:
    | 'default'
    | 'success'
    | 'danger'
    | 'warning'
    | 'info'
    | 'purple'
    | 'neutral'
    | 'candidate'
    | 'approved'
    | 'synthetic'
    | 'stale';
  status?: ComplianceStatus;
  size?: 'sm' | 'md';
  showIcon?: boolean;
}

const STATUS_LABELS: Record<ComplianceStatus, string> = {
  PASS: 'Pass',
  FAIL: 'Fail',
  MISSING: 'Missing',
  EXPIRED: 'Expired',
  CONFLICT: 'Conflict',
  NEEDS_REVIEW: 'Needs review',
  NOT_EVALUATED: 'Not evaluated',
};

export function formatStatusLabel(status: ComplianceStatus): string {
  return STATUS_LABELS[status] || status;
}

export function Badge({
  children,
  variant = 'default',
  status,
  size = 'sm',
  showIcon = true,
}: BadgeProps) {
  let style: React.CSSProperties = {
    color: 'var(--ink-800)',
    backgroundColor: 'var(--surface-2)',
    borderColor: 'var(--border-default)',
  };
  let icon: React.ReactNode = null;
  let displayContent = children;

  if (status) {
    // Map raw enum text to human-readable label per DESIGN.md Section 5.4
    if (
      typeof children === 'string' &&
      (children === status || children === 'NEEDS-REVIEW')
    ) {
      displayContent = STATUS_LABELS[status] || children;
    } else if (!children) {
      displayContent = STATUS_LABELS[status];
    }

    switch (status) {
      case 'PASS':
        style = {
          color: 'var(--status-pass-text)',
          backgroundColor: 'var(--status-pass-bg)',
          borderColor: 'var(--status-pass-border)',
        };
        icon = <CheckCircle2 size={12} strokeWidth={2} />;
        break;
      case 'FAIL':
        style = {
          color: 'var(--status-fail-text)',
          backgroundColor: 'var(--status-fail-bg)',
          borderColor: 'var(--status-fail-border)',
        };
        icon = <XCircle size={12} strokeWidth={2} />;
        break;
      case 'MISSING':
        style = {
          color: 'var(--status-missing-text)',
          backgroundColor: 'var(--status-missing-bg)',
          borderColor: 'var(--status-missing-border)',
        };
        icon = <AlertTriangle size={12} strokeWidth={2} />;
        break;
      case 'EXPIRED':
        style = {
          color: 'var(--status-expired-text)',
          backgroundColor: 'var(--status-expired-bg)',
          borderColor: 'var(--status-expired-border)',
        };
        icon = <Clock size={12} strokeWidth={2} />;
        break;
      case 'CONFLICT':
        style = {
          color: 'var(--status-conflict-text)',
          backgroundColor: 'var(--status-conflict-bg)',
          borderColor: 'var(--status-conflict-border)',
        };
        icon = <GitCompare size={12} strokeWidth={2} />;
        break;
      case 'NEEDS_REVIEW':
        style = {
          color: 'var(--status-review-text)',
          backgroundColor: 'var(--status-review-bg)',
          borderColor: 'var(--status-review-border)',
        };
        icon = <HelpCircle size={12} strokeWidth={2} />;
        break;
      case 'NOT_EVALUATED':
      default:
        style = {
          color: 'var(--status-none-text)',
          backgroundColor: 'var(--status-none-bg)',
          borderColor: 'var(--status-none-border)',
        };
        icon = <MinusCircle size={12} strokeWidth={2} />;
        break;
    }
  } else {
    switch (variant) {
      case 'success':
      case 'approved':
        style = {
          color: 'var(--status-pass-text)',
          backgroundColor: 'var(--status-pass-bg)',
          borderColor: 'var(--status-pass-border)',
        };
        break;
      case 'danger':
        style = {
          color: 'var(--status-fail-text)',
          backgroundColor: 'var(--status-fail-bg)',
          borderColor: 'var(--status-fail-border)',
        };
        break;
      case 'warning':
      case 'candidate':
      case 'stale':
        style = {
          color: 'var(--status-missing-text)',
          backgroundColor: 'var(--status-missing-bg)',
          borderColor: 'var(--status-missing-border)',
        };
        break;
      case 'info':
      case 'synthetic':
        style = {
          color: 'var(--status-review-text)',
          backgroundColor: 'var(--status-review-bg)',
          borderColor: 'var(--status-review-border)',
        };
        break;
      case 'purple':
        style = {
          color: 'var(--ink-800)',
          backgroundColor: 'var(--surface-2)',
          borderColor: 'var(--border-default)',
        };
        break;
      case 'neutral':
      default:
        style = {
          color: 'var(--status-none-text)',
          backgroundColor: 'var(--status-none-bg)',
          borderColor: 'var(--status-none-border)',
        };
        break;
    }
  }

  const padding = size === 'sm' ? '2px 7px' : '3px 9px';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding,
        fontSize: 'var(--type-xs)',
        fontWeight: 600,
        lineHeight: 1.35,
        borderRadius: 'var(--radius-xs)',
        border: '1px solid',
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {showIcon && icon && <span style={{ display: 'inline-flex', flexShrink: 0 }}>{icon}</span>}
      <span>{displayContent}</span>
    </span>
  );
}
