# BIDGUARD Build & Implementation Status

## 1. Project Overview
- **Project**: BIDGUARD — Tender Compliance & Evidence Intelligence Platform (`Evidence Ledger` Design System)
- **Version**: `0.0.0` (matches `package.json`)
- **Stack**: React `^19.3.1`, TypeScript `~7.0.2`, Vite `^8.3.5`, Tailwind CSS `^4.3.4`, Dexie.js `^4.4.7` (IndexedDB), PDF.js `^6.5.438` (`pdfjs-dist` `6.5.438` in `package-lock.json`), Mammoth.js `^1.13.0`, SheetJS (`xlsx` `^0.18.5`), `pdf-lib` `^1.17.1`, Vitest `^5.1.0`.
- **Typography**: Native system UI & monospace font stacks (`--font-sans: "Segoe UI", -apple-system, BlinkMacSystemFont, system-ui, sans-serif`; `--font-mono: "Cascadia Code", "Consolas", ui-monospace, monospace`) with `tabular-nums` for zero-network-latency offline rendering.
- **Operating Mode**: 100% Local Browser Processing. No external AI APIs, external databases, or third-party cloud telemetry.

## 2. Module Implementation Status

| Module | Name | Status | Verified Capabilities |
|---|---|---|---|
| M01 | Application Shell & Evidence Ledger Design System | Complete | 3-layer CSS token architecture (`src/App.css`, `src/index.css`), persistent 240px sidebar, 60px top header with live online/offline indicator, traceability indicator, breadcrumbs, modals, toasts, cards, tables, badges, and responsive layout across `1440×900` down to `375×812`. |
| M02 | Dashboard | Complete | Real-time computed KPIs (Active Tenders, Requirements Needing Review, Missing Evidence, Conflicts, Verified Checks, Evidence Vault Records), actionable attention register, active tender register, and 1-click MPCB benchmark seeder. |
| M03 | Tender Management | Complete | Tender CRUD, metadata (Tender ID, Issuer, Value, Deadline, Reference Date), version history (`Original RFP` vs `Corrigendum`), wide first-column register with 2-line title clamping, and responsive column hiding with zero horizontal scroll at `1440px`. |
| M04 | Document Processing Engine | Complete | Asynchronous page-by-page PDF.js (`pdfjs-dist` `6.5.438`) text extraction with memory cleanup, Mammoth DOCX parsing, SheetJS XLSX parsing, SHA-256 calculation, and scanned doc detection. |
| M05 | Requirement Intelligence Engine | Complete | Deterministic pattern extraction for Indian public procurement (CPPP, GeM, State tenders, including MPCB parenthetical phrasing `Seven (07) years` / `Ten (10) years` and `One (01) project...`): turnover, net worth, experience alternatives, mandatory docs, non-blacklisting, bank solvency. |
| M06 | Company Management | Complete | Multi-company profile management with PAN, GSTIN, legal business type (LLP, Pvt Ltd, etc.), registered office address, incorporation date, 5-column desktop register, and collapsible profile inspector. |
| M07 | Evidence Vault | Complete | Reusable document repository with category tagging, typed `FinancialMetricType` (`TURNOVER`, `NET_WORTH`, `CONTRACT_VALUE`, `SOLVENCY`, `OTHER`), financial year, financial value, issue/expiry tracking, single-line truncated filenames with tooltips, 5-column desktop register, collapsible inspector, SHA-256 hash preservation, and binary Blob storage. |
| M08 | Structured Project Experience | Complete | Completed & ongoing similar work citations: project name, client organization, contract value in INR, start & completion dates, work category, status, and linked certificates. |
| M09 | Evidence Mapping Engine | Complete | Many-to-many relationship mapping between requirements and evidence documents with cross-requirement reuse tracking and unmapped warnings. |
| M10 | Deterministic Compliance Rule Engine | Complete | Pure TypeScript domain engine: Strict turnover & net worth metric filtering, average annual turnover calculation, missing financial year detection, cross-document conflict detection for both turnover and net worth (`> INR 1,000` tolerance), positive net worth verification, and alternative experience condition evaluation (independent OR logic) with deterministic UTC recency window (`cutoffDate = referenceDate - lookBackYears`) and `NEEDS_REVIEW` flagging for ongoing/ambiguous project dates. |
| M11 | Evidence Dependency Graph | Complete | Dependency tracking between `TenderVersion -> Requirement -> EvidenceDocument -> ValidationResult`, enabling incremental revalidation of affected rules. |
| M12 | Corrigendum Management | Complete | Multi-version tender support (`Original RFP` vs `Corrigenda`), clause diff detection, threshold relaxation analysis (MPCB Corrigendum 2 Table PQ4: `7 years → 10 years`, `₹8/5/4 Cr → ₹6/4/3 Cr`), and version-safe amendment confirmation preserving historical `RequirementVersion` rows. |
| M13 | Verification Dashboard | Complete | Requirement-by-requirement audit breakdown, explainable formulas, conflict alerts displaying conflicting source documents, status filtering (`PASS`, `FAIL`, `CONFLICT`, `MISSING`, `EXPIRED`, `NEEDS_REVIEW`). |
| M14 | PDF Verification Report | Complete | Client-side downloadable PDF generated with `pdf-lib` (`^1.17.1`) containing executive summary, requirement breakdowns, provenance references, and the mandatory pre-submission disclaimer. |
| M15 | Audit Trail & Integrity | Complete | Cryptographically hash-linked audit log using Web Crypto SHA-256 (with deterministic FIPS 180-4 fallback for non-HTTPS/sandboxed contexts). Verifiable audit chain with tamper detection. |
| M16 | Local Database & Storage | Complete | Dexie.js v4 (`^4.4.7`) over IndexedDB with non-destructive v1 -> v2 schema migration (`financialMetric`), Blob storage, and transactional JSON export/import backup. |
| M17 | Offline-First PWA | Complete | Web App Manifest (`manifest.webmanifest` with `#F5F7F4` / `#164234` Evidence Ledger colors and dedicated `192×192`, `512×512`, maskable `512×512`, `apple-touch-icon.png`, and `favicon.svg` brand icons), build-time precache manifest generator (`scripts/generate-precache-manifest.mjs`), verified Service Worker (`sw.js`) precaching all 12 production assets (JS, CSS, PDF.js worker, manifest, icons), offline SPA route navigation, offline PDF.js extraction, and offline PDF report generation (`docs/PWA_RELEASE_VERIFICATION.md`). |
| M18 | Settings & Data Management | Complete | Storage quota estimation, table record counts, benchmark seeder, JSON backup export, backup restoration, and database wipe. |

## 3. Automated Test Verification

All automated tests executed via `npm test` (`vitest run`):
- **Test Files**: 8 passed (8)
- **Tests**: 36 passed (36)
- **Execution Time**: ~1.35s

### Test Suites:
1. `src/test/sanity.test.ts` — Basic runner assertions (1 test).
2. `src/test/currency.test.ts` — Indian currency normalization (Crores, Lakhs, raw Rupees) and compact formatting (4 tests).
3. `src/test/compliance-financial.test.ts` — Average turnover calculation, work-order and net-worth cross-metric rejection, turnover-as-net-worth rejection, conflicting net worth detection (`CONFLICT` with both documents, values, and FY), corroborating value rounding tolerance (`<= INR 1,000`), missing financial years (`MISSING`), positive net worth checks, and CA vs Audited turnover conflict detection (17 tests, including 3-way pairwise financial conflict detection, negative net-worth conflict/corroboration, exact INR 1,000 boundary, multi-year conflict detection, Audited Financials/ITR default OTHER classification, ambiguous legacy NEEDS_REVIEW flagging, and 7-status notification formatting).
4. `src/test/compliance-experience.test.ts` — Exact MPCB Original RFP (`7-year` look-back, `1@₹8Cr OR 2@₹5Cr OR 3@₹4Cr`) vs Corrigendum 2 (`10-year` look-back, `1@₹6Cr OR 2@₹4Cr OR 3@₹3Cr`) regression tests, independent alternative evaluation, `7 → 5 years` error guard, recency window vs duration semantics test, ongoing/ambiguous date `NEEDS_REVIEW` test, and pre-cutoff rejection test (7 tests, including strict separation of EvidenceDocument IDs from ProjectExperience IDs in validateTechnicalExperience).
5. `src/test/scenarios.test.ts` — Full benchmark evaluation (2 tests):
   - **Scenario A (`Nila Demo Water Systems LLP`)**: Fails under original MPCB criteria (`5 PASS, 1 FAIL`); passes under amended Corrigendum 2 criteria (`6 PASS, 0 FAIL`).
   - **Scenario B (`Kaveri Demo Instrumentation LLP`)**: Detects `₹2.60 Cr` (CA Certificate) vs `₹2.10 Cr` (Audited Summary) FY 2023-24 turnover conflict, fails negative net worth (`-₹0.20 Cr` in FY 2021-22), fails experience (`1 project @ ₹3.50 Cr`), and flags missing GST (`2 PASS, 2 FAIL, 1 MISSING, 1 CONFLICT`).
6. `src/test/requirement-extractor.test.ts` — Deterministic pattern matching and candidate requirement extraction across standard phrasing and official MPCB RFP Page 29 / Corrigendum 2 Page 3 Table PQ4 phrasing (2 tests).
7. `src/test/audit.test.ts` — Cryptographic SHA-256 hash chaining and tamper detection (2 tests).
8. `src/test/report-generator.test.ts` — Multi-page PDF verification report generation via `pdf-lib` (1 test).

## 4. Production Build & Lint Verification

Executed `npm run build`:
- `tsc -b`: 0 TypeScript errors.
- `vite build`: Clean client production bundle in `dist/` with ESM worker `pdf.worker.min.mjs`.

Executed `npm run lint`:
- `oxlint`: 0 warnings, 0 errors across 53 files.
