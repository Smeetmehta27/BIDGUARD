import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  AlertTriangle,
  Plus,
  ArrowRight,
  Database,
  Clock,
  CheckCircle2,
  GitCompare,
  HelpCircle,
  ShieldCheck,
  History,
} from 'lucide-react';
import { db } from '../../db/database.ts';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import {
  seedBenchmarkScenarios,
  mapScenarioAEvidence,
} from '../../db/seed-scenarios.ts';
import { Card, PageHeader, KpiStrip, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate, isDocumentExpired } from '../../lib/date.ts';
import { formatIndianCurrency } from '../../lib/currency.ts';
import type {
  AuditEvent,
  Company,
  EvidenceDocument,
  Requirement,
  Tender,
  ValidationRun,
} from '../../types/index.ts';

interface AttentionItem {
  id: string;
  severity: 'conflict' | 'fail' | 'missing' | 'review' | 'expired';
  title: string;
  detail: string;
  actionLabel: string;
  path: string;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { success, error } = useToast();
  const [loading, setLoading] = useState(true);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [recentRuns, setRecentRuns] = useState<ValidationRun[]>([]);
  const [recentAudit, setRecentAudit] = useState<AuditEvent[]>([]);
  const [expiringDocs, setExpiringDocs] = useState<EvidenceDocument[]>([]);
  const [attentionItems, setAttentionItems] = useState<AttentionItem[]>([]);
  const [counts, setCounts] = useState({
    activeTenders: 0,
    needsReview: 0,
    missingEvidence: 0,
    conflicts: 0,
    passedChecks: 0,
    totalEvidence: 0,
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [allTenders, allCompanies, allEvidence, allReqs, allMappings, runs, audits] =
        await Promise.all([
          tenderRepository.getAll(),
          companyRepository.getAll(),
          db.evidenceDocuments.toArray(),
          db.requirements.toArray(),
          db.evidenceMappings.toArray(),
          db.validationRuns.reverse().sortBy('executedAt'),
          db.auditEvents.reverse().sortBy('timestamp'),
        ]);

      const candidatesCount = allReqs.filter(
        (r: Requirement) => r.reviewStatus === 'CANDIDATE'
      ).length;

      // Count unmapped approved requirements or missing results
      const mappedReqIds = new Set(allMappings.map((m) => m.requirementId));
      const unmappedApprovedCount = allReqs.filter(
        (r: Requirement) =>
          r.reviewStatus === 'APPROVED' &&
          r.category !== 'TECHNICAL_EXPERIENCE' &&
          !mappedReqIds.has(r.id)
      ).length;

      let latestPassed = 0;
      let latestFailed = 0;
      let latestConflicts = 0;
      let latestMissing = unmappedApprovedCount;

      if (runs.length > 0) {
        latestPassed = runs[0].summary.passed;
        latestFailed = runs[0].summary.failed;
        latestConflicts = runs[0].summary.conflict;
        latestMissing = Math.max(runs[0].summary.missing, unmappedApprovedCount);
      }

      // Check expiring / expired evidence
      const expDocs = allEvidence.filter((d) => {
        if (!d.expiryDate) return false;
        const check = isDocumentExpired(d.expiryDate);
        return check.isExpired || check.daysRemaining <= 45;
      });

      // Build actionable "Needs attention" items from real records
      const items: AttentionItem[] = [];

      if (candidatesCount > 0) {
        items.push({
          id: 'att-candidates',
          severity: 'review',
          title: `${candidatesCount} extracted requirement${candidatesCount === 1 ? ' needs' : 's need'} human review`,
          detail: 'Candidate clauses extracted from source documents must be confirmed before final verification.',
          actionLabel: 'Review requirements',
          path: '/requirements',
        });
      }

      if (latestConflicts > 0) {
        items.push({
          id: 'att-conflicts',
          severity: 'conflict',
          title: `${latestConflicts} cross-document evidence conflict${latestConflicts === 1 ? '' : 's'} detected`,
          detail: 'Reported financial values differ between mapped source certificates in the latest verification run.',
          actionLabel: 'Inspect verification desk',
          path: '/verification',
        });
      }

      if (latestFailed > 0) {
        items.push({
          id: 'att-failed',
          severity: 'fail',
          title: `${latestFailed} requirement${latestFailed === 1 ? '' : 's'} failed eligibility criteria`,
          detail: 'Threshold or look-back conditions were not met under the active tender version.',
          actionLabel: 'Inspect failed checks',
          path: '/verification',
        });
      }

      if (latestMissing > 0) {
        items.push({
          id: 'att-missing',
          severity: 'missing',
          title: `${latestMissing} requirement${latestMissing === 1 ? ' is' : 's are'} missing supporting evidence`,
          detail: 'Link company certificates from the Evidence Vault to complete requirement coverage.',
          actionLabel: 'Open evidence mapping',
          path: '/mapping',
        });
      }

      if (expDocs.length > 0) {
        items.push({
          id: 'att-expired',
          severity: 'expired',
          title: `${expDocs.length} evidence document${expDocs.length === 1 ? ' is' : 's are'} expired or nearing expiry`,
          detail: expDocs.map((d) => d.filename).slice(0, 2).join(', '),
          actionLabel: 'Review Evidence Vault',
          path: '/evidence',
        });
      }

      setTenders(allTenders);
      setCompanies(allCompanies);
      setRecentRuns(runs.slice(0, 5));
      setRecentAudit(audits.slice(0, 5));
      setExpiringDocs(expDocs.slice(0, 5));
      setAttentionItems(items);
      setCounts({
        activeTenders: allTenders.filter((t) => t.status !== 'ARCHIVED').length,
        needsReview: candidatesCount + (runs[0]?.summary.needsReview || 0),
        missingEvidence: latestMissing,
        conflicts: latestConflicts,
        passedChecks: latestPassed,
        totalEvidence: allEvidence.length,
      });
    } catch (err) {
      console.error(err);
      error('Failed to load workspace overview');
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSeedBenchmark = async () => {
    try {
      const seeded = await seedBenchmarkScenarios();
      // Associate Nila Demo by default and map Scenario A evidence so the workbench is immediately inspectable
      await tenderRepository.update(seeded.tenderId, { companyId: seeded.nilaCompanyId });
      await mapScenarioAEvidence(seeded.tenderId, seeded.nilaCompanyId);
      success(
        'Benchmark dataset loaded',
        'MPCB RT-WQMS tender (2025_MPCB_1176492_1) and synthetic company scenarios are ready for review.'
      );
      loadData();
    } catch (err) {
      console.error(err);
      error('Failed to load benchmark dataset');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      {/* 1. Page Header */}
      <PageHeader
        title="Workspace overview"
        description="Tender work and verification activity."
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={handleSeedBenchmark}
              icon={<Database size={16} />}
            >
              Load benchmark dataset (Synthetic)
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => navigate('/tenders')}
              icon={<Plus size={16} />}
            >
              New tender
            </Button>
          </>
        }
      />

      {/* 2. Compact KPI Strip */}
      <KpiStrip
        items={[
          {
            label: 'Active tenders',
            value: counts.activeTenders,
            subtext: `${tenders.length} total in register`,
            onClick: () => navigate('/tenders'),
          },
          {
            label: 'Requirements needing review',
            value: counts.needsReview,
            subtext: 'Candidate or unconfirmed clauses',
            tone: counts.needsReview > 0 ? 'review' : 'default',
            onClick: () => navigate('/requirements'),
          },
          {
            label: 'Missing evidence',
            value: counts.missingEvidence,
            subtext: 'Uncovered mandatory rules',
            tone: counts.missingEvidence > 0 ? 'missing' : 'default',
            onClick: () => navigate('/mapping'),
          },
          {
            label: 'Conflicts',
            value: counts.conflicts,
            subtext: 'Cross-document value mismatches',
            tone: counts.conflicts > 0 ? 'conflict' : 'default',
            onClick: () => navigate('/verification'),
          },
          {
            label: 'Verified checks (Pass)',
            value: counts.passedChecks,
            subtext: 'Latest verification run',
            tone: counts.passedChecks > 0 ? 'pass' : 'default',
            onClick: () => navigate('/verification'),
          },
          {
            label: 'Evidence Vault records',
            value: counts.totalEvidence,
            subtext: `${companies.length} registered companies`,
            onClick: () => navigate('/evidence'),
          },
        ]}
      />

      {/* 3. Needs Attention Section */}
      <Card
        title="Needs attention"
        subtitle="Actionable items requiring human confirmation, missing documents or conflict resolution"
        noPadding
      >
        {loading ? (
          <div style={{ padding: 20, fontSize: 'var(--type-sm)', color: 'var(--color-text-secondary)' }}>
            Checking workspace records...
          </div>
        ) : tenders.length === 0 ? (
          <div
            style={{
              padding: '20px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontSize: 'var(--type-ui)', fontWeight: 600, color: 'var(--ink-950)' }}>
                No tenders in this workspace yet
              </div>
              <div style={{ fontSize: 'var(--type-sm)', color: 'var(--color-text-secondary)', marginTop: 2 }}>
                Create a tender to upload RFP documents, or load the MPCB RT-WQMS synthetic benchmark dataset to inspect full verification workflows.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="secondary" size="sm" onClick={handleSeedBenchmark}>
                Load MPCB benchmark
              </Button>
              <Button variant="primary" size="sm" onClick={() => navigate('/tenders')}>
                Create tender
              </Button>
            </div>
          </div>
        ) : attentionItems.length === 0 ? (
          <div
            style={{
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle2 size={18} color="var(--status-pass-text)" />
              <span style={{ fontSize: 'var(--type-ui)', color: 'var(--ink-950)', fontWeight: 500 }}>
                All active requirements are approved and no unresolved conflicts or missing evidence were found in the latest run.
              </span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => navigate('/verification')}>
              Open verification desk
            </Button>
          </div>
        ) : (
          <div>
            {attentionItems.map((item, index) => {
              let badgeStatus: 'CONFLICT' | 'FAIL' | 'MISSING' | 'NEEDS_REVIEW' | 'EXPIRED' = 'NEEDS_REVIEW';
              if (item.severity === 'conflict') badgeStatus = 'CONFLICT';
              if (item.severity === 'fail') badgeStatus = 'FAIL';
              if (item.severity === 'missing') badgeStatus = 'MISSING';
              if (item.severity === 'expired') badgeStatus = 'EXPIRED';

              return (
                <div
                  key={item.id}
                  style={{
                    padding: '12px 20px',
                    borderBottom:
                      index < attentionItems.length - 1
                        ? '1px solid var(--color-border-subtle)'
                        : 'none',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 240, flex: 1 }}>
                    <div style={{ marginTop: 2 }}>
                      <Badge status={badgeStatus} />
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: 'var(--type-ui)',
                          fontWeight: 600,
                          color: 'var(--color-text-primary)',
                        }}
                      >
                        {item.title}
                      </div>
                      <div
                        style={{
                          fontSize: 'var(--type-sm)',
                          color: 'var(--color-text-secondary)',
                          marginTop: 2,
                        }}
                      >
                        {item.detail}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(item.path)}
                    icon={<ArrowRight size={14} />}
                  >
                    {item.actionLabel}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* 4. Active Tenders Register Table */}
      <Card
        title="Active tenders"
        subtitle="Current procurement bids, associated companies and verification status"
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/tenders')}
            icon={<ArrowRight size={14} />}
          >
            Open tender register
          </Button>
        }
        noPadding
      >
        {loading ? (
          <div style={{ padding: 24, fontSize: 'var(--type-sm)', color: 'var(--color-text-secondary)' }}>
            Loading tenders...
          </div>
        ) : tenders.length === 0 ? (
          <div style={{ padding: 20 }}>
            <EmptyState
              title="No active tenders"
              description="Add a tender record or load the MPCB RT-WQMS benchmark to begin reviewing clauses and mapping evidence."
              icon={<FileText size={20} />}
              action={
                <Button variant="primary" size="sm" onClick={handleSeedBenchmark}>
                  Load MPCB benchmark dataset
                </Button>
              }
            />
          </div>
        ) : (
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Tender ID / Title &amp; Issuer</th>
                  <th className="col-hide-md">Associated company</th>
                  <th className="num col-hide-lg">Est. value</th>
                  <th className="col-hide-md">Deadline</th>
                  <th>Status &amp; Last verification</th>
                  <th className="num">Action</th>
                </tr>
              </thead>
              <tbody>
                {tenders.map((tender) => {
                  const comp = companies.find((c) => c.id === tender.companyId);
                  const latestRun = recentRuns.find((r) => r.tenderId === tender.id);
                  return (
                    <tr key={tender.id}>
                      <td style={{ maxWidth: 300 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span
                            className="font-mono"
                            style={{
                              fontSize: 'var(--type-xs)',
                              fontWeight: 600,
                              color: 'var(--pine-800)',
                              backgroundColor: 'var(--pine-100)',
                              border: '1px solid var(--border-strong)',
                              padding: '1px 6px',
                              borderRadius: 'var(--radius-xs)',
                            }}
                          >
                            {tender.tenderId}
                          </span>
                          {tender.id.includes('mpcb') && (
                            <Badge variant="synthetic" showIcon={false}>
                              Benchmark
                            </Badge>
                          )}
                        </div>
                        <div
                          className="line-clamp-2"
                          title={tender.title}
                          style={{
                            fontSize: 'var(--type-sm)',
                            fontWeight: 600,
                            color: 'var(--color-text-primary)',
                            marginTop: 4,
                          }}
                        >
                          {tender.title}
                        </div>
                        <div
                          className="truncate-single"
                          title={tender.issuingOrganization}
                          style={{
                            fontSize: 'var(--type-xs)',
                            color: 'var(--ink-650)',
                            marginTop: 2,
                            maxWidth: 340,
                          }}
                        >
                          {tender.issuingOrganization}
                        </div>
                      </td>
                      <td className="col-hide-md" style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-800)', maxWidth: 165 }}>
                        {comp ? (
                          <div className="line-clamp-2" title={comp.name} style={{ fontWeight: 500 }}>
                            {comp.name}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--ink-500)' }}>Unassigned</span>
                        )}
                      </td>
                      <td className="num col-hide-lg" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {tender.estimatedValue
                          ? formatIndianCurrency(tender.estimatedValue)
                          : '—'}
                      </td>
                      <td className="tabular-nums col-hide-md" style={{ fontSize: 'var(--type-xs)', whiteSpace: 'nowrap' }}>
                        {formatDate(tender.submissionDeadline)}
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                          <Badge
                            status={
                              tender.status === 'VERIFIED'
                                ? 'PASS'
                                : tender.status === 'IN_REVIEW'
                                ? 'NEEDS_REVIEW'
                                : 'NOT_EVALUATED'
                            }
                          >
                            {tender.status === 'IN_REVIEW'
                              ? 'In review'
                              : tender.status === 'VERIFIED'
                              ? 'Verified'
                              : tender.status === 'DRAFT'
                              ? 'Draft'
                              : tender.status}
                          </Badge>
                          {latestRun && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                              <Badge status="PASS">{latestRun.summary.passed} Pass</Badge>
                              {latestRun.summary.failed > 0 && (
                                <Badge status="FAIL">{latestRun.summary.failed} Fail</Badge>
                              )}
                              {latestRun.summary.conflict > 0 && (
                                <Badge status="CONFLICT">{latestRun.summary.conflict} Conflict</Badge>
                              )}
                              {latestRun.summary.missing > 0 && (
                                <Badge status="MISSING">{latestRun.summary.missing} Missing</Badge>
                              )}
                              {latestRun.summary.needsReview > 0 && (
                                <Badge status="NEEDS_REVIEW">{latestRun.summary.needsReview} Review</Badge>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="num" style={{ whiteSpace: 'nowrap' }}>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/tenders/${tender.id}`)}
                        >
                          Workbench
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* 5. Recent Verification Activity & Audit History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Verification Activity */}
        <Card
          title="Recent verification activity"
          subtitle="Deterministic evaluation runs across tender versions"
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/verification')}
              icon={<ShieldCheck size={14} />}
            >
              Verification desk
            </Button>
          }
          noPadding
        >
          {recentRuns.length === 0 ? (
            <div style={{ padding: 20, fontSize: 'var(--type-sm)', color: 'var(--color-text-secondary)' }}>
              No verification runs recorded yet. Open a tender workbench and run compliance verification.
            </div>
          ) : (
            <div className="ledger-table-wrap">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Tender / Version</th>
                    <th>Outcome summary</th>
                    <th>Evaluated</th>
                    <th className="num">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRuns.map((run) => {
                    const t = tenders.find((item) => item.id === run.tenderId);
                    return (
                      <tr key={run.id}>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                            {t ? t.tenderId : run.tenderId}
                          </div>
                          <div className="font-mono" style={{ fontSize: 11, color: 'var(--ink-500)' }}>
                            Version: {run.tenderVersionId}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            <Badge status="PASS">{run.summary.passed} Pass</Badge>
                            {run.summary.failed > 0 && (
                              <Badge status="FAIL">{run.summary.failed} Fail</Badge>
                            )}
                            {run.summary.conflict > 0 && (
                              <Badge status="CONFLICT">{run.summary.conflict} Conflict</Badge>
                            )}
                            {run.summary.missing > 0 && (
                              <Badge status="MISSING">{run.summary.missing} Missing</Badge>
                            )}
                          </div>
                        </td>
                        <td className="tabular-nums" style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-650)' }}>
                          {formatDate(run.executedAt)}
                        </td>
                        <td className="num">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/tenders/${run.tenderId}`)}
                          >
                            Inspect
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Recent Audit Activity */}
        <Card
          title="Recent audit activity"
          subtitle="Chronological SHA-256 hash-linked workspace events"
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/audit')}
              icon={<History size={14} />}
            >
              Full audit log
            </Button>
          }
          noPadding
        >
          {recentAudit.length === 0 ? (
            <div style={{ padding: 20, fontSize: 'var(--type-sm)', color: 'var(--color-text-secondary)' }}>
              No audit events recorded yet.
            </div>
          ) : (
            <div className="ledger-table-wrap">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Details</th>
                    <th>SHA-256 Hash</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentAudit.map((ev) => (
                    <tr key={ev.id}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 'var(--type-xs)', color: 'var(--ink-950)' }}>
                          {ev.eventType.replace(/_/g, ' ')}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--ink-500)' }}>{ev.entityType}</div>
                      </td>
                      <td style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-800)', maxWidth: 240 }}>
                        {ev.details}
                      </td>
                      <td className="font-mono" style={{ fontSize: 11, color: 'var(--ink-650)' }}>
                        {ev.currentHash.slice(0, 10)}…
                      </td>
                      <td className="tabular-nums" style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-650)' }}>
                        {formatDate(ev.timestamp)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* 6. Upcoming Deadlines & Expiring Evidence (when real data exists) */}
      {(tenders.some((t) => t.submissionDeadline) || expiringDocs.length > 0) && (
        <Card
          title="Upcoming deadlines & validity dates"
          subtitle="Submission cutoffs and evidence certificate validity windows"
          noPadding
        >
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Record type</th>
                  <th>Identifier / Document</th>
                  <th>Associated entity</th>
                  <th>Cutoff / Expiry date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {tenders
                  .filter((t) => t.submissionDeadline)
                  .slice(0, 3)
                  .map((t) => (
                    <tr key={`dl-${t.id}`}>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'var(--type-xs)', fontWeight: 600 }}>
                          <Clock size={13} color="var(--ink-650)" />
                          Tender deadline
                        </span>
                      </td>
                      <td style={{ fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                        {t.tenderId} — {t.title}
                      </td>
                      <td style={{ fontSize: 'var(--type-sm)', color: 'var(--ink-650)' }}>
                        {t.issuingOrganization}
                      </td>
                      <td className="tabular-nums" style={{ fontSize: 'var(--type-sm)', fontWeight: 600 }}>
                        {formatDate(t.submissionDeadline)}
                      </td>
                      <td>
                        <Badge variant="info" showIcon={false}>
                          Ref date: {formatDate(t.referenceDate || t.submissionDeadline)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                {expiringDocs.map((doc) => {
                  const exp = isDocumentExpired(doc.expiryDate);
                  const comp = companies.find((c) => c.id === doc.companyId);
                  return (
                    <tr key={`exp-${doc.id}`}>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'var(--type-xs)', fontWeight: 600 }}>
                          <AlertTriangle size={13} color="var(--status-expired-text)" />
                          Evidence validity
                        </span>
                      </td>
                      <td style={{ fontWeight: 600, fontSize: 'var(--type-sm)' }}>{doc.filename}</td>
                      <td style={{ fontSize: 'var(--type-sm)', color: 'var(--ink-650)' }}>
                        {comp?.name || doc.companyId}
                      </td>
                      <td className="tabular-nums" style={{ fontSize: 'var(--type-sm)' }}>
                        {formatDate(doc.expiryDate)}
                      </td>
                      <td>
                        <Badge status={exp.isExpired ? 'EXPIRED' : 'NEEDS_REVIEW'}>
                          {exp.isExpired ? 'Expired' : `Expires in ${exp.daysRemaining}d`}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
