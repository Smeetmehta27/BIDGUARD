// BIDGUARD TypeScript Core Domain Types

export type BusinessType =
  | 'LLP'
  | 'Private Limited'
  | 'Proprietorship'
  | 'Partnership'
  | 'Public Limited'
  | 'Other';

export interface Workspace {
  id: string;
  name: string;
  currency: string;
  dateFormat: string;
  createdAt: string;
  updatedAt: string;
}

export interface Company {
  id: string;
  workspaceId: string;
  name: string;
  legalName: string;
  businessType: BusinessType;
  pan: string;
  gstin: string;
  registeredAddress: string;
  incorporationDate?: string;
  registrationNumber?: string;
  contactEmail?: string;
  contactPhone?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export type TenderStatus = 'DRAFT' | 'IN_REVIEW' | 'VERIFIED' | 'ARCHIVED';

export interface Tender {
  id: string;
  workspaceId: string;
  companyId?: string;
  tenderId: string;
  title: string;
  issuingOrganization: string;
  description?: string;
  estimatedValue?: number;
  submissionDeadline?: string;
  referenceDate?: string; // Cutoff date for experience / eligibility
  status: TenderStatus;
  currentVersionId?: string;
  createdAt: string;
  updatedAt: string;
}

export type TenderVersionType = 'ORIGINAL_RFP' | 'CORRIGENDUM' | 'ADDENDUM';

export interface TenderVersion {
  id: string;
  tenderId: string;
  versionNumber: number;
  versionType: TenderVersionType;
  title: string;
  issuanceDate?: string;
  notes?: string;
  sourceDocumentIds: string[];
  createdAt: string;
}

export type ExtractionStatus =
  | 'PENDING'
  | 'EXTRACTING'
  | 'COMPLETED'
  | 'FAILED'
  | 'SCANNED_NEEDS_OCR';

export interface SourceDocument {
  id: string;
  workspaceId: string;
  tenderId?: string;
  tenderVersionId?: string;
  companyId?: string;
  filename: string;
  fileSize: number;
  mimeType: string;
  sha256Hash: string;
  pageCount: number;
  extractionStatus: ExtractionStatus;
  extractionError?: string;
  fileBlob?: Blob;
  createdAt: string;
}

export interface ExtractedPage {
  id: string;
  sourceDocumentId: string;
  pageNumber: number;
  text: string;
  wordCount: number;
  hasText: boolean;
  createdAt: string;
}

export type RequirementCategory =
  | 'FINANCIAL_TURNOVER'
  | 'FINANCIAL_NETWORTH'
  | 'TECHNICAL_EXPERIENCE'
  | 'MANDATORY_DOCUMENT'
  | 'DECLARATION'
  | 'SOLVENCY'
  | 'OTHER';

export type RequirementReviewStatus = 'CANDIDATE' | 'APPROVED' | 'REJECTED';

export type RequirementRuleType =
  | 'TURNOVER_THRESHOLD'
  | 'NET_WORTH_POSITIVE'
  | 'EXPERIENCE_ALTERNATIVE'
  | 'DOCUMENT_PRESENCE'
  | 'GENERAL_CONDITION';

export interface FinancialCriteriaConfig {
  thresholdAmount: number; // in normalized INR
  requiredYears: string[]; // e.g. ["FY 2021-22", "FY 2022-23", "FY 2023-24"]
  currency: string;
  operator: '>=' | '>' | '==' | '<=';
  conditionNote?: string;
}

export interface NetWorthCriteriaConfig {
  requirePositiveAllYears: boolean;
  requiredYears: string[];
}

export interface ExperienceAlternative {
  id: string;
  projectCount: number;
  minValuePerProject: number; // in normalized INR
  description?: string;
}

export interface ExperienceCriteriaConfig {
  alternatives: ExperienceAlternative[];
  lookBackYears: number;
  referenceDate?: string;
  similarWorkDefinition?: string;
}

export interface DocumentCriteriaConfig {
  documentCategory: EvidenceCategory;
  allowExpired?: boolean;
}

export interface GeneralCriteriaConfig {
  keywords?: string[];
  notes?: string;
}

export type CriteriaConfig =
  | FinancialCriteriaConfig
  | NetWorthCriteriaConfig
  | ExperienceCriteriaConfig
  | DocumentCriteriaConfig
  | GeneralCriteriaConfig;

export interface Requirement {
  id: string;
  tenderId: string;
  category: RequirementCategory;
  title: string;
  description: string;
  isMandatory: boolean;
  sourceDocumentId?: string;
  sourcePageNumber?: number;
  sourceSnippet?: string;
  reviewStatus: RequirementReviewStatus;
  activeVersionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RequirementWithVersion extends Requirement {
  activeVersion?: RequirementVersion;
}

export interface RequirementVersion {
  id: string;
  requirementId: string;
  tenderVersionId: string;
  versionNumber: number;
  ruleType: RequirementRuleType;
  criteriaConfig: CriteriaConfig;
  rationale?: string;
  sourcePage?: string;
  createdAt: string;
}

export type EvidenceCategory =
  | 'PAN'
  | 'GST_CERTIFICATE'
  | 'CA_TURNOVER_CERTIFICATE'
  | 'AUDITED_FINANCIALS'
  | 'NET_WORTH_CERTIFICATE'
  | 'WORK_ORDER'
  | 'COMPLETION_CERTIFICATE'
  | 'EXPERIENCE_CERTIFICATE'
  | 'NON_BLACKLISTING'
  | 'SOLVENCY_CERTIFICATE'
  | 'UDYAM_REGISTRATION'
  | 'ITR_ACKNOWLEDGEMENT'
  | 'OTHER';

/**
 * Typed financial metric discriminator for EvidenceDocument.financialValue.
 * Prevents cross-metric contamination (e.g. treating a Work Order contract value
 * or Net Worth figure as annual turnover, or treating turnover as net worth).
 */
export type FinancialMetricType =
  | 'TURNOVER'
  | 'NET_WORTH'
  | 'CONTRACT_VALUE'
  | 'SOLVENCY'
  | 'OTHER';

export interface EvidenceDocument {
  id: string;
  workspaceId: string;
  companyId: string;
  filename: string;
  category: EvidenceCategory;
  financialYear?: string; // e.g. "FY 2023-24"
  issueDate?: string;
  expiryDate?: string;
  financialValue?: number; // Monetary value in INR qualified by financialMetric
  financialMetric?: FinancialMetricType; // Explicit metric classification for financialValue
  description?: string;
  sha256Hash: string;
  fileBlob?: Blob;
  createdAt: string;
  updatedAt: string;
}

export interface EvidenceMapping {
  id: string;
  requirementId: string;
  evidenceDocumentId: string;
  tenderId: string;
  notes?: string;
  mappedAt: string;
}

export interface ProjectExperience {
  id: string;
  companyId: string;
  projectName: string;
  clientOrganization: string;
  projectValue: number; // in INR
  currency: string;
  startDate?: string;
  completionDate: string;
  completionStatus: 'COMPLETED' | 'ONGOING';
  workCategory: string;
  workOrderDocId?: string;
  completionCertDocId?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export type ComplianceStatus =
  | 'PASS'
  | 'FAIL'
  | 'MISSING'
  | 'EXPIRED'
  | 'CONFLICT'
  | 'NEEDS_REVIEW'
  | 'NOT_EVALUATED';

export interface ValidationSummary {
  total: number;
  passed: number;
  failed: number;
  missing: number;
  expired: number;
  conflict: number;
  needsReview: number;
  notEvaluated: number;
}

export interface ValidationRun {
  id: string;
  tenderId: string;
  tenderVersionId: string;
  companyId: string;
  executedAt: string;
  summary: ValidationSummary;
}

export interface CalculationDetails {
  type: string;
  [key: string]: unknown;
}

export interface ValidationResult {
  id: string;
  validationRunId: string;
  requirementId: string;
  requirementVersionId: string;
  status: ComplianceStatus;
  explanation: string;
  evidenceDocumentIds: string[]; // Strictly EvidenceDocument IDs
  projectExperienceIds?: string[]; // Associated ProjectExperience IDs when evaluating experience rules
  calculationDetails?: CalculationDetails;
  warnings: string[];
  evaluatedAt: string;
}

export type AuditEventType =
  | 'TENDER_CREATED'
  | 'TENDER_UPDATED'
  | 'TENDER_ARCHIVED'
  | 'DOCUMENT_UPLOADED'
  | 'DOCUMENT_EXTRACTED'
  | 'REQUIREMENT_CREATED'
  | 'REQUIREMENT_APPROVED'
  | 'REQUIREMENT_REJECTED'
  | 'REQUIREMENT_UPDATED'
  | 'EVIDENCE_UPLOADED'
  | 'EVIDENCE_UPDATED'
  | 'EVIDENCE_DELETED'
  | 'EVIDENCE_MAPPED'
  | 'EVIDENCE_UNMAPPED'
  | 'VALIDATION_RUN'
  | 'CORRIGENDUM_UPLOADED'
  | 'AMENDMENT_CONFIRMED'
  | 'REPORT_GENERATED'
  | 'BACKUP_EXPORTED'
  | 'BACKUP_RESTORED'
  | 'WORKSPACE_RESET';

export interface AuditEvent {
  id: string;
  workspaceId: string;
  eventType: AuditEventType;
  entityType: string;
  entityId: string;
  details: string;
  previousHash: string;
  currentHash: string;
  timestamp: string;
}

export interface ApplicationSetting {
  key: string;
  value: unknown;
}

export interface ReportExport {
  id: string;
  workspaceId: string;
  tenderId: string;
  validationRunId: string;
  filename: string;
  generatedAt: string;
  fileBlob?: Blob;
}
