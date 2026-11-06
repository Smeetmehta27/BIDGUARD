import Dexie, { type EntityTable } from 'dexie';
import type {
  Workspace,
  Company,
  Tender,
  TenderVersion,
  SourceDocument,
  ExtractedPage,
  Requirement,
  RequirementVersion,
  EvidenceDocument,
  EvidenceMapping,
  FinancialMetricType,
  ProjectExperience,
  ValidationRun,
  ValidationResult,
  AuditEvent,
  ApplicationSetting,
  ReportExport,
} from '../types/index.ts';

/**
 * Infers the typed FinancialMetricType for legacy EvidenceDocument records
 * ONLY when the document category or explicit metric wording is unambiguous.
 *
 * Generic filenames such as "Audited Financial Summary" or "Audited_Financials.pdf"
 * or generic ITR acknowledgements are NOT auto-classified as turnover; they remain
 * undefined so the compliance engine flags them for human review unless disambiguated.
 */
export function inferLegacyFinancialMetric(doc: Partial<EvidenceDocument>): FinancialMetricType | undefined {
  if (doc.financialMetric) return doc.financialMetric;
  if (doc.financialValue === undefined) return undefined;

  if (doc.category === 'CA_TURNOVER_CERTIFICATE') return 'TURNOVER';
  if (doc.category === 'NET_WORTH_CERTIFICATE') return 'NET_WORTH';
  if (
    doc.category === 'WORK_ORDER' ||
    doc.category === 'COMPLETION_CERTIFICATE' ||
    doc.category === 'EXPERIENCE_CERTIFICATE'
  ) {
    return 'CONTRACT_VALUE';
  }
  if (doc.category === 'SOLVENCY_CERTIFICATE') return 'SOLVENCY';

  const meta = `${doc.filename || ''} ${doc.description || ''}`;
  const mentionsTurnover = /\b(?:turnover|gross[\s_-]*receipts|sales[\s_-]*turnover)\b/i.test(meta);
  const mentionsNetWorth = /(?:net[\s_-]*worth|\bnw\b)/i.test(meta);

  if (doc.category === 'AUDITED_FINANCIALS') {
    if (mentionsNetWorth && !mentionsTurnover) return 'NET_WORTH';
    if (mentionsTurnover && !mentionsNetWorth) return 'TURNOVER';
    return undefined;
  }

  if (doc.category === 'ITR_ACKNOWLEDGEMENT') {
    const mentionsAmbiguousItrTerms = /\b(?:tax[\s_-]*paid|total[\s_-]*income|taxable[\s_-]*income|refund)\b/i.test(meta);
    if (mentionsTurnover && !mentionsNetWorth && !mentionsAmbiguousItrTerms) {
      return 'TURNOVER';
    }
    return undefined;
  }

  return undefined;
}

export class BidGuardDatabase extends Dexie {
  workspaces!: EntityTable<Workspace, 'id'>;
  companies!: EntityTable<Company, 'id'>;
  tenders!: EntityTable<Tender, 'id'>;
  tenderVersions!: EntityTable<TenderVersion, 'id'>;
  sourceDocuments!: EntityTable<SourceDocument, 'id'>;
  extractedPages!: EntityTable<ExtractedPage, 'id'>;
  requirements!: EntityTable<Requirement, 'id'>;
  requirementVersions!: EntityTable<RequirementVersion, 'id'>;
  evidenceDocuments!: EntityTable<EvidenceDocument, 'id'>;
  evidenceMappings!: EntityTable<EvidenceMapping, 'id'>;
  projectExperiences!: EntityTable<ProjectExperience, 'id'>;
  validationRuns!: EntityTable<ValidationRun, 'id'>;
  validationResults!: EntityTable<ValidationResult, 'id'>;
  auditEvents!: EntityTable<AuditEvent, 'id'>;
  settings!: EntityTable<ApplicationSetting, 'key'>;
  reportExports!: EntityTable<ReportExport, 'id'>;

  constructor() {
    super('BidGuardDB');

    this.version(1).stores({
      workspaces: 'id, name, createdAt',
      companies: 'id, workspaceId, name, legalName, pan, gstin, createdAt',
      tenders: 'id, workspaceId, companyId, tenderId, title, status, createdAt',
      tenderVersions: 'id, tenderId, versionNumber, versionType, createdAt',
      sourceDocuments:
        'id, workspaceId, tenderId, tenderVersionId, companyId, sha256Hash, extractionStatus, createdAt',
      extractedPages:
        'id, sourceDocumentId, pageNumber, [sourceDocumentId+pageNumber], createdAt',
      requirements:
        'id, tenderId, category, isMandatory, reviewStatus, activeVersionId, createdAt',
      requirementVersions:
        'id, requirementId, tenderVersionId, versionNumber, ruleType, createdAt',
      evidenceDocuments:
        'id, workspaceId, companyId, category, financialYear, sha256Hash, createdAt',
      evidenceMappings:
        'id, requirementId, evidenceDocumentId, tenderId, [requirementId+evidenceDocumentId], mappedAt',
      projectExperiences:
        'id, companyId, projectName, completionDate, completionStatus, createdAt',
      validationRuns:
        'id, tenderId, tenderVersionId, companyId, executedAt',
      validationResults:
        'id, validationRunId, requirementId, requirementVersionId, status, evaluatedAt',
      auditEvents: 'id, workspaceId, eventType, timestamp',
      settings: 'key',
      reportExports: 'id, workspaceId, tenderId, validationRunId, generatedAt',
    });

    // Version 2: Non-destructive upgrade adding financialMetric index and backfilling unambiguous records
    this.version(2)
      .stores({
        workspaces: 'id, name, createdAt',
        companies: 'id, workspaceId, name, legalName, pan, gstin, createdAt',
        tenders: 'id, workspaceId, companyId, tenderId, title, status, createdAt',
        tenderVersions: 'id, tenderId, versionNumber, versionType, createdAt',
        sourceDocuments:
          'id, workspaceId, tenderId, tenderVersionId, companyId, sha256Hash, extractionStatus, createdAt',
        extractedPages:
          'id, sourceDocumentId, pageNumber, [sourceDocumentId+pageNumber], createdAt',
        requirements:
          'id, tenderId, category, isMandatory, reviewStatus, activeVersionId, createdAt',
        requirementVersions:
          'id, requirementId, tenderVersionId, versionNumber, ruleType, createdAt',
        evidenceDocuments:
          'id, workspaceId, companyId, category, financialMetric, financialYear, sha256Hash, createdAt',
        evidenceMappings:
          'id, requirementId, evidenceDocumentId, tenderId, [requirementId+evidenceDocumentId], mappedAt',
        projectExperiences:
          'id, companyId, projectName, completionDate, completionStatus, createdAt',
        validationRuns:
          'id, tenderId, tenderVersionId, companyId, executedAt',
        validationResults:
          'id, validationRunId, requirementId, requirementVersionId, status, evaluatedAt',
        auditEvents: 'id, workspaceId, eventType, timestamp',
        settings: 'key',
        reportExports: 'id, workspaceId, tenderId, validationRunId, generatedAt',
      })
      .upgrade(async (tx) => {
        await tx
          .table('evidenceDocuments')
          .toCollection()
          .modify((doc: EvidenceDocument) => {
            if (!doc.financialMetric && doc.financialValue !== undefined) {
              const inferred = inferLegacyFinancialMetric(doc);
              if (inferred) {
                doc.financialMetric = inferred;
              }
            }
          });
      });
  }
}

export const db = new BidGuardDatabase();

export const DEFAULT_WORKSPACE_ID = 'default-workspace-001';

/**
 * Initializes the default workspace and basic settings if not already present.
 */
export async function initializeDatabase(): Promise<Workspace> {
  let ws = await db.workspaces.get(DEFAULT_WORKSPACE_ID);
  if (!ws) {
    ws = {
      id: DEFAULT_WORKSPACE_ID,
      name: 'Default Workspace',
      currency: 'INR',
      dateFormat: 'DD/MM/YYYY',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.workspaces.add(ws);
  }
  return ws;
}
