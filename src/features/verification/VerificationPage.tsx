import { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, AlertTriangle, RefreshCw } from 'lucide-react';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import { requirementRepository, type RequirementWithVersion } from '../../repositories/requirement-repository.ts';
import { evidenceRepository } from '../../repositories/evidence-repository.ts';
import { mappingRepository } from '../../repositories/mapping-repository.ts';
import { experienceRepository } from '../../repositories/experience-repository.ts';
import { validationRepository } from '../../repositories/validation-repository.ts';
import { evaluateCompliance } from '../../domain/validation/compliance-engine.ts';
import { Card, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import type { EvidenceDocument, ProjectExperience, Tender, ValidationResult, ValidationSummary } from '../../types/index.ts';

export function VerificationPage() {
  const { success, error } = useToast();
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<string>('');
  const [requirements, setRequirements] = useState<RequirementWithVersion[]>([]);
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [summary, setSummary] = useState<ValidationSummary | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadTender = useCallback(async () => {
    try {
      const allTenders = await tenderRepository.getAll();
      setTenders(allTenders);

      const targetId = selectedTenderId || (allTenders.length > 0 ? allTenders[0].id : '');
      setSelectedTenderId(targetId);

      if (targetId) {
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
      error('Failed to load verification workspace');
    }
  }, [selectedTenderId, error]);

  useEffect(() => {
    loadTender();
  }, [loadTender]);

  const handleRunVerification = async () => {
    if (!selectedTenderId) return;
    try {
      setIsValidating(true);
      const activeTender = tenders.find((t) => t.id === selectedTenderId);
      if (!activeTender) return;

      const reqs = await requirementRepository.getByTender(selectedTenderId);
      const mappings = await mappingRepository.getByTender(selectedTenderId);
      const allEvidence = await evidenceRepository.getAll();

      const mappedEvidenceByReq: Record<string, EvidenceDocument[]> = {};
      for (const req of reqs) {
        const docIds = mappings.filter((m) => m.requirementId === req.id).map((m) => m.evidenceDocumentId);
        mappedEvidenceByReq[req.id] = allEvidence.filter((d) => docIds.includes(d.id));
      }

      let projects: ProjectExperience[] = [];
      if (activeTender.companyId) {
        projects = await experienceRepository.getByCompany(activeTender.companyId);
      }

      const { results: newResults, summary: newSummary } = evaluateCompliance({
        requirements: reqs,
        mappedEvidenceByRequirement: mappedEvidenceByReq,
        companyProjects: projects,
        referenceDateIso: activeTender.referenceDate || activeTender.submissionDeadline,
      });

      const savedRun = await validationRepository.saveValidationRun({
        tenderId: activeTender.id,
        tenderVersionId: activeTender.currentVersionId || 'v1',
        companyId: activeTender.companyId || 'unassigned',
        summary: newSummary,
        results: newResults,
      });

      setResults(savedRun.results);
      setSummary(newSummary);
      success(
        `Verification completed: ${newSummary.passed} Passed, ${newSummary.failed} Failed, ${newSummary.conflict} Conflicts`
      );
    } catch (err) {
      console.error(err);
      error('Verification execution failed');
    } finally {
      setIsValidating(false);
    }
  };

  const filteredResults = results.filter((res) => {
    if (statusFilter === 'ALL') return true;
    return res.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Compliance Verification</h1>
          <p className="text-xs text-slate-500 mt-1">
            Deterministic evaluation of tender eligibility rules, cross-document conflicts, and experience alternatives.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {tenders.length > 0 && (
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
          )}

          <Button
            variant="primary"
            onClick={handleRunVerification}
            isLoading={isValidating}
            icon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Run Verification
          </Button>
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-xs text-slate-500">Total Checks</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">{summary.total}</div>
          </div>
          <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-200 shadow-2xs">
            <span className="text-xs text-emerald-700 font-semibold">Passed</span>
            <div className="text-2xl font-bold text-emerald-700 mt-1">{summary.passed}</div>
          </div>
          <div className="bg-rose-50/50 p-4 rounded-xl border border-rose-200 shadow-2xs">
            <span className="text-xs text-rose-700 font-semibold">Failed</span>
            <div className="text-2xl font-bold text-rose-700 mt-1">{summary.failed}</div>
          </div>
          <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-200 shadow-2xs">
            <span className="text-xs text-amber-700 font-semibold">Missing Docs</span>
            <div className="text-2xl font-bold text-amber-700 mt-1">{summary.missing}</div>
          </div>
          <div className="bg-orange-50/50 p-4 rounded-xl border border-orange-200 shadow-2xs">
            <span className="text-xs text-orange-700 font-semibold">Expired Docs</span>
            <div className="text-2xl font-bold text-orange-700 mt-1">{summary.expired}</div>
          </div>
          <div className="bg-red-50/50 p-4 rounded-xl border border-red-200 shadow-2xs">
            <span className="text-xs text-red-700 font-semibold">Conflicts</span>
            <div className="text-2xl font-bold text-red-700 mt-1">{summary.conflict}</div>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <Card noPadding className="p-2">
        <div className="flex items-center space-x-1 overflow-x-auto text-xs">
          {['ALL', 'PASS', 'FAIL', 'CONFLICT', 'MISSING', 'EXPIRED', 'NEEDS_REVIEW'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-slate-900 text-white font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </Card>

      {/* Results List */}
      {filteredResults.length === 0 ? (
        <EmptyState
          title={summary ? 'No requirements match this status filter' : 'No Verification Executed'}
          description="Click 'Run Verification' to evaluate compliance rules against mapped company evidence."
          icon={<ShieldCheck className="w-6 h-6" />}
          action={
            !summary ? (
              <Button variant="primary" size="sm" onClick={handleRunVerification}>
                Run Verification Now
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredResults.map((res) => {
            const req = requirements.find((r) => r.id === res.requirementId);
            return (
              <div
                key={res.id}
                className={`bg-white rounded-xl border p-5 shadow-xs space-y-3 ${
                  res.status === 'PASS'
                    ? 'border-emerald-200'
                    : res.status === 'CONFLICT'
                    ? 'border-red-300 bg-red-50/15'
                    : res.status === 'FAIL'
                    ? 'border-rose-200'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-sm text-slate-900">
                        {req ? req.title : res.requirementId}
                      </span>
                      {req && <Badge variant="purple">{req.category}</Badge>}
                    </div>
                    {req && <p className="text-xs text-slate-500 mt-0.5">{req.description}</p>}
                  </div>
                  <Badge status={res.status}>{res.status}</Badge>
                </div>

                {/* Explanation Box */}
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs font-mono text-slate-800 leading-relaxed whitespace-pre-wrap">
                  {res.explanation}
                </div>

                {res.warnings && res.warnings.length > 0 && (
                  <div className="flex items-center space-x-2 text-xs text-amber-800 bg-amber-50 p-2.5 rounded border border-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>{res.warnings.join('; ')}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400">
                  <span>
                    Source: {req?.activeVersion?.sourcePage || (req?.sourcePageNumber ? `Page ${req.sourcePageNumber}` : 'Tender Doc')}
                  </span>
                  <span>Evaluated: {formatDate(res.evaluatedAt)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
