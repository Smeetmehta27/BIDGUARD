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
  ProjectExperience,
  ValidationRun,
  ValidationResult,
  AuditEvent,
  ApplicationSetting,
  ReportExport,
} from '../types/index.ts';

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
