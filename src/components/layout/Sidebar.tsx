import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  CheckSquare,
  Building2,
  FolderLock,
  Briefcase,
  Link2,
  ShieldCheck,
  FileBarChart2,
  History,
  Settings,
  BookCheck,
  WifiOff,
  X,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { name: 'Overview', path: '/', icon: LayoutDashboard },
      { name: 'Tenders', path: '/tenders', icon: FileText },
      { name: 'Requirements', path: '/requirements', icon: CheckSquare },
      { name: 'Verification', path: '/verification', icon: ShieldCheck },
    ],
  },
  {
    label: 'Company records',
    items: [
      { name: 'Companies', path: '/companies', icon: Building2 },
      { name: 'Evidence Vault', path: '/evidence', icon: FolderLock },
      { name: 'Project Experience', path: '/experience', icon: Briefcase },
      { name: 'Evidence Mapping', path: '/mapping', icon: Link2 },
    ],
  },
  {
    label: 'Output & history',
    items: [
      { name: 'Reports', path: '/reports', icon: FileBarChart2 },
      { name: 'Activity & Integrity', path: '/audit', icon: History },
    ],
  },
  {
    label: 'Preferences',
    items: [
      { name: 'Settings', path: '/settings', icon: Settings },
    ],
  },
];

interface SidebarProps {
  onCloseMobile?: () => void;
}

export function Sidebar({ onCloseMobile }: SidebarProps) {
  const [isOffline, setIsOffline] = useState(
    typeof window !== 'undefined' ? !window.navigator.onLine : false
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return (
    <aside
      aria-label="Primary Navigation"
      style={{
        width: 'var(--sidebar-w)',
        backgroundColor: 'var(--color-surface)',
        borderRight: '1px solid var(--color-border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        height: '100vh',
        position: 'sticky',
        top: 0,
      }}
    >
      {/* Brand Wordmark & Workspace Identity */}
      <div
        style={{
          height: 'var(--topbar-h)',
          padding: '0 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--color-border-subtle)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            aria-hidden="true"
            style={{
              width: 28,
              height: 28,
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--pine-700)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <BookCheck size={16} color="#FFFFFF" strokeWidth={1.85} />
          </div>
          <div>
            <div
              style={{
                fontSize: 'var(--type-ui)',
                fontWeight: 700,
                color: 'var(--ink-950)',
                letterSpacing: '0.02em',
                lineHeight: 1.15,
              }}
            >
              BIDGUARD
            </div>
            <div
              style={{
                fontSize: 'var(--type-xs)',
                color: 'var(--ink-650)',
                lineHeight: 1.2,
              }}
            >
              Evidence Ledger
            </div>
          </div>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            title="Close navigation menu"
            style={{
              padding: 6,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border-subtle)',
              backgroundColor: 'transparent',
              color: 'var(--ink-650)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav
        aria-label="Workspace sections"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                color: 'var(--ink-500)',
                padding: '0 10px',
                marginBottom: 6,
              }}
            >
              {group.label}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    style={({ isActive }) => ({
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: 'var(--type-ui)',
                      fontWeight: isActive ? 600 : 500,
                      color: isActive ? 'var(--pine-800)' : 'var(--ink-800)',
                      backgroundColor: isActive ? 'var(--pine-100)' : 'transparent',
                      textDecoration: 'none',
                      borderLeft: isActive
                        ? '3px solid var(--pine-700)'
                        : '3px solid transparent',
                      transition: 'background-color 120ms ease, color 120ms ease',
                    })}
                  >
                    <Icon size={17} strokeWidth={1.75} style={{ flexShrink: 0 }} />
                    <span>{item.name}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Local / Offline Status Area */}
      <div
        style={{
          padding: '12px 16px',
          borderTop: '1px solid var(--color-border-subtle)',
          backgroundColor: 'var(--surface-2)',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 'var(--type-xs)',
            fontWeight: 500,
            color: isOffline ? 'var(--status-missing-text)' : 'var(--ink-800)',
          }}
        >
          {isOffline ? (
            <WifiOff size={14} strokeWidth={1.75} style={{ flexShrink: 0 }} />
          ) : (
            <span
              aria-hidden="true"
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor: 'var(--status-pass-text)',
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
          )}
          <span>{isOffline ? 'Offline — local records active' : 'Local IndexedDB workbench'}</span>
        </div>
        <div
          style={{
            fontSize: 11,
            color: 'var(--ink-650)',
            marginTop: 2,
          }}
        >
          No external cloud transmission
        </div>
      </div>
    </aside>
  );
}
