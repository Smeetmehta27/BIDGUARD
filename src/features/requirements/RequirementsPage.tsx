import { useEffect, useState, useCallback } from 'react';
import { Search, Plus, Check, X, CheckSquare } from 'lucide-react';
import { db } from '../../db/database.ts';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import { requirementRepository, type RequirementWithVersion } from '../../repositories/requirement-repository.ts';
import { Card, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import type { RequirementCategory, RequirementRuleType, Tender } from '../../types/index.ts';

export function RequirementsPage() {
  const { success, warning, error } = useToast();
  const [requirements, setRequirements] = useState<RequirementWithVersion[]>([]);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [selectedTenderId, setSelectedTenderId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form state for adding requirement manually
  const [formData, setFormData] = useState({
    tenderId: '',
    category: 'FINANCIAL_TURNOVER' as RequirementCategory,
    title: '',
    description: '',
    isMandatory: true,
    ruleType: 'TURNOVER_THRESHOLD' as RequirementRuleType,
    thresholdAmount: '',
    requiredYears: 'FY 2021-22, FY 2022-23, FY 2023-24',
    sourcePage: '',
  });

  const loadRequirements = useCallback(async () => {
    try {
      const allTenders = await tenderRepository.getAll();
      setTenders(allTenders);

      let reqs: RequirementWithVersion[] = [];
      if (selectedTenderId === 'ALL') {
        const rawReqs = await db.requirements.toArray();
        for (const r of rawReqs) {
          const v = r.activeVersionId ? await db.requirementVersions.get(r.activeVersionId) : undefined;
          reqs.push({ ...r, activeVersion: v });
        }
      } else {
        reqs = await requirementRepository.getByTender(selectedTenderId);
      }
      setRequirements(reqs);
    } catch (err) {
      console.error(err);
      error('Failed to load requirements');
    }
  }, [selectedTenderId, error]);

  useEffect(() => {
    loadRequirements();
  }, [loadRequirements]);

  const handleCreateRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.tenderId || !formData.title.trim()) {
      error('Please select a tender and enter a title.');
      return;
    }

    try {
      const selectedTender = tenders.find((t) => t.id === formData.tenderId);
      const tenderVerId = selectedTender?.currentVersionId || 'v1';

      await requirementRepository.createCandidate({
        tenderId: formData.tenderId,
        tenderVersionId: tenderVerId,
        category: formData.category,
        title: formData.title.trim(),
        description: formData.description.trim() || formData.title.trim(),
        isMandatory: formData.isMandatory,
        ruleType: formData.ruleType,
        sourcePage: formData.sourcePage || undefined,
        criteriaConfig: {
          thresholdAmount: formData.thresholdAmount ? parseFloat(formData.thresholdAmount) : 0,
          requiredYears: formData.requiredYears.split(',').map((y) => y.trim()),
          currency: 'INR',
          operator: '>=',
        },
      });

      success('Requirement created successfully');
      setIsAddModalOpen(false);
      loadRequirements();
    } catch (err) {
      console.error(err);
      error('Failed to create requirement');
    }
  };

  const filteredRequirements = requirements.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = categoryFilter === 'ALL' || r.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Requirements Intelligence</h1>
          <p className="text-xs text-slate-500 mt-1">
            Review candidate eligibility conditions extracted from tenders, approve rules, or configure manual criteria.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            if (tenders.length > 0 && !formData.tenderId) {
              setFormData((prev) => ({ ...prev, tenderId: tenders[0].id }));
            }
            setIsAddModalOpen(true);
          }}
          icon={<Plus className="w-4 h-4" />}
        >
          Add Requirement
        </Button>
      </div>

      {/* Filters Bar */}
      <Card noPadding className="p-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search requirements..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-500 whitespace-nowrap">Tender:</span>
            <select
              value={selectedTenderId}
              onChange={(e) => setSelectedTenderId(e.target.value)}
              className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-2 bg-white"
            >
              <option value="ALL">All Tenders</option>
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tenderId} - {t.title.slice(0, 30)}...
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
              <option value="FINANCIAL_TURNOVER">Financial Turnover</option>
              <option value="FINANCIAL_NETWORTH">Positive Net Worth</option>
              <option value="TECHNICAL_EXPERIENCE">Technical Experience</option>
              <option value="MANDATORY_DOCUMENT">Mandatory Document</option>
              <option value="DECLARATION">Declaration</option>
              <option value="SOLVENCY">Solvency</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Requirements List */}
      {filteredRequirements.length === 0 ? (
        <EmptyState
          title="No requirements found"
          description="Select a different filter or add a requirement."
          icon={<CheckSquare className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-3">
          {filteredRequirements.map((req) => (
            <div
              key={req.id}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1 max-w-3xl">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-slate-900">{req.title}</span>
                  <Badge variant="purple">{req.category}</Badge>
                  <Badge
                    variant={
                      req.reviewStatus === 'APPROVED'
                        ? 'success'
                        : req.reviewStatus === 'REJECTED'
                        ? 'danger'
                        : 'warning'
                    }
                  >
                    {req.reviewStatus}
                  </Badge>
                  {req.isMandatory && (
                    <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded">
                      Mandatory
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600">{req.description}</p>
                {req.sourceSnippet && (
                  <p className="text-[11px] font-mono text-slate-500 bg-slate-50 p-2 rounded border border-slate-100">
                    "{req.sourceSnippet}"
                  </p>
                )}
                <div className="text-[10px] text-slate-400">
                  Source: {req.activeVersion?.sourcePage || `Page ${req.sourcePageNumber || 'N/A'}`} • Rule: {req.activeVersion?.ruleType}
                </div>
              </div>

              <div className="flex items-center space-x-2 shrink-0">
                {req.reviewStatus === 'CANDIDATE' ? (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await requirementRepository.approveCandidate(req.id);
                        success(`Approved: ${req.title}`);
                        loadRequirements();
                      }}
                      icon={<Check className="w-3.5 h-3.5 text-emerald-600" />}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        await requirementRepository.rejectCandidate(req.id);
                        warning(`Rejected: ${req.title}`);
                        loadRequirements();
                      }}
                      icon={<X className="w-3.5 h-3.5 text-rose-600" />}
                    >
                      Reject
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await requirementRepository.updateRequirement(req.id, {
                        reviewStatus: 'CANDIDATE',
                      });
                      loadRequirements();
                    }}
                  >
                    Reopen
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Requirement Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Manual Requirement"
        description="Configure a specific compliance condition for a tender."
      >
        <form onSubmit={handleCreateRequirement} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Target Tender *</label>
            <select
              value={formData.tenderId}
              onChange={(e) => setFormData({ ...formData, tenderId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              required
            >
              <option value="">-- Select Tender --</option>
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tenderId} - {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={formData.category}
                onChange={(e) =>
                  setFormData({ ...formData, category: e.target.value as RequirementCategory })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="FINANCIAL_TURNOVER">Financial Turnover</option>
                <option value="FINANCIAL_NETWORTH">Positive Net Worth</option>
                <option value="TECHNICAL_EXPERIENCE">Technical Experience</option>
                <option value="MANDATORY_DOCUMENT">Mandatory Document</option>
                <option value="DECLARATION">Declaration</option>
                <option value="SOLVENCY">Solvency</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Rule Type *</label>
              <select
                value={formData.ruleType}
                onChange={(e) =>
                  setFormData({ ...formData, ruleType: e.target.value as RequirementRuleType })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="TURNOVER_THRESHOLD">Turnover Threshold</option>
                <option value="NET_WORTH_POSITIVE">Net Worth Positive</option>
                <option value="EXPERIENCE_ALTERNATIVE">Experience Alternatives</option>
                <option value="DOCUMENT_PRESENCE">Document Presence</option>
                <option value="GENERAL_CONDITION">General Condition</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Requirement Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Average Annual Turnover (Min ₹3.00 Cr)"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              placeholder="Full description of the requirement..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          {formData.ruleType === 'TURNOVER_THRESHOLD' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Threshold (INR)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 30000000 for 3 Cr"
                  value={formData.thresholdAmount}
                  onChange={(e) => setFormData({ ...formData, thresholdAmount: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Required FYs (comma separated)
                </label>
                <input
                  type="text"
                  placeholder="FY 2021-22, FY 2022-23, FY 2023-24"
                  value={formData.requiredYears}
                  onChange={(e) => setFormData({ ...formData, requiredYears: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Source Page Reference</label>
            <input
              type="text"
              placeholder="e.g. RFP Page 28"
              value={formData.sourcePage}
              onChange={(e) => setFormData({ ...formData, sourcePage: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Requirement
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
