import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileBarChart2,
  Download,
  AlertCircle,
  ShieldCheck,
  FileText,
} from 'lucide-react';
import { db, DEFAULT_WORKSPACE_ID } from '../../db/database.ts';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import {
  requirementRepository,
  type RequirementWithVersion,
} from '../../repositories/requirement-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { evidenceRepository } from '../../repositories/evidence-repository.ts';
import { experienceRepository } from '../../repositories/experience-repository.ts';
import { validationRepository } from '../../repositories/validation-repository.ts';
import {
  generateVerificationReportPdf,
  downloadPdfBlob,
} from '../../services/report-generator.ts';
import { Card, PageHeader, KpiStrip, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import { formatIndianCurrency } from '../../lib/currency.ts';
import type {
  Company,
  EvidenceDocument,
  ProjectExperience,
  ReportExport,
  Tender,
  ValidationResult,
  ValidationRun,
  ValidationSummary,
} from '../../types/index.ts';

export function ReportsPage() {
  const navigate = useNavigate();
  const { success, error } = useToast();
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [reportExports, setReportExports] = useState<ReportExport[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState('');
  const [activeTender, setActiveTender] = useState<Tender | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [requirements, setRequirements] = useState<RequirementWithVersion[]>([]);
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [evidenceDocs, setEvidenceDocs] = useState<EvidenceDocument[]>([]);
  const [companyProjects, setCompanyProjects] = useState<ProjectExperience[]>([]);
  const [latestRun, setLatestRun] = useState<ValidationRun | null>(null);
  const [summary, setSummary] = useState<ValidationSummary | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [allTenders, allCompanies, exportsList] = await Promise.all([
        tenderRepository.getAll(),
        companyRepository.getAll(),
        db.reportExports.reverse().sortBy('generatedAt'),
      ]);
      setTenders(allTenders);
      setCompanies(allCompanies);
      setReportExports(exportsList);

      const targetId =
        selectedTenderId || (allTenders.length > 0 ? allTenders[0].id : '');
      setSelectedTenderId(targetId);

      if (targetId) {
        const t = allTenders.find((item) => item.id === targetId) || null;
        setActiveTender(t);

        if (t?.companyId) {
          const [c, evs, projs] = await Promise.all([
            companyRepository.getById(t.companyId),
            evidenceRepository.getByCompany(t.companyId),
            experienceRepository.getByCompany(t.companyId),
          ]);
          setCompany(c || null);
          setEvidenceDocs(evs);
          setCompanyProjects(projs);
        } else {
          setCompany(null);
          setEvidenceDocs([]);
          setCompanyProjects([]);
        }

        const reqs = await requirementRepository.getByTender(targetId);
        setRequirements(reqs);

        const runObj = await validationRepository.getLatestRun(targetId);
        if (runObj) {
          setLatestRun(runObj.run);
          setResults(runObj.results);
          setSummary(runObj.run.summary);
        } else {
          setLatestRun(null);
          setResults([]);
          setSummary(null);
        }
      }
    } catch (err) {
      console.error(err);
      error('Failed to load verification reports');
    }
  }, [selectedTenderId, error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownloadPdf = async () => {
    if (!activeTender || !summary) {
      error('Please run compliance verification before exporting a report.');
      return;
    }

    try {
      setIsGenerating(true);
      const generatedAt = new Date().toISOString();
      const pdfBytes = await generateVerificationReportPdf({
        tender: activeTender,
        company: company || undefined,
        summary,
        requirements,
        results,
        evidenceDocuments: evidenceDocs,
        projects: companyProjects,
        generatedAt,
      });

      const filename = `BIDGUARD_Verification_${activeTender.tenderId}.pdf`;
      const pdfBlob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });

      await db.reportExports.put({
        id: `rep-${Date.now()}`,
        workspaceId: DEFAULT_WORKSPACE_ID,
        tenderId: activeTender.id,
        validationRunId: latestRun?.id || 'manual',
        filename,
        generatedAt,
        fileBlob: pdfBlob,
      });

      downloadPdfBlob(pdfBytes, filename);
      success(`Generated & downloaded ${filename}`);
      loadData();
    } catch (err) {
      console.error(err);
      error('Failed to export PDF report');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      <PageHeader
        title="Reports"
        description="Register of generated verification outputs and formal pre-submission compliance report preview."
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {tenders.length > 0 && (
              <select
                aria-label="Select tender for report preview"
                value={selectedTenderId}
                onChange={(e) => setSelectedTenderId(e.target.value)}
                className="select-ledger"
                style={{ minWidth: 220 }}
              >
                {tenders.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.tenderId} — {t.title.slice(0, 36)}
                  </option>
                ))}
              </select>
            )}
            <Button
              variant="primary"
              onClick={handleDownloadPdf}
              disabled={!activeTender || !summary}
              isLoading={isGenerating}
              icon={<Download size={15} />}
            >
              Generate & download PDF
            </Button>
          </div>
        }
      />

      {/* Generated Reports Register */}
      <Card
        title={`Generated reports register (${reportExports.length})`}
        subtitle="Previously exported PDF verification reports stored in local workspace history"
        noPadding
      >
        {reportExports.length === 0 ? (
          <div style={{ padding: '16px 20px', fontSize: 'var(--type-sm)', color: 'var(--color-text-secondary)' }}>
            No PDF reports have been exported in this session yet. Use “Generate & download PDF” to archive and download a report.
          </div>
        ) : (
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Report filename</th>
                  <th>Tender ID / Title</th>
                  <th>Company</th>
                  <th>Verification run</th>
                  <th>Generated date</th>
                  <th className="num">Action</th>
                </tr>
              </thead>
              <tbody>
                {reportExports.map((rep) => {
                  const t = tenders.find((item) => item.id === rep.tenderId);
                  const c = t?.companyId
                    ? companies.find((comp) => comp.id === t.companyId)
                    : undefined;
                  return (
                    <tr key={rep.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                          <FileText size={14} color="var(--pine-700)" />
                          <span>{rep.filename}</span>
                        </div>
                      </td>
                      <td style={{ fontSize: 'var(--type-sm)' }}>
                        {t ? `${t.tenderId} — ${t.title}` : rep.tenderId}
                      </td>
                      <td style={{ fontSize: 'var(--type-sm)' }}>
                        {c ? c.name : 'Unassigned'}
                      </td>
                      <td className="font-mono" style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-650)' }}>
                        {rep.validationRunId.slice(0, 12)}
                      </td>
                      <td className="tabular-nums" style={{ fontSize: 'var(--type-xs)' }}>
                        {formatDate(rep.generatedAt)}
                      </td>
                      <td className="num">
                        {rep.fileBlob && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              const url = URL.createObjectURL(rep.fileBlob!);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = rep.filename;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                              URL.revokeObjectURL(url);
                            }}
                            icon={<Download size={13} />}
                          >
                            Download
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Editorial Report Preview */}
      {!activeTender ? (
        <EmptyState
          title="No tender available for report preview"
          description="Create a tender and run compliance verification to preview and export a formal report."
          icon={<FileBarChart2 size={20} />}
        />
      ) : !summary ? (
        <EmptyState
          title="Verification run required"
          description={`Tender ${activeTender.tenderId} has not been evaluated yet. Run compliance verification first.`}
          icon={<ShieldCheck size={20} />}
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate(`/tenders/${activeTender.id}`)}
            >
              Open tender workbench
            </Button>
          }
        />
      ) : (
        <Card
          title={`Editorial report preview — ${activeTender.tenderId}`}
          subtitle="Structured pre-submission verification report layout"
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadPdf}
              isLoading={isGenerating}
              icon={<Download size={14} />}
            >
              Export PDF
            </Button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* 1. Document Metadata Header */}
            <div
              style={{
                padding: 16,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--surface-2)',
                border: '1px solid var(--color-border)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: 12,
                fontSize: 'var(--type-xs)',
              }}
            >
              <div>
                <div className="text-helper">Tender ID & Title</div>
                <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)', marginTop: 2 }}>
                  {activeTender.tenderId} — {activeTender.title}
                </div>
              </div>
              <div>
                <div className="text-helper">Issuing authority</div>
                <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)', marginTop: 2 }}>
                  {activeTender.issuingOrganization}
                </div>
              </div>
              <div>
                <div className="text-helper">Bidding company</div>
                <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)', marginTop: 2 }}>
                  {company ? `${company.name} (${company.businessType})` : 'Unassigned bidder'}
                </div>
              </div>
              <div>
                <div className="text-helper">Active version & cutoff</div>
                <div className="tabular-nums" style={{ fontWeight: 600, fontSize: 'var(--type-sm)', marginTop: 2 }}>
                  {activeTender.currentVersionId || 'v1'} • Deadline: {formatDate(activeTender.submissionDeadline)}
                </div>
              </div>
            </div>

            {/* 2. Status Breakdown */}
            <div>
              <div className="text-label" style={{ marginBottom: 8 }}>
                Executive status breakdown
              </div>
              <KpiStrip
                items={[
                  { label: 'Total checks', value: summary.total },
                  { label: 'Passed', value: summary.passed, tone: 'pass' },
                  { label: 'Failed', value: summary.failed, tone: summary.failed > 0 ? 'fail' : 'default' },
                  { label: 'Conflicts', value: summary.conflict, tone: summary.conflict > 0 ? 'conflict' : 'default' },
                  { label: 'Missing', value: summary.missing, tone: summary.missing > 0 ? 'missing' : 'default' },
                  { label: 'Estimated tender value', value: activeTender.estimatedValue ? formatIndianCurrency(activeTender.estimatedValue) : '—' },
                ]}
              />
            </div>

            {/* 3. Requirement-wise Evidence & Calculation Table */}
            <div>
              <div className="text-label" style={{ marginBottom: 8 }}>
                Requirement-wise verification & provenance detail
              </div>
              <div className="ledger-table-wrap" style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)' }}>
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Requirement & Category</th>
                      <th>Source reference</th>
                      <th>Status</th>
                      <th>Verification & calculation detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((res) => {
                      const req = requirements.find((r) => r.id === res.requirementId);
                      return (
                        <tr key={res.id}>
                          <td>
                            <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                              {req?.title || res.requirementId}
                            </div>
                            <div style={{ fontSize: 'var(--type-xs)', color: 'var(--color-text-secondary)' }}>
                              {req?.category.replace(/_/g, ' ')} • Rule v{req?.activeVersion?.versionNumber || 1}
                            </div>
                          </td>
                          <td className="font-mono" style={{ fontSize: 'var(--type-xs)' }}>
                            {req?.activeVersion?.sourcePage || 'Tender RFP'}
                          </td>
                          <td>
                            <Badge status={res.status} />
                          </td>
                          <td className="font-mono" style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-800)' }}>
                            <div>{res.explanation}</div>
                            {(res.evidenceDocumentIds.length > 0 || (res.projectExperienceIds && res.projectExperienceIds.length > 0)) && (
                              <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 8, fontFamily: 'var(--font-sans)' }}>
                                {res.evidenceDocumentIds.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => navigate('/evidence')}
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      padding: 0,
                                      fontSize: 11,
                                      fontWeight: 600,
                                      color: 'var(--pine-700)',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    Evidence docs ({res.evidenceDocumentIds.length}): {res.evidenceDocumentIds.map((id) => evidenceDocs.find((d) => d.id === id)?.filename || id).join(', ')} →
                                  </button>
                                )}
                                {res.projectExperienceIds && res.projectExperienceIds.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => navigate('/experience')}
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      padding: 0,
                                      fontSize: 11,
                                      fontWeight: 600,
                                      color: 'var(--pine-700)',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    Projects ({res.projectExperienceIds.length}): {res.projectExperienceIds.map((id) => companyProjects.find((p) => p.id === id)?.projectName || id).join(', ')} →
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 4. Mandatory Disclaimer */}
            <div
              style={{
                padding: '12px 16px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--status-missing-bg)',
                border: '1px solid var(--status-missing-border)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                fontSize: 'var(--type-xs)',
                color: 'var(--ink-950)',
              }}
            >
              <AlertCircle size={16} color="var(--status-missing-text)" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <strong>Mandatory Pre-Submission Verification Disclaimer:</strong> Generated by BIDGUARD as an assistive pre-submission verification report. Results depend on the information and documents provided and require appropriate human review. This report does not guarantee legal eligibility or successful tender qualification.
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
