import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { initializeDatabase } from './db/database.ts';
import { ToastProvider } from './components/ui/Toast.tsx';
import { AppLayout } from './components/layout/AppLayout.tsx';
import { DashboardPage } from './features/dashboard/DashboardPage.tsx';
import { TendersPage } from './features/tenders/TendersPage.tsx';
import { TenderDetailPage } from './features/tenders/TenderDetailPage.tsx';
import { RequirementsPage } from './features/requirements/RequirementsPage.tsx';
import { CompaniesPage } from './features/companies/CompaniesPage.tsx';
import { EvidenceVaultPage } from './features/evidence-vault/EvidenceVaultPage.tsx';
import { ExperiencePage } from './features/experience/ExperiencePage.tsx';
import { MappingPage } from './features/mapping/MappingPage.tsx';
import { VerificationPage } from './features/verification/VerificationPage.tsx';
import { ReportsPage } from './features/reports/ReportsPage.tsx';
import { AuditPage } from './features/audit/AuditPage.tsx';
import { SettingsPage } from './features/settings/SettingsPage.tsx';

export default function App() {
  useEffect(() => {
    initializeDatabase().catch((err) => {
      console.error('Failed to initialize database:', err);
    });

    // Register offline Service Worker if in browser
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then(() => console.log('BIDGUARD Service Worker registered.'))
        .catch((err) => console.log('Service Worker registration failed:', err));
    }
  }, []);

  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="tenders" element={<TendersPage />} />
            <Route path="tenders/:id" element={<TenderDetailPage />} />
            <Route path="requirements" element={<RequirementsPage />} />
            <Route path="companies" element={<CompaniesPage />} />
            <Route path="evidence" element={<EvidenceVaultPage />} />
            <Route path="evidence-vault" element={<Navigate to="/evidence" replace />} />
            <Route path="experience" element={<ExperiencePage />} />
            <Route path="projects" element={<Navigate to="/experience" replace />} />
            <Route path="mapping" element={<MappingPage />} />
            <Route path="verification" element={<VerificationPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="audit" element={<AuditPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
