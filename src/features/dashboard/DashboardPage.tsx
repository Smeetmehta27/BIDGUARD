import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Building2,
  FolderLock,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  HelpCircle,
  Plus,
  ArrowRight,
  Database,
  Sparkles,
} from 'lucide-react';
import { db } from '../../db/database.ts';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { seedBenchmarkScenarios } from '../../db/seed-scenarios.ts';
import { Card, StatCard, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import type { Tender, ValidationRun } from '../../types/index.ts';

export function DashboardPage() {
  const navigate = useNavigate();
  const { success, error } = useToast();
  const [loading, setLoading] = useState(true);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [recentRuns, setRecentRuns] = useState<ValidationRun[]>([]);
  const [counts, setCounts] = useState({
    totalTenders: 0,
    totalCompanies: 0,
    totalEvidence: 0,
    totalRequirements: 0,
    passed: 0,
    failed: 0,
    conflicts: 0,
    missing: 0,
    candidates: 0,
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const allTenders = await tenderRepository.getAll();
      const allCompanies = await companyRepository.getAll();
      const allEvidence = await db.evidenceDocuments.count();
      const allReqs = await db.requirements.toArray();
      const runs = await db.validationRuns.reverse().sortBy('executedAt');

      const candidatesCount = allReqs.filter((r) => r.reviewStatus === 'CANDIDATE').length;

      // Aggregate latest validation summary from all runs
      let pCount = 0;
      let fCount = 0;
      let cCount = 0;
      let mCount = 0;

      if (runs.length > 0) {
        pCount = runs[0].summary.passed;
        fCount = runs[0].summary.failed;
        cCount = runs[0].summary.conflict;
        mCount = runs[0].summary.missing;
      }

      setTenders(allTenders);
      setRecentRuns(runs.slice(0, 5));
      setCounts({
        totalTenders: allTenders.length,
        totalCompanies: allCompanies.length,
        totalEvidence: allEvidence,
        totalRequirements: allReqs.length,
        passed: pCount,
        failed: fCount,
        conflicts: cCount,
        missing: mCount,
        candidates: candidatesCount,
      });
    } catch (err) {
      console.error(err);
      error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSeedBenchmark = async () => {
    try {
      await seedBenchmarkScenarios();
      success('Loaded MPCB RT-WQMS Benchmark & Synthetic Test Scenarios');
      loadData();
    } catch (err) {
      console.error(err);
      error('Failed to load benchmark fixtures');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-linear-to-r from-slate-900 to-indigo-950 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Deterministic Tender Compliance Intelligence</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Bid Compliance Overview</h1>
          <p className="text-xs text-slate-300 mt-1 max-w-xl">
            Offline document intelligence, evidence verification, and corrigendum tracking for Indian MSMEs and bid management teams.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleSeedBenchmark}
            icon={<Database className="w-3.5 h-3.5 text-indigo-600" />}
          >
            Load Benchmark Dataset
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="bg-indigo-600 hover:bg-indigo-700 text-white"
            onClick={() => navigate('/tenders')}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            New Tender
          </Button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
        <StatCard
          label="Tenders"
          value={counts.totalTenders}
          subtext="Active in Workspace"
          icon={<FileText className="w-4 h-4 text-slate-600" />}
        />
        <StatCard
          label="Requirements"
          value={counts.totalRequirements}
          subtext={`${counts.candidates} Pending Review`}
          icon={<HelpCircle className="w-4 h-4 text-indigo-600" />}
          highlightColor="indigo"
        />
        <StatCard
          label="Passed Checks"
          value={counts.passed}
          subtext="Verified Deterministically"
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />}
          highlightColor="emerald"
        />
        <StatCard
          label="Conflicts / Inconsistent"
          value={counts.conflicts}
          subtext="Requires Manual Review"
          icon={<AlertTriangle className="w-4 h-4 text-rose-600" />}
          highlightColor="rose"
        />
        <StatCard
          label="Missing Evidence"
          value={counts.missing}
          subtext="Documents to Collect"
          icon={<AlertCircle className="w-4 h-4 text-amber-600" />}
          highlightColor="amber"
        />
      </div>

      {/* Main Dashboard Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Tenders Table */}
        <div className="lg:col-span-2 space-y-6">
          <Card
            title="Recent Tenders"
            subtitle="Active procurement bids and current verification status"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/tenders')}
                icon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                View All
              </Button>
            }
            noPadding
          >
            {loading ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading tenders...</div>
            ) : tenders.length === 0 ? (
              <EmptyState
                title="No Tenders Created"
                description="Create your first tender or load the primary MPCB RT-WQMS benchmark dataset."
                icon={<FileText className="w-6 h-6" />}
                action={
                  <Button variant="primary" size="sm" onClick={handleSeedBenchmark}>
                    Load MPCB Benchmark
                  </Button>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/75 border-b border-slate-100 text-slate-500 font-semibold uppercase tracking-wider">
                      <th className="py-3 px-4">Tender ID & Title</th>
                      <th className="py-3 px-4">Issuing Organization</th>
                      <th className="py-3 px-4">Deadline</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tenders.slice(0, 5).map((tender) => (
                      <tr key={tender.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">{tender.tenderId}</div>
                          <div className="text-slate-500 truncate max-w-xs">{tender.title}</div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">{tender.issuingOrganization}</td>
                        <td className="py-3.5 px-4 text-slate-600">{formatDate(tender.submissionDeadline)}</td>
                        <td className="py-3.5 px-4">
                          <Badge variant={tender.status === 'VERIFIED' ? 'success' : 'neutral'}>
                            {tender.status}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/tenders/${tender.id}`)}
                          >
                            Manage
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Recent Verification Executions */}
          <Card
            title="Recent Verification Executions"
            subtitle="Deterministic compliance audit summaries"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/verification')}
                icon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Verification Dashboard
              </Button>
            }
            noPadding
          >
            {recentRuns.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No compliance validations executed yet. Open a tender and run verification.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentRuns.map((run) => (
                  <div key={run.id} className="p-4 flex items-center justify-between hover:bg-slate-50/50">
                    <div>
                      <div className="text-xs font-semibold text-slate-900">
                        Verification Run {run.id.slice(0, 10)}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Executed: {formatDate(run.executedAt)}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {run.summary.passed} Passed
                      </span>
                      {run.summary.failed > 0 && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                          {run.summary.failed} Failed
                        </span>
                      )}
                      {run.summary.conflict > 0 && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-red-100 text-red-800 border border-red-300">
                          {run.summary.conflict} Conflicts
                        </span>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/tenders/${run.tenderId}/verification`)}
                      >
                        Inspect
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Quick Actions & Workspace Assets */}
        <div className="space-y-6">
          <Card title="Quick Actions" subtitle="Frequently used operations">
            <div className="space-y-2.5">
              <button
                onClick={() => navigate('/tenders')}
                className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all flex items-center space-x-3 cursor-pointer group"
              >
                <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900">Upload & Extract Tender</div>
                  <div className="text-[11px] text-slate-500">Ingest PDF/DOCX and extract requirements</div>
                </div>
              </button>

              <button
                onClick={() => navigate('/companies')}
                className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all flex items-center space-x-3 cursor-pointer group"
              >
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900">Company Profiles</div>
                  <div className="text-[11px] text-slate-500">Manage PAN, GSTIN, and business data</div>
                </div>
              </button>

              <button
                onClick={() => navigate('/evidence')}
                className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all flex items-center space-x-3 cursor-pointer group"
              >
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                  <FolderLock className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900">Evidence Vault</div>
                  <div className="text-[11px] text-slate-500">Store CA certificates and balance sheets</div>
                </div>
              </button>
            </div>
          </Card>

          <Card title="Workspace Summary" subtitle="Local storage distribution">
            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Registered Companies</span>
                <span className="font-semibold text-slate-900">{counts.totalCompanies}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Evidence Vault Documents</span>
                <span className="font-semibold text-slate-900">{counts.totalEvidence}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Active Benchmark</span>
                <span className="font-semibold text-indigo-700">MPCB RT-WQMS 2025</span>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-slate-500">Storage Engine</span>
                <span className="font-mono text-slate-700">IndexedDB (Offline)</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
