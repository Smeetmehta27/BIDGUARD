import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  FileText,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  FileBarChart2,
  Layers,
  ArrowLeft,
  Check,
  X,
  GitCompare,
  Download,
  Database,
} from 'lucide-react';
import { db } from '../../db/database.ts';
import { tenderRepository } from '../../repositories/tender-repository.ts';
import { documentRepository } from '../../repositories/document-repository.ts';
import {
  requirementRepository,
  type RequirementWithVersion,
} from '../../repositories/requirement-repository.ts';
import { evidenceRepository } from '../../repositories/evidence-repository.ts';
import { mappingRepository } from '../../repositories/mapping-repository.ts';
import { experienceRepository } from '../../repositories/experience-repository.ts';
import { companyRepository } from '../../repositories/company-repository.ts';
import { mapScenarioAEvidence, mapScenarioBEvidence } from '../../db/seed-scenarios.ts';
import { processDocumentFile } from '../../services/document-processor.ts';
import { extractCandidateRequirements } from '../../services/requirement-extractor.ts';
import {
  evaluateCompliance,
  formatVerificationSummaryNotification,
} from '../../domain/validation/compliance-engine.ts';
import { validationRepository } from '../../repositories/validation-repository.ts';
import {
  generateVerificationReportPdf,
  downloadPdfBlob,
} from '../../services/report-generator.ts';
import {
  analyzeCorrigendumDiff,
  applyCorrigendumAmendment,
  type CorrigendumClauseDiff,
} from '../../services/corrigendum-service.ts';
import { Card, KpiStrip, EmptyState } from '../../components/ui/Card.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Modal } from '../../components/ui/Modal.tsx';
import { useToast } from '../../components/ui/Toast.tsx';
import { formatDate } from '../../lib/date.ts';
import { formatIndianCurrency } from '../../lib/currency.ts';
import type {
  AuditEvent,
  Company,
  ComplianceStatus,
  EvidenceDocument,
  ExperienceCriteriaConfig,
  ExtractedPage,
  FinancialCriteriaConfig,
  ProjectExperience,
  SourceDocument,
  Tender,
  TenderVersion,
  ValidationResult,
  ValidationSummary,
} from '../../types/index.ts';

type ActiveTab =
  | 'documents'
  | 'requirements'
  | 'mapping'
  | 'verification'
  | 'corrigenda'
  | 'reports';

const STATUS_PRIORITY: Record<ComplianceStatus, number> = {
  CONFLICT: 1,
  FAIL: 2,
  MISSING: 3,
  EXPIRED: 4,
  NEEDS_REVIEW: 5,
  NOT_EVALUATED: 6,
  PASS: 7,
};

export function TenderDetailPage() {
  const { id: tenderId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { success, error, warning } = useToast();

  const [tender, setTender] = useState<Tender | null>(null);
  const [versions, setVersions] = useState<TenderVersion[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('documents');
  const [loading, setLoading] = useState(true);

  const [documents, setDocuments] = useState<SourceDocument[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<SourceDocument | null>(null);
  const [extractedPages, setExtractedPages] = useState<ExtractedPage[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);

  const [requirements, setRequirements] = useState<RequirementWithVersion[]>([]);
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);

  const [companyEvidence, setCompanyEvidence] = useState<EvidenceDocument[]>([]);
  const [evidenceMappings, setEvidenceMappings] = useState<Record<string, string[]>>({});
  const [companyProjects, setCompanyProjects] = useState<ProjectExperience[]>([]);

  const [validationResults, setValidationResults] = useState<ValidationResult[]>([]);
  const [validationSummary, setValidationSummary] = useState<ValidationSummary | null>(null);
  const [selectedVerResultId, setSelectedVerResultId] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);

  const [corrigendumDiffs, setCorrigendumDiffs] = useState<CorrigendumClauseDiff[]>([]);
  const [confirmingDiff, setConfirmingDiff] = useState<CorrigendumClauseDiff | null>(null);
  const [corrigendumTitle, setCorrigendumTitle] = useState('Corrigendum 2');

  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);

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

      const [vList, allComps, docs, reqs, maps, latestRun, allAudit] = await Promise.all([
        tenderRepository.getVersions(tenderId),
        companyRepository.getAll(),
        documentRepository.getByTender(tenderId),
        requirementRepository.getByTender(tenderId),
        mappingRepository.getByTender(tenderId),
        validationRepository.getLatestRun(tenderId),
        db.auditEvents.reverse().sortBy('timestamp'),
      ]);

      setVersions(vList);
      setCompanies(allComps);

      const activeCompId = t.companyId || allComps[0]?.id;
      if (activeCompId) {
        const c = allComps.find((item) => item.id === activeCompId) || null;
        setCompany(c);
        if (c) {
          const [cDocs, cProjs] = await Promise.all([
            evidenceRepository.getByCompany(c.id),
            experienceRepository.getByCompany(c.id),
          ]);
          setCompanyEvidence(cDocs);
          setCompanyProjects(cProjs);
        }
      }

      setDocuments(docs);
      if (docs.length > 0) {
        const targetDoc =
          selectedDoc && docs.some((d) => d.id === selectedDoc.id) ? selectedDoc : docs[0];
        setSelectedDoc(targetDoc);
        const pages = await documentRepository.getPages(targetDoc.id);
        setExtractedPages(pages);
      }

      setRequirements(reqs);
      if (reqs.length > 0 && (!selectedReqId || !reqs.some((r) => r.id === selectedReqId))) {
        setSelectedReqId(reqs[0].id);
      }

      const mapObj: Record<string, string[]> = {};
      for (const m of maps) {
        if (!mapObj[m.requirementId]) mapObj[m.requirementId] = [];
        mapObj[m.requirementId].push(m.evidenceDocumentId);
      }
      setEvidenceMappings(mapObj);

      if (latestRun) {
        setValidationResults(latestRun.results);
        setValidationSummary(latestRun.run.summary);
        if (
          latestRun.results.length > 0 &&
          (!selectedVerResultId || !latestRun.results.some((r) => r.id === selectedVerResultId))
        ) {
          const sorted = [...latestRun.results].sort(
            (a, b) => (STATUS_PRIORITY[a.status] || 9) - (STATUS_PRIORITY[b.status] || 9)
          );
          setSelectedVerResultId(sorted[0].id);
        }
      }

      const expReq = reqs.find((r) => r.category === 'TECHNICAL_EXPERIENCE');
      if (expReq) {
        const sampleCorrigendumText =
          'Corrigendum 2 Table PQ4: Revised Pre-Qualification Criteria: Bidder must have completed similar works during the last 10 years: 1 project of value not less than INR 6 crore OR 2 projects each of value not less than INR 4 crore OR 3 projects each of value not less than INR 3 crore.';
        const diff = analyzeCorrigendumDiff(expReq, sampleCorrigendumText, 3);
        if (diff) {
          setCorrigendumDiffs([diff]);
        }
      }

      setAuditEvents(allAudit.slice(0, 12));
    } catch (err) {
      console.error(err);
      error('Failed to load tender workbench');
    } finally {
      setLoading(false);
    }
  }, [tenderId, navigate, error, selectedDoc, selectedReqId, selectedVerResultId]);

  useEffect(() => {
    loadTenderData();
  }, [loadTenderData]);

  const handleLoadBenchmarkPages = async () => {
    if (!tender) return;
    try {
      const rfpDoc = await documentRepository.create({
        workspaceId: tender.workspaceId,
        tenderId: tender.id,
        tenderVersionId: 'ver-mpcb-original',
        filename: 'MPCB_RTWQMS_RFP_2025_1176492_1.pdf',
        fileSize: 2_485_120,
        mimeType: 'application/pdf',
        sha256Hash: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
        pageCount: 3,
        extractionStatus: 'COMPLETED',
      });

      await documentRepository.saveExtractedPages([
        {
          sourceDocumentId: rfpDoc.id,
          pageNumber: 28,
          text: `SECTION III — PRE-QUALIFICATION & ELIGIBILITY CRITERIA (RFP Printed Page 28)\n\nClause PQ1 (Statutory Registrations): The bidder must be a registered legal entity in India and must submit a valid PAN card copy issued by the Income Tax Department and a valid GST Registration Certificate.\n\nClause PQ2 (Financial Turnover): The bidder must have an average annual financial turnover of not less than INR 3.00 crore during the last three audited financial years (FY 2021-22, FY 2022-23 and FY 2023-24), certified by a statutory auditor / Chartered Accountant with UDIN.`,
          wordCount: 82,
          hasText: true,
        },
        {
          sourceDocumentId: rfpDoc.id,
          pageNumber: 29,
          text: `SECTION III — PRE-QUALIFICATION CRITERIA CONTINUED (RFP Printed Page 29)\n\nClause PQ3 (Net Worth): The bidder must have positive net worth for each of the last three audited financial years: FY 2021-22, FY 2022-23 and FY 2023-24.\n\nClause PQ4 (Technical Experience — Similar Works): The bidder must have satisfactorily completed similar works (Real-Time Water Quality Monitoring / Environmental Telemetry) during the last 7 years prior to the bid submission deadline:\n  - Alternative 1: One (1) completed project costing not less than INR 8.00 crore; OR\n  - Alternative 2: Two (2) completed projects each costing not less than INR 5.00 crore; OR\n  - Alternative 3: Three (3) completed projects each costing not less than INR 4.00 crore.`,
          wordCount: 114,
          hasText: true,
        },
        {
          sourceDocumentId: rfpDoc.id,
          pageNumber: 103,
          text: `ANNEXURE 10 — FORMAT FOR NON-BLACKLISTING / DEBARMENT DECLARATION (RFP Printed Page 103)\n\nThe bidder shall submit a self-declaration on non-judicial stamp paper of INR 100 certifying that the bidding entity is not currently blacklisted or debarred by any Central / State Government Department, Pollution Control Board or Public Sector Undertaking in India as on the date of bid submission.`,
          wordCount: 58,
          hasText: true,
        },
      ]);

      const corrDoc = await documentRepository.create({
        workspaceId: tender.workspaceId,
        tenderId: tender.id,
        tenderVersionId: 'ver-mpcb-corrigendum2',
        filename: 'MPCB_RTWQMS_Corrigendum_2.pdf',
        fileSize: 412_800,
        mimeType: 'application/pdf',
        sha256Hash: '3c91a44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b901',
        pageCount: 1,
        extractionStatus: 'COMPLETED',
      });

      await documentRepository.saveExtractedPages([
        {
          sourceDocumentId: corrDoc.id,
          pageNumber: 3,
          text: `MAHARASHTRA POLLUTION CONTROL BOARD — CORRIGENDUM II (Tender ID: 2025_MPCB_1176492_1)\nTable PQ4 — Amendment to Technical Experience Clause:\n\nExisting Clause (RFP Page 29): Completed similar works during last 7 years: 1 project >= INR 8 crore OR 2 projects each >= INR 5 crore OR 3 projects each >= INR 4 crore.\n\nAmended Clause (Read As): Completed similar works during the last 10 years prior to the bid submission date: 1 project >= INR 6.00 crore OR 2 projects each >= INR 4.00 crore OR 3 projects each >= INR 3.00 crore.`,
          wordCount: 84,
          hasText: true,
        },
      ]);

      success('Loaded official MPCB RFP & Corrigendum 2 extracted source pages');
      setSelectedDoc(rfpDoc);
      loadTenderData();
    } catch (err) {
      console.error(err);
      error('Failed to seed source document pages');
    }
  };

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
        warning('Scanned or image-based PDF detected. Manual review or OCR is required.');
      }

      setSelectedDoc(docRecord);
      loadTenderData();
    } catch (err) {
      console.error(err);
      error('Document processing failed');
    } finally {
      setIsExtracting(false);
      setExtractionProgress(null);
    }
  };

  const handleSwitchCompany = async (newCompanyId: string) => {
    if (!tender) return;
    try {
      await tenderRepository.update(tender.id, { companyId: newCompanyId });
      if (newCompanyId.includes('nila') || newCompanyId.includes('kaveri')) {
        const existingMaps = await mappingRepository.getByTender(tender.id);
        for (const m of existingMaps) {
          await mappingRepository.unmapEvidence(m.requirementId, m.evidenceDocumentId);
        }
        if (newCompanyId.includes('kaveri')) {
          await mapScenarioBEvidence(tender.id, newCompanyId);
        } else {
          await mapScenarioAEvidence(tender.id, newCompanyId);
        }
      }
      const compName = companies.find((c) => c.id === newCompanyId)?.name || newCompanyId;
      success(`Switched active bidding company to ${compName}`);
      await loadTenderData();
    } catch (err) {
      console.error(err);
      error('Failed to switch company');
    }
  };

  const handleRunVerification = async () => {
    if (!tender) return;
    if (requirements.length === 0) {
      error('No requirements found for this tender.');
      return;
    }

    try {
      setIsValidating(true);

      const mappedDocsByReq: Record<string, EvidenceDocument[]> = {};
      const allEvidence = await evidenceRepository.getAll();
      const activeCompId = company?.id || tender.companyId;

      for (const req of requirements) {
        const docIds = evidenceMappings[req.id] || [];
        mappedDocsByReq[req.id] = allEvidence.filter(
          (d) => docIds.includes(d.id) && (!activeCompId || d.companyId === activeCompId)
        );
      }

      const { results, summary } = evaluateCompliance({
        requirements,
        mappedEvidenceByRequirement: mappedDocsByReq,
        companyProjects,
        referenceDateIso: tender.referenceDate || tender.submissionDeadline,
      });

      const savedRun = await validationRepository.saveValidationRun({
        tenderId: tender.id,
        tenderVersionId: tender.currentVersionId || 'v1',
        companyId: activeCompId || 'unassigned',
        summary,
        results,
      });

      setValidationResults(savedRun.results);
      setValidationSummary(summary);
      const sorted = [...savedRun.results].sort(
        (a, b) => (STATUS_PRIORITY[a.status] || 9) - (STATUS_PRIORITY[b.status] || 9)
      );
      if (sorted.length > 0) setSelectedVerResultId(sorted[0].id);

      const notif = formatVerificationSummaryNotification(summary);
      if (notif.isCleanPass) {
        success(notif.title, notif.message);
      } else {
        warning(notif.title, notif.message);
      }
      setActiveTab('verification');
    } catch (err) {
      console.error(err);
      error('Compliance verification failed');
    } finally {
      setIsValidating(false);
    }
  };

  const handleCorrigendumUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !tender) return;
    const file = files[0];

    try {
      setIsExtracting(true);
      const processingResult = await processDocumentFile(file, file.name);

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

      const fullCorrigendumText = processingResult.pages.map((p) => p.text).join('\n');
      const detectedDiffs: CorrigendumClauseDiff[] = [];

      for (const req of requirements) {
        const diff = analyzeCorrigendumDiff(req, fullCorrigendumText, 3);
        if (diff) {
          detectedDiffs.push(diff);
        }
      }

      if (detectedDiffs.length > 0) {
        setCorrigendumDiffs(detectedDiffs);
      }
      success(
        `Uploaded ${corrigendumTitle}. ${detectedDiffs.length} clause amendment(s) ready for confirmation.`
      );
      loadTenderData();
    } catch (err) {
      console.error(err);
      error('Failed to process corrigendum');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleConfirmAmendment = async (diff: CorrigendumClauseDiff) => {
    if (!tender) return;
    try {
      const targetVerId =
        versions.find((v) => v.versionType === 'CORRIGENDUM')?.id ||
        tender.currentVersionId ||
        'ver-mpcb-corrigendum2';
      await tenderRepository.update(tender.id, { currentVersionId: targetVerId });
      await applyCorrigendumAmendment(diff, targetVerId);
      setConfirmingDiff(null);
      success(
        `Amendment confirmed for "${diff.amendedTitle || diff.requirementTitle}" (10-year look-back, ₹6/4/3 Cr). Created Requirement Version v2; re-run verification to evaluate updated thresholds.`
      );
      await loadTenderData();
    } catch (err) {
      console.error(err);
      error('Failed to apply corrigendum amendment');
    }
  };

  const handleActivateTenderVersion = async (version: TenderVersion) => {
    if (!tender) return;
    try {
      await tenderRepository.update(tender.id, { currentVersionId: version.id });
      const expReq = requirements.find((r) => r.category === 'TECHNICAL_EXPERIENCE');
      if (expReq) {
        if (version.versionNumber === 1) {
          await db.requirements.update(expReq.id, {
            title: 'Technical Experience: Similar Works (Original: 7 Years)',
            description: 'Completed similar works during last 7 years: 1 project >= INR 8 crore OR 2 projects each >= INR 5 crore OR 3 projects each >= INR 4 crore.',
            activeVersionId: 'reqver-mpcb-experience-v1',
          });
          success('Activated Original RFP (v1) baseline criteria (7-year look-back, 8/5/4 Cr)');
        } else {
          const allReqVers = await db.requirementVersions
            .where('requirementId')
            .equals(expReq.id)
            .toArray();
          const v2 = allReqVers.find((rv) => rv.versionNumber >= 2);
          if (v2) {
            await db.requirements.update(expReq.id, {
              title: 'Technical Experience: Similar Works (Amended: 10 Years)',
              description: 'Revised clause (Corrigendum 2 PQ4): Completed similar works during last 10 years: 1 project >= INR 6 crore OR 2 projects each >= INR 4 crore OR 3 projects each >= INR 3 crore.',
              activeVersionId: v2.id,
            });
            success('Activated Corrigendum 2 (v2) amended criteria (10-year look-back, 6/4/3 Cr)');
          } else if (corrigendumDiffs.length > 0) {
            setConfirmingDiff(corrigendumDiffs[0]);
            return;
          }
        }
      }
      await loadTenderData();
    } catch (err) {
      console.error(err);
      error('Failed to switch tender version');
    }
  };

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
        evidenceDocuments: companyEvidence,
        projects: companyProjects,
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
    return (
      <div style={{ padding: 32, fontSize: 'var(--type-sm)', color: 'var(--color-text-secondary)' }}>
        Loading tender workbench...
      </div>
    );
  }

  if (!tender) return null;

  const activeVersionObj =
    versions.find((v) => v.id === tender.currentVersionId) || versions[0] || null;
  const selectedReq =
    requirements.find((r) => r.id === selectedReqId) || requirements[0] || null;
  const sortedVerResults = [...validationResults].sort(
    (a, b) => (STATUS_PRIORITY[a.status] || 9) - (STATUS_PRIORITY[b.status] || 9)
  );
  const selectedVerResult =
    sortedVerResults.find((r) => r.id === selectedVerResultId) || sortedVerResults[0] || null;

  const hasStaleResults =
    validationResults.length > 0 &&
    requirements.some((req) => {
      const res = validationResults.find((r) => r.requirementId === req.id);
      return res && req.activeVersionId && res.requirementVersionId !== req.activeVersionId;
    });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      {/* Top Identity Block (DESIGN.md Section 6.3) */}
      <section className="ledger-panel" style={{ padding: '20px 24px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div style={{ flex: '1 1 480px', minWidth: 260 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => navigate('/tenders')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 'var(--type-xs)',
                  fontWeight: 600,
                  color: 'var(--ink-650)',
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                <ArrowLeft size={14} />
                <span>Tenders</span>
              </button>
              <span style={{ color: 'var(--border-strong)' }}>/</span>
              <span
                className="font-mono"
                style={{
                  fontSize: 'var(--type-xs)',
                  fontWeight: 600,
                  color: 'var(--pine-800)',
                  backgroundColor: 'var(--pine-100)',
                  border: '1px solid var(--border-strong)',
                  padding: '2px 7px',
                  borderRadius: 'var(--radius-xs)',
                }}
              >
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
                {tender.status === 'IN_REVIEW'
                  ? 'In review'
                  : tender.status === 'VERIFIED'
                  ? 'Verified'
                  : tender.status}
              </Badge>
              {activeVersionObj && (
                <Badge variant="info" showIcon={false}>
                  Active: v{activeVersionObj.versionNumber} ({activeVersionObj.versionType.replace(/_/g, ' ')})
                </Badge>
              )}
              {hasStaleResults && (
                <Badge variant="stale">Stale verification — re-run required</Badge>
              )}
            </div>

            <h1 className="page-title" style={{ fontSize: 'var(--type-h2)' }}>
              {tender.title}
            </h1>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <Button
              variant="secondary"
              size="md"
              onClick={handleDownloadPdfReport}
              disabled={!validationSummary}
              icon={<Download size={15} />}
            >
              Export PDF report
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={handleRunVerification}
              isLoading={isValidating}
              icon={<ShieldCheck size={16} />}
            >
              Run compliance verification
            </Button>
          </div>
        </div>

        {/* Compact Quick-Facts Definition Row */}
        <dl
          style={{
            margin: '16px 0 0',
            paddingTop: 14,
            borderTop: '1px solid var(--color-border-subtle)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
            gap: 14,
            fontSize: 'var(--type-xs)',
          }}
        >
          <div>
            <dt className="text-helper">Issuing organization</dt>
            <dd style={{ margin: '2px 0 0', fontWeight: 600, color: 'var(--ink-950)' }}>
              {tender.issuingOrganization}
            </dd>
          </div>
          <div>
            <dt className="text-helper">Submission deadline & reference cutoff</dt>
            <dd className="tabular-nums" style={{ margin: '2px 0 0', fontWeight: 600, color: 'var(--ink-950)' }}>
              {formatDate(tender.submissionDeadline)} (Ref: {formatDate(tender.referenceDate || tender.submissionDeadline)})
            </dd>
          </div>
          <div>
            <dt className="text-helper">Estimated contract value</dt>
            <dd className="font-mono tabular-nums" style={{ margin: '2px 0 0', fontWeight: 600, color: 'var(--pine-800)' }}>
              {tender.estimatedValue ? formatIndianCurrency(tender.estimatedValue) : 'Not specified'}
            </dd>
          </div>
          <div>
            <dt className="text-helper">Associated bidding company</dt>
            <dd style={{ margin: '2px 0 0' }}>
              <select
                aria-label="Associated bidding company"
                value={company?.id || tender.companyId || ''}
                onChange={(e) => handleSwitchCompany(e.target.value)}
                style={{
                  fontSize: 'var(--type-xs)',
                  fontWeight: 600,
                  color: 'var(--ink-950)',
                  backgroundColor: 'var(--surface-2)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-xs)',
                  padding: '3px 8px',
                  width: '100%',
                }}
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </dd>
          </div>
        </dl>

        {/* Contextual Workbench Tabs — All 6 destinations visible at 1440px with wrapping & keyboard arrow navigation */}
        <div
          role="tablist"
          aria-label="Tender workbench sections"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 6,
            marginTop: 18,
            paddingTop: 12,
            borderTop: '1px solid var(--color-border-subtle)',
          }}
        >
          {[
            { id: 'documents', label: 'Documents & extraction', icon: FileText, count: documents.length },
            { id: 'requirements', label: 'Requirements', icon: CheckCircle2, count: requirements.length },
            { id: 'mapping', label: 'Evidence mapping', icon: Layers, count: Object.keys(evidenceMappings).length },
            { id: 'verification', label: 'Verification', icon: ShieldCheck, count: validationResults.length },
            { id: 'corrigenda', label: 'Corrigenda & amendments', icon: GitCompare, count: Math.max(0, versions.length - 1) },
            { id: 'reports', label: 'Reports & history', icon: FileBarChart2 },
          ].map((tab, idx, arr) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tender-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveTab(tab.id as ActiveTab)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
                    e.preventDefault();
                    let nextIdx = idx;
                    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % arr.length;
                    if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + arr.length) % arr.length;
                    if (e.key === 'Home') nextIdx = 0;
                    if (e.key === 'End') nextIdx = arr.length - 1;
                    const nextTab = arr[nextIdx];
                    setActiveTab(nextTab.id as ActiveTab);
                    document.getElementById(`tender-tab-${nextTab.id}`)?.focus();
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 9px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: 'var(--type-xs)',
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? 'var(--pine-800)' : 'var(--ink-650)',
                  backgroundColor: isActive ? 'var(--pine-100)' : 'transparent',
                  border: isActive
                    ? '1px solid var(--border-strong)'
                    : '1px solid transparent',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'background-color 120ms ease, color 120ms ease',
                }}
              >
                <Icon size={14} strokeWidth={1.75} />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className="tabular-nums"
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '1px 5px',
                      borderRadius: 'var(--radius-xs)',
                      backgroundColor: isActive ? 'var(--pine-700)' : 'var(--surface-2)',
                      color: isActive ? 'var(--white)' : 'var(--ink-800)',
                    }}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: DOCUMENTS & EXTRACTION WORKBENCH */}
      {activeTab === 'documents' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Card
              title="Ingest tender document"
              subtitle="Accepted formats: PDF, DOCX, XLSX (local browser extraction)"
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  style={{
                    padding: 16,
                    borderRadius: 'var(--radius-sm)',
                    border: '1px dashed var(--border-strong)',
                    backgroundColor: 'var(--surface-2)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--type-sm)', fontWeight: 600, color: 'var(--ink-950)' }}>
                    <Upload size={16} color="var(--pine-700)" />
                    <span>Select official RFP or addendum file</span>
                  </div>
                  <p className="text-helper" style={{ margin: 0 }}>
                    Extracts page-by-page text, computes SHA-256 fingerprint and identifies candidate requirements.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                    <label style={{ display: 'inline-block' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '6px 12px',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--pine-700)',
                          color: 'var(--white)',
                          fontSize: 'var(--type-sm)',
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        <Upload size={14} />
                        <span>Browse file (.pdf, .docx, .xlsx)</span>
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.docx,.xlsx,.xls"
                        onChange={handleFileUpload}
                        className="hidden"
                        disabled={isExtracting}
                      />
                    </label>
                    {documents.length === 0 && tender.id.includes('mpcb') && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleLoadBenchmarkPages}
                        icon={<Database size={14} />}
                      >
                        Load benchmark RFP pages
                      </Button>
                    )}
                  </div>
                </div>

                {isExtracting && (
                  <div
                    role="status"
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--status-review-bg)',
                      border: '1px solid var(--status-review-border)',
                      fontSize: 'var(--type-xs)',
                      color: 'var(--status-review-text)',
                    }}
                  >
                    <div style={{ fontWeight: 600 }}>Extracting document text...</div>
                    {extractionProgress && (
                      <div className="tabular-nums" style={{ marginTop: 4 }}>
                        Processing page {extractionProgress.current} of {extractionProgress.total}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </Card>

            <Card
              title={`Source documents (${documents.length})`}
              subtitle="Select a document to inspect extracted pages"
              noPadding
            >
              {documents.length === 0 ? (
                <div style={{ padding: 20, fontSize: 'var(--type-xs)', color: 'var(--color-text-secondary)' }}>
                  No source documents attached yet. Upload a PDF/DOCX or load the benchmark RFP pages above.
                </div>
              ) : (
                <div>
                  {documents.map((doc, idx) => {
                    const isSelected = selectedDoc?.id === doc.id;
                    return (
                      <div
                        key={doc.id}
                        onClick={async () => {
                          setSelectedDoc(doc);
                          const pages = await documentRepository.getPages(doc.id);
                          setExtractedPages(pages);
                        }}
                        style={{
                          padding: '12px 16px',
                          borderBottom:
                            idx < documents.length - 1
                              ? '1px solid var(--color-border-subtle)'
                              : 'none',
                          borderLeft: isSelected
                            ? '3px solid var(--pine-700)'
                            : '3px solid transparent',
                          backgroundColor: isSelected ? 'var(--pine-100)' : 'transparent',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 10,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 'var(--type-sm)',
                              fontWeight: 600,
                              color: 'var(--ink-950)',
                              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            }}
                          >
                            {doc.filename}
                          </div>
                          <div
                            className="font-mono tabular-nums"
                            style={{ fontSize: 11, color: 'var(--ink-650)', marginTop: 2 }}
                          >
                            {doc.pageCount} page(s) • {(doc.fileSize / 1024).toFixed(0)} KB • SHA-256: {doc.sha256Hash.slice(0, 10)}…
                          </div>
                        </div>
                        <Badge
                          status={
                            doc.extractionStatus === 'COMPLETED'
                              ? 'PASS'
                              : doc.extractionStatus === 'SCANNED_NEEDS_OCR'
                              ? 'NEEDS_REVIEW'
                              : doc.extractionStatus === 'FAILED'
                              ? 'FAIL'
                              : 'NOT_EVALUATED'
                          }
                        >
                          {doc.extractionStatus === 'COMPLETED'
                            ? 'Extracted'
                            : doc.extractionStatus === 'SCANNED_NEEDS_OCR'
                            ? 'OCR required'
                            : doc.extractionStatus}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          <div className="lg:col-span-8">
            <Card
              title={
                selectedDoc
                  ? `Source document viewer — ${selectedDoc.filename}`
                  : 'Source document & extraction inspector'
              }
              subtitle={
                selectedDoc
                  ? `SHA-256: ${selectedDoc.sha256Hash} • ${extractedPages.length} extracted page(s)`
                  : 'Select or upload a tender document to inspect extracted text and provenance'
              }
            >
              {selectedDoc?.extractionStatus === 'SCANNED_NEEDS_OCR' && (
                <div
                  style={{
                    marginBottom: 14,
                    padding: 12,
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--status-missing-bg)',
                    border: '1px solid var(--status-missing-border)',
                    color: 'var(--status-missing-text)',
                    fontSize: 'var(--type-xs)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <AlertTriangle size={16} />
                  <span>
                    <strong>Scanned or text-empty PDF warning:</strong> Automatic text extraction yielded minimal text. Verify clauses manually or provide an OCR-processed document.
                  </span>
                </div>
              )}

              {extractedPages.length === 0 ? (
                <EmptyState
                  title="No extracted source pages loaded"
                  description="Upload a tender PDF/DOCX on the left or click 'Load benchmark RFP pages' to inspect verbatim MPCB clauses."
                  icon={<FileText size={20} />}
                  action={
                    tender.id.includes('mpcb') ? (
                      <Button variant="primary" size="sm" onClick={handleLoadBenchmarkPages}>
                        Load MPCB benchmark RFP & Corrigendum pages
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {extractedPages.map((page) => (
                    <article
                      key={page.id}
                      style={{
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--surface-2)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          padding: '8px 14px',
                          backgroundColor: 'var(--color-surface)',
                          borderBottom: '1px solid var(--color-border-subtle)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <span
                          className="font-mono"
                          style={{
                            fontSize: 'var(--type-xs)',
                            fontWeight: 600,
                            color: 'var(--pine-800)',
                          }}
                        >
                          Source: {selectedDoc?.filename} — Printed Page {page.pageNumber}
                        </span>
                        <span className="tabular-nums text-helper">
                          {page.wordCount} words {page.hasText ? '• Text verified' : '• Empty/Scanned'}
                        </span>
                      </div>
                      <pre
                        className="font-mono"
                        style={{
                          margin: 0,
                          padding: 14,
                          fontSize: 'var(--type-xs)',
                          color: 'var(--ink-950)',
                          whiteSpace: 'pre-wrap',
                          lineHeight: 1.6,
                        }}
                      >
                        {page.text || 'No extractable text on this page.'}
                      </pre>
                    </article>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: REQUIREMENTS REVIEW & NORMALIZATION */}
      {activeTab === 'requirements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7">
            <Card
              title={`Tender requirements (${requirements.length})`}
              subtitle={`${requirements.filter((r) => r.reviewStatus === 'APPROVED').length} Approved • ${requirements.filter((r) => r.reviewStatus === 'CANDIDATE').length} Candidate`}
              noPadding
            >
              <div className="ledger-table-wrap">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Requirement / Category</th>
                      <th>Source page</th>
                      <th>Version</th>
                      <th>Review state</th>
                      <th className="num">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requirements.map((req) => {
                      const isSelected = selectedReq?.id === req.id;
                      return (
                        <tr
                          key={req.id}
                          className={isSelected ? 'row-selected' : ''}
                          onClick={() => setSelectedReqId(req.id)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td>
                            <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                              {req.title}
                            </div>
                            <div style={{ fontSize: 'var(--type-xs)', color: 'var(--color-text-secondary)', marginTop: 2 }}>
                              {req.category.replace(/_/g, ' ')} • {req.isMandatory ? 'Mandatory' : 'Optional'}
                            </div>
                          </td>
                          <td className="font-mono" style={{ fontSize: 'var(--type-xs)' }}>
                            {req.activeVersion?.sourcePage || `Page ${req.sourcePageNumber || '—'}`}
                          </td>
                          <td className="font-mono" style={{ fontSize: 'var(--type-xs)' }}>
                            v{req.activeVersion?.versionNumber || 1}
                          </td>
                          <td>
                            <Badge
                              status={
                                req.reviewStatus === 'APPROVED'
                                  ? 'PASS'
                                  : req.reviewStatus === 'CANDIDATE'
                                  ? 'NEEDS_REVIEW'
                                  : 'FAIL'
                              }
                            >
                              {req.reviewStatus === 'APPROVED'
                                ? 'Approved'
                                : req.reviewStatus === 'CANDIDATE'
                                ? 'Candidate'
                                : 'Rejected'}
                            </Badge>
                          </td>
                          <td className="num">
                            <Button
                              variant={isSelected ? 'primary' : 'secondary'}
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedReqId(req.id);
                              }}
                            >
                              Inspect
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-5">
            {selectedReq && (
              <Card
                title="Requirement provenance & criteria"
                subtitle={`Rule v${selectedReq.activeVersion?.versionNumber || 1} • ${selectedReq.activeVersion?.ruleType || ''}`}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <span className="text-label">1. Original tender clause (verbatim)</span>
                    <blockquote
                      className="font-mono"
                      style={{
                        margin: '6px 0 0',
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--surface-2)',
                        borderLeft: '3px solid var(--pine-700)',
                        fontSize: 'var(--type-xs)',
                        color: 'var(--ink-950)',
                      }}
                    >
                      {selectedReq.sourceSnippet || selectedReq.description}
                    </blockquote>
                    <div className="text-helper" style={{ marginTop: 4 }}>
                      Provenance: {selectedReq.activeVersion?.sourcePage || `Page ${selectedReq.sourcePageNumber || 'N/A'}`}
                    </div>
                  </div>

                  <div>
                    <span className="text-label">2. Normalized interpretation & rule config</span>
                    <div
                      style={{
                        marginTop: 6,
                        padding: 12,
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-border)',
                        fontSize: 'var(--type-xs)',
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)', marginBottom: 4 }}>
                        {selectedReq.title}
                      </div>
                      <div style={{ color: 'var(--color-text-secondary)' }}>
                        {selectedReq.description}
                      </div>
                      {selectedReq.activeVersion?.ruleType === 'TURNOVER_THRESHOLD' && (
                        <div className="font-mono tabular-nums" style={{ marginTop: 8, fontWeight: 600, color: 'var(--pine-800)' }}>
                          Threshold: &gt;={' '}
                          {formatIndianCurrency(
                            (selectedReq.activeVersion.criteriaConfig as FinancialCriteriaConfig)
                              .thresholdAmount
                          )}{' '}
                          across{' '}
                          {(
                            (selectedReq.activeVersion.criteriaConfig as FinancialCriteriaConfig)
                              .requiredYears || []
                          ).join(', ')}
                        </div>
                      )}
                      {selectedReq.activeVersion?.ruleType === 'EXPERIENCE_ALTERNATIVE' && (
                        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {(
                            (selectedReq.activeVersion.criteriaConfig as ExperienceCriteriaConfig)
                              .alternatives || []
                          ).map((alt, i) => (
                            <div key={i} className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--pine-800)' }}>
                              Alt {i + 1}: {alt.projectCount} project(s) &gt;={' '}
                              {formatIndianCurrency(alt.minValuePerProject)} (Look-back:{' '}
                              {(selectedReq.activeVersion?.criteriaConfig as ExperienceCriteriaConfig).lookBackYears} yrs)
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    style={{
                      paddingTop: 12,
                      borderTop: '1px solid var(--color-border-subtle)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span className="text-helper">Review status: {selectedReq.reviewStatus}</span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {selectedReq.reviewStatus !== 'APPROVED' && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={async () => {
                            await requirementRepository.approveCandidate(selectedReq.id);
                            success(`Approved: ${selectedReq.title}`);
                            loadTenderData();
                          }}
                          icon={<Check size={14} />}
                        >
                          Approve
                        </Button>
                      )}
                      {selectedReq.reviewStatus === 'CANDIDATE' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={async () => {
                            await requirementRepository.rejectCandidate(selectedReq.id);
                            warning(`Rejected: ${selectedReq.title}`);
                            loadTenderData();
                          }}
                          icon={<X size={14} />}
                        >
                          Reject
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EVIDENCE MAPPING */}
      {activeTab === 'mapping' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card
            title={`Evidence mapping — ${company?.name || 'Bidding company'}`}
            subtitle="Associate company evidence records with tender conditions. Mapping does not automatically establish a compliance pass."
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {requirements.map((req) => {
                const mappedDocIds = evidenceMappings[req.id] || [];
                return (
                  <div
                    key={req.id}
                    style={{
                      padding: 16,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-surface)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 8,
                        paddingBottom: 10,
                        borderBottom: '1px solid var(--color-border-subtle)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 'var(--type-ui)' }}>{req.title}</div>
                        <div style={{ fontSize: 'var(--type-xs)', color: 'var(--color-text-secondary)' }}>
                          {req.description}
                        </div>
                      </div>
                      <Badge
                        status={
                          req.category === 'TECHNICAL_EXPERIENCE' || mappedDocIds.length > 0
                            ? 'PASS'
                            : 'MISSING'
                        }
                      >
                        {req.category === 'TECHNICAL_EXPERIENCE'
                          ? `${companyProjects.length} project(s) in register`
                          : `${mappedDocIds.length} document(s) mapped`}
                      </Badge>
                    </div>

                    {req.category === 'TECHNICAL_EXPERIENCE' ? (
                      <div style={{ paddingTop: 10, fontSize: 'var(--type-xs)', color: 'var(--ink-800)' }}>
                        <strong>Evaluated from Project Experience Register ({companyProjects.length} records):</strong>{' '}
                        {companyProjects
                          .map(
                            (p) =>
                              `${p.projectName} (${formatIndianCurrency(p.projectValue)}, completed ${formatDate(p.completionDate)})`
                          )
                          .join(' • ')}
                      </div>
                    ) : (
                      <div style={{ paddingTop: 10 }}>
                        <div className="text-helper" style={{ marginBottom: 8 }}>
                          Toggle supporting documents from {company?.name || 'company'} Evidence Vault:
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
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
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: 'var(--radius-sm)',
                                  border: isMapped
                                    ? '1px solid var(--pine-700)'
                                    : '1px solid var(--color-border)',
                                  backgroundColor: isMapped ? 'var(--pine-100)' : 'var(--surface-2)',
                                  textAlign: 'left',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 8,
                                }}
                              >
                                <div style={{ minWidth: 0 }}>
                                  <div
                                    style={{
                                      fontSize: 'var(--type-xs)',
                                      fontWeight: isMapped ? 600 : 500,
                                      color: 'var(--ink-950)',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    {doc.filename}
                                  </div>
                                  <div className="tabular-nums" style={{ fontSize: 11, color: 'var(--ink-650)' }}>
                                    {doc.category}
                                    {doc.financialYear ? ` • ${doc.financialYear}` : ''}
                                    {doc.financialValue !== undefined
                                      ? ` • ${formatIndianCurrency(doc.financialValue)}`
                                      : ''}
                                  </div>
                                </div>
                                {isMapped && <Check size={14} color="var(--pine-700)" style={{ flexShrink: 0 }} />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: VERIFICATION DESK */}
      {activeTab === 'verification' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {validationSummary && (
            <KpiStrip
              items={[
                { label: 'Total checks', value: validationSummary.total },
                { label: 'Conflicts', value: validationSummary.conflict, tone: validationSummary.conflict > 0 ? 'conflict' : 'default' },
                { label: 'Failed', value: validationSummary.failed, tone: validationSummary.failed > 0 ? 'fail' : 'default' },
                { label: 'Missing', value: validationSummary.missing, tone: validationSummary.missing > 0 ? 'missing' : 'default' },
                { label: 'Expired / Review', value: validationSummary.expired + validationSummary.needsReview, tone: validationSummary.expired + validationSummary.needsReview > 0 ? 'review' : 'default' },
                { label: 'Passed', value: validationSummary.passed, tone: 'pass' },
              ]}
            />
          )}

          {sortedVerResults.length === 0 ? (
            <EmptyState
              title="No verification results recorded"
              description="Click 'Run compliance verification' in the header to evaluate all requirements against mapped evidence."
              icon={<ShieldCheck size={20} />}
              action={
                <Button variant="primary" size="sm" onClick={handleRunVerification}>
                  Run compliance verification
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7">
                <Card
                  title="Requirement verification register"
                  subtitle={`Evaluated for ${company?.name || 'Active bidder'} under version ${activeVersionObj?.title || 'v1'}`}
                  noPadding
                >
                  <div className="ledger-table-wrap">
                    <table className="ledger-table">
                      <thead>
                        <tr>
                          <th>Requirement</th>
                          <th>Status</th>
                          <th>Explanation</th>
                          <th className="num">Inspect</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedVerResults.map((res) => {
                          const req = requirements.find((r) => r.id === res.requirementId);
                          const isSelected = selectedVerResult?.id === res.id;
                          const isStale =
                            req?.activeVersionId &&
                            res.requirementVersionId !== req.activeVersionId;
                          return (
                            <tr
                              key={res.id}
                              className={isSelected ? 'row-selected' : ''}
                              onClick={() => setSelectedVerResultId(res.id)}
                              style={{ cursor: 'pointer' }}
                            >
                              <td>
                                <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)' }}>
                                  {req?.title || res.requirementId}
                                </div>
                                <div className="font-mono" style={{ fontSize: 11, color: 'var(--ink-650)' }}>
                                  {req?.activeVersion?.sourcePage || 'Tender RFP'} • Rule v{req?.activeVersion?.versionNumber || 1}
                                </div>
                              </td>
                              <td>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                                  <Badge status={res.status} />
                                  {isStale && <Badge variant="stale">Stale</Badge>}
                                </div>
                              </td>
                              <td style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-800)', maxWidth: 260 }}>
                                {res.explanation}
                              </td>
                              <td className="num">
                                <Button
                                  variant={isSelected ? 'primary' : 'secondary'}
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedVerResultId(res.id);
                                  }}
                                >
                                  Inspect
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>

              <div className="lg:col-span-5">
                {selectedVerResult && (
                  <Card
                    title="Decision & provenance inspector"
                    subtitle={
                      requirements.find((r) => r.id === selectedVerResult.requirementId)?.title ||
                      selectedVerResult.requirementId
                    }
                    action={<Badge status={selectedVerResult.status} />}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 'var(--type-xs)' }}>
                      <div>
                        <span className="text-label">Deterministic explanation</span>
                        <div
                          className="font-mono"
                          style={{
                            marginTop: 6,
                            padding: 12,
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--surface-2)',
                            border: '1px solid var(--color-border)',
                            whiteSpace: 'pre-wrap',
                            lineHeight: 1.5,
                          }}
                        >
                          {selectedVerResult.explanation}
                        </div>
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span className="text-label">
                            Supporting evidence documents ({selectedVerResult.evidenceDocumentIds.length})
                          </span>
                          {selectedVerResult.evidenceDocumentIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => navigate('/evidence')}
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                fontSize: 'var(--type-xs)',
                                fontWeight: 600,
                                color: 'var(--pine-700)',
                                cursor: 'pointer',
                              }}
                            >
                              Open Evidence Vault →
                            </button>
                          )}
                        </div>
                        {selectedVerResult.evidenceDocumentIds.length === 0 ? (
                          <div className="text-helper">No supporting evidence documents linked.</div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {selectedVerResult.evidenceDocumentIds.map((docId) => {
                              const doc = companyEvidence.find((d) => d.id === docId);
                              return (
                                <div
                                  key={docId}
                                  style={{
                                    padding: '7px 10px',
                                    borderRadius: 'var(--radius-xs)',
                                    border: '1px solid var(--color-border)',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 8,
                                  }}
                                >
                                  <span style={{ fontWeight: 500, wordBreak: 'break-all' }}>
                                    {doc ? doc.filename : docId}
                                  </span>
                                  {doc?.financialValue !== undefined && (
                                    <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--pine-800)', flexShrink: 0 }}>
                                      {formatIndianCurrency(doc.financialValue)}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {selectedVerResult.projectExperienceIds && selectedVerResult.projectExperienceIds.length > 0 && (
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                            <span className="text-label">
                              Associated project records ({selectedVerResult.projectExperienceIds.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => navigate('/experience')}
                              style={{
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                fontSize: 'var(--type-xs)',
                                fontWeight: 600,
                                color: 'var(--pine-700)',
                                cursor: 'pointer',
                              }}
                            >
                              Open Project Register →
                            </button>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {selectedVerResult.projectExperienceIds.map((projId) => {
                              const proj = companyProjects.find((p) => p.id === projId);
                              return (
                                <div
                                  key={projId}
                                  style={{
                                    padding: '7px 10px',
                                    borderRadius: 'var(--radius-xs)',
                                    border: '1px solid var(--color-border)',
                                    backgroundColor: 'var(--surface-2)',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 8,
                                  }}
                                >
                                  <div>
                                    <div style={{ fontWeight: 600, color: 'var(--ink-950)' }}>
                                      {proj ? proj.projectName : projId}
                                    </div>
                                    {proj && (
                                      <div className="tabular-nums" style={{ fontSize: 11, color: 'var(--ink-650)' }}>
                                        Completed: {formatDate(proj.completionDate)}
                                      </div>
                                    )}
                                  </div>
                                  {proj && (
                                    <span className="font-mono tabular-nums" style={{ fontWeight: 600, color: 'var(--pine-800)', flexShrink: 0 }}>
                                      {formatIndianCurrency(proj.projectValue)}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {selectedVerResult.warnings.length > 0 && (
                        <div
                          style={{
                            padding: 10,
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--status-missing-bg)',
                            border: '1px solid var(--status-missing-border)',
                            color: 'var(--status-missing-text)',
                          }}
                        >
                          <strong>Warnings:</strong> {selectedVerResult.warnings.join('; ')}
                        </div>
                      )}
                    </div>
                  </Card>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CORRIGENDA & AMENDMENTS — SIDE-BY-SIDE COMPARISON */}
      {activeTab === 'corrigenda' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Card
            title="Tender version timeline"
            subtitle="Switch between Original RFP and subsequent Corrigenda or upload a new addendum"
            action={
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="text"
                  aria-label="Corrigendum title"
                  placeholder="e.g. Corrigendum 2"
                  value={corrigendumTitle}
                  onChange={(e) => setCorrigendumTitle(e.target.value)}
                  className="input-ledger"
                  style={{ width: 150, minHeight: 32, padding: '4px 8px', fontSize: 'var(--type-xs)' }}
                />
                <label style={{ display: 'inline-block' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 12px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      fontSize: 'var(--type-xs)',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Upload size={13} />
                    <span>Upload Corrigendum PDF</span>
                  </span>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handleCorrigendumUpload}
                    className="hidden"
                  />
                </label>
              </div>
            }
            noPadding
          >
            <div className="ledger-table-wrap">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Type</th>
                    <th>Title & summary notes</th>
                    <th>Issuance date</th>
                    <th>State</th>
                    <th className="num">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {versions.map((ver) => {
                    const isCurrent = ver.id === tender.currentVersionId;
                    return (
                      <tr key={ver.id} className={isCurrent ? 'row-selected' : ''}>
                        <td className="font-mono" style={{ fontWeight: 600 }}>
                          v{ver.versionNumber}
                        </td>
                        <td>
                          <Badge
                            variant={ver.versionType === 'ORIGINAL_RFP' ? 'neutral' : 'info'}
                            showIcon={false}
                          >
                            {ver.versionType.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)' }}>{ver.title}</div>
                          <div style={{ fontSize: 'var(--type-xs)', color: 'var(--color-text-secondary)' }}>
                            {ver.notes || 'Baseline tender specification'}
                          </div>
                        </td>
                        <td className="tabular-nums" style={{ fontSize: 'var(--type-xs)' }}>
                          {formatDate(ver.issuanceDate)}
                        </td>
                        <td>
                          {isCurrent ? (
                            <Badge status="PASS">Active version</Badge>
                          ) : (
                            <Badge variant="neutral" showIcon={false}>
                              Historical / Available
                            </Badge>
                          )}
                        </td>
                        <td className="num">
                          {!isCurrent && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleActivateTenderVersion(ver)}
                            >
                              Activate v{ver.versionNumber}
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card
            title="Corrigendum clause comparison & impact review"
            subtitle="Side-by-side comparison of Original RFP wording vs revised Corrigendum clause. Amendments require human confirmation."
          >
            {corrigendumDiffs.length === 0 ? (
              <div style={{ fontSize: 'var(--type-sm)', color: 'var(--color-text-secondary)' }}>
                No pending corrigendum clause comparisons found.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {corrigendumDiffs.map((diff) => {
                  const affectedReq = requirements.find((r) => r.id === diff.requirementId);
                  const isAlreadyApplied =
                    affectedReq?.activeVersion && affectedReq.activeVersion.versionNumber >= 2;

                  return (
                    <div
                      key={diff.requirementId}
                      style={{
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-md)',
                        padding: 16,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 16,
                      }}
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontWeight: 600, fontSize: 'var(--type-body)' }}>
                              {diff.requirementTitle}
                            </span>
                            <Badge variant="info" showIcon={false}>
                              {diff.detectedChangeType.replace(/_/g, ' ')}
                            </Badge>
                            {isAlreadyApplied ? (
                              <Badge status="PASS">Confirmed — Active in v2</Badge>
                            ) : (
                              <Badge status="NEEDS_REVIEW">Awaiting human confirmation</Badge>
                            )}
                          </div>
                          <div style={{ fontSize: 'var(--type-xs)', color: 'var(--color-text-secondary)', marginTop: 2 }}>
                            {diff.rationale}
                          </div>
                        </div>

                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setConfirmingDiff(diff)}
                          icon={<Check size={14} />}
                        >
                          {isAlreadyApplied ? 'Re-confirm amendment (v2)' : 'Confirm amendment'}
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div
                          style={{
                            padding: 14,
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--surface-2)',
                            border: '1px solid var(--color-border)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                            <span style={{ fontSize: 'var(--type-xs)', fontWeight: 600, color: 'var(--ink-800)' }}>
                              Original RFP Clause (v1)
                            </span>
                            <span className="font-mono" style={{ fontSize: 11, color: 'var(--ink-650)' }}>
                              RFP printed page 29
                            </span>
                          </div>
                          <div
                            style={{
                              padding: '8px 10px',
                              borderRadius: 'var(--radius-xs)',
                              backgroundColor: 'var(--status-fail-bg)',
                              border: '1px solid var(--status-fail-border)',
                              fontSize: 'var(--type-xs)',
                              color: 'var(--ink-950)',
                            }}
                          >
                            <span
                              style={{
                                display: 'inline-block',
                                fontSize: 10,
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                color: 'var(--status-fail-text)',
                                marginBottom: 4,
                              }}
                            >
                              Removed / Superseded thresholds
                            </span>
                            <div className="font-mono" style={{ lineHeight: 1.5 }}>
                              {diff.originalText}
                            </div>
                          </div>
                        </div>

                        <div
                          style={{
                            padding: 14,
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--surface-2)',
                            border: '1px solid var(--color-border)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                            <span style={{ fontSize: 'var(--type-xs)', fontWeight: 600, color: 'var(--pine-800)' }}>
                              Revised Corrigendum Clause (v2)
                            </span>
                            <span className="font-mono" style={{ fontSize: 11, color: 'var(--ink-650)' }}>
                              {diff.sourceCorrigendumPage}
                            </span>
                          </div>
                          <div
                            style={{
                              padding: '8px 10px',
                              borderRadius: 'var(--radius-xs)',
                              backgroundColor: 'var(--status-pass-bg)',
                              border: '1px solid var(--status-pass-border)',
                              fontSize: 'var(--type-xs)',
                              color: 'var(--ink-950)',
                            }}
                          >
                            <span
                              style={{
                                display: 'inline-block',
                                fontSize: 10,
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                color: 'var(--status-pass-text)',
                                marginBottom: 4,
                              }}
                            >
                              Added / Relaxed thresholds
                            </span>
                            <div className="font-mono" style={{ lineHeight: 1.5 }}>
                              {diff.amendedText}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          paddingTop: 10,
                          borderTop: '1px solid var(--color-border-subtle)',
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 'var(--type-xs)',
                        }}
                      >
                        <div>
                          <strong>Affected requirement:</strong> {diff.requirementTitle} •{' '}
                          <span style={{ color: 'var(--color-text-secondary)' }}>
                            Confirming creates RequirementVersion v2 and marks existing v1 verification results stale until re-evaluated.
                          </span>
                        </div>
                        <span className="font-mono" style={{ color: 'var(--ink-650)' }}>
                          Original v1 preserved in history
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 6: REPORTS & AUDIT HISTORY */}
      {activeTab === 'reports' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6">
            <Card
              title="Pre-submission PDF verification report"
              subtitle="Formal audit export with requirement-wise evidence, calculations and mandatory disclaimer"
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 'var(--type-sm)' }}>
                <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>
                  Generates a clean, print-ready PDF verification report for{' '}
                  <strong>{tender.tenderId}</strong> ({company?.name || 'Unassigned bidder'}) containing the executive status breakdown, financial turnover and net worth calculations, experience alternative evaluations, SHA-256 document hashes and the mandatory assistive disclaimer.
                </p>
                <div>
                  <Button
                    variant="primary"
                    onClick={handleDownloadPdfReport}
                    disabled={!validationSummary}
                    icon={<Download size={15} />}
                  >
                    Download PDF verification report
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-6">
            <Card
              title="Recent workspace activity"
              subtitle="Hash-linked audit events recorded during tender review"
              noPadding
            >
              <div className="ledger-table-wrap">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Details</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td>
                          <span style={{ fontWeight: 600, fontSize: 'var(--type-xs)' }}>
                            {ev.eventType.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-800)' }}>
                          {ev.details}
                        </td>
                        <td className="tabular-nums" style={{ fontSize: 'var(--type-xs)', color: 'var(--ink-650)' }}>
                          {formatDate(ev.timestamp)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Confirm Amendment Dialog */}
      <Modal
        isOpen={!!confirmingDiff}
        onClose={() => setConfirmingDiff(null)}
        title="Confirm corrigendum amendment"
        description="Confirming this amendment creates a new requirement version (v2) while preserving the original RFP clause (v1) in version history."
        maxWidth="lg"
      >
        {confirmingDiff && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 'var(--type-xs)' }}>
            <div>
              <div className="text-label">Requirement affected</div>
              <div style={{ fontWeight: 600, fontSize: 'var(--type-sm)', marginTop: 2 }}>
                {confirmingDiff.requirementTitle}
              </div>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--status-pass-bg)',
                border: '1px solid var(--status-pass-border)',
              }}
            >
              <div style={{ fontWeight: 600, color: 'var(--status-pass-text)', marginBottom: 4 }}>
                New normalized rule (Version v2 — {confirmingDiff.sourceCorrigendumPage}):
              </div>
              <div className="font-mono" style={{ color: 'var(--ink-950)' }}>
                {confirmingDiff.amendedText}
              </div>
            </div>

            <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>
              After confirming, run compliance verification to evaluate company project experience against the updated 10-year look-back window and relaxed project value thresholds.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 10, borderTop: '1px solid var(--color-border-subtle)' }}>
              <Button variant="secondary" onClick={() => setConfirmingDiff(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => handleConfirmAmendment(confirmingDiff)}
                icon={<Check size={14} />}
              >
                Confirm amendment & create v2
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
