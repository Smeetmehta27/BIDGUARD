import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  FileText,
  Trash2,
  Edit2,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { db } from '../../db/database.ts';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { Card, PageHeader, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import { formatIndianCurrency } from '../../lib/currency.ts';
import type { Company, Tender, TenderStatus, ValidationRun } from '../../types/index.ts';

export function TendersPage() {
  const navigate = useNavigate();
  const { success, error } = useToast();
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [latestRunsByTender, setLatestRunsByTender] = useState<Record<string, ValidationRun>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [companyFilter, setCompanyFilter] = useState<string>('ALL');

  // Create / Edit modal state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingTender, setEditingTender] = useState<Tender | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Delete confirmation dialog state
  const [tenderToDelete, setTenderToDelete] = useState<Tender | null>(null);

  const [formData, setFormData] = useState({
    tenderId: '',
    title: '',
    issuingOrganization: '',
    description: '',
    estimatedValue: '',
    submissionDeadline: '',
    referenceDate: '',
    companyId: '',
    status: 'DRAFT' as TenderStatus,
  });

  const loadTenders = useCallback(async () => {
    try {
      const [data, comps, runs] = await Promise.all([
        tenderRepository.getAll(),
        companyRepository.getAll(),
        db.validationRuns.reverse().sortBy('executedAt'),
      ]);
      setTenders(data);
      setCompanies(comps);

      const runMap: Record<string, ValidationRun> = {};
      for (const r of runs) {
        if (!runMap[r.tenderId]) {
          runMap[r.tenderId] = r;
        }
      }
      setLatestRunsByTender(runMap);
    } catch (err) {
      console.error(err);
      error('Failed to load tender register');
    }
  }, [error]);

  useEffect(() => {
    loadTenders();
  }, [loadTenders]);

  const handleOpenCreate = () => {
    setEditingTender(null);
    setFormErrors({});
    setFormData({
      tenderId: '',
      title: '',
      issuingOrganization: '',
      description: '',
      estimatedValue: '',
      submissionDeadline: '',
      referenceDate: '',
      companyId: companies[0]?.id || '',
      status: 'DRAFT',
    });
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (tender: Tender) => {
    setEditingTender(tender);
    setFormErrors({});
    setFormData({
      tenderId: tender.tenderId,
      title: tender.title,
      issuingOrganization: tender.issuingOrganization,
      description: tender.description || '',
      estimatedValue: tender.estimatedValue ? String(tender.estimatedValue) : '',
      submissionDeadline: tender.submissionDeadline
        ? tender.submissionDeadline.split('T')[0]
        : '',
      referenceDate: tender.referenceDate ? tender.referenceDate.split('T')[0] : '',
      companyId: tender.companyId || '',
      status: tender.status,
    });
    setIsFormModalOpen(true);
  };

  const handleSaveTender = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!formData.tenderId.trim()) {
      errs.tenderId = 'Official tender reference number is required.';
    }
    if (!formData.title.trim()) {
      errs.title = 'Tender title is required.';
    }
    if (!formData.issuingOrganization.trim()) {
      errs.issuingOrganization = 'Issuing organization is required.';
    }
    if (formData.estimatedValue && isNaN(Number(formData.estimatedValue))) {
      errs.estimatedValue = 'Enter a valid numeric amount in INR.';
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    try {
      if (editingTender) {
        await tenderRepository.update(editingTender.id, {
          tenderId: formData.tenderId.trim(),
          title: formData.title.trim(),
          issuingOrganization: formData.issuingOrganization.trim(),
          description: formData.description.trim() || undefined,
          estimatedValue: formData.estimatedValue
            ? parseFloat(formData.estimatedValue)
            : undefined,
          submissionDeadline: formData.submissionDeadline || undefined,
          referenceDate: formData.referenceDate || formData.submissionDeadline || undefined,
          companyId: formData.companyId || undefined,
          status: formData.status,
        });
        success('Tender updated');
        setIsFormModalOpen(false);
        loadTenders();
      } else {
        const created = await tenderRepository.create({
          tenderId: formData.tenderId.trim(),
          title: formData.title.trim(),
          issuingOrganization: formData.issuingOrganization.trim(),
          description: formData.description.trim() || undefined,
          estimatedValue: formData.estimatedValue
            ? parseFloat(formData.estimatedValue)
            : undefined,
          submissionDeadline: formData.submissionDeadline || undefined,
          referenceDate: formData.referenceDate || formData.submissionDeadline || undefined,
          companyId: formData.companyId || undefined,
        });
        success('Tender created');
        setIsFormModalOpen(false);
        loadTenders();
        navigate(`/tenders/${created.tender.id}`);
      }
    } catch (err) {
      console.error(err);
      error('Failed to save tender record');
    }
  };

  const handleConfirmDelete = async () => {
    if (!tenderToDelete) return;
    try {
      await tenderRepository.delete(tenderToDelete.id);
      success(`Deleted tender ${tenderToDelete.tenderId}`);
      setTenderToDelete(null);
      loadTenders();
    } catch (err) {
      console.error(err);
      error('Failed to delete tender');
    }
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'ALL' || companyFilter !== 'ALL';

  const filteredTenders = tenders.filter((t) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      t.tenderId.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      t.issuingOrganization.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const matchesCompany =
      companyFilter === 'ALL' ||
      (companyFilter === 'UNASSIGNED' ? !t.companyId : t.companyId === companyFilter);
    return matchesSearch && matchesStatus && matchesCompany;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      <PageHeader
        title="Tenders"
        description="Searchable register of active tenders, associated bidding companies, submission deadlines and verification status."
        actions={
          <Button
            variant="primary"
            onClick={handleOpenCreate}
            icon={<Plus size={16} />}
          >
            New tender
          </Button>
        }
      />

      {/* Filter & Search Toolbar */}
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
          <div style={{ flex: '1 1 260px', minWidth: 220 }}>
            <label htmlFor="tender-search" className="field-label">
              Search tender register
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                color="var(--ink-500)"
                style={{ position: 'absolute', left: 10, top: 12, pointerEvents: 'none' }}
              />
              <input
                id="tender-search"
                type="search"
                placeholder="Tender ID, title or issuing authority..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-ledger"
                style={{ paddingLeft: 32 }}
              />
            </div>
          </div>

          <div style={{ minWidth: 170 }}>
            <label htmlFor="tender-status-filter" className="field-label">
              Workflow status
            </label>
            <select
              id="tender-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="IN_REVIEW">In review</option>
              <option value="VERIFIED">Verified</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>

          <div style={{ minWidth: 200 }}>
            <label htmlFor="tender-company-filter" className="field-label">
              Associated company
            </label>
            <select
              id="tender-company-filter"
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value="UNASSIGNED">Unassigned</option>
            </select>
          </div>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
                setCompanyFilter('ALL');
              }}
              icon={<RotateCcw size={14} />}
            >
              Reset filters
            </Button>
          )}
        </div>
      </Card>

      {/* Tender Register Table */}
      <Card
        title={`Tender register (${filteredTenders.length})`}
        subtitle="Select a tender to open its document, requirement and compliance workbench"
        noPadding
      >
        {filteredTenders.length === 0 ? (
          <div style={{ padding: 20 }}>
            <EmptyState
              title="No matching tenders"
              description={
                hasActiveFilters
                  ? 'No tender records match your active search or filter selections.'
                  : 'Create a new tender record to begin uploading tender documents and reviewing requirements.'
              }
              icon={<FileText size={20} />}
              action={
                hasActiveFilters ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('ALL');
                      setCompanyFilter('ALL');
                    }}
                  >
                    Clear filters
                  </Button>
                ) : (
                  <Button variant="primary" size="sm" onClick={handleOpenCreate}>
                    New tender
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th style={{ width: '36%' }}>Tender ID / Title &amp; Issuer</th>
                  <th className="col-hide-md">Associated company</th>
                  <th className="num col-hide-lg">Est. value</th>
                  <th className="col-hide-md">Deadline</th>
                  <th>Status &amp; Last verification</th>
                  <th className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTenders.map((tender) => {
                  const company = companies.find((c) => c.id === tender.companyId);
                  const latestRun = latestRunsByTender[tender.id];
                  return (
                    <tr key={tender.id}>
                      <td style={{ maxWidth: 420 }}>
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
                              Synthetic benchmark
                            </Badge>
                          )}
                        </div>
                        <div style={{ marginTop: 5 }}>
                          <button
                            type="button"
                            onClick={() => navigate(`/tenders/${tender.id}`)}
                            title={tender.title}
                            className="line-clamp-2"
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              textAlign: 'left',
                              font: 'inherit',
                              fontSize: 'var(--type-ui)',
                              fontWeight: 600,
                              color: 'var(--color-text-primary)',
                              cursor: 'pointer',
                              textDecoration: 'underline',
                              textDecorationColor: 'var(--border-strong)',
                              textUnderlineOffset: 3,
                              lineHeight: 1.38,
                            }}
                          >
                            {tender.title}
                          </button>
                        </div>
                        <div
                          className="truncate-single"
                          title={tender.issuingOrganization}
                          style={{
                            fontSize: 'var(--type-xs)',
                            color: 'var(--ink-650)',
                            marginTop: 3,
                            maxWidth: 440,
                          }}
                        >
                          {tender.issuingOrganization}
                        </div>
                      </td>
                      <td className="col-hide-md" style={{ fontSize: 'var(--type-sm)', color: 'var(--ink-800)' }}>
                        {company ? (
                          <div>
                            <div style={{ fontWeight: 500 }}>{company.name}</div>
                            <div style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-500)' }}>
                              {company.businessType}
                            </div>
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
                      <td className="tabular-nums col-hide-md" style={{ fontSize: 'var(--type-sm)', whiteSpace: 'nowrap' }}>
                        <div>{formatDate(tender.submissionDeadline)}</div>
                        {tender.referenceDate && (
                          <div style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-500)' }}>
                            Ref: {formatDate(tender.referenceDate)}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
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
                                : 'Archived'}
                            </Badge>
                            {latestRun ? (
                              <>
                                <Badge status="PASS">{latestRun.summary.passed} Pass</Badge>
                                {latestRun.summary.failed > 0 && (
                                  <Badge status="FAIL">{latestRun.summary.failed} Fail</Badge>
                                )}
                                {latestRun.summary.conflict > 0 && (
                                  <Badge status="CONFLICT">{latestRun.summary.conflict} Conflict</Badge>
                                )}
                              </>
                            ) : (
                              <Badge status="NOT_EVALUATED">Not run</Badge>
                            )}
                          </div>
                          {latestRun && (
                            <div
                              className="tabular-nums"
                              style={{ fontSize: 11, color: 'var(--ink-500)' }}
                            >
                              Verified {formatDate(latestRun.executedAt)}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="num" style={{ whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => navigate(`/tenders/${tender.id}`)}
                            icon={<ArrowRight size={14} />}
                          >
                            Workbench
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenEdit(tender)}
                            aria-label={`Edit tender ${tender.tenderId}`}
                            title="Edit tender details"
                          >
                            <Edit2 size={14} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setTenderToDelete(tender)}
                            aria-label={`Delete tender ${tender.tenderId}`}
                            title="Delete tender"
                            style={{ color: 'var(--status-fail-text)' }}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create / Edit Tender Dialog */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={editingTender ? `Edit tender: ${editingTender.tenderId}` : 'Create new tender'}
        description="Group official tender reference identifiers, issuing authority, dates and commercial metadata."
        maxWidth="xl"
      >
        <form onSubmit={handleSaveTender} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Section 1: Tender Identity */}
          <div>
            <div
              style={{
                fontSize: 'var(--type-xs)',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--ink-650)',
                marginBottom: 10,
              }}
            >
              1. Tender identity &amp; issuing organization
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="field-tender-id" className="field-label">
                    Official Tender ID / Reference *
                  </label>
                  <input
                    id="field-tender-id"
                    type="text"
                    required
                    aria-invalid={!!formErrors.tenderId}
                    placeholder="e.g. 2025_MPCB_1176492_1"
                    value={formData.tenderId}
                    onChange={(e) => {
                      setFormData({ ...formData, tenderId: e.target.value });
                      if (formErrors.tenderId) setFormErrors({ ...formErrors, tenderId: '' });
                    }}
                    className="input-ledger font-mono"
                  />
                  {formErrors.tenderId && (
                    <p role="alert" style={{ fontSize: 'var(--type-xs)', color: 'var(--status-fail-text)', marginTop: 4 }}>
                      {formErrors.tenderId}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="field-tender-issuer" className="field-label">
                    Issuing organization *
                  </label>
                  <input
                    id="field-tender-issuer"
                    type="text"
                    required
                    aria-invalid={!!formErrors.issuingOrganization}
                    placeholder="e.g. Maharashtra Pollution Control Board (MPCB)"
                    value={formData.issuingOrganization}
                    onChange={(e) => {
                      setFormData({ ...formData, issuingOrganization: e.target.value });
                      if (formErrors.issuingOrganization)
                        setFormErrors({ ...formErrors, issuingOrganization: '' });
                    }}
                    className="input-ledger"
                  />
                  {formErrors.issuingOrganization && (
                    <p role="alert" style={{ fontSize: 'var(--type-xs)', color: 'var(--status-fail-text)', marginTop: 4 }}>
                      {formErrors.issuingOrganization}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="field-tender-title" className="field-label">
                  Tender title *
                </label>
                <input
                  id="field-tender-title"
                  type="text"
                  required
                  aria-invalid={!!formErrors.title}
                  placeholder="e.g. Supply, Testing, Commissioning and Maintenance of Real-Time Water Quality Monitoring Stations"
                  value={formData.title}
                  onChange={(e) => {
                    setFormData({ ...formData, title: e.target.value });
                    if (formErrors.title) setFormErrors({ ...formErrors, title: '' });
                  }}
                  className="input-ledger"
                />
                {formErrors.title && (
                  <p role="alert" style={{ fontSize: 'var(--type-xs)', color: 'var(--status-fail-text)', marginTop: 4 }}>
                    {formErrors.title}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Dates, Company & Commercial Data */}
          <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: 14 }}>
            <div
              style={{
                fontSize: 'var(--type-xs)',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--ink-650)',
                marginBottom: 10,
              }}
            >
              2. Dates, bidder association &amp; commercial parameters
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="field-tender-deadline" className="field-label">
                  Submission deadline
                </label>
                <input
                  id="field-tender-deadline"
                  type="date"
                  value={formData.submissionDeadline}
                  onChange={(e) => setFormData({ ...formData, submissionDeadline: e.target.value })}
                  className="input-ledger"
                />
              </div>

              <div>
                <label htmlFor="field-tender-refdate" className="field-label">
                  Eligibility reference date
                </label>
                <input
                  id="field-tender-refdate"
                  type="date"
                  value={formData.referenceDate}
                  onChange={(e) => setFormData({ ...formData, referenceDate: e.target.value })}
                  className="input-ledger"
                />
                <span className="text-helper">Used for experience look-back calculation</span>
              </div>

              <div>
                <label htmlFor="field-tender-value" className="field-label">
                  Estimated value (INR)
                </label>
                <input
                  id="field-tender-value"
                  type="number"
                  inputMode="numeric"
                  placeholder="e.g. 150000000"
                  value={formData.estimatedValue}
                  onChange={(e) => setFormData({ ...formData, estimatedValue: e.target.value })}
                  className="input-ledger tabular-nums"
                />
                {formData.estimatedValue && !isNaN(Number(formData.estimatedValue)) && (
                  <span className="text-helper">
                    Formatted: {formatIndianCurrency(Number(formData.estimatedValue))}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" style={{ marginTop: 12 }}>
              <div>
                <label htmlFor="field-tender-company" className="field-label">
                  Associated bidding company
                </label>
                <select
                  id="field-tender-company"
                  value={formData.companyId}
                  onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
                  className="select-ledger"
                >
                  <option value="">-- Unassigned --</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.businessType})
                    </option>
                  ))}
                </select>
              </div>

              {editingTender && (
                <div>
                  <label htmlFor="field-tender-status" className="field-label">
                    Workflow status
                  </label>
                  <select
                    id="field-tender-status"
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value as TenderStatus })
                    }
                    className="select-ledger"
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="IN_REVIEW">In review</option>
                    <option value="VERIFIED">Verified</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </div>
              )}
            </div>

            <div style={{ marginTop: 12 }}>
              <label htmlFor="field-tender-desc" className="field-label">
                Scope &amp; internal notes
              </label>
              <textarea
                id="field-tender-desc"
                rows={3}
                placeholder="Key procurement scope, pre-qualification notes or submission instructions..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="textarea-ledger"
              />
            </div>
          </div>

          <div
            style={{
              paddingTop: 14,
              borderTop: '1px solid var(--color-border-subtle)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 8,
            }}
          >
            <Button variant="secondary" type="button" onClick={() => setIsFormModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              {editingTender ? 'Save tender changes' : 'Create tender'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <Modal
        isOpen={!!tenderToDelete}
        onClose={() => setTenderToDelete(null)}
        title="Confirm tender deletion"
        description="This action permanently removes the tender record and its associated requirement clauses from local storage."
        maxWidth="md"
      >
        {tenderToDelete && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                padding: 12,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--status-fail-bg)',
                border: '1px solid var(--status-fail-border)',
                color: 'var(--status-fail-text)',
                fontSize: 'var(--type-sm)',
              }}
            >
              <strong>{tenderToDelete.tenderId}</strong> — {tenderToDelete.title}
            </div>
            <p style={{ fontSize: 'var(--type-sm)', color: 'var(--color-text-secondary)', margin: 0 }}>
              Company profiles and documents stored in the Evidence Vault will not be deleted.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="secondary" onClick={() => setTenderToDelete(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleConfirmDelete}>
                Delete tender
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
