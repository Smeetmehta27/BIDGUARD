import React from 'react';
import type { ComplianceStatus } from '../../types/index.ts';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'success' | 'danger' | 'warning' | 'info' | 'purple' | 'neutral';
  status?: ComplianceStatus;
  size?: 'sm' | 'md';
}

export function Badge({ children, variant = 'default', status, size = 'sm' }: BadgeProps) {
  let colorClasses = 'bg-slate-100 text-slate-700 border-slate-200';

  if (status) {
    switch (status) {
      case 'PASS':
        colorClasses = 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-emerald-600/10';
        break;
      case 'FAIL':
        colorClasses = 'bg-rose-50 text-rose-700 border-rose-200 ring-1 ring-rose-600/10';
        break;
      case 'CONFLICT':
        colorClasses = 'bg-red-100 text-red-800 border-red-300 font-semibold ring-1 ring-red-600/20';
        break;
      case 'MISSING':
        colorClasses = 'bg-amber-50 text-amber-800 border-amber-200 ring-1 ring-amber-600/10';
        break;
      case 'EXPIRED':
        colorClasses = 'bg-orange-50 text-orange-800 border-orange-200 ring-1 ring-orange-600/10';
        break;
      case 'NEEDS_REVIEW':
        colorClasses = 'bg-purple-50 text-purple-700 border-purple-200 ring-1 ring-purple-600/10';
        break;
      case 'NOT_EVALUATED':
      default:
        colorClasses = 'bg-slate-100 text-slate-600 border-slate-200';
        break;
    }
  } else {
    switch (variant) {
      case 'success':
        colorClasses = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        break;
      case 'danger':
        colorClasses = 'bg-rose-50 text-rose-700 border-rose-200';
        break;
      case 'warning':
        colorClasses = 'bg-amber-50 text-amber-800 border-amber-200';
        break;
      case 'info':
        colorClasses = 'bg-blue-50 text-blue-700 border-blue-200';
        break;
      case 'purple':
        colorClasses = 'bg-indigo-50 text-indigo-700 border-indigo-200';
        break;
      case 'neutral':
      default:
        colorClasses = 'bg-slate-100 text-slate-700 border-slate-200';
        break;
    }
  }

  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center font-medium rounded-md border tracking-wide whitespace-nowrap ${sizeClasses} ${colorClasses}`}
    >
      {children}
    </span>
  );
}
