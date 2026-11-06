import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Check,
  X,
  CheckSquare,
  FileText,
  ExternalLink,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { db } from '../../db/database.ts';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import {
  requirementRepository,
  type RequirementWithVersion,
} from '../../repositories/requirement-repository.ts';
import { Card, PageHeader, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatIndianCurrency } from '../../lib/currency.ts';
import type {
  CriteriaConfig,
  DocumentCriteriaConfig,
  EvidenceCategory,
  ExperienceCriteriaConfig,
  FinancialCriteriaConfig,
  NetWorthCriteriaConfig,
  RequirementCategory,
  RequirementRuleType,
  Tender,
} from '../../types/index.ts';

const CATEGORY_LABELS: Record<RequirementCategory, string> = {
  FINANCIAL_TURNOVER: 'Financial Turnover',
  FINANCIAL_NETWORTH: 'Financial Net Worth',
  TECHNICAL_EXPERIENCE: 'Technical Experience',
  MANDATORY_DOCUMENT: 'Mandatory Document',
  DECLARATION: 'Statutory Declaration',
  SOLVENCY: 'Bank Solvency',
  OTHER: 'General Condition',
};

const REQUIRED_EVIDENCE_BY_CATEGORY: Record<RequirementCategory, string> = {
  FINANCIAL_TURNOVER: 'CA Turnover Certificate / Audited Financial Statements',
  FINANCIAL_NETWORTH: 'Net Worth Certificate / Audited Balance Sheet',
  TECHNICAL_EXPERIENCE: 'Work Orders & Completion Certificates (Project Experience Register)',
  MANDATORY_DOCUMENT: 'PAN Card / GST Registration Certificate / Statutory Registration',
  DECLARATION: 'Non-Blacklisting / Debarment Undertaking on Stamp Paper',
  SOLVENCY: 'Bankers Solvency Certificate',
  OTHER: 'Supporting Compliance Document',
};

export function RequirementsPage() {
  const navigate = useNavigate();
  const { success, warning, error } = useToast();
  const [requirements, setRequirements] = useState<RequirementWithVersion[]>([]);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [reviewFilter, setReviewFilter] = useState('ALL');
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form state for adding manual requirement
  const [formData, setFormData] = useState({
    tenderId: '',
    category: 'FINANCIAL_TURNOVER' as RequirementCategory,
    title: '',
    description: '',
    isMandatory: true,
    ruleType: 'TURNOVER_THRESHOLD' as RequirementRuleType,
    thresholdAmount: '30000000',
    requiredYears: 'FY 2021-22, FY 2022-23, FY 2023-24',
    documentCategory: 'PAN' as EvidenceCategory,
    lookBackYears: '7',
    sourcePage: '',
    sourceSnippet: '',
  });

  const loadRequirements = useCallback(async () => {
    try {
      const allTenders = await tenderRepository.getAll();
      setTenders(allTenders);

      let reqs: RequirementWithVersion[] = [];
      if (selectedTenderId === 'ALL') {
        const rawReqs = await db.requirements.toArray();
        for (const r of rawReqs) {
          const v = r.activeVersionId
            ? await db.requirementVersions.get(r.activeVersionId)
            : undefined;
          reqs.push({ ...r, activeVersion: v });
        }
      } else {
        reqs = await requirementRepository.getByTender(selectedTenderId);
      }
      setRequirements(reqs);
      if (reqs.length > 0 && (!selectedReqId || !reqs.some((r) => r.id === selectedReqId))) {
        setSelectedReqId(reqs[0].id);
      }
    } catch (err) {
      console.error(err);
      error('Failed to load requirements');
    }
  }, [selectedTenderId, selectedReqId, error]);

  useEffect(() => {
    loadRequirements();
  }, [loadRequirements]);

  const handleCreateRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.tenderId || !formData.title.trim()) {
      error('Please select a tender and enter a requirement title.');
      return;
    }

    try {
      const selectedTender = tenders.find((t) => t.id === formData.tenderId);
      const tenderVerId = selectedTender?.currentVersionId || 'v1';

      let criteriaConfig: CriteriaConfig = {
        notes: formData.description.trim(),
      };

      if (formData.ruleType === 'TURNOVER_THRESHOLD') {
        criteriaConfig = {
          thresholdAmount: formData.thresholdAmount ? parseFloat(formData.thresholdAmount) : 0,
          requiredYears: formData.requiredYears
            .split(',')
            .map((y) => y.trim())
            .filter(Boolean),
          currency: 'INR',
          operator: '>=',
        } satisfies FinancialCriteriaConfig;
      } else if (formData.ruleType === 'NET_WORTH_POSITIVE') {
        criteriaConfig = {
          requirePositiveAllYears: true,
          requiredYears: formData.requiredYears
            .split(',')
            .map((y) => y.trim())
            .filter(Boolean),
        } satisfies NetWorthCriteriaConfig;
      } else if (formData.ruleType === 'DOCUMENT_PRESENCE') {
        criteriaConfig = {
          documentCategory: formData.documentCategory,
          allowExpired: false,
        } satisfies DocumentCriteriaConfig;
      } else if (formData.ruleType === 'EXPERIENCE_ALTERNATIVE') {
        criteriaConfig = {
          alternatives: [
            {
              id: 'alt-1',
              projectCount: 1,
              minValuePerProject: formData.thresholdAmount
                ? parseFloat(formData.thresholdAmount)
                : 80000000,
              description: 'Primary experience condition',
            },
          ],
          lookBackYears: parseInt(formData.lookBackYears, 10) || 7,
          referenceDate: selectedTender?.referenceDate || selectedTender?.submissionDeadline,
        } satisfies ExperienceCriteriaConfig;
      }

      const created = await requirementRepository.createCandidate({
        tenderId: formData.tenderId,
        tenderVersionId: tenderVerId,
        category: formData.category,
        title: formData.title.trim(),
        description: formData.description.trim() || formData.title.trim(),
        isMandatory: formData.isMandatory,
        ruleType: formData.ruleType,
        sourcePage: formData.sourcePage || undefined,
        sourceSnippet: formData.sourceSnippet.trim() || undefined,
        criteriaConfig,
      });

      success('Candidate requirement added for review');
      setIsAddModalOpen(false);
      await loadRequirements();
      setSelectedReqId(created.requirement.id);
    } catch (err) {
      console.error(err);
      error('Failed to create requirement');
    }
  };

  const filteredRequirements = requirements.filter((r) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      r.title.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      (r.sourceSnippet || '').toLowerCase().includes(q);
    const matchesCategory = categoryFilter === 'ALL' || r.category === categoryFilter;
    const matchesReview = reviewFilter === 'ALL' || r.reviewStatus === reviewFilter;
    return matchesSearch && matchesCategory && matchesReview;
  });

  const selectedReq =
    filteredRequirements.find((r) => r.id === selectedReqId) ||
    requirements.find((r) => r.id === selectedReqId) ||
    filteredRequirements[0] ||
    null;

  const hasFilters =
    searchQuery !== '' ||
    selectedTenderId !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    reviewFilter !== 'ALL';

  const renderCriteriaDetails = (req: RequirementWithVersion) => {
    const ver = req.activeVersion;
    if (!ver) return <div className="text-helper">No versioned rule configuration attached.</div>;

    const cfg = ver.criteriaConfig as unknown as Record<string, unknown>;

    if (ver.ruleType === 'TURNOVER_THRESHOLD') {
      const fin = cfg as unknown as FinancialCriteriaConfig;
      return (
        <dl
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 12,
            margin: 0,
          }}
        >
          <div>
            <dt className="text-helper">Rule type</dt>
            <dd style={{ margin: '2px 0 0', fontWeight: 600, fontSize: 'var(--type-sm)' }}>
              Average Annual Turnover ({fin.operator || '>='})
            </dd>
          </div>
          <div>
            <dt className="text-helper">Minimum threshold (INR)</dt>
            <dd
              className="tabular-nums font-mono"
              style={{ margin: '2px 0 0', fontWeight: 600, fontSize: 'var(--type-sm)', color: 'var(--pine-800)' }}
            >
              {formatIndianCurrency(fin.thresholdAmount)} ({formatIndianCurrency(fin.thresholdAmount, { compact: false, symbol: true })})
            </dd>
          </div>
          <div>
            <dt className="text-helper">Required financial years</dt>
            <dd style={{ margin: '2px 0 0', fontWeight: 600, fontSize: 'var(--type-sm)' }}>
              {(fin.requiredYears || []).join(', ')}
            </dd>
          </div>
        </dl>
      );
    }

    if (ver.ruleType === 'NET_WORTH_POSITIVE') {
      const nw = cfg as unknown as NetWorthCriteriaConfig;
      return (
        <dl
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: 12,
            margin: 0,
          }}
        >
          <div>
            <dt className="text-helper">Rule type</dt>
            <dd style={{ margin: '2px 0 0', fontWeight: 600, fontSize: 'var(--type-sm)' }}>
              Positive Net Worth (&gt; ₹0 in each FY)
            </dd>
          </div>
          <div>
            <dt className="text-helper">Audited financial years</dt>
            <dd style={{ margin: '2px 0 0', fontWeight: 600, fontSize: 'var(--type-sm)' }}>
              {(nw.requiredYears || []).join(', ')}
            </dd>
          </div>
        </dl>
      );
    }

    if (ver.ruleType === 'EXPERIENCE_ALTERNATIVE') {
      const exp = cfg as unknown as ExperienceCriteriaConfig;
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <span className="text-helper">Look-back window: </span>
              <strong className="tabular-nums" style={{ fontSize: 'var(--type-sm)' }}>
                {exp.lookBackYears} years
              </strong>
            </div>
            {exp.referenceDate && (
              <div>
                <span className="text-helper">Cutoff reference date: </span>
                <strong className="tabular-nums" style={{ fontSize: 'var(--type-sm)' }}>
                  {exp.referenceDate}
                </strong>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="text-helper">Qualifying alternatives (OR logic):</span>
            {(exp.alternatives || []).map((alt, idx) => (
              <div
                key={alt.id || idx}
                style={{
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-xs)',
                  backgroundColor: 'var(--surface-2)',
                  border: '1px solid var(--color-border-subtle)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 'var(--type-xs)',
                }}
              >
                <span style={{ fontWeight: 600 }}>
                  Option {idx + 1}: At least {alt.projectCount} completed project{alt.projectCount > 1 ? 's' : ''}
                </span>
                <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--pine-800)' }}>
                  &gt;= {formatIndianCurrency(alt.minValuePerProject)} each
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (ver.ruleType === 'DOCUMENT_PRESENCE') {
      const docCfg = cfg as unknown as DocumentCriteriaConfig;
      return (
        <div style={{ fontSize: 'var(--type-sm)' }}>
          <span className="text-helper">Required document category: </span>
          <strong className="font-mono">{docCfg.documentCategory}</strong>{' '}
          <span className="text-helper">
            ({docCfg.allowExpired ? 'Expired allowed' : 'Must be valid / non-expired'})
          </span>
        </div>
      );
    }

    return (
      <div style={{ fontSize: 'var(--type-sm)', color: 'var(--ink-800)' }}>
        Rule type: <span className="font-mono">{ver.ruleType}</span>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      <PageHeader
        title="Requirements"
        description="Review extracted tender conditions, inspect verbatim source clauses and confirm normalized compliance rules."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              if (tenders.length > 0 && !formData.tenderId) {
                setFormData((prev) => ({ ...prev, tenderId: tenders[0].id }));
              }
              setIsAddModalOpen(true);
            }}
            icon={<Plus size={16} />}
          >
            Add requirement
          </Button>
        }
      />

      {/* Filter Bar */}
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
          <div style={{ flex: '1 1 220px', minWidth: 200 }}>
            <label htmlFor="req-search" className="field-label">
              Search clauses
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                color="var(--ink-500)"
                style={{ position: 'absolute', left: 10, top: 12, pointerEvents: 'none' }}
              />
              <input
                id="req-search"
                type="search"
                placeholder="Title, source wording or page..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-ledger"
                style={{ paddingLeft: 32 }}
              />
            </div>
          </div>

          <div style={{ minWidth: 190 }}>
            <label htmlFor="req-tender-filter" className="field-label">
              Tender
            </label>
            <select
              id="req-tender-filter"
              value={selectedTenderId}
              onChange={(e) => setSelectedTenderId(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All tenders</option>
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tenderId} — {t.title.slice(0, 32)}
                </option>
              ))}
            </select>
          </div>

          <div style={{ minWidth: 170 }}>
            <label htmlFor="req-cat-filter" className="field-label">
              Category
            </label>
            <select
              id="req-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All categories</option>
              <option value="FINANCIAL_TURNOVER">Financial Turnover</option>
              <option value="FINANCIAL_NETWORTH">Financial Net Worth</option>
              <option value="TECHNICAL_EXPERIENCE">Technical Experience</option>
              <option value="MANDATORY_DOCUMENT">Mandatory Document</option>
              <option value="DECLARATION">Statutory Declaration</option>
              <option value="SOLVENCY">Bank Solvency</option>
            </select>
          </div>

          <div style={{ minWidth: 155 }}>
            <label htmlFor="req-review-filter" className="field-label">
              Review state
            </label>
            <select
              id="req-review-filter"
              value={reviewFilter}
              onChange={(e) => setReviewFilter(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All states</option>
              <option value="CANDIDATE">Candidate (Needs review)</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          {hasFilters && (
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                setSearchQuery('');
                setSelectedTenderId('ALL');
                setCategoryFilter('ALL');
                setReviewFilter('ALL');
              }}
              icon={<RotateCcw size={14} />}
            >
              Reset
            </Button>
          )}
        </div>
      </Card>

      {/* Two-Part Operational Workbench: Left Table + Right Contextual Inspector */}
      {filteredRequirements.length === 0 ? (
        <EmptyState
          title="No requirements match your selection"
          description="Upload a tender document to extract candidate clauses or add a manual requirement."
          icon={<CheckSquare size={20} />}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Requirement List Table (7 cols on wide desktop) */}
          <div className="lg:col-span-7">
            <Card
              title={`Requirement register (${filteredRequirements.length})`}
              subtitle="Candidate items require human confirmation before final compliance sign-off"
              noPadding
            >
              <div className="ledger-table-wrap">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Condition / Category</th>
                      <th>Class</th>
                      <th>Source page</th>
                      <th>Review state</th>
                      <th className="num">Inspect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRequirements.map((req) => {
                      const isSelected = selectedReq?.id === req.id;
                      const tenderObj = tenders.find((t) => t.id === req.tenderId);
                      return (
                        <tr
                          key={req.id}
                          className={isSelected ? 'row-selected' : ''}
                          onClick={() => setSelectedReqId(req.id)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td>
                            <div
                              style={{
                                fontWeight: 600,
                                fontSize: 'var(--type-ui)',
                                color: 'var(--color-text-primary)',
                              }}
                            >
                              {req.title}
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                marginTop: 3,
                                fontSize: 'var(--type-xs)',
                                color: 'var(--color-text-secondary)',
                              }}
                            >
                              <span>{CATEGORY_LABELS[req.category] || req.category}</span>
                              {tenderObj && (
                                <>
                                  <span>•</span>
                                  <span className="font-mono">{tenderObj.tenderId}</span>
                                </>
                              )}
                              {req.activeVersion && req.activeVersion.versionNumber > 1 && (
                                <Badge variant="info" showIcon={false}>
                                  v{req.activeVersion.versionNumber} (Amended)
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td>
                            <Badge
                              variant={req.isMandatory ? 'danger' : 'neutral'}
                              showIcon={false}
                            >
                              {req.isMandatory ? 'Mandatory' : 'Optional'}
                            </Badge>
                          </td>
                          <td className="font-mono" style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-800)' }}>
                            {req.activeVersion?.sourcePage ||
                              (req.sourcePageNumber ? `Page ${req.sourcePageNumber}` : 'Manual')}
                          </td>
                          <td>
                            {req.reviewStatus === 'APPROVED' ? (
                              <Badge status="PASS">Approved</Badge>
                            ) : req.reviewStatus === 'CANDIDATE' ? (
                              <Badge status="NEEDS_REVIEW">Candidate</Badge>
                            ) : (
                              <Badge status="FAIL">Rejected</Badge>
                            )}
                          </td>
                          <td className="num">
                            <Button
                              variant={isSelected ? 'primary' : 'secondary'}
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedReqId(req.id);
                              }}
                            >
                              {isSelected ? 'Selected' : 'Inspect'}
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

          {/* Right: Contextual Clause & Normalization Inspector (5 cols on wide desktop) */}
          <div className="lg:col-span-5">
            {selectedReq ? (
              <Card
                title="Clause & rule inspector"
                subtitle={`Version v${selectedReq.activeVersion?.versionNumber || 1} • ${CATEGORY_LABELS[selectedReq.category]}`}
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate(`/tenders/${selectedReq.tenderId}`)}
                    icon={<ExternalLink size={13} />}
                  >
                    Open tender workbench
                  </Button>
                }
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {/* Review Status Banner */}
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor:
                        selectedReq.reviewStatus === 'CANDIDATE'
                          ? 'var(--status-review-bg)'
                          : selectedReq.reviewStatus === 'APPROVED'
                          ? 'var(--status-pass-bg)'
                          : 'var(--status-fail-bg)',
                      border: `1px solid ${
                        selectedReq.reviewStatus === 'CANDIDATE'
                          ? 'var(--status-review-border)'
                          : selectedReq.reviewStatus === 'APPROVED'
                          ? 'var(--status-pass-border)'
                          : 'var(--status-fail-border)'
                      }`,
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    <AlertCircle
                      size={16}
                      color={
                        selectedReq.reviewStatus === 'CANDIDATE'
                          ? 'var(--status-review-text)'
                          : selectedReq.reviewStatus === 'APPROVED'
                          ? 'var(--status-pass-text)'
                          : 'var(--status-fail-text)'
                      }
                      style={{ marginTop: 2, flexShrink: 0 }}
                    />
                    <div style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-950)' }}>
                      {selectedReq.reviewStatus === 'CANDIDATE' ? (
                        <>
                          <strong>Candidate requirement — human confirmation required.</strong> Verify the verbatim tender clause against the normalized threshold before approving.
                        </>
                      ) : selectedReq.reviewStatus === 'APPROVED' ? (
                        <>
                          <strong>Approved requirement.</strong> Active in deterministic compliance verification runs.
                        </>
                      ) : (
                        <>
                          <strong>Rejected candidate.</strong> Excluded from compliance verification.
                        </>
                      )}
                    </div>
                  </div>

                  {/* 1. Original Source Text (Preserved Verbatim) */}
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 6,
                      }}
                    >
                      <span className="text-label">1. Original tender clause (verbatim source)</span>
                      <span
                        className="font-mono"
                        style={{
                          fontSize: 11,
                          color: 'var(--ink-650)',
                          backgroundColor: 'var(--surface-2)',
                          padding: '2px 6px',
                          borderRadius: 'var(--radius-xs)',
                          border: '1px solid var(--color-border-subtle)',
                        }}
                      >
                        <FileText size={11} style={{ display: 'inline', marginRight: 4 }} />
                        {selectedReq.activeVersion?.sourcePage ||
                          (selectedReq.sourcePageNumber
                            ? `Page ${selectedReq.sourcePageNumber}`
                            : 'Manual entry')}
                      </span>
                    </div>
                    <blockquote
                      className="font-mono"
                      style={{
                        margin: 0,
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--surface-2)',
                        borderLeft: '3px solid var(--pine-700)',
                        fontSize: 'var(--type-xs)',
                        color: 'var(--ink-950)',
                        lineHeight: 1.5,
                      }}
                    >
                      {selectedReq.sourceSnippet || selectedReq.description}
                    </blockquote>
                  </div>

                  {/* 2. Normalized System Interpretation */}
                  <div>
                    <span className="text-label">2. Normalized system interpretation</span>
                    <div
                      style={{
                        marginTop: 6,
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-border)',
                        backgroundColor: 'var(--color-surface)',
                        fontSize: 'var(--type-sm)',
                        color: 'var(--ink-950)',
                      }}
                    >
                      <div style={{ fontWeight: 600, marginBottom: 4 }}>{selectedReq.title}</div>
                      <div style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--type-xs)' }}>
                        {selectedReq.description}
                      </div>
                    </div>
                  </div>

                  {/* 3. Configured Criteria & Thresholds */}
                  <div>
                    <span className="text-label">3. Configured deterministic rule criteria</span>
                    <div
                      style={{
                        marginTop: 6,
                        padding: '12px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-border)',
                        backgroundColor: 'var(--color-surface)',
                      }}
                    >
                      {renderCriteriaDetails(selectedReq)}
                    </div>
                  </div>

                  {/* 4. Required Evidence Category */}
                  <div>
                    <span className="text-label">4. Expected supporting evidence</span>
                    <div
                      style={{
                        marginTop: 4,
                        fontSize: 'var(--type-xs)',
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      {REQUIRED_EVIDENCE_BY_CATEGORY[selectedReq.category]}
                    </div>
                  </div>

                  {/* 5. Review Actions */}
                  <div
                    style={{
                      paddingTop: 12,
                      borderTop: '1px solid var(--color-border-subtle)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span className="text-helper">
                      Review state: <strong>{selectedReq.reviewStatus}</strong>
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {selectedReq.reviewStatus !== 'APPROVED' && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={async () => {
                            await requirementRepository.approveCandidate(selectedReq.id);
                            success(`Approved requirement: ${selectedReq.title}`);
                            loadRequirements();
                          }}
                          icon={<Check size={14} />}
                        >
                          Approve requirement
                        </Button>
                      )}
                      {selectedReq.reviewStatus === 'CANDIDATE' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={async () => {
                            await requirementRepository.rejectCandidate(selectedReq.id);
                            warning(`Rejected candidate: ${selectedReq.title}`);
                            loadRequirements();
                          }}
                          icon={<X size={14} />}
                        >
                          Reject
                        </Button>
                      )}
                      {selectedReq.reviewStatus !== 'CANDIDATE' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={async () => {
                            await requirementRepository.updateRequirement(selectedReq.id, {
                              reviewStatus: 'CANDIDATE',
                            });
                            loadRequirements();
                          }}
                        >
                          Return to candidate review
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            ) : null}
          </div>
        </div>
      )}

      {/* Add Manual Requirement Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add manual requirement"
        description="Define a structured compliance condition linked to a tender and source page."
        maxWidth="xl"
      >
        <form onSubmit={handleCreateRequirement} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label htmlFor="req-form-tender" className="field-label">
              Target tender *
            </label>
            <select
              id="req-form-tender"
              value={formData.tenderId}
              onChange={(e) => setFormData({ ...formData, tenderId: e.target.value })}
              className="select-ledger"
              required
            >
              <option value="">-- Select tender --</option>
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tenderId} — {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="req-form-category" className="field-label">
                Requirement category *
              </label>
              <select
                id="req-form-category"
                value={formData.category}
                onChange={(e) => {
                  const cat = e.target.value as RequirementCategory;
                  let rule: RequirementRuleType = 'GENERAL_CONDITION';
                  if (cat === 'FINANCIAL_TURNOVER') rule = 'TURNOVER_THRESHOLD';
                  else if (cat === 'FINANCIAL_NETWORTH') rule = 'NET_WORTH_POSITIVE';
                  else if (cat === 'TECHNICAL_EXPERIENCE') rule = 'EXPERIENCE_ALTERNATIVE';
                  else if (cat === 'MANDATORY_DOCUMENT' || cat === 'DECLARATION' || cat === 'SOLVENCY')
                    rule = 'DOCUMENT_PRESENCE';
                  setFormData({ ...formData, category: cat, ruleType: rule });
                }}
                className="select-ledger"
              >
                <option value="FINANCIAL_TURNOVER">Financial Turnover</option>
                <option value="FINANCIAL_NETWORTH">Financial Net Worth</option>
                <option value="TECHNICAL_EXPERIENCE">Technical Experience</option>
                <option value="MANDATORY_DOCUMENT">Mandatory Document</option>
                <option value="DECLARATION">Statutory Declaration</option>
                <option value="SOLVENCY">Bank Solvency</option>
              </select>
            </div>

            <div>
              <label htmlFor="req-form-ruletype" className="field-label">
                Deterministic rule type *
              </label>
              <select
                id="req-form-ruletype"
                value={formData.ruleType}
                onChange={(e) =>
                  setFormData({ ...formData, ruleType: e.target.value as RequirementRuleType })
                }
                className="select-ledger"
              >
                <option value="TURNOVER_THRESHOLD">Turnover Threshold (&gt;= INR)</option>
                <option value="NET_WORTH_POSITIVE">Positive Net Worth (&gt; 0)</option>
                <option value="EXPERIENCE_ALTERNATIVE">Experience Alternatives (OR rules)</option>
                <option value="DOCUMENT_PRESENCE">Mandatory Document Presence</option>
                <option value="GENERAL_CONDITION">General Condition</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="req-form-title" className="field-label">
              Normalized requirement title *
            </label>
            <input
              id="req-form-title"
              type="text"
              required
              placeholder="e.g. Average Annual Turnover (Min ₹3.00 Crore)"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="input-ledger"
            />
          </div>

          <div>
            <label htmlFor="req-form-snippet" className="field-label">
              Verbatim source clause wording
            </label>
            <textarea
              id="req-form-snippet"
              rows={2}
              placeholder="Paste exact wording from the tender document..."
              value={formData.sourceSnippet}
              onChange={(e) => setFormData({ ...formData, sourceSnippet: e.target.value })}
              className="textarea-ledger font-mono"
            />
          </div>

          <div>
            <label htmlFor="req-form-desc" className="field-label">
              Normalized interpretation / explanation
            </label>
            <textarea
              id="req-form-desc"
              rows={2}
              placeholder="Plain-language interpretation of the condition..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="textarea-ledger"
            />
          </div>

          {formData.ruleType === 'TURNOVER_THRESHOLD' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="req-form-threshold" className="field-label">
                  Minimum turnover threshold (INR)
                </label>
                <input
                  id="req-form-threshold"
                  type="number"
                  placeholder="e.g. 30000000"
                  value={formData.thresholdAmount}
                  onChange={(e) => setFormData({ ...formData, thresholdAmount: e.target.value })}
                  className="input-ledger tabular-nums"
                />
                {formData.thresholdAmount && !isNaN(Number(formData.thresholdAmount)) && (
                  <span className="text-helper">
                    Formatted: {formatIndianCurrency(Number(formData.thresholdAmount))}
                  </span>
                )}
              </div>
              <div>
                <label htmlFor="req-form-fys" className="field-label">
                  Required financial years (comma-separated)
                </label>
                <input
                  id="req-form-fys"
                  type="text"
                  value={formData.requiredYears}
                  onChange={(e) => setFormData({ ...formData, requiredYears: e.target.value })}
                  className="input-ledger"
                />
              </div>
            </div>
          )}

          {formData.ruleType === 'DOCUMENT_PRESENCE' && (
            <div>
              <label htmlFor="req-form-doccat" className="field-label">
                Required evidence category
              </label>
              <select
                id="req-form-doccat"
                value={formData.documentCategory}
                onChange={(e) =>
                  setFormData({ ...formData, documentCategory: e.target.value as EvidenceCategory })
                }
                className="select-ledger"
              >
                <option value="PAN">PAN Card</option>
                <option value="GST_CERTIFICATE">GST Registration Certificate</option>
                <option value="CA_TURNOVER_CERTIFICATE">CA Turnover Certificate</option>
                <option value="AUDITED_FINANCIALS">Audited Financial Statements</option>
                <option value="NET_WORTH_CERTIFICATE">Net Worth Certificate</option>
                <option value="NON_BLACKLISTING">Non-Blacklisting Declaration</option>
                <option value="SOLVENCY_CERTIFICATE">Bank Solvency Certificate</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="req-form-page" className="field-label">
                Source page reference
              </label>
              <input
                id="req-form-page"
                type="text"
                placeholder="e.g. RFP printed page 28"
                value={formData.sourcePage}
                onChange={(e) => setFormData({ ...formData, sourcePage: e.target.value })}
                className="input-ledger"
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', paddingTop: 22 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 'var(--type-ui)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={formData.isMandatory}
                  onChange={(e) => setFormData({ ...formData, isMandatory: e.target.checked })}
                />
                <span>Mandatory eligibility requirement</span>
              </label>
            </div>
          </div>

          <div
            style={{
              paddingTop: 12,
              borderTop: '1px solid var(--color-border-subtle)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 8,
            }}
          >
            <Button variant="secondary" type="button" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save requirement
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
