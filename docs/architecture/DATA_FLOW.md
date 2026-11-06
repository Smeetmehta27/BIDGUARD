# BIDGUARD Data Flow & Lifecycle Specification

## 1. End-to-End Workflow

```mermaid
sequenceDiagram
    autonumber
    actor User as Bid Manager
    participant UI as BIDGUARD UI
    participant DocEngine as Document Engine (PDF.js)
    participant ReqIntel as Requirement Intelligence
    participant DB as IndexedDB (Dexie)
    participant ValEngine as Compliance Engine
    participant RepGen as Report Generator (pdf-lib)

    User->>UI: 1. Create Company Profile & Upload Evidence
    UI->>DB: Store Company & Evidence (Blob + SHA-256)
    
    User->>UI: 2. Create Tender & Upload Official RFP PDF
    UI->>DocEngine: Page-by-page text extraction
    DocEngine->>DB: Store ExtractedPages with provenance
    
    UI->>ReqIntel: Run heuristic pattern matcher on extracted text
    ReqIntel->>UI: Present candidate requirements (Turnover, Net Worth, Experience, Documents)
    User->>UI: 3. Review, tune & approve requirements
    UI->>DB: Save approved Requirements & RequirementVersions
    
    User->>UI: 4. Map Company Evidence to Requirements
    UI->>DB: Store EvidenceMappings (many-to-many)
    
    User->>UI: 5. Execute Compliance Verification
    UI->>ValEngine: Pass Requirements, Mappings, Evidence, and Experience
    ValEngine->>ValEngine: Compute Average Turnover, Net Worth, Experience Alternatives, Conflicts
    ValEngine->>DB: Store ValidationRun & ValidationResults
    UI->>User: Display Verification Dashboard with exact explanations & breakdowns
    
    opt Corrigendum Published
        User->>UI: 6. Upload Corrigendum PDF
        UI->>DocEngine: Extract Corrigendum text
        UI->>ReqIntel: Compare Corrigendum vs Original RFP
        User->>UI: 7. Review amendment diff & confirm change
        UI->>DB: Create new RequirementVersion (e.g. MPCB Corrigendum 2 PQ4)
        UI->>ValEngine: Revalidate affected requirements
        ValEngine->>DB: Store updated ValidationResults with historical traceability
    end
    
    User->>UI: 8. Generate Verification Report
    UI->>RepGen: Build structured PDF with audit trails & disclaimers
    RepGen->>User: Download traceable pre-submission verification PDF
```

## 2. Deterministic Verification Flow

### 2.1 Turnover Validation Logic
1. Retrieve required financial years from requirement criteria (e.g. `["FY 2021-22", "FY 2022-23", "FY 2023-24"]`).
2. Collect mapped evidence items tagged as turnover (CA Turnover Certificate, Audited Financials).
3. **Cross-Document Consistency Check**: If multiple documents provide turnover for the same financial year (e.g. CA Certificate reports ₹2.6 Cr while Audited Financials reports ₹2.1 Cr):
   - Flag status as `CONFLICT`.
   - Record both values and source documents in calculation details.
   - Do NOT guess or average disparate values.
4. If any required financial year lacks evidence:
   - Mark status as `MISSING` (or `NEEDS_REVIEW`), stating which financial year is missing.
5. If all required years are consistently present:
   - Compute `Average Annual Turnover = Sum(Yearly Turnovers) / Count(Years)`.
   - If `Average >= Threshold`: Return `PASS`.
   - If `Average < Threshold`: Return `FAIL`.

### 2.2 Work Experience & Similar Work Validation Logic
1. Retrieve tender criteria:
   - Look-back period (e.g. 7 years or 10 years).
   - Reference date (e.g., tender submission date or configured date).
   - Alternatives array (e.g., Alternative 1: 1 project >= ₹8 Cr; Alternative 2: 2 projects >= ₹5 Cr; Alternative 3: 3 projects >= ₹4 Cr).
2. Retrieve mapped project experiences with verified completion dates and values.
3. Filter projects where `completionDate >= (referenceDate - lookBackYears)`.
4. For each alternative:
   - Count qualifying projects that meet or exceed `minValuePerProject`.
   - Check if count satisfies `projectCount`.
5. If at least one alternative is satisfied:
   - Return `PASS`, with detailed explanation showing which alternative passed and status of other alternatives.
6. If no alternative is satisfied:
   - Return `FAIL`, detailing shortfall for every alternative.

## 3. Corrigendum & Revalidation Flow
1. Uploading Corrigendum creates a new `TenderVersion` (`versionNumber = 2`).
2. When the user confirms an amendment on Requirement `R1`:
   - An amended `RequirementVersion` (`v2`) is created, referencing Corrigendum 2.
   - `R1.activeVersionId` is pointed to `v2`.
   - Dependency Graph marks `R1` validation result as `STALE`.
   - Revalidation executes specifically for `R1` without re-running unrelated requirements.
   - Historical verification run for `v1` is preserved.

