import { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar.tsx';
import { Header } from './Header.tsx';

export function AppLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileNavOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  return (
    <div
      style={{
        display: 'flex',
        minHeight: '100vh',
        width: '100%',
        backgroundColor: 'var(--color-page)',
        color: 'var(--color-text-primary)',
      }}
    >
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Persistent desktop sidebar (>=1024px) */}
      <div className="hidden lg:block shrink-0">
        <Sidebar />
      </div>

      {/* Tablet / Mobile navigation drawer (<1024px) */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
        >
          <div
            className="fixed inset-0"
            style={{ backgroundColor: 'rgba(23, 42, 50, 0.45)' }}
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 flex">
            <Sidebar onCloseMobile={() => setMobileNavOpen(false)} />
          </div>
        </div>
      )}

      {/* Main application column */}
      <div
        className="flex-1 flex flex-col min-w-0"
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
        }}
      >
        <Header onOpenMobileNav={() => setMobileNavOpen(true)} />
        <main
          id="main-content"
          tabIndex={-1}
          style={{
            flex: 1,
            padding: 'var(--content-py) var(--content-px)',
            width: '100%',
            maxWidth: 'var(--content-max-width, 1600px)',
            margin: '0 auto',
            minWidth: 0,
            outline: 'none',
          }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
