import { useEffect, useState, useCallback } from 'react';
import { Plus, Building2, Trash2, Edit2, Search } from 'lucide-react';
import { companyRepository } from '../../repositories/company-repository.ts';
import { Card, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import type { BusinessType, Company } from '../../types/index.ts';

export function CompaniesPage() {
  const { success, error } = useToast();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    legalName: '',
    businessType: 'LLP' as BusinessType,
    pan: '',
    gstin: '',
    registeredAddress: '',
    registrationNumber: '',
    contactEmail: '',
    contactPhone: '',
    description: '',
  });

  const loadCompanies = useCallback(async () => {
    try {
      const data = await companyRepository.getAll();
      setCompanies(data);
    } catch (err) {
      console.error(err);
      error('Failed to load companies');
    }
  }, [error]);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  const handleOpenCreate = () => {
    setEditingCompany(null);
    setFormData({
      name: '',
      legalName: '',
      businessType: 'LLP',
      pan: '',
      gstin: '',
      registeredAddress: '',
      registrationNumber: '',
      contactEmail: '',
      contactPhone: '',
      description: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (comp: Company) => {
    setEditingCompany(comp);
    setFormData({
      name: comp.name,
      legalName: comp.legalName,
      businessType: comp.businessType,
      pan: comp.pan || '',
      gstin: comp.gstin || '',
      registeredAddress: comp.registeredAddress || '',
      registrationNumber: comp.registrationNumber || '',
      contactEmail: comp.contactEmail || '',
      contactPhone: comp.contactPhone || '',
      description: comp.description || '',
    });
    setIsModalOpen(true);
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.legalName.trim()) {
      error('Company name and legal name are required.');
      return;
    }

    try {
      if (editingCompany) {
        await companyRepository.update(editingCompany.id, formData);
        success('Company profile updated');
      } else {
        await companyRepository.create({
          workspaceId: 'default-workspace-001',
          ...formData,
        });
        success('Company profile created');
      }
      setIsModalOpen(false);
      loadCompanies();
    } catch (err) {
      console.error(err);
      error('Failed to save company profile');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete company profile "${name}"? This will delete associated evidence.`)) {
      return;
    }
    try {
      await companyRepository.delete(id);
      success('Company deleted');
      loadCompanies();
    } catch (err) {
      console.error(err);
      error('Failed to delete company');
    }
  };

  const filteredCompanies = companies.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.legalName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.pan?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.gstin?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Company Profiles</h1>
          <p className="text-xs text-slate-500 mt-1">
            Maintain bidder business identity, statutory numbers (PAN, GSTIN), and reusable corporate evidence.
          </p>
        </div>
        <Button variant="primary" onClick={handleOpenCreate} icon={<Plus className="w-4 h-4" />}>
          Add Company Profile
        </Button>
      </div>

      <Card noPadding className="p-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by company name, PAN, or GSTIN..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </Card>

      {filteredCompanies.length === 0 ? (
        <EmptyState
          title="No Company Profiles Found"
          description="Create a company profile or load the benchmark dataset."
          icon={<Building2 className="w-6 h-6" />}
          action={
            <Button variant="primary" size="sm" onClick={handleOpenCreate}>
              Create Company
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCompanies.map((c) => (
            <div
              key={c.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between">
                  <span className="font-bold text-sm text-slate-900">{c.name}</span>
                  <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                    {c.businessType}
                  </span>
                </div>

                <div className="text-xs text-slate-500 mt-0.5">{c.legalName}</div>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-1 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span className="text-slate-400">PAN:</span>
                    <span className="font-mono font-medium text-slate-800">{c.pan || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">GSTIN:</span>
                    <span className="font-mono font-medium text-slate-800">{c.gstin || '—'}</span>
                  </div>
                  {c.contactEmail && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Email:</span>
                      <span className="text-slate-800 truncate max-w-[170px]">{c.contactEmail}</span>
                    </div>
                  )}
                  {c.registeredAddress && (
                    <p className="text-[11px] text-slate-400 pt-1 line-clamp-2">
                      {c.registeredAddress}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenEdit(c)}
                  icon={<Edit2 className="w-3 h-3" />}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(c.id, c.name)}
                  className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                  icon={<Trash2 className="w-3 h-3" />}
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Company Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCompany ? 'Edit Company Profile' : 'Create Company Profile'}
        description="Enter formal business entity and tax identification details."
      >
        <form onSubmit={handleSaveCompany} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Company Display Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Nila Demo Water Systems LLP"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Legal Registered Entity Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Nila Demo Water Systems Limited Liability Partnership"
              value={formData.legalName}
              onChange={(e) => setFormData({ ...formData, legalName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Business Type</label>
              <select
                value={formData.businessType}
                onChange={(e) =>
                  setFormData({ ...formData, businessType: e.target.value as BusinessType })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="LLP">LLP</option>
                <option value="Private Limited">Private Limited</option>
                <option value="Proprietorship">Proprietorship</option>
                <option value="Partnership">Partnership</option>
                <option value="Public Limited">Public Limited</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">PAN Number</label>
              <input
                type="text"
                placeholder="e.g. AABFN1234E"
                maxLength={10}
                value={formData.pan}
                onChange={(e) => setFormData({ ...formData, pan: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">GSTIN</label>
              <input
                type="text"
                placeholder="e.g. 27AABFN1234E1ZR"
                maxLength={15}
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Registered Address</label>
            <textarea
              rows={2}
              placeholder="Full registered office address..."
              value={formData.registeredAddress}
              onChange={(e) => setFormData({ ...formData, registeredAddress: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Contact Email</label>
              <input
                type="email"
                placeholder="bids@company.com"
                value={formData.contactEmail}
                onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Contact Phone</label>
              <input
                type="text"
                placeholder="+91 98765 43210"
                value={formData.contactPhone}
                onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              {editingCompany ? 'Save Changes' : 'Create Profile'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
