import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, FileText, Trash2, ArrowUpRight } from 'lucide-react';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { Card, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import { formatIndianCurrency } from '../../lib/currency.ts';
import type { Company, Tender } from '../../types/index.ts';

export function TendersPage() {
  const navigate = useNavigate();
  const { success, error } = useToast();
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    tenderId: '',
    title: '',
    issuingOrganization: '',
    description: '',
    estimatedValue: '',
    submissionDeadline: '',
    companyId: '',
  });

  const loadTenders = useCallback(async () => {
    try {
      const data = await tenderRepository.getAll();
      const comps = await companyRepository.getAll();
      setTenders(data);
      setCompanies(comps);
    } catch (err) {
      console.error(err);
      error('Failed to load tenders');
    }
  }, [error]);

  useEffect(() => {
    loadTenders();
  }, [loadTenders]);

  const handleCreateTender = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.tenderId.trim() || !formData.title.trim() || !formData.issuingOrganization.trim()) {
      error('Please complete all required fields.');
      return;
    }

    try {
      const created = await tenderRepository.create({
        tenderId: formData.tenderId.trim(),
        title: formData.title.trim(),
        issuingOrganization: formData.issuingOrganization.trim(),
        description: formData.description.trim() || undefined,
        estimatedValue: formData.estimatedValue ? parseFloat(formData.estimatedValue) : undefined,
        submissionDeadline: formData.submissionDeadline || undefined,
        companyId: formData.companyId || undefined,
      });

      success('Tender created successfully');
      setIsCreateModalOpen(false);
      setFormData({
        tenderId: '',
        title: '',
        issuingOrganization: '',
        description: '',
        estimatedValue: '',
        submissionDeadline: '',
        companyId: '',
      });
      loadTenders();
      navigate(`/tenders/${created.tender.id}`);
    } catch (err) {
      console.error(err);
      error('Failed to create tender');
    }
  };

  const handleDeleteTender = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this tender and all its requirements?')) {
      return;
    }
    try {
      await tenderRepository.delete(id);
      success('Tender deleted');
      loadTenders();
    } catch (err) {
      console.error(err);
      error('Failed to delete tender');
    }
  };

  const filteredTenders = tenders.filter((t) => {
    const matchesSearch =
      t.tenderId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.issuingOrganization.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tenders</h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage tender opportunities, RFPs, corrigenda, and submission requirements.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => setIsCreateModalOpen(true)}
          icon={<Plus className="w-4 h-4" />}
        >
          Create Tender
        </Button>
      </div>

      {/* Filters Bar */}
      <Card noPadding className="p-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by tender ID, title, or authority..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-500 whitespace-nowrap">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-2 bg-white focus:outline-hidden focus:ring-2 focus:ring-slate-900"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="IN_REVIEW">In Review</option>
              <option value="VERIFIED">Verified</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Tenders List */}
      {filteredTenders.length === 0 ? (
        <EmptyState
          title="No tenders found"
          description={
            searchQuery
              ? 'No tenders matched your search filters.'
              : 'Create a new tender or load the primary MPCB RT-WQMS benchmark.'
          }
          icon={<FileText className="w-6 h-6" />}
          action={
            <Button variant="primary" size="sm" onClick={() => setIsCreateModalOpen(true)}>
              Create Tender
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTenders.map((tender) => {
            const company = companies.find((c) => c.id === tender.companyId);
            return (
              <div
                key={tender.id}
                onClick={() => navigate(`/tenders/${tender.id}`)}
                className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs hover:border-slate-400 transition-all cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                      {tender.tenderId}
                    </span>
                    <Badge
                      status={
                        tender.status === 'VERIFIED'
                          ? 'PASS'
                          : tender.status === 'IN_REVIEW'
                          ? 'NEEDS_REVIEW'
                          : 'NOT_EVALUATED'
                      }
                    >
                      {tender.status}
                    </Badge>
                  </div>

                  <h3 className="font-bold text-sm text-slate-900 mt-3 line-clamp-2 group-hover:text-indigo-600 transition-colors">
                    {tender.title}
                  </h3>

                  <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                    {tender.issuingOrganization}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Deadline:</span>
                      <span className="font-medium text-slate-800">
                        {formatDate(tender.submissionDeadline)}
                      </span>
                    </div>
                    {tender.estimatedValue && (
                      <div className="flex justify-between">
                        <span className="text-slate-400">Est. Value:</span>
                        <span className="font-medium text-slate-800">
                          {formatIndianCurrency(tender.estimatedValue)}
                        </span>
                      </div>
                    )}
                    {company && (
                      <div className="flex justify-between">
                        <span className="text-slate-400">Bidder:</span>
                        <span className="font-medium text-slate-800 truncate max-w-[150px]">
                          {company.name}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <button
                    onClick={(e) => handleDeleteTender(tender.id, e)}
                    className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors cursor-pointer"
                    title="Delete Tender"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-semibold text-indigo-600 flex items-center group-hover:underline">
                    View Details
                    <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Tender Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create New Tender"
        description="Enter tender identity and issuing authority details."
      >
        <form onSubmit={handleCreateTender} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Tender Reference Number / Tender ID *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. 2025_MPCB_1176492_1 or IITK/EO/40/2025-26"
              value={formData.tenderId}
              onChange={(e) => setFormData({ ...formData, tenderId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Tender Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Supply and Maintenance of Real-Time Water Quality Monitoring Stations"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Issuing Organization *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Maharashtra Pollution Control Board (MPCB)"
              value={formData.issuingOrganization}
              onChange={(e) => setFormData({ ...formData, issuingOrganization: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Estimated Value (INR)
              </label>
              <input
                type="number"
                placeholder="e.g. 150000000 for 15 Cr"
                value={formData.estimatedValue}
                onChange={(e) => setFormData({ ...formData, estimatedValue: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Submission Deadline
              </label>
              <input
                type="date"
                value={formData.submissionDeadline}
                onChange={(e) => setFormData({ ...formData, submissionDeadline: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Associated Bidder Company</label>
            <select
              value={formData.companyId}
              onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-slate-900 bg-white"
            >
              <option value="">-- Select Company Profile --</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.businessType})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description / Notes</label>
            <textarea
              rows={3}
              placeholder="Key scope, objectives, or procurement category notes..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Tender
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
