import { useEffect, useState, useCallback } from 'react';
import { Plus, FolderLock, Trash2, Search, Download, AlertTriangle } from 'lucide-react';
import { evidenceRepository } from '../../repositories/evidence-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { computeSHA256 } from '../../lib/crypto.ts';
import { Card, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate, isDocumentExpired } from '../../lib/date.ts';
import { formatIndianCurrency } from '../../lib/currency.ts';
import type { Company, EvidenceCategory, EvidenceDocument } from '../../types/index.ts';

export function EvidenceVaultPage() {
  const { success, error } = useToast();
  const [evidenceList, setEvidenceList] = useState<EvidenceDocument[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    companyId: '',
    category: 'CA_TURNOVER_CERTIFICATE' as EvidenceCategory,
    financialYear: 'FY 2023-24',
    financialValue: '',
    issueDate: '',
    expiryDate: '',
    description: '',
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const loadEvidence = useCallback(async () => {
    try {
      const comps = await companyRepository.getAll();
      setCompanies(comps);

      let docs: EvidenceDocument[] = [];
      if (selectedCompanyId === 'ALL') {
        docs = await evidenceRepository.getAll();
      } else {
        docs = await evidenceRepository.getByCompany(selectedCompanyId);
      }
      setEvidenceList(docs);
    } catch (err) {
      console.error(err);
      error('Failed to load evidence documents');
    }
  }, [selectedCompanyId, error]);

  useEffect(() => {
    loadEvidence();
  }, [loadEvidence]);

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.companyId || !selectedFile) {
      error('Please select a company and a file to upload.');
      return;
    }

    try {
      const sha256Hash = await computeSHA256(selectedFile);

      await evidenceRepository.create({
        workspaceId: 'default-workspace-001',
        companyId: formData.companyId,
        filename: selectedFile.name,
        category: formData.category,
        financialYear: formData.financialYear || undefined,
        financialValue: formData.financialValue ? parseFloat(formData.financialValue) : undefined,
        issueDate: formData.issueDate || undefined,
        expiryDate: formData.expiryDate || undefined,
        description: formData.description || undefined,
        sha256Hash,
        fileBlob: selectedFile,
      });

      success(`Uploaded evidence: ${selectedFile.name}`);
      setIsUploadModalOpen(false);
      setSelectedFile(null);
      loadEvidence();
    } catch (err) {
      console.error(err);
      error('Failed to upload evidence');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete evidence document "${name}"?`)) return;
    try {
      await evidenceRepository.delete(id);
      success('Evidence document deleted');
      loadEvidence();
    } catch (err) {
      console.error(err);
      error('Failed to delete evidence');
    }
  };

  const handleDownload = (doc: EvidenceDocument) => {
    if (!doc.fileBlob) {
      error('Binary file data not available for this record');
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

  const filteredEvidence = evidenceList.filter((doc) => {
    const matchesSearch =
      doc.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = categoryFilter === 'ALL' || doc.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Evidence Vault</h1>
          <p className="text-xs text-slate-500 mt-1">
            Centralized company document repository for financial statements, CA certificates, and registrations.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            if (companies.length > 0 && !formData.companyId) {
              setFormData((prev) => ({ ...prev, companyId: companies[0].id }));
            }
            setIsUploadModalOpen(true);
          }}
          icon={<Plus className="w-4 h-4" />}
        >
          Upload Evidence
        </Button>
      </div>

      {/* Filters Bar */}
      <Card noPadding className="p-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search filename or metadata..."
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

          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-500 whitespace-nowrap">Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 bg-white"
            >
              <option value="ALL">All Categories</option>
              <option value="CA_TURNOVER_CERTIFICATE">CA Turnover Certificate</option>
              <option value="AUDITED_FINANCIALS">Audited Financials</option>
              <option value="NET_WORTH_CERTIFICATE">Net Worth Certificate</option>
              <option value="PAN">PAN Card</option>
              <option value="GST_CERTIFICATE">GST Certificate</option>
              <option value="WORK_ORDER">Work Order</option>
              <option value="COMPLETION_CERTIFICATE">Completion Certificate</option>
              <option value="NON_BLACKLISTING">Non-Blacklisting Declaration</option>
              <option value="SOLVENCY_CERTIFICATE">Bank Solvency</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Evidence Table */}
      <Card noPadding>
        {filteredEvidence.length === 0 ? (
          <EmptyState
            title="No Evidence Documents Found"
            description="Upload company supporting documents or seed the benchmark dataset."
            icon={<FolderLock className="w-6 h-6" />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-100 text-slate-500 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-4">Filename & Hash</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Financial Year / Value</th>
                  <th className="py-3 px-4">Validity</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvidence.map((doc) => {
                  const comp = companies.find((c) => c.id === doc.companyId);
                  const expiryCheck = isDocumentExpired(doc.expiryDate);

                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 truncate max-w-xs">
                          {doc.filename}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5 truncate max-w-[200px]">
                          SHA-256: {doc.sha256Hash}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <Badge variant="purple">{doc.category}</Badge>
                      </td>

                      <td className="py-3.5 px-4 font-medium text-slate-800">
                        {comp ? comp.name : 'Unknown'}
                      </td>

                      <td className="py-3.5 px-4">
                        {doc.financialYear && (
                          <div className="font-semibold text-slate-800">{doc.financialYear}</div>
                        )}
                        {doc.financialValue !== undefined && (
                          <div className="text-[11px] text-indigo-700 font-mono font-medium">
                            {formatIndianCurrency(doc.financialValue)}
                          </div>
                        )}
                        {!doc.financialYear && doc.financialValue === undefined && (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {doc.expiryDate ? (
                          expiryCheck.isExpired ? (
                            <span className="inline-flex items-center text-[11px] text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                              <AlertTriangle className="w-3 h-3 mr-1" />
                              Expired
                            </span>
                          ) : (
                            <span className="text-slate-600">Valid till {formatDate(doc.expiryDate)}</span>
                          )
                        ) : (
                          <span className="text-slate-400">No expiry</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          {doc.fileBlob && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDownload(doc)}
                              title="Download document"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(doc.id, doc.filename)}
                            className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                            title="Delete document"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* Upload Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Upload Supporting Evidence"
        description="Attach certified financial certificates, audited balance sheets, or tax registrations."
      >
        <form onSubmit={handleUploadEvidence} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Company Profile *</label>
            <select
              value={formData.companyId}
              onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              required
            >
              <option value="">-- Select Company --</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.businessType})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">File Upload *</label>
            <input
              type="file"
              required
              onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
              className="w-full text-xs text-slate-600 border border-slate-200 rounded-lg p-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Document Category *</label>
              <select
                value={formData.category}
                onChange={(e) =>
                  setFormData({ ...formData, category: e.target.value as EvidenceCategory })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="CA_TURNOVER_CERTIFICATE">CA Turnover Certificate</option>
                <option value="AUDITED_FINANCIALS">Audited Financials</option>
                <option value="NET_WORTH_CERTIFICATE">Net Worth Certificate</option>
                <option value="PAN">PAN Card</option>
                <option value="GST_CERTIFICATE">GST Certificate</option>
                <option value="WORK_ORDER">Work Order</option>
                <option value="COMPLETION_CERTIFICATE">Completion Certificate</option>
                <option value="NON_BLACKLISTING">Non-Blacklisting Declaration</option>
                <option value="SOLVENCY_CERTIFICATE">Bank Solvency</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Financial Year</label>
              <input
                type="text"
                placeholder="e.g. FY 2023-24"
                value={formData.financialYear}
                onChange={(e) => setFormData({ ...formData, financialYear: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Reported Financial Value (INR)
            </label>
            <input
              type="number"
              placeholder="e.g. 38000000 for 3.8 Cr"
              value={formData.financialValue}
              onChange={(e) => setFormData({ ...formData, financialValue: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Issue Date</label>
              <input
                type="date"
                value={formData.issueDate}
                onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Expiry Date</label>
              <input
                type="date"
                value={formData.expiryDate}
                onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setIsUploadModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save to Vault
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
