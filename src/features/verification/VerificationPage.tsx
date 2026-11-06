import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  FileText,
  RotateCcw,
} from 'lucide-react';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import {
  requirementRepository,
  type RequirementWithVersion,
} from '../../repositories/requirement-repository.ts';
import { evidenceRepository } from '../../repositories/evidence-repository.ts';
import { mappingRepository } from '../../repositories/mapping-repository.ts';
import { experienceRepository } from '../../repositories/experience-repository.ts';
import { validationRepository } from '../../repositories/validation-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { mapScenarioAEvidence, mapScenarioBEvidence } from '../../db/seed-scenarios.ts';
import {
  evaluateCompliance,
  formatVerificationSummaryNotification,
} from '../../domain/validation/compliance-engine.ts';
import { Card, PageHeader, KpiStrip, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import { formatIndianCurrency } from '../../lib/currency.ts';
import type {
  Company,
  ComplianceStatus,
  EvidenceDocument,
  ProjectExperience,
  Tender,
  ValidationResult,
  ValidationSummary,
} from '../../types/index.ts';

const STATUS_PRIORITY: Record<ComplianceStatus, number> = {
  CONFLICT: 1,
  FAIL: 2,
  MISSING: 3,
  EXPIRED: 4,
  NEEDS_REVIEW: 5,
  NOT_EVALUATED: 6,
  PASS: 7,
};

export function VerificationPage() {
  const navigate = useNavigate();
  const { success, error, warning } = useToast();
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<string>('');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [requirements, setRequirements] = useState<RequirementWithVersion[]>([]);
  const [evidenceDocs, setEvidenceDocs] = useState<EvidenceDocument[]>([]);
  const [companyProjects, setCompanyProjects] = useState<ProjectExperience[]>([]);
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [summary, setSummary] = useState<ValidationSummary | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [selectedResultId, setSelectedResultId] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    try {
      const [allTenders, allCompanies, allEvidence] = await Promise.all([
        tenderRepository.getAll(),
        companyRepository.getAll(),
        evidenceRepository.getAll(),
      ]);
      setTenders(allTenders);
      setCompanies(allCompanies);
      setEvidenceDocs(allEvidence);

      const targetId =
        selectedTenderId || (allTenders.length > 0 ? allTenders[0].id : '');
      setSelectedTenderId(targetId);

      if (targetId) {
        const currentTender = allTenders.find((t) => t.id === targetId);
        const compId =
          selectedCompanyId ||
          currentTender?.companyId ||
          (allCompanies.length > 0 ? allCompanies[0].id : '');
        setSelectedCompanyId(compId);

        const [reqs, projs] = await Promise.all([
          requirementRepository.getByTender(targetId),
          compId ? experienceRepository.getByCompany(compId) : Promise.resolve([]),
        ]);
        setRequirements(reqs);
        setCompanyProjects(projs);

        const latestRun = await validationRepository.getLatestRun(targetId);
        if (latestRun) {
          setResults(latestRun.results);
          setSummary(latestRun.run.summary);
          if (
            latestRun.results.length > 0 &&
            (!selectedResultId || !latestRun.results.some((r) => r.id === selectedResultId))
          ) {
            const sorted = [...latestRun.results].sort(
              (a, b) => (STATUS_PRIORITY[a.status] || 9) - (STATUS_PRIORITY[b.status] || 9)
            );
            setSelectedResultId(sorted[0].id);
          }
        } else {
          setResults([]);
          setSummary(null);
        }
      }
    } catch (err) {
      console.error(err);
      error('Failed to load verification desk');
    }
  }, [selectedTenderId, selectedCompanyId, selectedResultId, error]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleRunVerification = async (overrideCompanyId?: string) => {
    if (!selectedTenderId) return;
    try {
      setIsValidating(true);
      const activeTender = tenders.find((t) => t.id === selectedTenderId);
      if (!activeTender) return;

      const compId = overrideCompanyId || selectedCompanyId || activeTender.companyId || '';
      if (compId && compId !== activeTender.companyId) {
        await tenderRepository.update(activeTender.id, { companyId: compId });
      }

      const reqs = await requirementRepository.getByTender(selectedTenderId);
      let mappings = await mappingRepository.getByTender(selectedTenderId);
      const allEvidence = await evidenceRepository.getAll();

      // If switching between benchmark companies, ensure their scenario evidence is mapped
      const compEvidenceIds = new Set(
        allEvidence.filter((d) => d.companyId === compId).map((d) => d.id)
      );
      const hasCurrentCompMappings = mappings.some((m) =>
        compEvidenceIds.has(m.evidenceDocumentId)
      );
      if (!hasCurrentCompMappings && (compId.includes('nila') || compId.includes('kaveri'))) {
        for (const m of mappings) {
          await mappingRepository.unmapEvidence(m.requirementId, m.evidenceDocumentId);
        }
        if (compId.includes('kaveri')) {
          await mapScenarioBEvidence(selectedTenderId, compId);
        } else {
          await mapScenarioAEvidence(selectedTenderId, compId);
        }
        mappings = await mappingRepository.getByTender(selectedTenderId);
      }

      const mappedEvidenceByReq: Record<string, EvidenceDocument[]> = {};
      for (const req of reqs) {
        const docIds = mappings
          .filter((m) => m.requirementId === req.id)
          .map((m) => m.evidenceDocumentId);
        mappedEvidenceByReq[req.id] = allEvidence.filter(
          (d) => docIds.includes(d.id) && (!compId || d.companyId === compId)
        );
      }

      let projects: ProjectExperience[] = [];
      if (compId) {
        projects = await experienceRepository.getByCompany(compId);
      }
      setCompanyProjects(projects);

      const { results: newResults, summary: newSummary } = evaluateCompliance({
        requirements: reqs,
        mappedEvidenceByRequirement: mappedEvidenceByReq,
        companyProjects: projects,
        referenceDateIso: activeTender.referenceDate || activeTender.submissionDeadline,
      });

      const savedRun = await validationRepository.saveValidationRun({
        tenderId: activeTender.id,
        tenderVersionId: activeTender.currentVersionId || 'v1',
        companyId: compId || 'unassigned',
        summary: newSummary,
        results: newResults,
      });

      setResults(savedRun.results);
      setSummary(newSummary);
      const sorted = [...savedRun.results].sort(
        (a, b) => (STATUS_PRIORITY[a.status] || 9) - (STATUS_PRIORITY[b.status] || 9)
      );
      if (sorted.length > 0) setSelectedResultId(sorted[0].id);

      const notif = formatVerificationSummaryNotification(newSummary);
      if (notif.isCleanPass) {
        success(notif.title, notif.message);
      } else {
        warning(notif.title, notif.message);
      }
    } catch (err) {
      console.error(err);
      error('Compliance verification failed');
    } finally {
      setIsValidating(false);
    }
  };

  // Sort unresolved / high-attention findings ahead of passed records by default
  const sortedResults = [...results].sort(
    (a, b) => (STATUS_PRIORITY[a.status] || 9) - (STATUS_PRIORITY[b.status] || 9)
  );

  const filteredResults = sortedResults.filter((res) => {
    const req = requirements.find((r) => r.id === res.requirementId);
    const matchesStatus = statusFilter === 'ALL' || res.status === statusFilter;
    const matchesCat = categoryFilter === 'ALL' || req?.category === categoryFilter;
    return matchesStatus && matchesCat;
  });

  const selectedResult =
    filteredResults.find((r) => r.id === selectedResultId) ||
    sortedResults.find((r) => r.id === selectedResultId) ||
    filteredResults[0] ||
    null;

  const selectedReq = selectedResult
    ? requirements.find((r) => r.id === selectedResult.requirementId) || null
    : null;

  const renderCalculationBreakdown = (res: ValidationResult) => {
    const calc = res.calculationDetails;
    if (!calc) return null;

    if (calc.type === 'FINANCIAL_TURNOVER_CALCULATION' || calc.type === 'TURNOVER_AVERAGE') {
      const yearValues =
        (calc.yearlyBreakdown as Record<string, number>) ||
        (calc.yearValues as Record<string, number>) ||
        {};
      const avg = Number(calc.averageTurnover || 0);
      const threshold = Number(calc.threshold || calc.thresholdAmount || 0);
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="text-label">Financial turnover calculation breakdown</span>
          <div className="ledger-table-wrap" style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-xs)' }}>
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Financial year</th>
                  <th className="num">Reported turnover (INR)</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(yearValues).map(([fy, val]) => (
                  <tr key={fy}>
                    <td style={{ fontSize: 'var(--type-xs)', fontWeight: 600 }}>{fy}</td>
                    <td className="num font-mono" style={{ fontSize: 'var(--type-xs)' }}>
                      {formatIndianCurrency(val)} ({formatIndianCurrency(val, { compact: false, symbol: true })})
                    </td>
                  </tr>
                ))}
                <tr style={{ backgroundColor: 'var(--surface-2)', fontWeight: 600 }}>
                  <td style={{ fontSize: 'var(--type-xs)' }}>Computed 3-year average</td>
                  <td className="num font-mono" style={{ fontSize: 'var(--type-xs)', color: 'var(--pine-800)' }}>
                    {formatIndianCurrency(avg)} (Required &gt;= {formatIndianCurrency(threshold)})
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (
      calc.type === 'FINANCIAL_TURNOVER_CONFLICT' ||
      calc.type === 'NET_WORTH_CONFLICT' ||
      calc.type === 'TURNOVER_CONFLICT'
    ) {
      const conflicts =
        (calc.conflicts as Array<{
          fy?: string;
          year?: string;
          spreadInr?: number;
          values: Array<{ docName?: string; filename?: string; category?: string; value: number }>;
        }>) || [];
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="text-label" style={{ color: 'var(--status-conflict-text)' }}>
            Conflicting source documents detected
          </span>
          {conflicts.map((c, cIdx) => {
            const fyLabel = c.fy || c.year || `Record ${cIdx + 1}`;
            return (
              <div
                key={fyLabel}
                style={{
                  padding: 10,
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--status-conflict-bg)',
                  border: '1px solid var(--status-conflict-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 'var(--type-xs)', fontWeight: 600, color: 'var(--status-conflict-text)' }}>
                  Discrepancy in {fyLabel}
                  {c.spreadInr !== undefined ? ` (range spread: ${formatIndianCurrency(c.spreadInr)})` : ''}:
                </div>
                {c.values.map((v, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 'var(--type-xs)',
                      backgroundColor: 'var(--color-surface)',
                      padding: '6px 8px',
                      borderRadius: 'var(--radius-xs)',
                      border: '1px solid var(--status-conflict-border)',
                    }}
                  >
                    <span style={{ fontWeight: 500 }}>
                      {v.docName || v.filename}
                      {v.category ? ` (${v.category})` : ''}
                    </span>
                    <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--status-conflict-text)' }}>
                      {formatIndianCurrency(v.value)}
                    </span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      );
    }

    if (
      calc.type === 'EXPERIENCE_ALTERNATIVE_EVALUATION' ||
      calc.type === 'EXPERIENCE_ALTERNATIVES'
    ) {
      const evaluations =
        (calc.alternativeResults as Array<{
          description: string;
          requiredCount: number;
          minValuePerProject: number;
          qualifyingCount: number;
          qualifyingProjects?: Array<{ id: string; name: string; value: number }>;
          qualifyingProjectNames?: string[];
          passed: boolean;
        }>) ||
        (calc.alternativeEvaluations as Array<{
          description: string;
          requiredCount: number;
          minValuePerProject: number;
          qualifyingCount: number;
          qualifyingProjectNames?: string[];
          passed: boolean;
        }>) ||
        [];
      const cutoffStr = String(calc.cutoffDate || calc.cutoffDateIso || '');
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
            <span className="text-label">Experience alternative evaluation (OR logic)</span>
            <span className="text-helper">
              Look-back window: {String(calc.lookBackYears)} yrs (Cutoff: {cutoffStr})
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {evaluations.map((ev, idx) => {
              const names =
                ev.qualifyingProjectNames ||
                (ev.qualifyingProjects ? ev.qualifyingProjects.map((p) => p.name) : []);
              return (
                <div
                  key={idx}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-xs)',
                    backgroundColor: ev.passed ? 'var(--status-pass-bg)' : 'var(--surface-2)',
                    border: `1px solid ${
                      ev.passed ? 'var(--status-pass-border)' : 'var(--color-border-subtle)'
                    }`,
                    fontSize: 'var(--type-xs)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600 }}>
                      Option {idx + 1}: {ev.requiredCount} project(s) &gt;= {formatIndianCurrency(ev.minValuePerProject)}
                    </span>
                    <Badge status={ev.passed ? 'PASS' : 'FAIL'}>
                      {ev.qualifyingCount}/{ev.requiredCount} qualified
                    </Badge>
                  </div>
                  {names.length > 0 && (
                    <div style={{ marginTop: 4, color: 'var(--ink-650)', fontSize: 11 }}>
                      Qualifying: {names.join(', ')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      <PageHeader
        title="Verification"
        description="Deterministic compliance review register. Unresolved and high-attention findings are prioritized ahead of passed checks."
        actions={
          <Button
            variant="primary"
            onClick={() => handleRunVerification()}
            isLoading={isValidating}
            icon={<RefreshCw size={15} />}
          >
            Run compliance verification
          </Button>
        }
      />

      {/* Context & Filter Bar */}
      <Card noPadding>
        <div
          style={{
            padding: '14px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            gap: 12,
          }}
        >
          <div style={{ minWidth: 230, flex: '1 1 230px' }}>
            <label htmlFor="ver-tender-select" className="field-label">
              Tender under review
            </label>
            <select
              id="ver-tender-select"
              value={selectedTenderId}
              onChange={(e) => setSelectedTenderId(e.target.value)}
              className="select-ledger"
            >
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tenderId} — {t.title}
                </option>
              ))}
            </select>
          </div>

          <div style={{ minWidth: 210, flex: '1 1 200px' }}>
            <label htmlFor="ver-company-select" className="field-label">
              Bidding company scenario
            </label>
            <select
              id="ver-company-select"
              value={selectedCompanyId}
              onChange={(e) => {
                const cId = e.target.value;
                setSelectedCompanyId(cId);
                handleRunVerification(cId);
              }}
              className="select-ledger"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ minWidth: 155 }}>
            <label htmlFor="ver-status-filter" className="field-label">
              Result status
            </label>
            <select
              id="ver-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All statuses</option>
              <option value="CONFLICT">Conflict</option>
              <option value="FAIL">Fail</option>
              <option value="MISSING">Missing</option>
              <option value="EXPIRED">Expired</option>
              <option value="NEEDS_REVIEW">Needs review</option>
              <option value="PASS">Pass</option>
            </select>
          </div>

          <div style={{ minWidth: 165 }}>
            <label htmlFor="ver-cat-filter" className="field-label">
              Category
            </label>
            <select
              id="ver-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All categories</option>
              <option value="FINANCIAL_TURNOVER">Financial Turnover</option>
              <option value="FINANCIAL_NETWORTH">Financial Net Worth</option>
              <option value="TECHNICAL_EXPERIENCE">Technical Experience</option>
              <option value="MANDATORY_DOCUMENT">Mandatory Document</option>
              <option value="DECLARATION">Declaration</option>
            </select>
          </div>

          {(statusFilter !== 'ALL' || categoryFilter !== 'ALL') && (
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                setStatusFilter('ALL');
                setCategoryFilter('ALL');
              }}
              icon={<RotateCcw size={14} />}
            >
              Reset
            </Button>
          )}
        </div>
      </Card>

      {/* Compact Verification Summary Strip (No fake single percentage) */}
      {summary && (
        <KpiStrip
          items={[
            {
              label: 'Total conditions',
              value: summary.total,
              subtext: 'Evaluated in run',
              onClick: () => setStatusFilter('ALL'),
            },
            {
              label: 'Conflicts',
              value: summary.conflict,
              subtext: 'Source value mismatch',
              tone: summary.conflict > 0 ? 'conflict' : 'default',
              onClick: () => setStatusFilter('CONFLICT'),
            },
            {
              label: 'Failed',
              value: summary.failed,
              subtext: 'Below threshold / cutoff',
              tone: summary.failed > 0 ? 'fail' : 'default',
              onClick: () => setStatusFilter('FAIL'),
            },
            {
              label: 'Missing evidence',
              value: summary.missing,
              subtext: 'Unmapped documents',
              tone: summary.missing > 0 ? 'missing' : 'default',
              onClick: () => setStatusFilter('MISSING'),
            },
            {
              label: 'Needs review / Expired',
              value: summary.needsReview + summary.expired,
              subtext: `${summary.expired} expired, ${summary.needsReview} review`,
              tone: summary.needsReview + summary.expired > 0 ? 'review' : 'default',
            },
            {
              label: 'Passed',
              value: summary.passed,
              subtext: 'Criteria satisfied',
              tone: summary.passed > 0 ? 'pass' : 'default',
              onClick: () => setStatusFilter('PASS'),
            },
          ]}
        />
      )}

      {/* Main Verification Register Table + Decision Inspector */}
      {filteredResults.length === 0 ? (
        <EmptyState
          title={summary ? 'No verification results match your filter' : 'No verification run recorded'}
          description="Run compliance verification to evaluate approved requirements against mapped company evidence and project experience."
          icon={<ShieldCheck size={20} />}
          action={
            !summary ? (
              <Button variant="primary" size="sm" onClick={() => handleRunVerification()}>
                Run compliance verification
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Verification Result Table (7 cols) */}
          <div className="lg:col-span-7">
            <Card
              title={`Verification register (${filteredResults.length})`}
              subtitle="Sorted by attention priority: Conflict → Fail → Missing → Needs review → Pass"
              noPadding
            >
              <div className="ledger-table-wrap">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Requirement / Condition</th>
                      <th>Status</th>
                      <th>Explanation summary</th>
                      <th className="num">Evidence</th>
                      <th className="num">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredResults.map((res) => {
                      const req = requirements.find((r) => r.id === res.requirementId);
                      const isSelected = selectedResult?.id === res.id;
                      const isStale =
                        req?.activeVersionId &&
                        res.requirementVersionId !== req.activeVersionId;

                      return (
                        <tr
                          key={res.id}
                          className={isSelected ? 'row-selected' : ''}
                          onClick={() => setSelectedResultId(res.id)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td>
                            <div
                              style={{
                                fontWeight: 600,
                                fontSize: 'var(--type-sm)',
                                color: 'var(--color-text-primary)',
                              }}
                            >
                              {req ? req.title : res.requirementId}
                            </div>
                            <div
                              style={{
                                fontSize: 'var(--type-xs)',
                                color: 'var(--color-text-secondary)',
                                marginTop: 2,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                              }}
                            >
                              <span>{req?.category.replace(/_/g, ' ')}</span>
                              <span>•</span>
                              <span className="font-mono">
                                {req?.activeVersion?.sourcePage ||
                                  (req?.sourcePageNumber ? `Page ${req.sourcePageNumber}` : 'RFP')}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                              <Badge status={res.status} />
                              {isStale && (
                                <Badge variant="stale" showIcon={false}>
                                  Stale — revalidate
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-800)', maxWidth: 260 }}>
                            {res.explanation}
                          </td>
                          <td className="num" style={{ fontSize: 'var(--type-xs)', whiteSpace: 'nowrap' }}>
                            {req?.category === 'TECHNICAL_EXPERIENCE' || (res.projectExperienceIds && res.projectExperienceIds.length > 0)
                              ? `${(res.projectExperienceIds || []).length} proj • ${res.evidenceDocumentIds.length} doc(s)`
                              : `${res.evidenceDocumentIds.length} doc(s)`}
                          </td>
                          <td className="num">
                            <Button
                              variant={isSelected ? 'primary' : 'secondary'}
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedResultId(res.id);
                              }}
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
            </Card>
          </div>

          {/* Right: Contextual Decision & Provenance Inspector (5 cols) */}
          <div className="lg:col-span-5">
            {selectedResult && (
              <Card
                title="Verification decision inspector"
                subtitle="SOURCE → REQUIREMENT → EVIDENCE → DECISION"
                action={<Badge status={selectedResult.status} size="md" />}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {/* 1. What condition is being checked & where did it come from? */}
                  <div>
                    <div className="text-label" style={{ marginBottom: 6 }}>
                      1. Condition & source provenance
                    </div>
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-border)',
                        backgroundColor: 'var(--color-surface)',
                        fontSize: 'var(--type-xs)',
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)', color: 'var(--ink-950)' }}>
                        {selectedReq?.title || selectedResult.requirementId}
                      </div>
                      <div style={{ color: 'var(--color-text-secondary)', marginTop: 2 }}>
                        {selectedReq?.description}
                      </div>
                      <div
                        style={{
                          marginTop: 8,
                          paddingTop: 8,
                          borderTop: '1px solid var(--color-border-subtle)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          color: 'var(--ink-650)',
                        }}
                      >
                        <span>
                          Source: <strong>{selectedReq?.activeVersion?.sourcePage || 'Tender RFP'}</strong>
                        </span>
                        <span className="font-mono">
                          Rule v{selectedReq?.activeVersion?.versionNumber || 1} ({selectedReq?.reviewStatus})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 2. Why did the system produce this result? */}
                  <div>
                    <div className="text-label" style={{ marginBottom: 6 }}>
                      2. Deterministic evaluation explanation
                    </div>
                    <div
                      className="font-mono"
                      style={{
                        padding: 12,
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--surface-2)',
                        border: '1px solid var(--color-border)',
                        fontSize: 'var(--type-xs)',
                        color: 'var(--ink-950)',
                        lineHeight: 1.5,
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {selectedResult.explanation}
                    </div>
                  </div>

                  {/* 3. Calculation / Alternative Breakdown */}
                  {renderCalculationBreakdown(selectedResult)}

                  {/* 4. Supporting Evidence Files & Project Records Used */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span className="text-label">
                          3. Supporting evidence documents ({selectedResult.evidenceDocumentIds.length})
                        </span>
                        {selectedResult.evidenceDocumentIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => navigate('/evidence')}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              fontSize: 'var(--type-xs)',
                              fontWeight: 600,
                              color: 'var(--pine-700)',
                              cursor: 'pointer',
                            }}
                          >
                            Open Evidence Vault →
                          </button>
                        )}
                      </div>
                      {selectedResult.evidenceDocumentIds.length === 0 ? (
                        <div className="text-helper">
                          No mapped evidence documents were present for this requirement.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {selectedResult.evidenceDocumentIds.map((docId) => {
                            const doc = evidenceDocs.find((d) => d.id === docId);
                            return (
                              <div
                                key={docId}
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: 'var(--radius-xs)',
                                  border: '1px solid var(--color-border)',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 8,
                                  fontSize: 'var(--type-xs)',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                                  <FileText size={13} color="var(--ink-650)" style={{ flexShrink: 0 }} />
                                  <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 500, wordBreak: 'break-all' }}>
                                      {doc ? doc.filename : docId}
                                    </div>
                                    {doc && (
                                      <div style={{ fontSize: 11, color: 'var(--ink-650)' }}>
                                        {doc.category.replace(/_/g, ' ')}
                                        {doc.financialYear ? ` • ${doc.financialYear}` : ''}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                {doc?.financialValue !== undefined && (
                                  <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--pine-800)', flexShrink: 0 }}>
                                    {formatIndianCurrency(doc.financialValue)}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {((selectedResult.projectExperienceIds && selectedResult.projectExperienceIds.length > 0) ||
                      selectedReq?.category === 'TECHNICAL_EXPERIENCE') && (
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span className="text-label">
                            Associated project experience records (
                            {(
                              selectedResult.projectExperienceIds ||
                              (selectedResult.calculationDetails?.projectExperienceIds as string[]) ||
                              []
                            ).length}
                            )
                          </span>
                          <button
                            type="button"
                            onClick={() => navigate('/experience')}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              fontSize: 'var(--type-xs)',
                              fontWeight: 600,
                              color: 'var(--pine-700)',
                              cursor: 'pointer',
                            }}
                          >
                            Open Project Register →
                          </button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {(
                            selectedResult.projectExperienceIds ||
                            (selectedResult.calculationDetails?.projectExperienceIds as string[]) ||
                            []
                          ).map((projId) => {
                            const proj = companyProjects.find((p) => p.id === projId);
                            return (
                              <div
                                key={projId}
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: 'var(--radius-xs)',
                                  border: '1px solid var(--color-border)',
                                  backgroundColor: 'var(--surface-2)',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 8,
                                  fontSize: 'var(--type-xs)',
                                }}
                              >
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 600, color: 'var(--ink-950)' }}>
                                    {proj ? proj.projectName : projId}
                                  </div>
                                  {proj && (
                                    <div className="tabular-nums" style={{ fontSize: 11, color: 'var(--ink-650)' }}>
                                      {proj.clientOrganization} • Completed: {formatDate(proj.completionDate)}
                                    </div>
                                  )}
                                </div>
                                {proj && (
                                  <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--pine-800)', flexShrink: 0 }}>
                                    {formatIndianCurrency(proj.projectValue)}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 5. Warnings & Assumptions */}
                  {selectedResult.warnings && selectedResult.warnings.length > 0 && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--status-missing-bg)',
                        border: '1px solid var(--status-missing-border)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 8,
                        fontSize: 'var(--type-xs)',
                        color: 'var(--status-missing-text)',
                      }}
                    >
                      <AlertTriangle size={15} style={{ marginTop: 1, flexShrink: 0 }} />
                      <div>
                        <strong>Reviewer note:</strong> {selectedResult.warnings.join('; ')}
                      </div>
                    </div>
                  )}

                  <div
                    className="tabular-nums text-helper"
                    style={{
                      paddingTop: 8,
                      borderTop: '1px solid var(--color-border-subtle)',
                      display: 'flex',
                      justifyContent: 'space-between',
                    }}
                  >
                    <span>Evaluated: {formatDate(selectedResult.evaluatedAt)}</span>
                    <span>Human review: {selectedReq?.reviewStatus}</span>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
