import { useEffect, useState, useCallback } from 'react';
import {
  Link2,
  Check,
  Info,
  Network,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import {
  requirementRepository,
  type RequirementWithVersion,
} from '../../repositories/requirement-repository.ts';
import { evidenceRepository } from '../../repositories/evidence-repository.ts';
import { mappingRepository } from '../../repositories/mapping-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { mapScenarioAEvidence, mapScenarioBEvidence } from '../../db/seed-scenarios.ts';
import {
  EvidenceDependencyGraph,
  type DependencyNode,
} from '../../domain/dependency/dependency-graph.ts';
import { Card, PageHeader, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatIndianCurrency } from '../../lib/currency.ts';
import { formatDate, isDocumentExpired } from '../../lib/date.ts';
import type { Company, EvidenceDocument, Tender } from '../../types/index.ts';

export function MappingPage() {
  const { success, error } = useToast();
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<string>('');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [requirements, setRequirements] = useState<RequirementWithVersion[]>([]);
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [evidenceDocs, setEvidenceDocs] = useState<EvidenceDocument[]>([]);
  const [mappings, setMappings] = useState<Record<string, string[]>>({});
  const [dependencyNodes, setDependencyNodes] = useState<DependencyNode[]>([]);
  const [showGraphView, setShowGraphView] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [allTenders, allCompanies] = await Promise.all([
        tenderRepository.getAll(),
        companyRepository.getAll(),
      ]);
      setTenders(allTenders);
      setCompanies(allCompanies);

      const targetTenderId =
        selectedTenderId || (allTenders.length > 0 ? allTenders[0].id : '');
      setSelectedTenderId(targetTenderId);

      if (targetTenderId) {
        const reqs = await requirementRepository.getByTender(targetTenderId);
        setRequirements(reqs);
        if (reqs.length > 0 && (!selectedReqId || !reqs.some((r) => r.id === selectedReqId))) {
          setSelectedReqId(reqs[0].id);
        }

        const currentTender = allTenders.find((t) => t.id === targetTenderId);
        const compId =
          selectedCompanyId ||
          currentTender?.companyId ||
          (allCompanies.length > 0 ? allCompanies[0].id : '');
        setSelectedCompanyId(compId);

        if (compId) {
          const docs = await evidenceRepository.getByCompany(compId);
          setEvidenceDocs(docs);
        } else {
          const allDocs = await evidenceRepository.getAll();
          setEvidenceDocs(allDocs);
        }

        const mapList = await mappingRepository.getByTender(targetTenderId);
        const mapObj: Record<string, string[]> = {};
        for (const m of mapList) {
          if (!mapObj[m.requirementId]) mapObj[m.requirementId] = [];
          mapObj[m.requirementId].push(m.evidenceDocumentId);
        }
        setMappings(mapObj);

        const graphEngine = new EvidenceDependencyGraph(targetTenderId);
        const graphMap = await graphEngine.buildGraph();
        setDependencyNodes(Array.from(graphMap.values()));
      }
    } catch (err) {
      console.error(err);
      error('Failed to load evidence mapping workbench');
    } finally {
      setLoading(false);
    }
  }, [selectedTenderId, selectedCompanyId, selectedReqId, error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleMapping = async (requirementId: string, docId: string, docName: string) => {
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
        success(`Unmapped ${docName}`);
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
        success(`Mapped ${docName} to requirement`);
      }
    } catch (err) {
      console.error(err);
      error('Failed to update evidence mapping');
    }
  };

  const handleAutoMapScenario = async () => {
    if (!selectedTenderId || !selectedCompanyId) return;
    try {
      const existing = await mappingRepository.getByTender(selectedTenderId);
      for (const m of existing) {
        await mappingRepository.unmapEvidence(m.requirementId, m.evidenceDocumentId);
      }
      await tenderRepository.update(selectedTenderId, { companyId: selectedCompanyId });

      if (selectedCompanyId.includes('kaveri')) {
        await mapScenarioBEvidence(selectedTenderId, selectedCompanyId);
        success('Mapped Scenario B (Kaveri Demo) evidence documents');
      } else {
        await mapScenarioAEvidence(selectedTenderId, selectedCompanyId);
        success('Mapped Scenario A (Nila Demo) evidence documents');
      }
      loadData();
    } catch (err) {
      console.error(err);
      error('Failed to apply benchmark mappings');
    }
  };

  const selectedReq =
    requirements.find((r) => r.id === selectedReqId) || requirements[0] || null;

  const getRequirementMappingState = (req: RequirementWithVersion) => {
    if (req.category === 'TECHNICAL_EXPERIENCE') {
      return { status: 'PASS' as const, label: 'Project Register' };
    }
    const docIds = mappings[req.id] || [];
    const mappedCompanyDocs = evidenceDocs.filter((d) => docIds.includes(d.id));
    if (mappedCompanyDocs.length === 0) {
      return { status: 'MISSING' as const, label: 'Unmapped' };
    }
    const byFy: Record<string, Set<number>> = {};
    for (const d of mappedCompanyDocs) {
      if (d.financialYear && d.financialValue !== undefined) {
        if (!byFy[d.financialYear]) byFy[d.financialYear] = new Set();
        byFy[d.financialYear].add(d.financialValue);
      }
    }
    const hasConflict = Object.values(byFy).some((s) => s.size > 1);
    if (hasConflict) {
      return { status: 'CONFLICT' as const, label: 'Conflicting docs' };
    }
    if (
      (req.category === 'FINANCIAL_TURNOVER' || req.category === 'FINANCIAL_NETWORTH') &&
      mappedCompanyDocs.length < 3
    ) {
      return { status: 'NEEDS_REVIEW' as const, label: `Partial (${mappedCompanyDocs.length}/3 FYs)` };
    }
    return { status: 'PASS' as const, label: `Mapped (${mappedCompanyDocs.length})` };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      <PageHeader
        title="Evidence Mapping"
        description="Link supporting company documents from the Evidence Vault to specific tender requirements."
        actions={
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowGraphView((v) => !v)}
              icon={showGraphView ? <ListChecks size={15} /> : <Network size={15} />}
            >
              {showGraphView ? 'Return to mapping workbench' : 'Technical dependency view'}
            </Button>
            {(selectedCompanyId.includes('nila') || selectedCompanyId.includes('kaveri')) && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleAutoMapScenario}
                icon={<Sparkles size={15} />}
              >
                Auto-map benchmark scenario
              </Button>
            )}
          </div>
        }
      />

      {/* Context Selector & Important Distinction Notice */}
      <Card noPadding>
        <div
          style={{
            padding: '14px 16px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, flex: 1 }}>
            <div style={{ minWidth: 220, flex: '1 1 240px' }}>
              <label htmlFor="map-tender-select" className="field-label">
                Active tender
              </label>
              <select
                id="map-tender-select"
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

            <div style={{ minWidth: 200, flex: '1 1 200px' }}>
              <label htmlFor="map-company-select" className="field-label">
                Bidding company evidence pool
              </label>
              <select
                id="map-company-select"
                value={selectedCompanyId}
                onChange={async (e) => {
                  const newCompId = e.target.value;
                  setSelectedCompanyId(newCompId);
                  if (selectedTenderId && newCompId) {
                    await tenderRepository.update(selectedTenderId, { companyId: newCompId });
                  }
                }}
                className="select-ledger"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.businessType})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            style={{
              padding: '8px 12px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--surface-2)',
              border: '1px solid var(--color-border-subtle)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 'var(--type-xs)',
              color: 'var(--ink-800)',
            }}
          >
            <Info size={14} color="var(--pine-700)" style={{ flexShrink: 0 }} />
            <span>
              <strong>Note:</strong> Mapping a document links it for evaluation; it is not itself a compliance pass.
            </span>
          </div>
        </div>
      </Card>

      {loading ? (
        <div style={{ padding: 24, fontSize: 'var(--type-sm)', color: 'var(--color-text-secondary)' }}>
          Loading mapping workbench...
        </div>
      ) : requirements.length === 0 ? (
        <EmptyState
          title="No requirements in selected tender"
          description="Extract or create requirements for this tender before mapping company evidence."
          icon={<Link2 size={20} />}
        />
      ) : showGraphView ? (
        <Card
          title="Evidence dependency graph (Technical inspection view)"
          subtitle="Traceability relationships between RequirementVersion and mapped EvidenceDocument nodes"
          noPadding
        >
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Requirement node</th>
                  <th>Rule version</th>
                  <th>Mapped evidence document nodes</th>
                  <th>Invalidation impact</th>
                </tr>
              </thead>
              <tbody>
                {dependencyNodes.map((node) => {
                  const req = requirements.find((r) => r.id === node.requirementId);
                  const mappedDocs = evidenceDocs.filter((d) =>
                    (mappings[node.requirementId] || node.evidenceDocumentIds).includes(d.id)
                  );
                  return (
                    <tr key={node.requirementId}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                          {req?.title || node.requirementId}
                        </div>
                        <div className="font-mono" style={{ fontSize: 11, color: 'var(--ink-650)' }}>
                          {node.requirementId}
                        </div>
                      </td>
                      <td className="font-mono" style={{ fontSize: 'var(--type-xs)' }}>
                        v{req?.activeVersion?.versionNumber || 1} ({req?.activeVersion?.ruleType || 'RULE'})
                      </td>
                      <td>
                        {mappedDocs.length === 0 ? (
                          <span style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-500)' }}>
                            {req?.category === 'TECHNICAL_EXPERIENCE'
                              ? 'Linked to Project Experience Register'
                              : 'No mapped evidence nodes'}
                          </span>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            {mappedDocs.map((d) => (
                              <span key={d.id} className="font-mono" style={{ fontSize: 11, color: 'var(--pine-800)' }}>
                                {d.filename}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td style={{ fontSize: 'var(--type-xs)', color: 'var(--color-text-secondary)' }}>
                        Marks requirement validation stale if evidence or corrigendum version changes
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Pane 1 (Left, 4 cols): Requirement List */}
          <div className="lg:col-span-4">
            <Card
              title={`1. Requirements (${requirements.length})`}
              subtitle="Select a condition to map evidence"
              noPadding
            >
              <div>
                {requirements.map((req, idx) => {
                  const isSelected = selectedReq?.id === req.id;
                  const mapState = getRequirementMappingState(req);
                  return (
                    <div
                      key={req.id}
                      onClick={() => setSelectedReqId(req.id)}
                      style={{
                        padding: '12px 16px',
                        borderBottom:
                          idx < requirements.length - 1
                            ? '1px solid var(--color-border-subtle)'
                            : 'none',
                        borderLeft: isSelected
                          ? '3px solid var(--pine-700)'
                          : '3px solid transparent',
                        backgroundColor: isSelected ? 'var(--pine-100)' : 'transparent',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <span
                          style={{
                            fontSize: 'var(--type-sm)',
                            fontWeight: 600,
                            color: 'var(--color-text-primary)',
                          }}
                        >
                          {req.title}
                        </span>
                        <Badge status={mapState.status}>{mapState.label}</Badge>
                      </div>
                      <div
                        style={{
                          fontSize: 'var(--type-xs)',
                          color: 'var(--color-text-secondary)',
                          display: 'flex',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span>{req.category.replace(/_/g, ' ')}</span>
                        <span className="font-mono">
                          {req.activeVersion?.sourcePage || `Page ${req.sourcePageNumber || '—'}`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          {/* Pane 2 (Center, 4 cols): Selected Requirement Detail & Current Mappings */}
          <div className="lg:col-span-4">
            {selectedReq && (
              <Card
                title="2. Requirement detail & mapped files"
                subtitle={selectedReq.title}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <span className="text-label">Source clause & rule</span>
                    <p
                      style={{
                        fontSize: 'var(--type-xs)',
                        color: 'var(--color-text-secondary)',
                        marginTop: 4,
                        marginBottom: 6,
                      }}
                    >
                      {selectedReq.description}
                    </p>
                    {selectedReq.sourceSnippet && (
                      <blockquote
                        className="font-mono"
                        style={{
                          margin: 0,
                          padding: '8px 10px',
                          borderRadius: 'var(--radius-xs)',
                          backgroundColor: 'var(--surface-2)',
                          borderLeft: '3px solid var(--pine-700)',
                          fontSize: 11,
                          color: 'var(--ink-800)',
                        }}
                      >
                        {selectedReq.sourceSnippet}
                      </blockquote>
                    )}
                  </div>

                  {selectedReq.category === 'TECHNICAL_EXPERIENCE' ? (
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--pine-050)',
                        border: '1px solid var(--border-default)',
                        fontSize: 'var(--type-xs)',
                        color: 'var(--ink-950)',
                      }}
                    >
                      <strong>Evaluated via Project Experience Register:</strong> Technical experience alternatives are automatically verified against the selected company's completed project citations and completion dates.
                    </div>
                  ) : null}

                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8,
                      }}
                    >
                      <span className="text-label">Currently mapped evidence</span>
                      <span className="text-helper">
                        {(mappings[selectedReq.id] || []).length} file(s)
                      </span>
                    </div>

                    {(mappings[selectedReq.id] || []).length === 0 ? (
                      <div
                        style={{
                          padding: 14,
                          borderRadius: 'var(--radius-sm)',
                          border: '1px dashed var(--color-border)',
                          backgroundColor: 'var(--surface-2)',
                          fontSize: 'var(--type-xs)',
                          color: 'var(--color-text-secondary)',
                          textAlign: 'center',
                        }}
                      >
                        No evidence documents mapped to this requirement yet. Select documents from the right panel.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {(mappings[selectedReq.id] || []).map((docId) => {
                          const doc = evidenceDocs.find((d) => d.id === docId);
                          if (!doc) return null;
                          return (
                            <div
                              key={doc.id}
                              style={{
                                padding: '10px 12px',
                                borderRadius: 'var(--radius-sm)',
                                border: '1px solid var(--border-strong)',
                                backgroundColor: 'var(--pine-050)',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 8,
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div
                                  style={{
                                    fontSize: 'var(--type-xs)',
                                    fontWeight: 600,
                                    color: 'var(--ink-950)',
                                    wordBreak: 'break-all',
                                  }}
                                >
                                  {doc.filename}
                                </div>
                                <div
                                  className="tabular-nums"
                                  style={{ fontSize: 11, color: 'var(--ink-650)', marginTop: 2 }}
                                >
                                  {doc.category}
                                  {doc.financialYear ? ` • ${doc.financialYear}` : ''}
                                  {doc.financialValue !== undefined
                                    ? ` • ${formatIndianCurrency(doc.financialValue)}`
                                    : ''}
                                </div>
                              </div>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  handleToggleMapping(selectedReq.id, doc.id, doc.filename)
                                }
                              >
                                Unmap
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            )}
          </div>

          {/* Pane 3 (Right, 4 cols): Available Company Evidence Pool */}
          <div className="lg:col-span-4">
            <Card
              title={`3. Company evidence (${evidenceDocs.length})`}
              subtitle={
                companies.find((c) => c.id === selectedCompanyId)?.name || 'Available vault files'
              }
              noPadding
            >
              {evidenceDocs.length === 0 ? (
                <div style={{ padding: 20, fontSize: 'var(--type-xs)', color: 'var(--color-text-secondary)' }}>
                  No evidence documents found for this company. Upload documents in the Evidence Vault.
                </div>
              ) : (
                <div>
                  {evidenceDocs.map((doc, idx) => {
                    const isMapped = selectedReq
                      ? (mappings[selectedReq.id] || []).includes(doc.id)
                      : false;
                    const exp = isDocumentExpired(doc.expiryDate);
                    return (
                      <div
                        key={doc.id}
                        style={{
                          padding: '12px 16px',
                          borderBottom:
                            idx < evidenceDocs.length - 1
                              ? '1px solid var(--color-border-subtle)'
                              : 'none',
                          backgroundColor: isMapped ? 'var(--pine-050)' : 'transparent',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 10,
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontSize: 'var(--type-xs)',
                              fontWeight: 600,
                              color: 'var(--ink-950)',
                              wordBreak: 'break-all',
                            }}
                          >
                            {doc.filename}
                          </div>
                          <div
                            className="tabular-nums"
                            style={{
                              fontSize: 11,
                              color: 'var(--color-text-secondary)',
                              marginTop: 2,
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: 6,
                            }}
                          >
                            <span>{doc.category}</span>
                            {doc.financialYear && <span>• {doc.financialYear}</span>}
                            {doc.financialValue !== undefined && (
                              <span className="font-mono" style={{ fontWeight: 600, color: 'var(--pine-800)' }}>
                                • {formatIndianCurrency(doc.financialValue)}
                              </span>
                            )}
                            {exp.isExpired && (
                              <span style={{ color: 'var(--status-expired-text)', fontWeight: 600 }}>
                                • Expired ({formatDate(doc.expiryDate)})
                              </span>
                            )}
                          </div>
                        </div>

                        {selectedReq && (
                          <Button
                            variant={isMapped ? 'primary' : 'secondary'}
                            size="sm"
                            onClick={() =>
                              handleToggleMapping(selectedReq.id, doc.id, doc.filename)
                            }
                            icon={isMapped ? <Check size={13} /> : undefined}
                          >
                            {isMapped ? 'Mapped' : 'Map'}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
