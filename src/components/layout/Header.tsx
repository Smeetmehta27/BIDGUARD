import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Wifi, WifiOff, Menu, ChevronRight, FlaskConical } from 'lucide-react';
import { db } from '../../db/database.ts';

const ROUTE_LABELS: Record<string, string> = {
  '': 'Workspace overview',
  tenders: 'Tenders',
  requirements: 'Requirements',
  companies: 'Companies',
  evidence: 'Evidence Vault',
  experience: 'Project Experience',
  mapping: 'Evidence Mapping',
  verification: 'Verification',
  reports: 'Reports',
  audit: 'Activity & Integrity',
  settings: 'Settings',
};

interface HeaderProps {
  onOpenMobileNav?: () => void;
}

export function Header({ onOpenMobileNav }: HeaderProps) {
  const location = useLocation();
  const [isOnline, setIsOnline] = useState(
    typeof window !== 'undefined' ? window.navigator.onLine : true
  );
  const [hasSyntheticData, setHasSyntheticData] = useState(false);

  useEffect(() => {
    function handleOnline() {
      setIsOnline(true);
    }
    function handleOffline() {
      setIsOnline(false);
    }
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    db.companies
      .toArray()
      .then((comps) => {
        const isDemo = comps.some(
          (c) =>
            c.id.includes('demo') ||
            c.name.toLowerCase().includes('demo') ||
            c.name.toLowerCase().includes('synthetic')
        );
        setHasSyntheticData(isDemo);
      })
      .catch(() => {});
  }, [location.pathname]);

  const pathParts = location.pathname.split('/').filter(Boolean);
  const rootSection = pathParts[0] || '';
  const sectionLabel = ROUTE_LABELS[rootSection] || rootSection;

  return (
    <header
      style={{
        height: 'var(--topbar-h)',
        backgroundColor: 'var(--color-surface)',
        borderBottom: '1px solid var(--color-border-subtle)',
        padding: '0 var(--content-px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        flexShrink: 0,
      }}
    >
      {/* Left: Mobile Nav Trigger (<1024px only) + Breadcrumbs */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="inline-flex lg:hidden items-center justify-center"
            aria-label="Open navigation menu"
            title="Open navigation menu"
            style={{
              padding: '6px 8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border)',
              backgroundColor: 'var(--color-surface)',
              color: 'var(--ink-950)',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Menu size={17} strokeWidth={1.75} />
          </button>
        )}

        <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <Link
            to="/"
            style={{
              fontSize: 'var(--type-sm)',
              color: 'var(--color-text-secondary)',
              textDecoration: 'none',
              fontWeight: 500,
            }}
          >
            Workspace
          </Link>
          <ChevronRight size={14} color="var(--ink-500)" style={{ flexShrink: 0 }} />
          {pathParts.length <= 1 ? (
            <span
              style={{
                fontSize: 'var(--type-ui)',
                fontWeight: 600,
                color: 'var(--color-text-primary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {sectionLabel}
            </span>
          ) : (
            <>
              <Link
                to={`/${rootSection}`}
                style={{
                  fontSize: 'var(--type-sm)',
                  color: 'var(--color-text-secondary)',
                  textDecoration: 'none',
                  fontWeight: 500,
                }}
              >
                {sectionLabel}
              </Link>
              <ChevronRight size={14} color="var(--ink-500)" style={{ flexShrink: 0 }} />
              <span
                className="font-mono"
                style={{
                  fontSize: 'var(--type-xs)',
                  fontWeight: 600,
                  color: 'var(--color-text-primary)',
                  backgroundColor: 'var(--surface-2)',
                  border: '1px solid var(--color-border-subtle)',
                  padding: '2px 6px',
                  borderRadius: 'var(--radius-xs)',
                  whiteSpace: 'nowrap',
                }}
              >
                {pathParts[1]}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Right: Traceability signature, synthetic dataset notice & connection indicator */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <div
          className="hidden xl:flex items-center"
          aria-label="Verification traceability model"
          style={{
            gap: 4,
            fontSize: 11,
            color: 'var(--ink-650)',
            backgroundColor: 'var(--surface-2)',
            border: '1px solid var(--color-border-subtle)',
            padding: '4px 8px',
            borderRadius: 'var(--radius-xs)',
          }}
        >
          <span>SOURCE</span>
          <span aria-hidden="true">→</span>
          <span>REQUIREMENT</span>
          <span aria-hidden="true">→</span>
          <span>EVIDENCE</span>
          <span aria-hidden="true">→</span>
          <span style={{ fontWeight: 600, color: 'var(--ink-950)' }}>DECISION</span>
        </div>

        {hasSyntheticData && (
          <div
            title="Synthetic benchmark scenarios (Nila Demo & Kaveri Demo) are present in local storage"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '4px 8px',
              borderRadius: 'var(--radius-xs)',
              fontSize: 'var(--type-xs)',
              fontWeight: 500,
              backgroundColor: 'var(--status-review-bg)',
              color: 'var(--status-review-text)',
              border: '1px solid var(--status-review-border)',
            }}
          >
            <FlaskConical size={13} strokeWidth={1.75} />
            <span className="hidden sm:inline">Synthetic benchmark data</span>
            <span className="sm:hidden">Synthetic</span>
          </div>
        )}

        {isOnline ? (
          <div
            role="status"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 'var(--radius-xs)',
              fontSize: 'var(--type-xs)',
              fontWeight: 500,
              backgroundColor: 'var(--surface-2)',
              color: 'var(--ink-800)',
              border: '1px solid var(--color-border)',
            }}
          >
            <Wifi size={13} strokeWidth={1.75} color="var(--status-pass-text)" />
            <span className="hidden sm:inline">Local storage • Offline ready</span>
            <span className="sm:hidden">Local</span>
          </div>
        ) : (
          <div
            role="status"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 'var(--radius-xs)',
              fontSize: 'var(--type-xs)',
              fontWeight: 600,
              backgroundColor: 'var(--status-missing-bg)',
              color: 'var(--status-missing-text)',
              border: '1px solid var(--status-missing-border)',
            }}
          >
            <WifiOff size={13} strokeWidth={1.75} />
            <span>Offline — local work available</span>
          </div>
        )}
      </div>
    </header>
  );
}
