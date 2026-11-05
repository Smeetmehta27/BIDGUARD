import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Wifi, WifiOff, Database } from 'lucide-react';

export function Header() {
  const location = useLocation();
  const [isOnline, setIsOnline] = useState(
    typeof window !== 'undefined' ? window.navigator.onLine : true
  );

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

  // Format breadcrumb title from path
  const pathParts = location.pathname.split('/').filter(Boolean);
  const breadcrumb =
    pathParts.length === 0
      ? 'Dashboard'
      : pathParts[0].charAt(0).toUpperCase() + pathParts[0].slice(1);

  return (
    <header className="h-16 bg-white border-b border-slate-200/80 px-6 flex items-center justify-between shrink-0">
      {/* Breadcrumb */}
      <div className="flex items-center space-x-2 text-sm">
        <span className="font-semibold text-slate-800">{breadcrumb}</span>
        {pathParts.length > 1 && (
          <>
            <span className="text-slate-400">/</span>
            <span className="text-slate-600 font-mono text-xs">{pathParts[1]}</span>
          </>
        )}
      </div>

      {/* Status Badges & Offline Indicator */}
      <div className="flex items-center space-x-3">
        {/* Network / Offline Status */}
        {isOnline ? (
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Wifi className="w-3.5 h-3.5 text-emerald-600" />
            <span>Online (Local Processing)</span>
          </div>
        ) : (
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 animate-pulse">
            <WifiOff className="w-3.5 h-3.5 text-amber-600" />
            <span>Offline Mode Active</span>
          </div>
        )}

        {/* Database indicator */}
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
          <Database className="w-3.5 h-3.5 text-slate-500" />
          <span>IndexedDB (Dexie v4)</span>
        </div>
      </div>
    </header>
  );
}
