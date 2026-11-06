import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  FolderLock,
  Trash2,
  Search,
  Download,
  FileText,
  RotateCcw,
  Link2,
  PanelRightClose,
  PanelRightOpen,
  X,
} from 'lucide-react';
import { db, inferLegacyFinancialMetric } from '../../db/database.ts';
import { evidenceRepository } from '../../repositories/evidence-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { computeSHA256 } from '../../lib/crypto.ts';
import { Card, PageHeader, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate, isDocumentExpired } from '../../lib/date.ts';
import { formatIndianCurrency } from '../../lib/currency.ts';
import type {
  Company,
  EvidenceCategory,
  EvidenceDocument,
  EvidenceMapping,
  FinancialMetricType,
  Requirement,
} from '../../types/index.ts';

const EVIDENCE_CATEGORY_LABELS: Record<EvidenceCategory, string> = {
  PAN: 'PAN Card',
  GST_CERTIFICATE: 'GST Certificate',
  CA_TURNOVER_CERTIFICATE: 'CA Turnover Certificate',
  AUDITED_FINANCIALS: 'Audited Financials',
  NET_WORTH_CERTIFICATE: 'Net Worth Certificate',
  WORK_ORDER: 'Work Order',
  COMPLETION_CERTIFICATE: 'Completion Certificate',
  EXPERIENCE_CERTIFICATE: 'Experience Certificate',
  NON_BLACKLISTING: 'Non-Blacklisting Declaration',
  SOLVENCY_CERTIFICATE: 'Bank Solvency Certificate',
  UDYAM_REGISTRATION: 'Udyam Registration',
  ITR_ACKNOWLEDGEMENT: 'ITR Acknowledgement',
  OTHER: 'Supporting Document',
};

const METRIC_LABELS: Record<FinancialMetricType, string> = {
  TURNOVER: 'Turnover',
  NET_WORTH: 'Net Worth',
  CONTRACT_VALUE: 'Contract Value',
  SOLVENCY: 'Solvency',
  OTHER: 'Other Metric',
};

/**
 * Returns the default financial metric classification for a given document category.
 * Ambiguous multi-metric statements (AUDITED_FINANCIALS, ITR_ACKNOWLEDGEMENT) default to 'OTHER'
 * so the user must explicitly select TURNOVER or NET_WORTH before a numeric value is used in compliance math.
 */
export function defaultMetricForCategory(cat: EvidenceCategory): FinancialMetricType {
  if (cat === 'CA_TURNOVER_CERTIFICATE') {
    return 'TURNOVER';
  }
  if (cat === 'NET_WORTH_CERTIFICATE') return 'NET_WORTH';
  if (cat === 'WORK_ORDER' || cat === 'COMPLETION_CERTIFICATE' || cat === 'EXPERIENCE_CERTIFICATE') {
    return 'CONTRACT_VALUE';
  }
  if (cat === 'SOLVENCY_CERTIFICATE') return 'SOLVENCY';
  return 'OTHER';
}

export function EvidenceVaultPage() {
  const { success, error } = useToast();
  const [evidenceList, setEvidenceList] = useState<EvidenceDocument[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [mappings, setMappings] = useState<EvidenceMapping[]>([]);
  const [requirements, setRequirements] = useState<Requirement[]>([]);

  const [selectedCompanyId, setSelectedCompanyId] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [fyFilter, setFyFilter] = useState('ALL');
  const [validityFilter, setValidityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [isInspectorOpen, setIsInspectorOpen] = useState(true);

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [docToDelete, setDocToDelete] = useState<EvidenceDocument | null>(null);

  const [formData, setFormData] = useState({
    companyId: '',
    category: 'CA_TURNOVER_CERTIFICATE' as EvidenceCategory,
    financialMetric: 'TURNOVER' as FinancialMetricType,
    financialYear: 'FY 2023-24',
    financialValue: '',
    issueDate: '',
    expiryDate: '',
    description: '',
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const loadEvidence = useCallback(async () => {
    try {
      const [comps, allMappings, allReqs] = await Promise.all([
        companyRepository.getAll(),
        db.evidenceMappings.toArray(),
        db.requirements.toArray(),
      ]);
      setCompanies(comps);
      setMappings(allMappings);
      setRequirements(allReqs);

      let docs: EvidenceDocument[] = [];
      if (selectedCompanyId === 'ALL') {
        docs = await evidenceRepository.getAll();
      } else {
        docs = await evidenceRepository.getByCompany(selectedCompanyId);
      }
      setEvidenceList(docs);
      if (docs.length > 0 && (!selectedDocId || !docs.some((d) => d.id === selectedDocId))) {
        setSelectedDocId(docs[0].id);
      }
    } catch (err) {
      console.error(err);
      error('Failed to load evidence documents');
    }
  }, [selectedCompanyId, selectedDocId, error]);

  useEffect(() => {
    loadEvidence();
  }, [loadEvidence]);

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.companyId || !selectedFile) {
      error('Please select a company profile and choose a document file.');
      return;
    }

    try {
      const hasVal = formData.financialValue.trim() !== '';
      if (
        hasVal &&
        (formData.category === 'AUDITED_FINANCIALS' || formData.category === 'ITR_ACKNOWLEDGEMENT') &&
        formData.financialMetric === 'OTHER'
      ) {
        error(
          'Please explicitly select the financial metric (e.g. Annual Turnover or Net Worth) before saving a monetary value for this financial statement.'
        );
        return;
      }
      const sha256Hash = await computeSHA256(selectedFile);

      const created = await evidenceRepository.create({
        workspaceId: 'default-workspace-001',
        companyId: formData.companyId,
        filename: selectedFile.name,
        category: formData.category,
        financialMetric: hasVal ? formData.financialMetric : undefined,
        financialYear: formData.financialYear || undefined,
        financialValue: hasVal ? parseFloat(formData.financialValue) : undefined,
        issueDate: formData.issueDate || undefined,
        expiryDate: formData.expiryDate || undefined,
        description: formData.description || undefined,
        sha256Hash,
        fileBlob: selectedFile,
      });

      success(`Uploaded evidence: ${selectedFile.name}`);
      setIsUploadModalOpen(false);
      setSelectedFile(null);
      await loadEvidence();
      setSelectedDocId(created.id);
      setIsInspectorOpen(true);
    } catch (err) {
      console.error(err);
      error('Failed to upload evidence');
    }
  };

  const handleConfirmDelete = async () => {
    if (!docToDelete) return;
    try {
      await evidenceRepository.delete(docToDelete.id);
      success(`Deleted evidence document: ${docToDelete.filename}`);
      setDocToDelete(null);
      loadEvidence();
    } catch (err) {
      console.error(err);
      error('Failed to delete evidence');
    }
  };

  const handleDownload = (doc: EvidenceDocument) => {
    if (!doc.fileBlob) {
      error('Binary file data is not stored for this pre-seeded synthetic metadata record.');
      return;
    }
    const url = URL.createObjectURL(doc.fileBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const distinctFys = Array.from(
    new Set(evidenceList.map((d) => d.financialYear).filter(Boolean))
  ) as string[];

  const filteredEvidence = evidenceList.filter((doc) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      doc.filename.toLowerCase().includes(q) ||
      (doc.description || '').toLowerCase().includes(q) ||
      doc.category.toLowerCase().includes(q) ||
      doc.sha256Hash.toLowerCase().includes(q);
    const matchesCat = categoryFilter === 'ALL' || doc.category === categoryFilter;
    const matchesFy = fyFilter === 'ALL' || doc.financialYear === fyFilter;

    const expCheck = isDocumentExpired(doc.expiryDate);
    let matchesVal = true;
    if (validityFilter === 'EXPIRED') matchesVal = expCheck.isExpired;
    if (validityFilter === 'CURRENT') matchesVal = !expCheck.isExpired;

    return matchesSearch && matchesCat && matchesFy && matchesVal;
  });

  const selectedDoc =
    filteredEvidence.find((d) => d.id === selectedDocId) ||
    evidenceList.find((d) => d.id === selectedDocId) ||
    filteredEvidence[0] ||
    null;

  const hasFilters =
    searchQuery !== '' ||
    selectedCompanyId !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    fyFilter !== 'ALL' ||
    validityFilter !== 'ALL';

  const resolvedSelectedMetric = selectedDoc
    ? selectedDoc.financialMetric || inferLegacyFinancialMetric(selectedDoc)
    : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      <PageHeader
        title="Evidence Vault"
        description="Company document repository for statutory registrations, CA certificates and audited financial statements."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              if (companies.length > 0 && !formData.companyId) {
                setFormData((prev) => ({ ...prev, companyId: companies[0].id }));
              }
              setIsUploadModalOpen(true);
            }}
            icon={<Plus size={16} />}
          >
            Upload evidence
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
            <label htmlFor="ev-search" className="field-label">
              Search repository
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                color="var(--ink-500)"
                style={{ position: 'absolute', left: 10, top: 12, pointerEvents: 'none' }}
              />
              <input
                id="ev-search"
                type="search"
                placeholder="Filename, SHA-256 or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-ledger"
                style={{ paddingLeft: 32 }}
              />
            </div>
          </div>

          <div style={{ minWidth: 180 }}>
            <label htmlFor="ev-company" className="field-label">
              Company
            </label>
            <select
              id="ev-company"
              value={selectedCompanyId}
              onChange={(e) => setSelectedCompanyId(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ minWidth: 180 }}>
            <label htmlFor="ev-category" className="field-label">
              Category
            </label>
            <select
              id="ev-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All categories</option>
              <option value="CA_TURNOVER_CERTIFICATE">CA Turnover Certificate</option>
              <option value="AUDITED_FINANCIALS">Audited Financials</option>
              <option value="NET_WORTH_CERTIFICATE">Net Worth Certificate</option>
              <option value="PAN">PAN Card</option>
              <option value="GST_CERTIFICATE">GST Certificate</option>
              <option value="WORK_ORDER">Work Order</option>
              <option value="COMPLETION_CERTIFICATE">Completion Certificate</option>
              <option value="NON_BLACKLISTING">Non-Blacklisting Declaration</option>
              <option value="SOLVENCY_CERTIFICATE">Bank Solvency Certificate</option>
            </select>
          </div>

          <div style={{ minWidth: 140 }}>
            <label htmlFor="ev-fy" className="field-label">
              Financial year
            </label>
            <select
              id="ev-fy"
              value={fyFilter}
              onChange={(e) => setFyFilter(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All FYs</option>
              {distinctFys.map((fy) => (
                <option key={fy} value={fy}>
                  {fy}
                </option>
              ))}
            </select>
          </div>

          <div style={{ minWidth: 145 }}>
            <label htmlFor="ev-validity" className="field-label">
              Validity state
            </label>
            <select
              id="ev-validity"
              value={validityFilter}
              onChange={(e) => setValidityFilter(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All records</option>
              <option value="CURRENT">Current / No expiry</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>

          {hasFilters && (
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                setSearchQuery('');
                setSelectedCompanyId('ALL');
                setCategoryFilter('ALL');
                setFyFilter('ALL');
                setValidityFilter('ALL');
              }}
              icon={<RotateCcw size={14} />}
            >
              Reset
            </Button>
          )}
        </div>
      </Card>

      {filteredEvidence.length === 0 ? (
        <EmptyState
          title="No evidence documents match your selection"
          description="Upload company supporting certificates or load the benchmark dataset."
          icon={<FolderLock size={20} />}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Evidence Register Table (8 cols when inspector open, 12 cols when collapsed) */}
          <div className={isInspectorOpen && selectedDoc ? 'lg:col-span-8' : 'lg:col-span-12'}>
            <Card
              title={`Evidence register (${filteredEvidence.length})`}
              subtitle="Document presence in the vault does not automatically establish tender compliance"
              action={
                selectedDoc && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsInspectorOpen((prev) => !prev)}
                    icon={isInspectorOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
                  >
                    {isInspectorOpen ? 'Hide inspector' : 'Show inspector'}
                  </Button>
                )
              }
              noPadding
            >
              <div className="ledger-table-wrap">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Category &amp; metric</th>
                      <th className="col-hide-lg">Company</th>
                      <th className="num">FY / Value</th>
                      <th className="num">Validity &amp; actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEvidence.map((doc) => {
                      const comp = companies.find((c) => c.id === doc.companyId);
                      const expiryCheck = isDocumentExpired(doc.expiryDate);
                      const linkedCount = mappings.filter(
                        (m) => m.evidenceDocumentId === doc.id
                      ).length;
                      const isSelected = selectedDoc?.id === doc.id;
                      const isSynthetic = doc.filename.toUpperCase().includes('SYNTHETIC');
                      const docMetric = doc.financialMetric || inferLegacyFinancialMetric(doc);

                      return (
                        <tr
                          key={doc.id}
                          className={isSelected ? 'row-selected' : ''}
                          onClick={() => {
                            setSelectedDocId(doc.id);
                            setIsInspectorOpen(true);
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <td style={{ maxWidth: isInspectorOpen ? 210 : 380 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                              <FileText size={14} color="var(--ink-650)" style={{ flexShrink: 0 }} />
                              <span
                                className="truncate-single"
                                title={doc.filename}
                                style={{
                                  fontWeight: 600,
                                  fontSize: 'var(--type-sm)',
                                  color: 'var(--color-text-primary)',
                                  maxWidth: isInspectorOpen ? 180 : 340,
                                }}
                              >
                                {doc.filename}
                              </span>
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                marginTop: 3,
                                flexWrap: 'wrap',
                              }}
                            >
                              <span className="font-mono" style={{ fontSize: 11, color: 'var(--ink-500)' }}>
                                SHA-256: {doc.sha256Hash.slice(0, 10)}…
                              </span>
                              {isSynthetic && (
                                <Badge variant="synthetic" showIcon={false}>
                                  Synthetic
                                </Badge>
                              )}
                              {linkedCount > 0 && (
                                <span style={{ fontSize: 11, color: 'var(--pine-700)', fontWeight: 600 }}>
                                  • {linkedCount} rule{linkedCount === 1 ? '' : 's'}
                                </span>
                              )}
                            </div>
                          </td>
                          <td>
                            <div style={{ fontSize: 'var(--type-xs)', fontWeight: 600, color: 'var(--ink-950)' }}>
                              {EVIDENCE_CATEGORY_LABELS[doc.category] || doc.category}
                            </div>
                            {docMetric && (
                              <div style={{ marginTop: 2 }}>
                                <Badge variant="info" showIcon={false}>
                                  {METRIC_LABELS[docMetric]}
                                </Badge>
                              </div>
                            )}
                          </td>
                          <td className="col-hide-lg" style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-800)' }}>
                            <div className="truncate-single" title={comp ? comp.name : doc.companyId} style={{ maxWidth: isInspectorOpen ? 125 : 200 }}>
                              {comp ? comp.name : doc.companyId}
                            </div>
                          </td>
                          <td className="num tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                            {doc.financialYear && (
                              <div style={{ fontSize: 'var(--type-xs)', fontWeight: 600 }}>
                                {doc.financialYear}
                              </div>
                            )}
                            {doc.financialValue !== undefined && (
                              <div
                                className="font-mono"
                                style={{
                                  fontSize: 'var(--type-xs)',
                                  fontWeight: 600,
                                  color:
                                    doc.financialValue < 0
                                      ? 'var(--status-fail-text)'
                                      : 'var(--pine-800)',
                                }}
                              >
                                {formatIndianCurrency(doc.financialValue)}
                              </div>
                            )}
                            {!doc.financialYear && doc.financialValue === undefined && (
                              <span style={{ color: 'var(--ink-500)' }}>—</span>
                            )}
                          </td>
                          <td className="num" style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              {doc.expiryDate ? (
                                expiryCheck.isExpired ? (
                                  <Badge status="EXPIRED">Expired</Badge>
                                ) : (
                                  <Badge status="PASS">Valid</Badge>
                                )
                              ) : (
                                <Badge variant="neutral" showIcon={false}>
                                  Current
                                </Badge>
                              )}
                              <div
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}
                                onClick={(e) => e.stopPropagation()}
                              >
                                {doc.fileBlob && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleDownload(doc)}
                                    aria-label={`Download ${doc.filename}`}
                                    title="Download file"
                                  >
                                    <Download size={14} />
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setDocToDelete(doc)}
                                  aria-label={`Delete ${doc.filename}`}
                                  title="Delete evidence record"
                                  style={{ color: 'var(--status-fail-text)' }}
                                >
                                  <Trash2 size={14} />
                                </Button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          {/* Right: Collapsible Contextual Document Inspector (4 cols) */}
          {isInspectorOpen && selectedDoc && (
            <div className="lg:col-span-4">
              <Card
                title="Evidence record inspector"
                subtitle={EVIDENCE_CATEGORY_LABELS[selectedDoc.category] || selectedDoc.category}
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsInspectorOpen(false)}
                    aria-label="Close evidence inspector"
                    title="Collapse inspector"
                  >
                    <X size={15} />
                  </Button>
                }
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--surface-2)',
                      border: '1px solid var(--color-border-subtle)',
                    }}
                  >
                    <div
                      title={selectedDoc.filename}
                      style={{
                        fontWeight: 600,
                        fontSize: 'var(--type-sm)',
                        color: 'var(--ink-950)',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {selectedDoc.filename}
                    </div>
                    {selectedDoc.description && (
                      <div
                        style={{
                          fontSize: 'var(--type-xs)',
                          color: 'var(--color-text-secondary)',
                          marginTop: 4,
                        }}
                      >
                        {selectedDoc.description}
                      </div>
                    )}
                  </div>

                  {/* Metadata List */}
                  <dl
                    style={{
                      margin: 0,
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 10,
                      fontSize: 'var(--type-xs)',
                    }}
                  >
                    <div>
                      <dt className="text-helper">Company owner</dt>
                      <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>
                        {companies.find((c) => c.id === selectedDoc.companyId)?.name ||
                          selectedDoc.companyId}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Category &amp; metric</dt>
                      <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>
                        {EVIDENCE_CATEGORY_LABELS[selectedDoc.category] || selectedDoc.category}
                        {resolvedSelectedMetric ? ` (${METRIC_LABELS[resolvedSelectedMetric]})` : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Financial year</dt>
                      <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>
                        {selectedDoc.financialYear || 'Not applicable'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Reported value (INR)</dt>
                      <dd
                        className="font-mono tabular-nums"
                        style={{
                          margin: '2px 0 0',
                          fontWeight: 600,
                          color:
                            selectedDoc.financialValue !== undefined &&
                            selectedDoc.financialValue < 0
                              ? 'var(--status-fail-text)'
                              : 'var(--pine-800)',
                        }}
                      >
                        {selectedDoc.financialValue !== undefined
                          ? `${formatIndianCurrency(selectedDoc.financialValue)} (${formatIndianCurrency(
                              selectedDoc.financialValue,
                              { compact: false, symbol: true }
                            )})`
                          : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Issue date</dt>
                      <dd className="tabular-nums" style={{ margin: '2px 0 0', fontWeight: 500 }}>
                        {formatDate(selectedDoc.issueDate)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Expiry date</dt>
                      <dd className="tabular-nums" style={{ margin: '2px 0 0', fontWeight: 500 }}>
                        {selectedDoc.expiryDate ? formatDate(selectedDoc.expiryDate) : 'No expiry'}
                      </dd>
                    </div>
                  </dl>

                  {/* Cryptographic Integrity */}
                  <div>
                    <div className="text-label" style={{ marginBottom: 4 }}>
                      SHA-256 fingerprint
                    </div>
                    <div
                      className="font-mono"
                      style={{
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-xs)',
                        backgroundColor: 'var(--surface-2)',
                        border: '1px solid var(--color-border-subtle)',
                        fontSize: 11,
                        wordBreak: 'break-all',
                        color: 'var(--ink-800)',
                      }}
                    >
                      {selectedDoc.sha256Hash}
                    </div>
                  </div>

                  {/* Linked Requirements */}
                  <div>
                    <div className="text-label" style={{ marginBottom: 6 }}>
                      Linked requirements ({mappings.filter((m) => m.evidenceDocumentId === selectedDoc.id).length})
                    </div>
                    {mappings.filter((m) => m.evidenceDocumentId === selectedDoc.id).length === 0 ? (
                      <div className="text-helper">
                        Not mapped to any tender requirement yet. Use Evidence Mapping to associate this document.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {mappings
                          .filter((m) => m.evidenceDocumentId === selectedDoc.id)
                          .map((m) => {
                            const req = requirements.find((r) => r.id === m.requirementId);
                            return (
                              <div
                                key={m.id}
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: 'var(--radius-xs)',
                                  border: '1px solid var(--color-border)',
                                  fontSize: 'var(--type-xs)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 8,
                                }}
                              >
                                <Link2 size={13} color="var(--pine-700)" />
                                <span style={{ fontWeight: 500 }}>
                                  {req ? req.title : m.requirementId}
                                </span>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Upload Evidence Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Upload evidence document"
        description="Store a company certificate or financial statement in the local Evidence Vault."
        maxWidth="lg"
      >
        <form onSubmit={handleUploadEvidence} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label htmlFor="ev-upload-company" className="field-label">
              Company profile *
            </label>
            <select
              id="ev-upload-company"
              value={formData.companyId}
              onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
              className="select-ledger"
              required
            >
              <option value="">-- Select company --</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.businessType})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ev-upload-file" className="field-label">
              Document file (PDF, DOCX, XLSX) *
            </label>
            <input
              id="ev-upload-file"
              type="file"
              accept=".pdf,.docx,.xlsx,.xls,.csv"
              required
              onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
              className="input-ledger"
            />
            {selectedFile && (
              <span className="text-helper">
                Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ev-upload-cat" className="field-label">
                Document category *
              </label>
              <select
                id="ev-upload-cat"
                value={formData.category}
                onChange={(e) => {
                  const nextCat = e.target.value as EvidenceCategory;
                  setFormData({
                    ...formData,
                    category: nextCat,
                    financialMetric: defaultMetricForCategory(nextCat),
                  });
                }}
                className="select-ledger"
              >
                <option value="CA_TURNOVER_CERTIFICATE">CA Turnover Certificate</option>
                <option value="AUDITED_FINANCIALS">Audited Financials</option>
                <option value="NET_WORTH_CERTIFICATE">Net Worth Certificate</option>
                <option value="PAN">PAN Card</option>
                <option value="GST_CERTIFICATE">GST Certificate</option>
                <option value="WORK_ORDER">Work Order</option>
                <option value="COMPLETION_CERTIFICATE">Completion Certificate</option>
                <option value="NON_BLACKLISTING">Non-Blacklisting Declaration</option>
                <option value="SOLVENCY_CERTIFICATE">Bank Solvency Certificate</option>
                <option value="ITR_ACKNOWLEDGEMENT">ITR Acknowledgement</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="ev-upload-metric" className="field-label">
                Financial metric classification
              </label>
              <select
                id="ev-upload-metric"
                value={formData.financialMetric}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    financialMetric: e.target.value as FinancialMetricType,
                  })
                }
                className="select-ledger"
              >
                <option value="TURNOVER">Annual Turnover</option>
                <option value="NET_WORTH">Net Worth</option>
                <option value="CONTRACT_VALUE">Project Contract Value</option>
                <option value="SOLVENCY">Bank Solvency Amount</option>
                <option value="OTHER">Other / Unspecified metric</option>
              </select>
              {(formData.category === 'AUDITED_FINANCIALS' || formData.category === 'ITR_ACKNOWLEDGEMENT') && (
                <span className="text-helper">
                  Select Annual Turnover or Net Worth explicitly if recording a compliance figure.
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ev-upload-fy" className="field-label">
                Financial year
              </label>
              <input
                id="ev-upload-fy"
                type="text"
                placeholder="e.g. FY 2023-24"
                value={formData.financialYear}
                onChange={(e) => setFormData({ ...formData, financialYear: e.target.value })}
                className="input-ledger"
              />
            </div>

            <div>
              <label htmlFor="ev-upload-val" className="field-label">
                Reported financial value (INR)
              </label>
              <input
                id="ev-upload-val"
                type="number"
                placeholder="e.g. 38000000 for ₹3.80 Crore"
                value={formData.financialValue}
                onChange={(e) => setFormData({ ...formData, financialValue: e.target.value })}
                className="input-ledger tabular-nums"
              />
              {formData.financialValue && !isNaN(Number(formData.financialValue)) && (
                <span className="text-helper">
                  Formatted: {formatIndianCurrency(Number(formData.financialValue))}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ev-upload-issue" className="field-label">
                Issue date
              </label>
              <input
                id="ev-upload-issue"
                type="date"
                value={formData.issueDate}
                onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
                className="input-ledger"
              />
            </div>
            <div>
              <label htmlFor="ev-upload-expiry" className="field-label">
                Expiry / validity date (if any)
              </label>
              <input
                id="ev-upload-expiry"
                type="date"
                value={formData.expiryDate}
                onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                className="input-ledger"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ev-upload-desc" className="field-label">
              Notes / description
            </label>
            <input
              id="ev-upload-desc"
              type="text"
              placeholder="e.g. Certified by statutory auditor with UDIN"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="input-ledger"
            />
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
            <Button variant="secondary" type="button" onClick={() => setIsUploadModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save to Evidence Vault
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Evidence Confirmation Modal */}
      <Modal
        isOpen={!!docToDelete}
        onClose={() => setDocToDelete(null)}
        title="Confirm evidence deletion"
        description="Deleting an evidence record also removes any requirement mappings pointing to it."
        maxWidth="md"
      >
        {docToDelete && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                padding: 12,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--status-fail-bg)',
                border: '1px solid var(--status-fail-border)',
                color: 'var(--status-fail-text)',
                fontSize: 'var(--type-sm)',
                overflowWrap: 'anywhere',
              }}
            >
              <strong>{docToDelete.filename}</strong> ({EVIDENCE_CATEGORY_LABELS[docToDelete.category]})
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="secondary" onClick={() => setDocToDelete(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleConfirmDelete}>
                Delete evidence
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
