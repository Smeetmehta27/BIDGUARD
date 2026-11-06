import { useEffect, useState, useCallback } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Database,
  Save,
  AlertTriangle,
} from 'lucide-react';
import { db, DEFAULT_WORKSPACE_ID } from '../../db/database.ts';
import { exportWorkspaceData, importWorkspaceData } from '../../services/backup-service.ts';
import {
  seedBenchmarkScenarios,
  mapScenarioAEvidence,
} from '../../db/seed-scenarios.ts';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import { PageHeader } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';

export function SettingsPage() {
  const { success, error, warning } = useToast();
  const [workspaceName, setWorkspaceName] = useState('Default Bid Compliance Workspace');
  const [currencyFormat, setCurrencyFormat] = useState('INR');
  const [dateFormat, setDateFormat] = useState('DD/MM/YYYY');
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [storageEstimate, setStorageEstimate] = useState<{
    usageMb: number;
    quotaMb: number;
  } | null>(null);
  const [tableCounts, setTableCounts] = useState<Record<string, number>>({});

  const loadSettingsData = useCallback(async () => {
    try {
      const ws = await db.workspaces.get(DEFAULT_WORKSPACE_ID);
      if (ws) {
        setWorkspaceName(ws.name);
        setCurrencyFormat(ws.currency || 'INR');
        setDateFormat(ws.dateFormat || 'DD/MM/YYYY');
      }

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
        'Evidence documents': await db.evidenceDocuments.count(),
        'Project experience': await db.projectExperiences.count(),
        'Extracted pages': await db.extractedPages.count(),
        'Validation runs': await db.validationRuns.count(),
        'Audit events': await db.auditEvents.count(),
      };
      setTableCounts(counts);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadSettingsData();
  }, [loadSettingsData]);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSavingPrefs(true);
      await db.workspaces.update(DEFAULT_WORKSPACE_ID, {
        name: workspaceName.trim() || 'Default Bid Compliance Workspace',
        currency: currencyFormat,
        dateFormat,
        updatedAt: new Date().toISOString(),
      });
      success('Workspace preferences saved');
    } catch (err) {
      console.error(err);
      error('Failed to save preferences');
    } finally {
      setIsSavingPrefs(false);
    }
  };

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
      success('Workspace backup exported');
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
      error('Import failed: JSON structure did not pass schema validation.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleLoadBenchmark = async () => {
    try {
      const seeded = await seedBenchmarkScenarios();
      await tenderRepository.update(seeded.tenderId, { companyId: seeded.nilaCompanyId });
      await mapScenarioAEvidence(seeded.tenderId, seeded.nilaCompanyId);
      success('Loaded MPCB RT-WQMS benchmark & synthetic scenarios');
      loadSettingsData();
    } catch (err) {
      console.error(err);
      error('Failed to load benchmark dataset');
    }
  };

  const handleConfirmClearDatabase = async () => {
    try {
      await db.delete();
      await db.open();
      setIsResetDialogOpen(false);
      warning('Local workspace database wiped');
      loadSettingsData();
    } catch (err) {
      console.error(err);
      error('Failed to reset database');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)', maxWidth: 920 }}>
      <PageHeader
        title="Settings"
        description="Workspace preferences, date and currency formatting, local IndexedDB storage and backup management."
      />

      {/* Section 1 & 2: Workspace Preferences & Date/Currency Display */}
      <section className="ledger-panel" style={{ padding: 24 }}>
        <h2 className="panel-title">1. Workspace & display preferences</h2>
        <p className="text-helper" style={{ marginTop: 4, marginBottom: 16 }}>
          Configure workspace identity and standard Indian numerical and date formatting.
        </p>

        <form onSubmit={handleSavePreferences} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label htmlFor="pref-ws-name" className="field-label">
              Workspace name
            </label>
            <input
              id="pref-ws-name"
              type="text"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              className="input-ledger"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pref-currency" className="field-label">
                Currency unit display
              </label>
              <select
                id="pref-currency"
                value={currencyFormat}
                onChange={(e) => setCurrencyFormat(e.target.value)}
                className="select-ledger"
              >
                <option value="INR">Indian Rupee (₹ / Crore / Lakh)</option>
                <option value="INR_FULL">Indian Rupee Full Grouping (₹1,50,00,000)</option>
              </select>
            </div>
            <div>
              <label htmlFor="pref-date" className="field-label">
                Date display format
              </label>
              <select
                id="pref-date"
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value)}
                className="select-ledger"
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY (Indian standard)</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD (ISO 8601)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="primary"
              type="submit"
              isLoading={isSavingPrefs}
              icon={<Save size={15} />}
            >
              Save preferences
            </Button>
          </div>
        </form>
      </section>

      {/* Section 3: Local Storage Usage & Synthetic Benchmark Data */}
      <section className="ledger-panel" style={{ padding: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h2 className="panel-title">2. Local storage usage & benchmark fixtures</h2>
            <p className="text-helper" style={{ marginTop: 4 }}>
              All records are stored locally in browser IndexedDB (Dexie v4). No external cloud synchronization is performed.
            </p>
          </div>
          {storageEstimate && (
            <Badge variant="neutral" showIcon={false}>
              Used: {storageEstimate.usageMb} MB / {storageEstimate.quotaMb} MB browser quota
            </Badge>
          )}
        </div>

        <div
          style={{
            marginTop: 16,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 10,
          }}
        >
          {Object.entries(tableCounts).map(([label, count]) => (
            <div
              key={label}
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--surface-2)',
                border: '1px solid var(--color-border-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 'var(--type-xs)',
              }}
            >
              <span style={{ color: 'var(--ink-650)' }}>{label}</span>
              <span className="tabular-nums font-mono" style={{ fontWeight: 600, color: 'var(--ink-950)' }}>
                {count}
              </span>
            </div>
          ))}
        </div>

        <hr className="ledger-section-divider" />

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
          <div style={{ maxWidth: '64ch' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="text-label">MPCB RT-WQMS & synthetic company scenarios</span>
              <Badge variant="synthetic" showIcon={false}>
                Synthetic demo data
              </Badge>
            </div>
            <p className="text-helper" style={{ marginTop: 4, marginBottom: 0 }}>
              Populates Tender ID 2025_MPCB_1176492_1 (Original RFP and Corrigendum 2) along with synthetic company profiles <strong>Nila Demo Water Systems LLP</strong> (Scenario A) and <strong>Kaveri Demo Instrumentation LLP</strong> (Scenario B).
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={handleLoadBenchmark}
            icon={<Database size={15} />}
          >
            Load synthetic benchmark data
          </Button>
        </div>
      </section>

      {/* Section 4 & 5: Backup / Export & Restore / Import */}
      <section className="ledger-panel" style={{ padding: 24 }}>
        <h2 className="panel-title">3. Backup export & workspace restore</h2>
        <p className="text-helper" style={{ marginTop: 4 }}>
          Export a portable JSON archive of your local workspace or restore from a validated snapshot.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" style={{ marginTop: 16 }}>
          <div
            style={{
              padding: 16,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div className="text-label">Export workspace backup</div>
              <p className="text-helper" style={{ marginTop: 4, marginBottom: 0 }}>
                Includes all tenders, tender versions, extracted pages, requirements, companies, evidence metadata, project experience, validation runs and audit events.
              </p>
            </div>
            <div>
              <Button
                variant="primary"
                size="sm"
                onClick={handleExportBackup}
                isLoading={isExporting}
                icon={<Download size={14} />}
              >
                Export JSON backup
              </Button>
            </div>
          </div>

          <div
            style={{
              padding: 16,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div className="text-label">Restore from backup</div>
              <p className="text-helper" style={{ marginTop: 4, marginBottom: 0 }}>
                Validates the JSON schema before upserting records into local storage. If schema validation fails, existing workspace data remains untouched.
              </p>
            </div>
            <div>
              <label style={{ display: 'inline-block' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-surface)',
                    fontSize: 'var(--type-sm)',
                    fontWeight: 500,
                    color: 'var(--ink-950)',
                    cursor: 'pointer',
                  }}
                >
                  <Upload size={14} />
                  <span>{isImporting ? 'Validating & restoring...' : 'Select backup JSON file'}</span>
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
        </div>
      </section>

      {/* Section 6: Application & Offline Information */}
      <section className="ledger-panel" style={{ padding: 24 }}>
        <h2 className="panel-title">4. Application & offline architecture</h2>
        <div
          style={{
            marginTop: 12,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 12,
            fontSize: 'var(--type-xs)',
          }}
        >
          <div>
            <span className="text-helper">Document processing engine</span>
            <div style={{ fontWeight: 600, marginTop: 2 }}>
              Local in-browser PDF.js, Mammoth.js & SheetJS
            </div>
          </div>
          <div>
            <span className="text-helper">Offline capability</span>
            <div style={{ fontWeight: 600, marginTop: 2 }}>
              Service Worker cached shell + local IndexedDB
            </div>
          </div>
          <div>
            <span className="text-helper">Local storage security notice</span>
            <div style={{ color: 'var(--color-text-secondary)', marginTop: 2 }}>
              Records reside in standard browser IndexedDB storage on this device. Export regular backups and use device-level disk security.
            </div>
          </div>
        </div>
      </section>

      {/* Section 7: Destructive Data Management */}
      <section
        style={{
          padding: 24,
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--status-fail-bg)',
          border: '1px solid var(--status-fail-border)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
          <div style={{ maxWidth: '62ch' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--status-fail-text)', fontWeight: 600 }}>
              <AlertTriangle size={16} />
              <span>Destructive data management</span>
            </div>
            <p style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-800)', marginTop: 4, marginBottom: 0 }}>
              Resetting the local database permanently deletes all tenders, extracted document pages, requirement rules, company profiles, evidence documents and audit history from this browser.
            </p>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setIsResetDialogOpen(true)}
            icon={<RotateCcw size={14} />}
          >
            Reset local database
          </Button>
        </div>
      </section>

      {/* Destructive Reset Confirmation Dialog */}
      <Modal
        isOpen={isResetDialogOpen}
        onClose={() => setIsResetDialogOpen(false)}
        title="Confirm local database reset"
        description="This action permanently deletes all records stored in this browser's IndexedDB database."
        maxWidth="md"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ fontSize: 'var(--type-sm)', color: 'var(--ink-950)', margin: 0 }}>
            All tenders, company profiles, Evidence Vault files, requirement mappings, verification results and audit trail logs will be erased. Export a JSON backup first if you need to retain your work.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setIsResetDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmClearDatabase}>
              Erase all local workspace data
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
