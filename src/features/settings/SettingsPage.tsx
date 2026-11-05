import { useEffect, useState, useCallback } from 'react';
import { Download, Upload, RotateCcw, Sparkles } from 'lucide-react';
import { db, DEFAULT_WORKSPACE_ID } from '../../db/database.ts';
import { exportWorkspaceData, importWorkspaceData } from '../../services/backup-service.ts';
import { seedBenchmarkScenarios } from '../../db/seed-scenarios.ts';
import { Card } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { useToast } from '../../components/ui/Toast.tsx';

export function SettingsPage() {
  const { success, error, warning } = useToast();
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [storageEstimate, setStorageEstimate] = useState<{ usageMb: number; quotaMb: number } | null>(null);
  const [tableCounts, setTableCounts] = useState<Record<string, number>>({});

  const loadSettingsData = useCallback(async () => {
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        const usageMb = (est.usage || 0) / (1024 * 1024);
        const quotaMb = (est.quota || 0) / (1024 * 1024);
        setStorageEstimate({
          usageMb: Number(usageMb.toFixed(2)),
          quotaMb: Number(quotaMb.toFixed(0)),
        });
      }

      const counts: Record<string, number> = {
        Tenders: await db.tenders.count(),
        Companies: await db.companies.count(),
        Requirements: await db.requirements.count(),
        'Evidence Documents': await db.evidenceDocuments.count(),
        'Extracted Pages': await db.extractedPages.count(),
        'Audit Events': await db.auditEvents.count(),
      };
      setTableCounts(counts);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadSettingsData();
  }, [loadSettingsData]);

  const handleExportBackup = async () => {
    try {
      setIsExporting(true);
      const json = await exportWorkspaceData(DEFAULT_WORKSPACE_ID);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `BIDGUARD_Backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      success('Workspace backup exported successfully');
    } catch (err) {
      console.error(err);
      error('Backup export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];

    try {
      setIsImporting(true);
      const text = await file.text();
      const res = await importWorkspaceData(text);
      success(res.message);
      loadSettingsData();
    } catch (err) {
      console.error(err);
      error('Import failed: Invalid backup format');
    } finally {
      setIsImporting(false);
    }
  };

  const handleLoadBenchmark = async () => {
    try {
      await seedBenchmarkScenarios();
      success('Seeded MPCB RT-WQMS Benchmark & Synthetic Test Scenarios');
      loadSettingsData();
    } catch (err) {
      console.error(err);
      error('Failed to seed benchmark dataset');
    }
  };

  const handleClearDatabase = async () => {
    if (
      !window.confirm(
        'WARNING: This will permanently delete all tenders, documents, evidence, and audit logs stored locally in this browser. Are you sure?'
      )
    ) {
      return;
    }
    try {
      await db.delete();
      await db.open();
      warning('Local database wiped clean');
      loadSettingsData();
    } catch (err) {
      console.error(err);
      error('Failed to reset database');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings & Storage</h1>
        <p className="text-xs text-slate-500 mt-1">
          Workspace preferences, local IndexedDB storage management, and data portability.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Benchmark Dataset Quick Load */}
        <Card
          title="Benchmark Dataset Loader"
          subtitle="One-click setup for MPCB RT-WQMS tender and synthetic scenarios"
        >
          <div className="space-y-3 text-xs text-slate-600">
            <p>
              Pre-populates the workspace with the official benchmark dataset from{' '}
              <code className="text-indigo-600 font-mono">test-data/ground-truth</code>:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-slate-500">
              <li>
                <strong>MPCB RT-WQMS:</strong> Tender ID 2025_MPCB_1176492_1 with original RFP and Corrigendum 2.
              </li>
              <li>
                <strong>Scenario A:</strong> Nila Demo Water Systems LLP (Turnover ₹3.8 Cr pass, Net worth pass, passes experience only after Corrigendum 2).
              </li>
              <li>
                <strong>Scenario B:</strong> Kaveri Demo Instrumentation LLP (Financial mismatch ₹2.6 Cr vs ₹2.1 Cr conflict, negative net worth fail).
              </li>
            </ul>

            <div className="pt-2">
              <Button
                variant="primary"
                onClick={handleLoadBenchmark}
                icon={<Sparkles className="w-4 h-4 text-amber-300" />}
              >
                Load Benchmark Dataset
              </Button>
            </div>
          </div>
        </Card>

        {/* Local Storage Stats */}
        <Card title="Local Storage & Engine" subtitle="Browser-native IndexedDB managed via Dexie v4">
          <div className="space-y-3 text-xs">
            {storageEstimate && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex justify-between items-center">
                <span className="text-slate-600">Storage Usage:</span>
                <span className="font-mono font-bold text-slate-900">
                  {storageEstimate.usageMb} MB / {storageEstimate.quotaMb} MB Quota
                </span>
              </div>
            )}

            <div className="space-y-1.5 pt-1">
              <span className="font-semibold text-slate-700 block">Record Counts:</span>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(tableCounts).map(([name, count]) => (
                  <div
                    key={name}
                    className="p-2 rounded bg-slate-50 border border-slate-100 flex justify-between"
                  >
                    <span className="text-slate-500">{name}:</span>
                    <span className="font-bold text-slate-900">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Backup & Restore */}
        <Card
          title="Backup & Data Portability"
          subtitle="Export and restore your complete workspace including document Blobs"
        >
          <div className="space-y-4 text-xs text-slate-600">
            <p>
              Download a complete JSON snapshot of all your local records, evidence documents, project experience, and audit logs.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                onClick={handleExportBackup}
                isLoading={isExporting}
                icon={<Download className="w-3.5 h-3.5" />}
              >
                Export Workspace Backup
              </Button>

              <label className="inline-block">
                <span className="inline-flex items-center px-3.5 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shadow-xs">
                  <Upload className="w-3.5 h-3.5 mr-2 text-slate-500" />
                  {isImporting ? 'Restoring...' : 'Restore from Backup'}
                </span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportBackup}
                  className="hidden"
                  disabled={isImporting}
                />
              </label>
            </div>
          </div>
        </Card>

        {/* Danger Zone */}
        <Card title="Danger Zone" subtitle="Destructive operations">
          <div className="space-y-3 text-xs text-slate-600">
            <p>
              Clearing the database will permanently purge all stored tenders, documents, and company evidence from this browser profile.
            </p>

            <Button
              variant="danger"
              size="sm"
              onClick={handleClearDatabase}
              icon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              Reset & Wipe Local Database
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
