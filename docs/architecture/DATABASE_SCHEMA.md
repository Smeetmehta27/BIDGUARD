# BIDGUARD Database Schema Specification

## 1. Storage Engine

BIDGUARD uses **IndexedDB** managed via **Dexie.js v4**.
All database operations execute directly in the browser. Large binary files are stored as native `Blob` entries in IndexedDB to avoid string serialization memory overhead.

## 2. Entity Model & Tables

### 2.1 Workspace (`workspaces`)
- `id` (string, PK): Unique workspace UUID.
- `name` (string): Workspace name (e.g., "Default Workspace").
- `currency` (string): Default currency ("INR").
- `dateFormat` (string): Date format ("DD/MM/YYYY" or "YYYY-MM-DD").
- `createdAt` (string, ISO).
- `updatedAt` (string, ISO).

### 2.2 Company (`companies`)
- `id` (string, PK): Company UUID.
- `workspaceId` (string, indexed): Reference to workspace.
- `name` (string): Display company name.
- `legalName` (string): Registered legal entity name.
- `businessType` (string): "LLP" | "Private Limited" | "Proprietorship" | "Partnership" | "Public Limited".
- `pan` (string): 10-character Indian PAN.
- `gstin` (string): 15-character Indian GSTIN.
- `registeredAddress` (string).
- `incorporationDate` (string, ISO date).
- `registrationNumber` (string).
- `contactEmail` (string).
- `contactPhone` (string).
- `description` (string).
- `createdAt` (string, ISO).
- `updatedAt` (string, ISO).

### 2.3 Tender (`tenders`)
- `id` (string, PK): Tender UUID.
- `workspaceId` (string, indexed).
- `companyId` (string, indexed, optional): Associated company bidding.
- `tenderId` (string, indexed): Official tender reference number (e.g. `2025_MPCB_1176492_1`).
- `title` (string): Tender title.
- `issuingOrganization` (string): Issuing authority (e.g. "MPCB", "IIT Kanpur").
- `description` (string).
- `estimatedValue` (number, optional): Estimated tender value in INR.
- `submissionDeadline` (string, ISO date).
- `referenceDate` (string, ISO date): Cutoff reference date for experience/turnover look-back.
- `status` (string, indexed): "DRAFT" | "IN_REVIEW" | "VERIFIED" | "ARCHIVED".
- `currentVersionId` (string): Currently active tender version.
- `createdAt` (string, ISO).
- `updatedAt` (string, ISO).

### 2.4 TenderVersion (`tenderVersions`)
- `id` (string, PK): Version UUID.
- `tenderId` (string, indexed): Parent tender.
- `versionNumber` (number): 1 for Original RFP, 2+ for Corrigenda.
- `versionType` (string): "ORIGINAL_RFP" | "CORRIGENDUM" | "ADDENDUM".
- `title` (string): Version name (e.g. "Corrigendum 2").
- `issuanceDate` (string, ISO date).
- `notes` (string).
- `sourceDocumentIds` (string[]): Associated source document UUIDs.
- `createdAt` (string, ISO).

### 2.5 SourceDocument (`sourceDocuments`)
- `id` (string, PK): Document UUID.
- `workspaceId` (string, indexed).
- `tenderId` (string, indexed, optional).
- `tenderVersionId` (string, indexed, optional).
- `companyId` (string, indexed, optional).
- `filename` (string): Original uploaded filename.
- `fileSize` (number): Size in bytes.
- `mimeType` (string): "application/pdf" | "application/vnd.openxmlformats-officedocument.wordprocessingml.document" | etc.
- `sha256Hash` (string, indexed): Cryptographic hash for document integrity.
- `pageCount` (number): Total pages or sheets.
- `extractionStatus` (string, indexed): "PENDING" | "EXTRACTING" | "COMPLETED" | "FAILED" | "SCANNED_NEEDS_OCR".
- `extractionError` (string, optional).
- `fileBlob` (Blob): Binary storage in IndexedDB.
- `createdAt` (string, ISO).

### 2.6 ExtractedPage (`extractedPages`)
- `id` (string, PK): Page record UUID.
- `sourceDocumentId` (string, indexed): Parent document.
- `pageNumber` (number, indexed): 1-based page number.
- `text` (string): Extracted text content.
- `wordCount` (number).
- `hasText` (boolean): Flag for empty or image-only pages.
- `createdAt` (string, ISO).

### 2.7 Requirement (`requirements`)
- `id` (string, PK): Requirement UUID.
- `tenderId` (string, indexed).
- `category` (string, indexed): "FINANCIAL_TURNOVER" | "FINANCIAL_NETWORTH" | "TECHNICAL_EXPERIENCE" | "MANDATORY_DOCUMENT" | "DECLARATION" | "OTHER".
- `title` (string): Short requirement name.
- `description` (string): Full requirement text.
- `isMandatory` (boolean).
- `sourceDocumentId` (string, optional).
- `sourcePageNumber` (number, optional).
- `sourceSnippet` (string, optional): Exact snippet from tender.
- `reviewStatus` (string, indexed): "CANDIDATE" | "APPROVED" | "REJECTED".
- `activeVersionId` (string): Pointer to current RequirementVersion.
- `createdAt` (string, ISO).
- `updatedAt` (string, ISO).

### 2.8 RequirementVersion (`requirementVersions`)
- `id` (string, PK): Version UUID.
- `requirementId` (string, indexed): Parent requirement.
- `tenderVersionId` (string, indexed): Associated tender version (Original vs Corrigendum).
- `versionNumber` (number): 1, 2, ...
- `ruleType` (string): "TURNOVER_THRESHOLD" | "NET_WORTH_POSITIVE" | "EXPERIENCE_ALTERNATIVE" | "DOCUMENT_PRESENCE" | "GENERAL_CONDITION".
- `criteriaConfig` (object): Typed configuration:
  - Financial: `{ thresholdAmount: number, requiredYears: string[], currency: string }`
  - Experience: `{ alternatives: Array<{ projectCount: number, minValuePerProject: number }>, lookBackYears: number, referenceDate?: string }`
  - Document: `{ requiredDocumentCategory: string, allowExpired: boolean }`
- `rationale` (string): Explanation of changes (e.g. from Corrigendum 2).
- `sourcePage` (string): e.g. "Page 29" or "Corrigendum 2 Table PQ4".
- `createdAt` (string, ISO).

### 2.9 EvidenceDocument (`evidenceDocuments`)
- `id` (string, PK): Evidence UUID.
- `workspaceId` (string, indexed).
- `companyId` (string, indexed).
- `filename` (string).
- `category` (string, indexed): "PAN" | "GST_CERTIFICATE" | "CA_TURNOVER_CERTIFICATE" | "AUDITED_FINANCIALS" | "NET_WORTH_CERTIFICATE" | "WORK_ORDER" | "COMPLETION_CERTIFICATE" | "NON_BLACKLISTING" | "SOLVENCY_CERTIFICATE" | "OTHER".
- `financialYear` (string, indexed, optional): e.g. "FY 2023-24".
- `issueDate` (string, ISO date, optional).
- `expiryDate` (string, ISO date, optional).
- `financialValue` (number, optional): Reported amount in INR.
- `description` (string).
- `sha256Hash` (string, indexed).
- `fileBlob` (Blob): Binary storage.
- `createdAt` (string, ISO).
- `updatedAt` (string, ISO).

### 2.10 EvidenceMapping (`evidenceMappings`)
- `id` (string, PK): Mapping UUID.
- `requirementId` (string, indexed).
- `evidenceDocumentId` (string, indexed).
- `tenderId` (string, indexed).
- `notes` (string, optional).
- `mappedAt` (string, ISO).

### 2.11 ProjectExperience (`projectExperiences`)
- `id` (string, PK): Project UUID.
- `companyId` (string, indexed).
- `projectName` (string).
- `clientOrganization` (string).
- `projectValue` (number): Project value in INR.
- `startDate` (string, ISO date, optional).
- `completionDate` (string, ISO date).
- `completionStatus` (string): "COMPLETED" | "ONGOING".
- `workCategory` (string): e.g. "Water Quality Monitoring", "Canteen Operations".
- `workOrderDocId` (string, optional).
- `completionCertDocId` (string, optional).
- `description` (string).
- `createdAt` (string, ISO).

### 2.12 ValidationRun & ValidationResult (`validationRuns`, `validationResults`)
- `validationRuns`:
  - `id` (string, PK).
  - `tenderId` (string, indexed).
  - `tenderVersionId` (string).
  - `companyId` (string).
  - `executedAt` (string, ISO).
  - `summary` (object): `{ total, passed, failed, missing, expired, conflict, needsReview }`.
- `validationResults`:
  - `id` (string, PK).
  - `validationRunId` (string, indexed).
  - `requirementId` (string, indexed).
  - `requirementVersionId` (string).
  - `status` (string, indexed): "PASS" | "FAIL" | "MISSING" | "EXPIRED" | "CONFLICT" | "NEEDS_REVIEW" | "NOT_EVALUATED".
  - `explanation` (string).
  - `evidenceDocumentIds` (string[]).
  - `calculationDetails` (object, optional).
  - `warnings` (string[]).
  - `evaluatedAt` (string, ISO).

### 2.13 AuditEvent (`auditEvents`)
- `id` (string, PK).
- `workspaceId` (string, indexed).
- `eventType` (string, indexed): "TENDER_CREATED" | "REQUIREMENT_APPROVED" | "DOCUMENT_UPLOADED" | "EVIDENCE_MAPPED" | "VALIDATION_RUN" | "CORRIGENDUM_APPLIED" | "REPORT_GENERATED" | etc.
- `entityType` (string).
- `entityId` (string).
- `details` (string).
- `previousHash` (string): Hash of preceding audit event for chain integrity.
- `currentHash` (string): SHA-256 of `(id + eventType + entityId + timestamp + details + previousHash)`.
- `timestamp` (string, ISO).

### 2.14 ApplicationSetting (`settings`)
- `key` (string, PK).
- `value` (any).

