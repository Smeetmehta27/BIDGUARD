import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Briefcase,
  Trash2,
  Search,
  RotateCcw,
  FileCheck,
  AlertCircle,
} from 'lucide-react';
import { experienceRepository } from '../../repositories/experience-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { Card, PageHeader, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import { formatIndianCurrency } from '../../lib/currency.ts';
import type { Company, ProjectExperience } from '../../types/index.ts';

export function ExperiencePage() {
  const { success, error } = useToast();
  const [projects, setProjects] = useState<ProjectExperience[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<ProjectExperience | null>(null);

  const [formData, setFormData] = useState({
    companyId: '',
    projectName: '',
    clientOrganization: '',
    projectValue: '',
    startDate: '',
    completionDate: '',
    completionStatus: 'COMPLETED' as 'COMPLETED' | 'ONGOING',
    workCategory: 'Water Quality Monitoring',
    workOrderDocId: '',
    completionCertDocId: '',
    description: '',
  });

  const loadProjects = useCallback(async () => {
    try {
      const comps = await companyRepository.getAll();
      setCompanies(comps);

      let data: ProjectExperience[] = [];
      if (selectedCompanyId === 'ALL') {
        const raw = await Promise.all(comps.map((c) => experienceRepository.getByCompany(c.id)));
        data = raw.flat();
      } else {
        data = await experienceRepository.getByCompany(selectedCompanyId);
      }
      setProjects(data);
      if (data.length > 0 && (!selectedProjectId || !data.some((p) => p.id === selectedProjectId))) {
        setSelectedProjectId(data[0].id);
      }
    } catch (err) {
      console.error(err);
      error('Failed to load project experience register');
    }
  }, [selectedCompanyId, selectedProjectId, error]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.companyId || !formData.projectName.trim() || !formData.completionDate) {
      error('Please complete company, project name and completion date.');
      return;
    }

    try {
      const created = await experienceRepository.create({
        companyId: formData.companyId,
        projectName: formData.projectName.trim(),
        clientOrganization: formData.clientOrganization.trim(),
        projectValue: parseFloat(formData.projectValue) || 0,
        currency: 'INR',
        startDate: formData.startDate || undefined,
        completionDate: formData.completionDate,
        completionStatus: formData.completionStatus,
        workCategory: formData.workCategory,
        workOrderDocId: formData.workOrderDocId.trim() || undefined,
        completionCertDocId: formData.completionCertDocId.trim() || undefined,
        description: formData.description.trim() || undefined,
      });

      success('Project experience record saved');
      setIsModalOpen(false);
      setFormData({
        companyId: '',
        projectName: '',
        clientOrganization: '',
        projectValue: '',
        startDate: '',
        completionDate: '',
        completionStatus: 'COMPLETED',
        workCategory: 'Water Quality Monitoring',
        workOrderDocId: '',
        completionCertDocId: '',
        description: '',
      });
      await loadProjects();
      setSelectedProjectId(created.id);
    } catch (err) {
      console.error(err);
      error('Failed to save project experience');
    }
  };

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return;
    try {
      await experienceRepository.delete(projectToDelete.id);
      success(`Deleted project record: ${projectToDelete.projectName}`);
      setProjectToDelete(null);
      loadProjects();
    } catch (err) {
      console.error(err);
      error('Failed to delete project');
    }
  };

  const filteredProjects = projects.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      p.projectName.toLowerCase().includes(q) ||
      p.clientOrganization.toLowerCase().includes(q) ||
      p.workCategory.toLowerCase().includes(q)
    );
  });

  const selectedProject =
    filteredProjects.find((p) => p.id === selectedProjectId) ||
    projects.find((p) => p.id === selectedProjectId) ||
    filteredProjects[0] ||
    null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      <PageHeader
        title="Project Experience"
        description="Structured register of completed contracts, client organizations, contract values in INR and completion certificates."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              if (companies.length > 0 && !formData.companyId) {
                setFormData((prev) => ({ ...prev, companyId: companies[0].id }));
              }
              setIsModalOpen(true);
            }}
            icon={<Plus size={16} />}
          >
            Add project record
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
          <div style={{ flex: '1 1 260px', minWidth: 220 }}>
            <label htmlFor="exp-search" className="field-label">
              Search project register
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                color="var(--ink-500)"
                style={{ position: 'absolute', left: 10, top: 12, pointerEvents: 'none' }}
              />
              <input
                id="exp-search"
                type="search"
                placeholder="Project name, client authority or work category..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-ledger"
                style={{ paddingLeft: 32 }}
              />
            </div>
          </div>

          <div style={{ minWidth: 220 }}>
            <label htmlFor="exp-company" className="field-label">
              Company
            </label>
            <select
              id="exp-company"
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

          {(searchQuery !== '' || selectedCompanyId !== 'ALL') && (
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                setSearchQuery('');
                setSelectedCompanyId('ALL');
              }}
              icon={<RotateCcw size={14} />}
            >
              Reset
            </Button>
          )}
        </div>
      </Card>

      {filteredProjects.length === 0 ? (
        <EmptyState
          title="No project experience records found"
          description="Add completed project citations or load the MPCB benchmark dataset."
          icon={<Briefcase size={20} />}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Project Register Table (8 cols) */}
          <div className="lg:col-span-8">
            <Card
              title={`Project register (${filteredProjects.length})`}
              subtitle="Contract values are normalized in INR; 'similar work' scope requires human review per tender"
              noPadding
            >
              <div className="ledger-table-wrap">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Project name / Client</th>
                      <th>Work category</th>
                      <th className="num">Project value (INR)</th>
                      <th>Completion date</th>
                      <th>Status</th>
                      <th>Certificates</th>
                      <th>Similar-work review</th>
                      <th className="num">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProjects.map((p) => {
                      const comp = companies.find((c) => c.id === p.companyId);
                      const isSelected = selectedProject?.id === p.id;
                      const hasCerts = Boolean(p.workOrderDocId && p.completionCertDocId);
                      return (
                        <tr
                          key={p.id}
                          className={isSelected ? 'row-selected' : ''}
                          onClick={() => setSelectedProjectId(p.id)}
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
                              {p.projectName}
                            </div>
                            <div
                              style={{
                                fontSize: 'var(--type-xs)',
                                color: 'var(--color-text-secondary)',
                                marginTop: 2,
                              }}
                            >
                              {p.clientOrganization}
                              {comp && ` • ${comp.name}`}
                            </div>
                          </td>
                          <td>
                            <Badge variant="neutral" showIcon={false}>
                              {p.workCategory}
                            </Badge>
                          </td>
                          <td className="num font-mono" style={{ fontWeight: 600, color: 'var(--pine-800)' }}>
                            {formatIndianCurrency(p.projectValue)}
                          </td>
                          <td className="tabular-nums" style={{ fontSize: 'var(--type-sm)' }}>
                            {formatDate(p.completionDate)}
                          </td>
                          <td>
                            <Badge
                              status={p.completionStatus === 'COMPLETED' ? 'PASS' : 'NEEDS_REVIEW'}
                            >
                              {p.completionStatus === 'COMPLETED' ? 'Completed' : 'Ongoing'}
                            </Badge>
                          </td>
                          <td>
                            {hasCerts ? (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  fontSize: 'var(--type-xs)',
                                  color: 'var(--status-pass-text)',
                                  fontWeight: 600,
                                }}
                              >
                                <FileCheck size={13} />
                                WO + CC linked
                              </span>
                            ) : (
                              <span
                                style={{
                                  fontSize: 'var(--type-xs)',
                                  color: 'var(--status-missing-text)',
                                  fontWeight: 500,
                                }}
                              >
                                Certificate unlinked
                              </span>
                            )}
                          </td>
                          <td>
                            <Badge status="NEEDS_REVIEW">Scope review per tender</Badge>
                          </td>
                          <td className="num">
                            <div onClick={(e) => e.stopPropagation()}>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setProjectToDelete(p)}
                                aria-label={`Delete ${p.projectName}`}
                                title="Delete project record"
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

          {/* Right: Project Detail Inspector (4 cols) */}
          <div className="lg:col-span-4">
            {selectedProject && (
              <Card
                title="Project experience inspector"
                subtitle={selectedProject.clientOrganization}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 'var(--type-body)', color: 'var(--ink-950)' }}>
                      {selectedProject.projectName}
                    </div>
                    {selectedProject.description && (
                      <p
                        style={{
                          fontSize: 'var(--type-xs)',
                          color: 'var(--color-text-secondary)',
                          marginTop: 4,
                          marginBottom: 0,
                        }}
                      >
                        {selectedProject.description}
                      </p>
                    )}
                  </div>

                  {/* Similar Work Review Notice */}
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--status-review-bg)',
                      border: '1px solid var(--status-review-border)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                    }}
                  >
                    <AlertCircle
                      size={15}
                      color="var(--status-review-text)"
                      style={{ marginTop: 2, flexShrink: 0 }}
                    />
                    <div style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-950)' }}>
                      <strong>“Similar work” qualification notice:</strong> Quantitative contract value and look-back dates are evaluated deterministically, but domain similarity to a specific tender's scope must be confirmed by a human reviewer.
                    </div>
                  </div>

                  <dl
                    style={{
                      margin: 0,
                      padding: 12,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 10,
                      fontSize: 'var(--type-xs)',
                    }}
                  >
                    <div>
                      <dt className="text-helper">Contract value (compact)</dt>
                      <dd
                        className="font-mono tabular-nums"
                        style={{ margin: '2px 0 0', fontWeight: 600, fontSize: 'var(--type-sm)', color: 'var(--pine-800)' }}
                      >
                        {formatIndianCurrency(selectedProject.projectValue)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Exact INR value</dt>
                      <dd className="font-mono tabular-nums" style={{ margin: '2px 0 0', fontWeight: 600 }}>
                        {formatIndianCurrency(selectedProject.projectValue, {
                          compact: false,
                          symbol: true,
                        })}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Start date</dt>
                      <dd className="tabular-nums" style={{ margin: '2px 0 0', fontWeight: 500 }}>
                        {formatDate(selectedProject.startDate)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Completion date</dt>
                      <dd className="tabular-nums" style={{ margin: '2px 0 0', fontWeight: 600 }}>
                        {formatDate(selectedProject.completionDate)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Work category</dt>
                      <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>
                        {selectedProject.workCategory}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-helper">Completion status</dt>
                      <dd style={{ margin: '2px 0 0', fontWeight: 600 }}>
                        {selectedProject.completionStatus}
                      </dd>
                    </div>
                  </dl>

                  <div>
                    <div className="text-label" style={{ marginBottom: 6 }}>
                      Supporting certificate references
                    </div>
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--surface-2)',
                        border: '1px solid var(--color-border-subtle)',
                        fontSize: 'var(--type-xs)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span className="text-helper">Work Order reference:</span>
                        <span className="font-mono" style={{ fontWeight: 600 }}>
                          {selectedProject.workOrderDocId || 'Not linked'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span className="text-helper">Completion Certificate:</span>
                        <span className="font-mono" style={{ fontWeight: 600 }}>
                          {selectedProject.completionCertDocId || 'Not linked'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Add Project Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add project experience record"
        description="Record a completed contract with INR value, completion date and supporting certificate references."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateProject} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label htmlFor="proj-company" className="field-label">
              Company profile *
            </label>
            <select
              id="proj-company"
              value={formData.companyId}
              onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
              className="select-ledger"
              required
            >
              <option value="">-- Select company --</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="proj-name" className="field-label">
              Project name *
            </label>
            <input
              id="proj-name"
              type="text"
              required
              placeholder="e.g. Continuous Ganga Basin Water Quality Monitoring Stations"
              value={formData.projectName}
              onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
              className="input-ledger"
            />
          </div>

          <div>
            <label htmlFor="proj-client" className="field-label">
              Client organization *
            </label>
            <input
              id="proj-client"
              type="text"
              required
              placeholder="e.g. National Mission for Clean Ganga (NMCG)"
              value={formData.clientOrganization}
              onChange={(e) => setFormData({ ...formData, clientOrganization: e.target.value })}
              className="input-ledger"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="proj-val" className="field-label">
                Project value (INR) *
              </label>
              <input
                id="proj-val"
                type="number"
                required
                placeholder="e.g. 63000000 for ₹6.30 Crore"
                value={formData.projectValue}
                onChange={(e) => setFormData({ ...formData, projectValue: e.target.value })}
                className="input-ledger tabular-nums"
              />
              {formData.projectValue && !isNaN(Number(formData.projectValue)) && (
                <span className="text-helper">
                  Formatted: {formatIndianCurrency(Number(formData.projectValue))}
                </span>
              )}
            </div>
            <div>
              <label htmlFor="proj-compdate" className="field-label">
                Completion date *
              </label>
              <input
                id="proj-compdate"
                type="date"
                required
                value={formData.completionDate}
                onChange={(e) => setFormData({ ...formData, completionDate: e.target.value })}
                className="input-ledger"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="proj-cat" className="field-label">
                Work category
              </label>
              <input
                id="proj-cat"
                type="text"
                placeholder="e.g. Water Quality Monitoring"
                value={formData.workCategory}
                onChange={(e) => setFormData({ ...formData, workCategory: e.target.value })}
                className="input-ledger"
              />
            </div>
            <div>
              <label htmlFor="proj-status" className="field-label">
                Completion status
              </label>
              <select
                id="proj-status"
                value={formData.completionStatus}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    completionStatus: e.target.value as 'COMPLETED' | 'ONGOING',
                  })
                }
                className="select-ledger"
              >
                <option value="COMPLETED">Completed</option>
                <option value="ONGOING">Ongoing</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="proj-wo" className="field-label">
                Work Order reference ID
              </label>
              <input
                id="proj-wo"
                type="text"
                placeholder="e.g. evi-nila-wo1"
                value={formData.workOrderDocId}
                onChange={(e) => setFormData({ ...formData, workOrderDocId: e.target.value })}
                className="input-ledger font-mono"
              />
            </div>
            <div>
              <label htmlFor="proj-cc" className="field-label">
                Completion Certificate reference ID
              </label>
              <input
                id="proj-cc"
                type="text"
                placeholder="e.g. evi-nila-cc1"
                value={formData.completionCertDocId}
                onChange={(e) => setFormData({ ...formData, completionCertDocId: e.target.value })}
                className="input-ledger font-mono"
              />
            </div>
          </div>

          <div>
            <label htmlFor="proj-desc" className="field-label">
              Scope description
            </label>
            <textarea
              id="proj-desc"
              rows={2}
              placeholder="Summary of deliverables, stations installed and maintenance scope..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="textarea-ledger"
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
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save project record
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Project Confirmation Modal */}
      <Modal
        isOpen={!!projectToDelete}
        onClose={() => setProjectToDelete(null)}
        title="Confirm project deletion"
        description="This removes the project citation from the company track record."
        maxWidth="md"
      >
        {projectToDelete && (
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
              <strong>{projectToDelete.projectName}</strong> —{' '}
              {formatIndianCurrency(projectToDelete.projectValue)}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="secondary" onClick={() => setProjectToDelete(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleConfirmDelete}>
                Delete project record
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
