import { useEffect, useState, useCallback } from 'react';
import { FileBarChart2, Download, AlertCircle, ShieldCheck } from 'lucide-react';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import { requirementRepository, type RequirementWithVersion } from '../../repositories/requirement-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { validationRepository } from '../../repositories/validation-repository.ts';
import { generateVerificationReportPdf, downloadPdfBlob } from '../../services/report-generator.ts';
import { Card, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import type { Company, Tender, ValidationResult, ValidationSummary } from '../../types/index.ts';

export function ReportsPage() {
  const { success, error } = useToast();
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState('');
  const [activeTender, setActiveTender] = useState<Tender | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [requirements, setRequirements] = useState<RequirementWithVersion[]>([]);
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [summary, setSummary] = useState<ValidationSummary | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const allTenders = await tenderRepository.getAll();
      setTenders(allTenders);

      const targetId = selectedTenderId || (allTenders.length > 0 ? allTenders[0].id : '');
      setSelectedTenderId(targetId);

      if (targetId) {
        const t = allTenders.find((item) => item.id === targetId);
        setActiveTender(t || null);

        if (t?.companyId) {
          const c = await companyRepository.getById(t.companyId);
          setCompany(c || null);
        } else {
          setCompany(null);
        }

        const reqs = await requirementRepository.getByTender(targetId);
        setRequirements(reqs);

        const latestRun = await validationRepository.getLatestRun(targetId);
        if (latestRun) {
          setResults(latestRun.results);
          setSummary(latestRun.run.summary);
        } else {
          setResults([]);
          setSummary(null);
        }
      }
    } catch (err) {
      console.error(err);
      error('Failed to load report data');
    }
  }, [selectedTenderId, error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownloadPdf = async () => {
    if (!activeTender || !summary) {
      error('Please run compliance verification before exporting report.');
      return;
    }

    try {
      setIsGenerating(true);
      const pdfBytes = await generateVerificationReportPdf({
        tender: activeTender,
        company: company || undefined,
        summary,
        requirements,
        results,
        generatedAt: new Date().toISOString(),
      });

      downloadPdfBlob(pdfBytes, `BIDGUARD_Verification_${activeTender.tenderId}.pdf`);
      success(`Downloaded report for tender ${activeTender.tenderId}`);
    } catch (err) {
      console.error(err);
      error('Failed to export PDF report');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Verification Reports</h1>
          <p className="text-xs text-slate-500 mt-1">
            Generate and export official pre-submission compliance audit reports with full traceability and disclaimers.
          </p>
        </div>

        {tenders.length > 0 && (
          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold text-slate-600">Select Tender:</span>
            <select
              value={selectedTenderId}
              onChange={(e) => setSelectedTenderId(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-3 py-2 bg-white font-medium"
            >
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tenderId} - {t.title.slice(0, 35)}...
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!activeTender ? (
        <EmptyState
          title="No Tenders Available"
          description="Create a tender and verify requirements to generate compliance reports."
          icon={<FileBarChart2 className="w-6 h-6" />}
        />
      ) : !summary ? (
        <EmptyState
          title="Verification Required"
          description={`Tender ${activeTender.tenderId} has not been verified yet. Run compliance verification to create a report.`}
          icon={<ShieldCheck className="w-6 h-6" />}
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => (window.location.href = `/tenders/${activeTender.id}`)}
            >
              Open Tender Workspace
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Report Preview Header Card */}
          <Card
            title={`Pre-Submission Verification Report: ${activeTender.tenderId}`}
            subtitle={`Generated for ${company?.name || 'Unassigned Bidder'} • ${formatDate(new Date().toISOString())}`}
            action={
              <Button
                variant="primary"
                onClick={handleDownloadPdf}
                isLoading={isGenerating}
                icon={<Download className="w-4 h-4" />}
              >
                Download PDF Report
              </Button>
            }
          >
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-slate-400 block mb-0.5">Issuing Authority:</span>
                <span className="font-semibold text-slate-900">{activeTender.issuingOrganization}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-slate-400 block mb-0.5">Bid Submission Deadline:</span>
                <span className="font-semibold text-slate-900">{formatDate(activeTender.submissionDeadline)}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-slate-400 block mb-0.5">Verification Outcome:</span>
                <span className="font-bold text-emerald-700">
                  {summary.passed} of {summary.total} Requirements Passed
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="text-slate-400 block mb-0.5">Critical Flags:</span>
                <span className={`font-bold ${summary.conflict > 0 ? 'text-red-700' : 'text-slate-700'}`}>
                  {summary.conflict} Conflicts • {summary.missing} Missing
                </span>
              </div>
            </div>
          </Card>

          {/* Statutory Disclaimer Box as mandated by prompt */}
          <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/60 text-xs text-amber-900 flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-bold">Assistive Decision Intelligence Disclaimer</h4>
              <p className="text-[11px] leading-relaxed">
                Generated by BIDGUARD as an assistive pre-submission verification report. Results depend on the information and documents provided and require appropriate human review. This report does not guarantee legal eligibility or successful tender qualification.
              </p>
            </div>
          </div>

          {/* Requirement Verification Table */}
          <Card title="Requirement Compliance Statuses" noPadding>
            <div className="divide-y divide-slate-100">
              {results.map((res) => {
                const req = requirements.find((r) => r.id === res.requirementId);
                return (
                  <div key={res.id} className="p-4 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-xs text-slate-900">
                          {req?.title || res.requirementId}
                        </span>
                        {req && <Badge variant="purple">{req.category}</Badge>}
                      </div>
                      <p className="text-xs text-slate-600 font-mono">{res.explanation}</p>
                      <span className="text-[10px] text-slate-400 block">
                        Source: {req?.activeVersion?.sourcePage || 'Tender Document'}
                      </span>
                    </div>
                    <Badge status={res.status}>{res.status}</Badge>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
