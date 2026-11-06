import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Building2,
  Trash2,
  Edit2,
  Search,
  Eye,
  EyeOff,
  RotateCcw,
  PanelRightClose,
  PanelRightOpen,
  X,
} from 'lucide-react';
import { db } from '../../db/database.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { Card, PageHeader, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import type { BusinessType, Company } from '../../types/index.ts';

function maskPan(pan?: string): string {
  if (!pan) return 'Not provided';
  if (pan.length < 6) return pan;
  return `${pan.slice(0, 3)}••••${pan.slice(-3)}`;
}

function maskGstin(gstin?: string): string {
  if (!gstin) return 'Not provided';
  if (gstin.length < 8) return gstin;
  return `${gstin.slice(0, 4)}•••••••${gstin.slice(-3)}`;
}

export function CompaniesPage() {
  const { success, error } = useToast();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [tenderCounts, setTenderCounts] = useState<Record<string, number>>({});
  const [evidenceCounts, setEvidenceCounts] = useState<Record<string, number>>({});
  const [projectCounts, setProjectCounts] = useState<Record<string, number>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [revealSensitiveInInspector, setRevealSensitiveInInspector] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [companyToDelete, setCompanyToDelete] = useState<Company | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [formData, setFormData] = useState({
    name: '',
    legalName: '',
    businessType: 'LLP' as BusinessType,
    pan: '',
    gstin: '',
    registeredAddress: '',
    registrationNumber: '',
    incorporationDate: '',
    contactEmail: '',
    contactPhone: '',
    description: '',
  });

  const loadCompanies = useCallback(async () => {
    try {
      const [data, allTenders, allEvidence, allProjects] = await Promise.all([
        companyRepository.getAll(),
        db.tenders.toArray(),
        db.evidenceDocuments.toArray(),
        db.projectExperiences.toArray(),
      ]);
      setCompanies(data);

      const tCounts: Record<string, number> = {};
      const eCounts: Record<string, number> = {};
      const pCounts: Record<string, number> = {};
      for (const c of data) {
        tCounts[c.id] = allTenders.filter((t) => t.companyId === c.id).length;
        eCounts[c.id] = allEvidence.filter((e) => e.companyId === c.id).length;
        pCounts[c.id] = allProjects.filter((p) => p.companyId === c.id).length;
      }
      setTenderCounts(tCounts);
      setEvidenceCounts(eCounts);
      setProjectCounts(pCounts);

      if (data.length > 0 && (!selectedCompanyId || !data.some((c) => c.id === selectedCompanyId))) {
        setSelectedCompanyId(data[0].id);
      }
    } catch (err) {
      console.error(err);
      error('Failed to load companies');
    }
  }, [selectedCompanyId, error]);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  const handleOpenCreate = () => {
    setEditingCompany(null);
    setFormErrors({});
    setFormData({
      name: '',
      legalName: '',
      businessType: 'LLP',
      pan: '',
      gstin: '',
      registeredAddress: '',
      registrationNumber: '',
      incorporationDate: '',
      contactEmail: '',
      contactPhone: '',
      description: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (comp: Company) => {
    setEditingCompany(comp);
    setFormErrors({});
    setFormData({
      name: comp.name,
      legalName: comp.legalName,
      businessType: comp.businessType,
      pan: comp.pan || '',
      gstin: comp.gstin || '',
      registeredAddress: comp.registeredAddress || '',
      registrationNumber: comp.registrationNumber || '',
      incorporationDate: comp.incorporationDate || '',
      contactEmail: comp.contactEmail || '',
      contactPhone: comp.contactPhone || '',
      description: comp.description || '',
    });
    setIsModalOpen(true);
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!formData.name.trim()) errs.name = 'Company display name is required.';
    if (!formData.legalName.trim()) errs.legalName = 'Registered legal entity name is required.';
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    try {
      if (editingCompany) {
        await companyRepository.update(editingCompany.id, formData);
        success('Company profile updated');
      } else {
        const created = await companyRepository.create({
          workspaceId: 'default-workspace-001',
          ...formData,
        });
        setSelectedCompanyId(created.id);
        setIsInspectorOpen(true);
        success('Company profile created');
      }
      setIsModalOpen(false);
      loadCompanies();
    } catch (err) {
      console.error(err);
      error('Failed to save company profile');
    }
  };

  const handleConfirmDelete = async () => {
    if (!companyToDelete) return;
    try {
      await companyRepository.delete(companyToDelete.id);
      success(`Deleted company profile: ${companyToDelete.name}`);
      setCompanyToDelete(null);
      loadCompanies();
    } catch (err) {
      console.error(err);
      error('Failed to delete company');
    }
  };

  const filteredCompanies = companies.filter((c) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      c.name.toLowerCase().includes(q) ||
      c.legalName.toLowerCase().includes(q) ||
      (c.pan || '').toLowerCase().includes(q) ||
      (c.gstin || '').toLowerCase().includes(q);
    const matchesType = typeFilter === 'ALL' || c.businessType === typeFilter;
    return matchesSearch && matchesType;
  });

  const selectedCompany =
    filteredCompanies.find((c) => c.id === selectedCompanyId) ||
    companies.find((c) => c.id === selectedCompanyId) ||
    filteredCompanies[0] ||
    null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      <PageHeader
        title="Companies"
        description="Registered bidder entities, statutory registration availability and linked evidence counts."
        actions={
          <Button variant="primary" onClick={handleOpenCreate} icon={<Plus size={16} />}>
            Add company profile
          </Button>
        }
      />

      {/* Search & Filters */}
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
            <label htmlFor="company-search" className="field-label">
              Search company register
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                color="var(--ink-500)"
                style={{ position: 'absolute', left: 10, top: 12, pointerEvents: 'none' }}
              />
              <input
                id="company-search"
                type="search"
                placeholder="Company name or legal entity..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-ledger"
                style={{ paddingLeft: 32 }}
              />
            </div>
          </div>

          <div style={{ minWidth: 180 }}>
            <label htmlFor="company-type-filter" className="field-label">
              Business type
            </label>
            <select
              id="company-type-filter"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="select-ledger"
            >
              <option value="ALL">All entity types</option>
              <option value="LLP">LLP</option>
              <option value="Private Limited">Private Limited</option>
              <option value="Proprietorship">Proprietorship</option>
              <option value="Partnership">Partnership</option>
              <option value="Public Limited">Public Limited</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {(searchQuery !== '' || typeFilter !== 'ALL') && (
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('ALL');
              }}
              icon={<RotateCcw size={14} />}
            >
              Reset
            </Button>
          )}
        </div>
      </Card>

      {filteredCompanies.length === 0 ? (
        <EmptyState
          title="No company profiles found"
          description="Add a bidding company profile or load the benchmark dataset to manage statutory credentials."
          icon={<Building2 size={20} />}
          action={
            <Button variant="primary" size="sm" onClick={handleOpenCreate}>
              Add company profile
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Company Register Table (7 cols when inspector open, 12 cols when collapsed) */}
          <div className={isInspectorOpen && selectedCompany ? 'lg:col-span-7' : 'lg:col-span-12'}>
            <Card
              title={`Company register (${filteredCompanies.length})`}
              subtitle="Statutory identifiers are masked in overview tables for privacy"
              action={
                selectedCompany && (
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
                      <th>Company / Legal name</th>
                      <th>Type</th>
                      <th>PAN / GST status</th>
                      <th className="num col-hide-md">Records</th>
                      <th className="num">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCompanies.map((c) => {
                      const isSelected = selectedCompany?.id === c.id;
                      const isSynthetic =
                        c.id.includes('demo') || c.name.toLowerCase().includes('demo');
                      return (
                        <tr
                          key={c.id}
                          className={isSelected ? 'row-selected' : ''}
                          onClick={() => {
                            setSelectedCompanyId(c.id);
                            setIsInspectorOpen(true);
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <td style={{ maxWidth: isInspectorOpen ? 210 : 380 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  fontWeight: 600,
                                  fontSize: 'var(--type-ui)',
                                  color: 'var(--color-text-primary)',
                                }}
                              >
                                {c.name}
                              </span>
                              {isSynthetic && (
                                <Badge variant="synthetic" showIcon={false}>
                                  Synthetic
                                </Badge>
                              )}
                            </div>
                            <div
                              className="truncate-single"
                              title={c.legalName}
                              style={{
                                fontSize: 'var(--type-xs)',
                                color: 'var(--color-text-secondary)',
                                marginTop: 2,
                                maxWidth: isInspectorOpen ? 195 : 360,
                              }}
                            >
                              {c.legalName}
                            </div>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <Badge variant="neutral" showIcon={false}>
                              {c.businessType}
                            </Badge>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 11 }}>
                              <span className="font-mono" style={{ color: c.pan ? 'var(--ink-800)' : 'var(--ink-500)' }}>
                                PAN: {maskPan(c.pan)}
                              </span>
                              <span className="font-mono" style={{ color: c.gstin ? 'var(--ink-800)' : 'var(--ink-500)' }}>
                                GST: {maskGstin(c.gstin)}
                              </span>
                            </div>
                          </td>
                          <td className="num tabular-nums col-hide-md" style={{ whiteSpace: 'nowrap', fontSize: 'var(--type-xs)' }}>
                            <div style={{ fontWeight: 600, color: 'var(--ink-950)' }}>
                              {evidenceCounts[c.id] || 0} docs
                            </div>
                            <div style={{ color: 'var(--ink-650)', fontSize: 11 }}>
                              {tenderCounts[c.id] || 0} tender{(tenderCounts[c.id] || 0) === 1 ? '' : 's'} • {projectCounts[c.id] || 0} proj
                            </div>
                          </td>
                          <td className="num" style={{ whiteSpace: 'nowrap' }}>
                            <div
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenEdit(c)}
                                aria-label={`Edit ${c.name}`}
                                title="Edit company"
                              >
                                <Edit2 size={14} />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setCompanyToDelete(c)}
                                aria-label={`Delete ${c.name}`}
                                title="Delete company"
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
            </Card>
          </div>

          {/* Right: Collapsible Company Detail Inspector (5 cols) */}
          {isInspectorOpen && selectedCompany && (
            <div className="lg:col-span-5">
              <Card
                title={selectedCompany.name}
                subtitle={selectedCompany.legalName}
                action={
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleOpenEdit(selectedCompany)}
                      icon={<Edit2 size={13} />}
                    >
                      Edit profile
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsInspectorOpen(false)}
                      aria-label="Close company inspector"
                      title="Collapse inspector"
                    >
                      <X size={15} />
                    </Button>
                  </div>
                }
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {/* Section 1: Company Identity */}
                  <div>
                    <div className="text-label" style={{ marginBottom: 8 }}>
                      Entity classification &amp; record summary
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: 8,
                        padding: 12,
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--surface-2)',
                        border: '1px solid var(--color-border-subtle)',
                      }}
                    >
                      <div>
                        <div className="text-helper">Entity type</div>
                        <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                          {selectedCompany.businessType}
                        </div>
                      </div>
                      <div>
                        <div className="text-helper">Evidence records</div>
                        <div className="tabular-nums" style={{ fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                          {evidenceCounts[selectedCompany.id] || 0} documents
                        </div>
                      </div>
                      <div>
                        <div className="text-helper">Track record</div>
                        <div className="tabular-nums" style={{ fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                          {projectCounts[selectedCompany.id] || 0} projects
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Statutory Identifiers */}
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8,
                      }}
                    >
                      <span className="text-label">Statutory identifiers</span>
                      <button
                        type="button"
                        onClick={() => setRevealSensitiveInInspector((v) => !v)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: 'var(--type-xs)',
                          color: 'var(--pine-700)',
                          fontWeight: 600,
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        {revealSensitiveInInspector ? <EyeOff size={13} /> : <Eye size={13} />}
                        <span>{revealSensitiveInInspector ? 'Mask identifiers' : 'Reveal full identifiers'}</span>
                      </button>
                    </div>
                    <dl
                      style={{
                        margin: 0,
                        padding: 12,
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-border)',
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: 12,
                      }}
                    >
                      <div>
                        <dt className="text-helper">PAN (Income Tax)</dt>
                        <dd className="font-mono" style={{ margin: '2px 0 0', fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                          {revealSensitiveInInspector
                            ? selectedCompany.pan || 'Not recorded'
                            : maskPan(selectedCompany.pan)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-helper">GSTIN</dt>
                        <dd className="font-mono" style={{ margin: '2px 0 0', fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                          {revealSensitiveInInspector
                            ? selectedCompany.gstin || 'Not recorded'
                            : maskGstin(selectedCompany.gstin)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Section 3: Registered Address & Contact Details */}
                  <div>
                    <div className="text-label" style={{ marginBottom: 6 }}>
                      Registered office &amp; contact details
                    </div>
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        fontSize: 'var(--type-sm)',
                      }}
                    >
                      <div>
                        <span className="text-helper">Registered address:</span>
                        <div style={{ color: 'var(--ink-950)', marginTop: 2 }}>
                          {selectedCompany.registeredAddress || 'Not specified'}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <span className="text-helper">Contact email:</span>
                          <div style={{ fontWeight: 500 }}>
                            {selectedCompany.contactEmail || '—'}
                          </div>
                        </div>
                        <div>
                          <span className="text-helper">Contact phone:</span>
                          <div className="tabular-nums" style={{ fontWeight: 500 }}>
                            {selectedCompany.contactPhone || '—'}
                          </div>
                        </div>
                      </div>
                      {selectedCompany.description && (
                        <div>
                          <span className="text-helper">Business summary:</span>
                          <div style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--type-xs)', marginTop: 2 }}>
                            {selectedCompany.description}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Company Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCompany ? 'Edit company profile' : 'Create company profile'}
        description="Enter bidder entity identity, statutory registration numbers and contact details."
        maxWidth="xl"
      >
        <form onSubmit={handleSaveCompany} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="comp-name" className="field-label">
                Company display name *
              </label>
              <input
                id="comp-name"
                type="text"
                required
                aria-invalid={!!formErrors.name}
                placeholder="e.g. Nila Demo Water Systems LLP"
                value={formData.name}
                onChange={(e) => {
                  setFormData({ ...formData, name: e.target.value });
                  if (formErrors.name) setFormErrors({ ...formErrors, name: '' });
                }}
                className="input-ledger"
              />
              {formErrors.name && (
                <p role="alert" style={{ fontSize: 'var(--type-xs)', color: 'var(--status-fail-text)', marginTop: 4 }}>
                  {formErrors.name}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="comp-type" className="field-label">
                Business entity type *
              </label>
              <select
                id="comp-type"
                value={formData.businessType}
                onChange={(e) =>
                  setFormData({ ...formData, businessType: e.target.value as BusinessType })
                }
                className="select-ledger"
              >
                <option value="LLP">LLP</option>
                <option value="Private Limited">Private Limited</option>
                <option value="Proprietorship">Proprietorship</option>
                <option value="Partnership">Partnership</option>
                <option value="Public Limited">Public Limited</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="comp-legal" className="field-label">
              Registered legal entity name *
            </label>
            <input
              id="comp-legal"
              type="text"
              required
              aria-invalid={!!formErrors.legalName}
              placeholder="e.g. Nila Demo Water Systems Limited Liability Partnership"
              value={formData.legalName}
              onChange={(e) => {
                setFormData({ ...formData, legalName: e.target.value });
                if (formErrors.legalName) setFormErrors({ ...formErrors, legalName: '' });
              }}
              className="input-ledger"
            />
            {formErrors.legalName && (
              <p role="alert" style={{ fontSize: 'var(--type-xs)', color: 'var(--status-fail-text)', marginTop: 4 }}>
                {formErrors.legalName}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="comp-pan" className="field-label">
                PAN (10-character alphanumeric)
              </label>
              <input
                id="comp-pan"
                type="text"
                placeholder="e.g. AABFN1234E"
                maxLength={10}
                value={formData.pan}
                onChange={(e) => setFormData({ ...formData, pan: e.target.value.toUpperCase() })}
                className="input-ledger font-mono"
              />
            </div>
            <div>
              <label htmlFor="comp-gstin" className="field-label">
                GSTIN (15-character state registration)
              </label>
              <input
                id="comp-gstin"
                type="text"
                placeholder="e.g. 27AABFN1234E1ZR"
                maxLength={15}
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                className="input-ledger font-mono"
              />
            </div>
          </div>

          <div>
            <label htmlFor="comp-addr" className="field-label">
              Registered office address
            </label>
            <textarea
              id="comp-addr"
              rows={2}
              placeholder="Full registered office address..."
              value={formData.registeredAddress}
              onChange={(e) => setFormData({ ...formData, registeredAddress: e.target.value })}
              className="textarea-ledger"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="comp-email" className="field-label">
                Contact email
              </label>
              <input
                id="comp-email"
                type="email"
                placeholder="bids@company.in"
                value={formData.contactEmail}
                onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                className="input-ledger"
              />
            </div>
            <div>
              <label htmlFor="comp-phone" className="field-label">
                Contact phone
              </label>
              <input
                id="comp-phone"
                type="tel"
                placeholder="+91 22 5550 1234"
                value={formData.contactPhone}
                onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                className="input-ledger"
              />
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
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              {editingCompany ? 'Save changes' : 'Create company profile'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Company Confirmation Modal */}
      <Modal
        isOpen={!!companyToDelete}
        onClose={() => setCompanyToDelete(null)}
        title="Confirm company deletion"
        description="Deleting a company profile also removes its associated evidence documents and project experience records."
        maxWidth="md"
      >
        {companyToDelete && (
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
              <strong>{companyToDelete.name}</strong> ({companyToDelete.legalName})
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="secondary" onClick={() => setCompanyToDelete(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleConfirmDelete}>
                Delete company profile
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
