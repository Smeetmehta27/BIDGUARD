import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FileText,
  Upload,
  CheckCircle2,
  AlertTriangle,
  History,
  ShieldCheck,
  FileBarChart2,
  Layers,
  ArrowLeft,
  Check,
  X,
  FileCheck,
} from 'lucide-react';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import { documentRepository } from '../../repositories/document-repository.ts';
import { requirementRepository, type RequirementWithVersion } from '../../repositories/requirement-repository.ts';
import { evidenceRepository } from '../../repositories/evidence-repository.ts';
import { mappingRepository } from '../../repositories/mapping-repository.ts';
import { experienceRepository } from '../../repositories/experience-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { processDocumentFile } from '../../services/document-processor.ts';
import { extractCandidateRequirements } from '../../services/requirement-extractor.ts';
import { evaluateCompliance } from '../../domain/validation/compliance-engine.ts';
import { validationRepository } from '../../repositories/validation-repository.ts';
import { generateVerificationReportPdf, downloadPdfBlob } from '../../services/report-generator.ts';
import {
  analyzeCorrigendumDiff,
  applyCorrigendumAmendment,
  type CorrigendumClauseDiff,
} from '../../services/corrigendum-service.ts';
import { Card, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import { formatIndianCurrency } from '../../lib/currency.ts';
import type {
  Company,
  EvidenceDocument,
  ExtractedPage,
  ProjectExperience,
  SourceDocument,
  Tender,
  TenderVersion,
  ValidationResult,
  ValidationSummary,
} from '../../types/index.ts';

type ActiveTab = 'documents' | 'requirements' | 'mapping' | 'corrigenda' | 'verification' | 'reports';

export function TenderDetailPage() {
  const { id: tenderId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { success, error, warning } = useToast();

  const [tender, setTender] = useState<Tender | null>(null);
  const [versions, setVersions] = useState<TenderVersion[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('documents');
  const [loading, setLoading] = useState(true);

  // Documents state
  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<SourceDocument | null>(null);
  const [extractedPages, setExtractedPages] = useState<ExtractedPage[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState<{ current: number; total: number } | null>(null);

  // Requirements state
  const [requirements, setRequirements] = useState<RequirementWithVersion[]>([]);

  // Evidence Mapping state
  const [companyEvidence, setCompanyEvidence] = useState<EvidenceDocument[]>([]);
  const [evidenceMappings, setEvidenceMappings] = useState<Record<string, string[]>>({});
  const [companyProjects, setCompanyProjects] = useState<ProjectExperience[]>([]);

  // Verification state
  const [validationResults, setValidationResults] = useState<ValidationResult[]>([]);
  const [validationSummary, setValidationSummary] = useState<ValidationSummary | null>(null);
  const [isValidating, setIsValidating] = useState(false);

  // Corrigendum state
  const [corrigendumDiffs, setCorrigendumDiffs] = useState<CorrigendumClauseDiff[]>([]);
  const [isCorrigendumModalOpen, setIsCorrigendumModalOpen] = useState(false);
  const [corrigendumTitle, setCorrigendumTitle] = useState('Corrigendum 2');

  const loadTenderData = useCallback(async () => {
    if (!tenderId) return;
    try {
      setLoading(true);
      const t = await tenderRepository.getById(tenderId);
      if (!t) {
        error('Tender not found');
        navigate('/tenders');
        return;
      }
      setTender(t);

      const vList = await tenderRepository.getVersions(tenderId);
      setVersions(vList);

      if (t.companyId) {
        const c = await companyRepository.getById(t.companyId);
        setCompany(c || null);
        if (c) {
          const cDocs = await evidenceRepository.getByCompany(c.id);
          setCompanyEvidence(cDocs);
          const cProjs = await experienceRepository.getByCompany(c.id);
          setCompanyProjects(cProjs);
        }
      }

      const docs = await documentRepository.getByTender(tenderId);
      setDocuments(docs);
      if (docs.length > 0 && !selectedDoc) {
        setSelectedDoc(docs[0]);
        const pages = await documentRepository.getPages(docs[0].id);
        setExtractedPages(pages);
      }

      const reqs = await requirementRepository.getByTender(tenderId);
      setRequirements(reqs);

      // Load mappings
      const maps = await mappingRepository.getByTender(tenderId);
      const mapObj: Record<string, string[]> = {};
      for (const m of maps) {
        if (!mapObj[m.requirementId]) mapObj[m.requirementId] = [];
        mapObj[m.requirementId].push(m.evidenceDocumentId);
      }
      setEvidenceMappings(mapObj);

      // Load latest validation run
      const latestRun = await validationRepository.getLatestRun(tenderId);
      if (latestRun) {
        setValidationResults(latestRun.results);
        setValidationSummary(latestRun.run.summary);
      }
    } catch (err) {
      console.error(err);
      error('Failed to load tender details');
    } finally {
      setLoading(false);
    }
  }, [tenderId, navigate, error, selectedDoc]);

  useEffect(() => {
    loadTenderData();
  }, [loadTenderData]);

  // Handle uploading tender source document (RFP PDF)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !tender) return;
    const file = files[0];

    try {
      setIsExtracting(true);
      setExtractionProgress({ current: 0, total: 1 });

      const processingResult = await processDocumentFile(
        file,
        file.name,
        (current, total) => {
          setExtractionProgress({ current, total });
        }
      );

      const docRecord = await documentRepository.create({
        workspaceId: tender.workspaceId,
        tenderId: tender.id,
        tenderVersionId: tender.currentVersionId,
        filename: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/pdf',
        sha256Hash: processingResult.sha256Hash,
        pageCount: processingResult.pageCount,
        extractionStatus: processingResult.extractionError
          ? 'FAILED'
          : processingResult.isLikelyScanned
          ? 'SCANNED_NEEDS_OCR'
          : 'COMPLETED',
        extractionError: processingResult.extractionError,
        fileBlob: file,
      });

      if (processingResult.pages.length > 0) {
        await documentRepository.saveExtractedPages(
          processingResult.pages.map((p) => ({
            sourceDocumentId: docRecord.id,
            pageNumber: p.pageNumber,
            text: p.text,
            wordCount: p.wordCount,
            hasText: p.hasText,
          }))
        );

        // Auto-extract candidate requirements
        const savedPages = await documentRepository.getPages(docRecord.id);
        const candidates = extractCandidateRequirements(savedPages);

        if (candidates.length > 0) {
          for (const cand of candidates) {
            await requirementRepository.createCandidate({
              tenderId: tender.id,
              tenderVersionId: tender.currentVersionId || 'v1',
              category: cand.category,
              title: cand.title,
              description: cand.description,
              isMandatory: cand.isMandatory,
              sourceDocumentId: docRecord.id,
              sourcePageNumber: cand.sourcePageNumber,
              sourceSnippet: cand.sourceSnippet,
              ruleType: cand.ruleType,
              criteriaConfig: cand.criteriaConfig,
            });
          }
          success(`Extracted ${candidates.length} candidate requirements from ${file.name}`);
        } else {
          success(`Extracted ${processingResult.pageCount} pages from ${file.name}`);
        }
      }

      if (processingResult.isLikelyScanned) {
        warning('Document appears scanned or image-based. Manual OCR or text entry required.');
      }

      loadTenderData();
    } catch (err) {
      console.error(err);
      error('Document processing failed');
    } finally {
      setIsExtracting(false);
      setExtractionProgress(null);
    }
  };

  // Run Deterministic Compliance Verification
  const handleRunVerification = async () => {
    if (!tender) return;
    if (requirements.length === 0) {
      error('No requirements found for this tender.');
      return;
    }

    try {
      setIsValidating(true);

      // Build mapped evidence dictionary
      const mappedDocsByReq: Record<string, EvidenceDocument[]> = {};
      const allEvidence = await evidenceRepository.getAll();

      for (const req of requirements) {
        const docIds = evidenceMappings[req.id] || [];
        mappedDocsByReq[req.id] = allEvidence.filter((d) => docIds.includes(d.id));
      }

      const { results, summary } = evaluateCompliance({
        requirements,
        mappedEvidenceByRequirement: mappedDocsByReq,
        companyProjects,
        referenceDateIso: tender.referenceDate || tender.submissionDeadline,
      });

      // Save to database
      const savedRun = await validationRepository.saveValidationRun({
        tenderId: tender.id,
        tenderVersionId: tender.currentVersionId || 'v1',
        companyId: tender.companyId || 'unassigned',
        summary,
        results,
      });

      setValidationResults(savedRun.results);
      setValidationSummary(summary);
      success(
        `Verification executed: ${summary.passed}/${summary.total} Passed, ${summary.failed} Failed, ${summary.conflict} Conflicts`
      );
      setActiveTab('verification');
    } catch (err) {
      console.error(err);
      error('Compliance verification failed');
    } finally {
      setIsValidating(false);
    }
  };

  // Handle Corrigendum Upload and Clause Analysis
  const handleCorrigendumUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !tender) return;
    const file = files[0];

    try {
      setIsExtracting(true);
      const processingResult = await processDocumentFile(file, file.name);

      // Add Corrigendum Tender Version
      const newVersion = await tenderRepository.addVersion({
        tenderId: tender.id,
        versionType: 'CORRIGENDUM',
        title: corrigendumTitle || 'Corrigendum',
        notes: `Uploaded corrigendum file: ${file.name}`,
      });

      await documentRepository.create({
        workspaceId: tender.workspaceId,
        tenderId: tender.id,
        tenderVersionId: newVersion.id,
        filename: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/pdf',
        sha256Hash: processingResult.sha256Hash,
        pageCount: processingResult.pageCount,
        extractionStatus: 'COMPLETED',
        fileBlob: file,
      });

      // Analyze text for amendments against existing requirements
      const fullCorrigendumText = processingResult.pages.map((p) => p.text).join('\n');
      const detectedDiffs: CorrigendumClauseDiff[] = [];

      for (const req of requirements) {
        const diff = analyzeCorrigendumDiff(req, fullCorrigendumText, 2);
        if (diff) {
          detectedDiffs.push(diff);
        }
      }

      setCorrigendumDiffs(detectedDiffs);
      setIsCorrigendumModalOpen(true);
      success(`Uploaded ${corrigendumTitle}. Detected ${detectedDiffs.length} proposed clause amendments.`);
      loadTenderData();
    } catch (err) {
      console.error(err);
      error('Failed to process corrigendum');
    } finally {
      setIsExtracting(false);
    }
  };

  // Confirm Corrigendum Amendment
  const handleConfirmAmendment = async (diff: CorrigendumClauseDiff) => {
    if (!tender) return;
    try {
      await applyCorrigendumAmendment(diff, tender.currentVersionId || 'v2');
      success(`Applied amendment to ${diff.requirementTitle}. Created new requirement version.`);
      setCorrigendumDiffs((prev) => prev.filter((d) => d.requirementId !== diff.requirementId));
      loadTenderData();
    } catch (err) {
      console.error(err);
      error('Failed to apply amendment');
    }
  };

  // Download PDF Report
  const handleDownloadPdfReport = async () => {
    if (!tender || !validationSummary) {
      error('Please run compliance verification before generating report.');
      return;
    }
    try {
      const pdfBytes = await generateVerificationReportPdf({
        tender,
        company: company || undefined,
        summary: validationSummary,
        requirements,
        results: validationResults,
        generatedAt: new Date().toISOString(),
      });
      downloadPdfBlob(pdfBytes, `BIDGUARD_Verification_${tender.tenderId}.pdf`);
      success('Verification report PDF downloaded');
    } catch (err) {
      console.error(err);
      error('Failed to generate PDF report');
    }
  };

  if (loading && !tender) {
    return <div className="p-8 text-center text-xs text-slate-500">Loading tender workspace...</div>;
  }

  if (!tender) return null;

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <button
              onClick={() => navigate('/tenders')}
              className="inline-flex items-center text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1" />
              Back to Tenders
            </button>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded">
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
              {versions.length > 1 && (
                <span className="inline-flex items-center text-xs font-medium text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded">
                  <History className="w-3 h-3 mr-1" />
                  {versions.length} Versions
                </span>
              )}
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">{tender.title}</h1>
            <p className="text-xs text-slate-500">
              {tender.issuingOrganization} • Submission Deadline: {formatDate(tender.submissionDeadline)}
              {tender.estimatedValue && ` • Est. Value: ${formatIndianCurrency(tender.estimatedValue)}`}
              {company && ` • Bidder: ${company.name}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadPdfReport}
              disabled={!validationSummary}
              icon={<FileBarChart2 className="w-3.5 h-3.5 text-slate-600" />}
            >
              Download PDF Report
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleRunVerification}
              isLoading={isValidating}
              icon={<ShieldCheck className="w-3.5 h-3.5" />}
            >
              Run Compliance Verification
            </Button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center space-x-1 border-t border-slate-100 mt-6 pt-3 overflow-x-auto text-xs">
          {[
            { id: 'documents', label: 'Source Documents & Extraction', icon: FileText, count: documents.length },
            { id: 'requirements', label: 'Requirements Intelligence', icon: CheckCircle2, count: requirements.length },
            { id: 'mapping', label: 'Evidence Mapping', icon: Layers, count: Object.keys(evidenceMappings).length },
            { id: 'corrigenda', label: 'Corrigenda & Amendments', icon: History, count: versions.length - 1 },
            { id: 'verification', label: 'Verification Dashboard', icon: ShieldCheck, count: validationResults.length },
            { id: 'reports', label: 'PDF Report & Audit', icon: FileBarChart2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as ActiveTab)}
                className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg font-medium transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] ${
                      isActive ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: DOCUMENTS & EXTRACTION */}
      {activeTab === 'documents' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-4">
            <Card
              title="Upload Official Tender PDF"
              subtitle="Extract page-by-page text deterministically"
            >
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:border-slate-400 transition-colors">
                <Upload className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                <p className="text-xs font-semibold text-slate-700">
                  Select tender PDF, DOCX, or XLSX
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Processed 100% locally in browser memory
                </p>
                <label className="mt-3 inline-block">
                  <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer">
                    Browse File
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.xlsx,.xls"
                    onChange={handleFileUpload}
                    className="hidden"
                    disabled={isExtracting}
                  />
                </label>
              </div>

              {isExtracting && (
                <div className="mt-4 p-3 rounded-lg bg-indigo-50 border border-indigo-100 text-xs text-indigo-900">
                  <div className="font-semibold flex items-center space-x-2">
                    <span className="animate-spin inline-block w-3.5 h-3.5 border-2 border-indigo-600 border-t-transparent rounded-full" />
                    <span>Extracting document text...</span>
                  </div>
                  {extractionProgress && (
                    <div className="mt-1.5 text-[11px] text-indigo-700">
                      Processing Page {extractionProgress.current} of {extractionProgress.total}
                    </div>
                  )}
                </div>
              )}
            </Card>

            <Card title="Uploaded Documents" noPadding>
              {documents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No source documents uploaded yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      onClick={async () => {
                        setSelectedDoc(doc);
                        const pages = await documentRepository.getPages(doc.id);
                        setExtractedPages(pages);
                      }}
                      className={`p-3.5 flex items-center justify-between cursor-pointer transition-colors ${
                        selectedDoc?.id === doc.id ? 'bg-indigo-50/60 font-semibold' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1 mr-2">
                        <div className="text-xs text-slate-900 truncate">{doc.filename}</div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {doc.pageCount} pages • SHA-256: {doc.sha256Hash.slice(0, 12)}...
                        </div>
                      </div>
                      <Badge
                        variant={
                          doc.extractionStatus === 'COMPLETED'
                            ? 'success'
                            : doc.extractionStatus === 'SCANNED_NEEDS_OCR'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {doc.extractionStatus}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Extracted Page Text Inspector */}
          <div className="lg:col-span-2">
            <Card
              title={
                selectedDoc
                  ? `Extracted Pages: ${selectedDoc.filename}`
                  : 'Document Text Inspector'
              }
              subtitle="Page-by-page extracted provenance text"
            >
              {extractedPages.length === 0 ? (
                <EmptyState
                  title="No Extracted Pages Available"
                  description="Upload a tender PDF or select a document to view page text."
                  icon={<FileText className="w-6 h-6" />}
                />
              ) : (
                <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                  {extractedPages.map((page) => (
                    <div
                      key={page.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white transition-colors"
                    >
                      <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-200/60">
                        <span className="font-mono text-xs font-bold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded">
                          Page {page.pageNumber}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {page.wordCount} words {page.hasText ? '' : '(Image/Empty)'}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {page.text || <span className="italic text-slate-400">No extractable text on this page.</span>}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: REQUIREMENTS INTELLIGENCE */}
      {activeTab === 'requirements' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Extracted Tender Requirements</h2>
            <div className="text-xs text-slate-500">
              {requirements.filter((r) => r.reviewStatus === 'APPROVED').length} Approved /{' '}
              {requirements.length} Total
            </div>
          </div>

          {requirements.length === 0 ? (
            <EmptyState
              title="No Requirements Identified Yet"
              description="Upload the tender document to automatically extract candidate requirements."
              icon={<CheckCircle2 className="w-6 h-6" />}
              action={
                <Button variant="primary" size="sm" onClick={() => setActiveTab('documents')}>
                  Upload Tender Document
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {requirements.map((req) => (
                <div
                  key={req.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-bold text-slate-800">{req.title}</span>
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
                      <p className="text-[11px] font-mono text-slate-400 bg-slate-50 p-2 rounded border border-slate-100">
                        "{req.sourceSnippet}"
                      </p>
                    )}
                    <div className="text-[10px] text-slate-400">
                      Provenance: {req.activeVersion?.sourcePage || `Page ${req.sourcePageNumber || 'N/A'}`} • Rule Type: {req.activeVersion?.ruleType}
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 shrink-0">
                    {req.reviewStatus === 'CANDIDATE' && (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={async () => {
                            await requirementRepository.approveCandidate(req.id);
                            success(`Approved: ${req.title}`);
                            loadTenderData();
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
                            loadTenderData();
                          }}
                          icon={<X className="w-3.5 h-3.5 text-rose-600" />}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                    {req.reviewStatus === 'APPROVED' && (
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 inline-flex items-center">
                        <Check className="w-3.5 h-3.5 mr-1" />
                        Approved
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: EVIDENCE MAPPING */}
      {activeTab === 'mapping' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Evidence-to-Requirement Mapping</h2>
              <p className="text-xs text-slate-500">
                Link supporting documents from the company vault to tender requirements.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/evidence')}
              icon={<FileCheck className="w-3.5 h-3.5" />}
            >
              Open Company Vault
            </Button>
          </div>

          <div className="space-y-4">
            {requirements.map((req) => {
              const mappedDocIds = evidenceMappings[req.id] || [];
              return (
                <div
                  key={req.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-slate-900">{req.title}</span>
                        <Badge variant="purple">{req.category}</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{req.description}</p>
                    </div>
                    <span className="text-xs font-medium text-slate-500">
                      {mappedDocIds.length} document(s) mapped
                    </span>
                  </div>

                  {/* Document multi-selector */}
                  <div className="pt-2 border-t border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-700 mb-1.5">
                      Select supporting documents from company evidence vault:
                    </div>
                    {companyEvidence.length === 0 ? (
                      <p className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded border border-amber-200">
                        No company evidence documents available. Upload documents in the Evidence Vault.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {companyEvidence.map((doc) => {
                          const isMapped = mappedDocIds.includes(doc.id);
                          return (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={async () => {
                                if (isMapped) {
                                  await mappingRepository.unmapEvidence(req.id, doc.id);
                                } else {
                                  await mappingRepository.mapEvidence({
                                    requirementId: req.id,
                                    evidenceDocumentId: doc.id,
                                    tenderId: tender.id,
                                  });
                                }
                                loadTenderData();
                              }}
                              className={`p-2 rounded-lg border text-left text-xs transition-all cursor-pointer flex items-center justify-between ${
                                isMapped
                                  ? 'bg-indigo-50/80 border-indigo-300 text-indigo-900 font-semibold'
                                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              <div className="truncate mr-2">
                                <div className="truncate">{doc.filename}</div>
                                <div className="text-[10px] text-slate-400">
                                  {doc.category} {doc.financialYear ? `• ${doc.financialYear}` : ''}
                                </div>
                              </div>
                              {isMapped && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: CORRIGENDA & AMENDMENTS */}
      {activeTab === 'corrigenda' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Upload Corrigendum / Addendum</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ingest revised tender documents, compare amended criteria against baseline, and queue affected rules for revalidation.
            </p>

            <div className="mt-4 flex flex-col sm:flex-row items-center gap-3">
              <input
                type="text"
                placeholder="Version Title (e.g. Corrigendum 2)"
                value={corrigendumTitle}
                onChange={(e) => setCorrigendumTitle(e.target.value)}
                className="text-xs px-3 py-2 border border-slate-200 rounded-lg max-w-xs w-full bg-white"
              />
              <label className="inline-block">
                <span className="inline-flex items-center px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer shadow-xs">
                  <Upload className="w-3.5 h-3.5 mr-2" />
                  Upload Corrigendum PDF
                </span>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={handleCorrigendumUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Tender Version History */}
          <Card title="Tender Versions & Corrigenda Timeline" noPadding>
            <div className="divide-y divide-slate-100">
              {versions.map((ver) => (
                <div key={ver.id} className="p-4 flex items-center justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-xs text-slate-900">{ver.title}</span>
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200">
                        v{ver.versionNumber} ({ver.versionType})
                      </span>
                      {ver.id === tender.currentVersionId && (
                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                          Active Version
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {ver.notes || 'No notes provided.'} • Issuance: {formatDate(ver.issuanceDate)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 5: COMPLIANCE VERIFICATION */}
      {activeTab === 'verification' && (
        <div className="space-y-6">
          {validationSummary && (
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-xs text-slate-500">Total Checks</span>
                <div className="text-xl font-bold text-slate-900 mt-1">{validationSummary.total}</div>
              </div>
              <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-200 shadow-2xs">
                <span className="text-xs text-emerald-700 font-semibold">Passed</span>
                <div className="text-xl font-bold text-emerald-700 mt-1">{validationSummary.passed}</div>
              </div>
              <div className="bg-rose-50/50 p-4 rounded-xl border border-rose-200 shadow-2xs">
                <span className="text-xs text-rose-700 font-semibold">Failed</span>
                <div className="text-xl font-bold text-rose-700 mt-1">{validationSummary.failed}</div>
              </div>
              <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-200 shadow-2xs">
                <span className="text-xs text-amber-700 font-semibold">Missing Docs</span>
                <div className="text-xl font-bold text-amber-700 mt-1">{validationSummary.missing}</div>
              </div>
              <div className="bg-orange-50/50 p-4 rounded-xl border border-orange-200 shadow-2xs">
                <span className="text-xs text-orange-700 font-semibold">Expired Docs</span>
                <div className="text-xl font-bold text-orange-700 mt-1">{validationSummary.expired}</div>
              </div>
              <div className="bg-red-50/50 p-4 rounded-xl border border-red-200 shadow-2xs">
                <span className="text-xs text-red-700 font-semibold">Conflicts</span>
                <div className="text-xl font-bold text-red-700 mt-1">{validationSummary.conflict}</div>
              </div>
            </div>
          )}

          {validationResults.length === 0 ? (
            <EmptyState
              title="No Validation Runs Yet"
              description="Click 'Run Compliance Verification' to evaluate all requirements deterministically."
              icon={<ShieldCheck className="w-6 h-6" />}
              action={
                <Button variant="primary" size="sm" onClick={handleRunVerification}>
                  Run Verification Now
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {requirements.map((req) => {
                const res = validationResults.find((r) => r.requirementId === req.id);
                const status = res?.status || 'NOT_EVALUATED';
                return (
                  <div
                    key={req.id}
                    className={`bg-white rounded-xl border p-5 shadow-xs space-y-3 ${
                      status === 'PASS'
                        ? 'border-emerald-200'
                        : status === 'CONFLICT'
                        ? 'border-red-300 bg-red-50/10'
                        : status === 'FAIL'
                        ? 'border-rose-200'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-bold text-slate-900">{req.title}</span>
                          <Badge variant="purple">{req.category}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{req.description}</p>
                      </div>
                      <Badge status={status}>{status}</Badge>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-700 leading-relaxed font-mono whitespace-pre-wrap">
                      {res?.explanation || 'Awaiting verification run.'}
                    </div>

                    {res?.warnings && res.warnings.length > 0 && (
                      <div className="flex items-center space-x-2 text-xs text-amber-700 bg-amber-50 p-2.5 rounded border border-amber-200">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{res.warnings.join('; ')}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: REPORTS & AUDIT */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <Card
            title="Download Official Pre-Submission PDF Verification Report"
            subtitle="Generated with pdf-lib with full traceability, calculation breakdown, and mandatory audit disclaimer"
          >
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                The verification report compiles tender requirements, company identity, financial formulas (average turnover, net worth), experience alternatives, and document hashes into a standardized PDF.
              </p>
              <Button
                variant="primary"
                onClick={handleDownloadPdfReport}
                disabled={!validationSummary}
                icon={<FileBarChart2 className="w-4 h-4" />}
              >
                Download PDF Verification Report
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Corrigendum Amendment Confirmation Modal */}
      <Modal
        isOpen={isCorrigendumModalOpen}
        onClose={() => setIsCorrigendumModalOpen(false)}
        title="Corrigendum Clause Diff Review"
        description="Inspect proposed amendments detected from the uploaded corrigendum."
        maxWidth="2xl"
      >
        <div className="space-y-4 text-xs">
          {corrigendumDiffs.length === 0 ? (
            <p className="text-slate-500">No automatic clause amendments identified.</p>
          ) : (
            corrigendumDiffs.map((diff) => (
              <div key={diff.requirementId} className="border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{diff.requirementTitle}</span>
                  <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                    {diff.detectedChangeType}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-semibold text-slate-700 block mb-1">
                      Baseline Clause (v{diff.originalVersionNumber}):
                    </span>
                    <p className="text-slate-600 font-mono text-[11px]">{diff.originalText}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-200">
                    <span className="font-semibold text-emerald-800 block mb-1">
                      Amended Clause (Corrigendum 2):
                    </span>
                    <p className="text-emerald-900 font-mono text-[11px]">{diff.amendedText}</p>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 italic">
                  Rationale: {diff.rationale} ({diff.sourceCorrigendumPage})
                </p>

                <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setCorrigendumDiffs((prev) =>
                        prev.filter((d) => d.requirementId !== diff.requirementId)
                      )
                    }
                  >
                    Dismiss
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleConfirmAmendment(diff)}
                    icon={<Check className="w-3.5 h-3.5" />}
                  >
                    Confirm & Apply Amendment
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
