import { useEffect, useState, useCallback } from 'react';
import { Plus, Briefcase, Trash2, Search } from 'lucide-react';
import { experienceRepository } from '../../repositories/experience-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { Card, EmptyState } from '../../components/ui/Card.tsx';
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
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    companyId: '',
    projectName: '',
    clientOrganization: '',
    projectValue: '',
    completionDate: '',
    workCategory: 'Water Quality Monitoring',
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
    } catch (err) {
      console.error(err);
      error('Failed to load project experience');
    }
  }, [selectedCompanyId, error]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.companyId || !formData.projectName.trim() || !formData.completionDate) {
      error('Please complete required fields.');
      return;
    }

    try {
      await experienceRepository.create({
        companyId: formData.companyId,
        projectName: formData.projectName.trim(),
        clientOrganization: formData.clientOrganization.trim(),
        projectValue: parseFloat(formData.projectValue) || 0,
        currency: 'INR',
        completionDate: formData.completionDate,
        completionStatus: 'COMPLETED',
        workCategory: formData.workCategory,
        description: formData.description || undefined,
      });

      success('Project experience record added');
      setIsModalOpen(false);
      setFormData({
        companyId: '',
        projectName: '',
        clientOrganization: '',
        projectValue: '',
        completionDate: '',
        workCategory: 'Water Quality Monitoring',
        description: '',
      });
      loadProjects();
    } catch (err) {
      console.error(err);
      error('Failed to save project experience');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete project record "${name}"?`)) return;
    try {
      await experienceRepository.delete(id);
      success('Project deleted');
      loadProjects();
    } catch (err) {
      console.error(err);
      error('Failed to delete project');
    }
  };

  const filteredProjects = projects.filter(
    (p) =>
      p.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.clientOrganization.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.workCategory.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Project Experience</h1>
          <p className="text-xs text-slate-500 mt-1">
            Structured track record of completed similar works, contract values, and completion certificates.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            if (companies.length > 0 && !formData.companyId) {
              setFormData((prev) => ({ ...prev, companyId: companies[0].id }));
            }
            setIsModalOpen(true);
          }}
          icon={<Plus className="w-4 h-4" />}
        >
          Add Project Experience
        </Button>
      </div>

      <Card noPadding className="p-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by project name, client, or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-500 whitespace-nowrap">Company:</span>
            <select
              value={selectedCompanyId}
              onChange={(e) => setSelectedCompanyId(e.target.value)}
              className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 bg-white"
            >
              <option value="ALL">All Companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      <Card noPadding>
        {filteredProjects.length === 0 ? (
          <EmptyState
            title="No Project Experiences Found"
            description="Add qualifying completed projects or seed the benchmark dataset."
            icon={<Briefcase className="w-6 h-6" />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-100 text-slate-500 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Project Name & Client</th>
                  <th className="py-3 px-4">Work Category</th>
                  <th className="py-3 px-4">Project Value</th>
                  <th className="py-3 px-4">Completion Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProjects.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{p.projectName}</div>
                      <div className="text-[11px] text-slate-500">{p.clientOrganization}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant="purple">{p.workCategory}</Badge>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                      {formatIndianCurrency(p.projectValue)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {formatDate(p.completionDate)}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant="success">{p.completionStatus}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(p.id, p.projectName)}
                        className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Project Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add Completed Project Experience"
        description="Enter contract value, client organization, and qualifying completion date."
      >
        <form onSubmit={handleCreateProject} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Company *</label>
            <select
              value={formData.companyId}
              onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              required
            >
              <option value="">-- Select Company --</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Project Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Continuous River Water Quality Monitoring Network"
              value={formData.projectName}
              onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Client Organization *</label>
            <input
              type="text"
              required
              placeholder="e.g. National Mission for Clean Ganga (NMCG)"
              value={formData.clientOrganization}
              onChange={(e) => setFormData({ ...formData, clientOrganization: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Project Value (INR) *
              </label>
              <input
                type="number"
                required
                placeholder="e.g. 63000000 for 6.3 Cr"
                value={formData.projectValue}
                onChange={(e) => setFormData({ ...formData, projectValue: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Completion Date *
              </label>
              <input
                type="date"
                required
                value={formData.completionDate}
                onChange={(e) => setFormData({ ...formData, completionDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Work Category</label>
            <input
              type="text"
              placeholder="e.g. Water Quality Monitoring, Canteen Operations, Civil Works"
              value={formData.workCategory}
              onChange={(e) => setFormData({ ...formData, workCategory: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Project Record
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
