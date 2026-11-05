import { useEffect, useState, useCallback } from 'react';
import { Link2, Check, AlertCircle } from 'lucide-react';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import { requirementRepository, type RequirementWithVersion } from '../../repositories/requirement-repository.ts';
import { evidenceRepository } from '../../repositories/evidence-repository.ts';
import { mappingRepository } from '../../repositories/mapping-repository.ts';
import { Card, EmptyState } from '../../components/ui/Card.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import type { EvidenceDocument, Tender } from '../../types/index.ts';

export function MappingPage() {
  const { error } = useToast();
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<string>('');
  const [requirements, setRequirements] = useState<RequirementWithVersion[]>([]);
  const [evidenceDocs, setEvidenceDocs] = useState<EvidenceDocument[]>([]);
  const [mappings, setMappings] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const allTenders = await tenderRepository.getAll();
      setTenders(allTenders);

      const targetId = selectedTenderId || (allTenders.length > 0 ? allTenders[0].id : '');
      setSelectedTenderId(targetId);

      if (targetId) {
        const reqs = await requirementRepository.getByTender(targetId);
        setRequirements(reqs);

        const currentTender = allTenders.find((t) => t.id === targetId);
        if (currentTender?.companyId) {
          const docs = await evidenceRepository.getByCompany(currentTender.companyId);
          setEvidenceDocs(docs);
        } else {
          const allDocs = await evidenceRepository.getAll();
          setEvidenceDocs(allDocs);
        }

        const mapList = await mappingRepository.getByTender(targetId);
        const mapObj: Record<string, string[]> = {};
        for (const m of mapList) {
          if (!mapObj[m.requirementId]) mapObj[m.requirementId] = [];
          mapObj[m.requirementId].push(m.evidenceDocumentId);
        }
        setMappings(mapObj);
      }
    } catch (err) {
      console.error(err);
      error('Failed to load mapping data');
    } finally {
      setLoading(false);
    }
  }, [selectedTenderId, error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleMapping = async (requirementId: string, docId: string) => {
    if (!selectedTenderId) return;
    const currentMapped = mappings[requirementId] || [];
    const isMapped = currentMapped.includes(docId);

    try {
      if (isMapped) {
        await mappingRepository.unmapEvidence(requirementId, docId);
        setMappings((prev) => ({
          ...prev,
          [requirementId]: (prev[requirementId] || []).filter((id) => id !== docId),
        }));
      } else {
        await mappingRepository.mapEvidence({
          requirementId,
          evidenceDocumentId: docId,
          tenderId: selectedTenderId,
        });
        setMappings((prev) => ({
          ...prev,
          [requirementId]: [...(prev[requirementId] || []), docId],
        }));
      }
    } catch (err) {
      console.error(err);
      error('Failed to update mapping');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Evidence Mapping Engine</h1>
          <p className="text-xs text-slate-500 mt-1">
            Traceably associate supporting company evidence documents with specific tender clauses.
          </p>
        </div>

        {tenders.length > 0 && (
          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold text-slate-600">Active Tender:</span>
            <select
              value={selectedTenderId}
              onChange={(e) => setSelectedTenderId(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-3 py-2 bg-white font-medium"
            >
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tenderId} - {t.title.slice(0, 40)}...
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-400">Loading mapping engine...</div>
      ) : requirements.length === 0 ? (
        <EmptyState
          title="No Requirements in Selected Tender"
          description="Create requirements or upload tender documents to map evidence."
          icon={<Link2 className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-4">
          {requirements.map((req) => {
            const mappedIds = mappings[req.id] || [];
            return (
              <Card key={req.id} noPadding className="p-5">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-xs text-slate-900">{req.title}</span>
                      <Badge variant="purple">{req.category}</Badge>
                      {req.isMandatory && (
                        <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded">
                          Mandatory
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">{req.description}</p>
                    <div className="text-[10px] text-slate-400">
                      Rule Type: {req.activeVersion?.ruleType} • Source:{' '}
                      {req.activeVersion?.sourcePage || `Page ${req.sourcePageNumber || 'N/A'}`}
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    {mappedIds.length === 0 ? (
                      <span className="inline-flex items-center text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        <AlertCircle className="w-3.5 h-3.5 mr-1" />
                        Unmapped (Missing Evidence)
                      </span>
                    ) : (
                      <span className="inline-flex items-center text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <Check className="w-3.5 h-3.5 mr-1" />
                        {mappedIds.length} Document(s) Mapped
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3">
                  <div className="text-[11px] font-semibold text-slate-700 mb-2">
                    Toggle supporting evidence from company vault:
                  </div>

                  {evidenceDocs.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">
                      No evidence documents in company vault.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {evidenceDocs.map((doc) => {
                        const isMapped = mappedIds.includes(doc.id);
                        return (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => handleToggleMapping(req.id, doc.id)}
                            className={`p-2.5 rounded-lg border text-left text-xs transition-all cursor-pointer flex items-center justify-between ${
                              isMapped
                                ? 'bg-indigo-50 border-indigo-300 text-indigo-950 font-semibold shadow-2xs'
                                : 'bg-slate-50/70 border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            <div className="truncate mr-2">
                              <div className="truncate text-slate-900">{doc.filename}</div>
                              <div className="text-[10px] text-slate-400 font-normal">
                                {doc.category} {doc.financialYear ? `• ${doc.financialYear}` : ''}
                              </div>
                            </div>
                            <div
                              className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                isMapped
                                  ? 'bg-indigo-600 border-indigo-600 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {isMapped && <Check className="w-3 h-3" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
