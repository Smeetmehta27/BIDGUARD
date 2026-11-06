# BIDGUARD Architecture Specification

## 1. Executive Summary

BIDGUARD is an offline-first, local-in-browser document intelligence and tender compliance verification platform designed for Indian MSMEs, tender consultants, and bid management teams.

The platform provides deterministic verification of tender eligibility criteria, evidence provenance tracking, cross-document inconsistency detection, tender amendment (corrigendum) lifecycle management, and traceable audit reporting.

## 2. Core Architecture Principles

1. **Deterministic Over Generative**: Compliance validation decisions are made using deterministic business rules, mathematical calculations, and explicit conditions. Heuristics are used exclusively to suggest candidate requirements and highlight text snippets. Heuristics are never silently promoted to verified rules.
2. **Local-First & Internet Independent**: All document parsing (PDF, DOCX, XLSX), database storage (IndexedDB), validation logic, and PDF report generation occur strictly inside the user's browser environment. No external APIs or cloud services are invoked.
3. **End-to-End Provenance**: Every extracted requirement, candidate rule, and validation decision retains full provenance: document identifier, filename, page number or sheet reference, exact source snippet, and extraction timestamp.
4. **Immutability of Evidence & Version Isolation**: Uploaded source documents and original requirement definitions are immutable. Corrigenda create new requirement versions linked to the original without overwriting history.
5. **Explainability**: Every validation status (`PASS`, `FAIL`, `MISSING`, `EXPIRED`, `CONFLICT`, `NEEDS_REVIEW`) provides human-readable explanations, underlying formulas, normalized input values, and references to supporting documents.

## 3. High-Level Component Architecture

```mermaid
flowchart TD
    subgraph UI ["Presentation Layer (React 19 + Tailwind v4 + React Router v7)"]
        Nav[Navigation & Workspace Shell]
        DashboardView[Dashboard & Quick Actions]
        TenderViews[Tender & Corrigendum Management]
        DocExtractView[Document Extraction & Viewer]
        ReqViews[Requirement Intelligence & Review]
        VaultViews[Company & Evidence Vault]
        MappingView[Evidence-to-Requirement Mapping]
        VerifView[Verification Dashboard & Breakdown]
        ReportView[Report Generator & PDF Export]
        AuditView[Audit Trail & Integrity Inspector]
        SettingsView[Settings & Backup / Restore]
    end

    subgraph Service ["Service & Ingestion Layer"]
        DocProc[Document Processing Engine\n(PDF.js / Mammoth / SheetJS)]
        ReqExtract[Deterministic Requirement Extractor]
        HashService[Web Crypto SHA-256 Engine]
        PdfExport[PDF Report Generator\n(pdf-lib)]
        BackupService[Workspace Export / Import]
    end

    subgraph Domain ["Domain & Validation Engine"]
        RuleEngine[Deterministic Compliance Engine]
        FinValidator[Financial Validator\n(Turnover, Net Worth, Inconsistency)]
        ExpValidator[Experience & Similar Work Validator\n(Alternative OR/AND, Look-back)]
        DocValidator[Document Presence & Expiry Validator]
        DepGraph[Evidence Dependency Graph & Queue]
    end

    subgraph Persistence ["Persistence Layer (IndexedDB / Dexie.js v4)"]
        DB[(BidGuardDatabase)]
        BlobStore[(Document Binary Blob Store)]
    end

    UI --> Service
    UI --> Domain
    Service --> Persistence
    Domain --> Persistence
```

## 4. Module Directory Structure

```
src/
├── app/                  # Application router, shell layouts, navigation
├── assets/               # Local static assets, logos, icons
├── components/           # Reusable UI primitives (buttons, modals, tables, badges)
├── db/                   # Dexie.js database schema, migrations, seed loader
├── domain/               # Domain business logic
│   ├── models/           # Domain models & state definitions
│   ├── rules/            # Compliance rules (BR-001 to BR-019)
│   ├── validation/       # Financial, experience, document validators
│   └── dependency/       # Evidence dependency graph & revalidation queue
├── features/             # Feature slices
│   ├── dashboard/        # Dashboard KPIs, recent runs, quick actions
│   ├── tenders/          # Tender CRUD, document manager, corrigendum wizard
│   ├── requirements/     # Requirement candidate review, editing, manual add
│   ├── companies/        # Company profiles, business metadata
│   ├── evidence-vault/   # Centralized document vault, classification, expiry
│   ├── experience/       # Project experience tracking, citations
│   ├── mapping/          # Interactive requirement-evidence mapping
│   ├── verification/     # Verification dashboard, detailed breakdown
│   ├── reports/          # PDF report generator, viewer, download
│   ├── audit/            # Audit event timeline, hash-chain verification
│   └── settings/         # Workspace config, export/import, storage usage
├── lib/                  # Utilities (currency formatting, date helpers, hash, crypto)
├── repositories/         # Typed data access layer over Dexie
├── services/             # Document extraction, PDF report generation, backup
└── types/                # Core TypeScript interfaces & Zod schemas
```

## 5. Offline & Resource Optimization

1. **Page-by-Page Extraction**: PDFs are processed page-by-page. Extracted text is stored per-page in IndexedDB, and memory buffers are freed after processing each page.
2. **Binary Storage in IndexedDB**: Files are stored as native `Blob` objects in IndexedDB rather than Base64 strings in memory or localStorage.
3. **No External Asset Dependencies**: Fonts and icons use local CSS and SVGs (Lucide React). No external Google Fonts, CDN scripts, or external telemetry are loaded.

