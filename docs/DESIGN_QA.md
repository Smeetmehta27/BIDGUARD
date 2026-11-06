# BIDGUARD — Evidence Ledger Design System Implementation & QA Report

**Project Version**: `0.0.0` (`package.json`)  
**Design Paradigm**: P4 — Atmospheric Minimalism & High-Craft Light UI (70%) + P2 — Kinetic Typography & Neo-Brutalist Swiss Grids (30%)  
**Theme Polarity**: High-Craft Light Mode (Daylight-First Editorial & Ledger Surface)  
**Domain**: Procurement Compliance, Bid Eligibility Verification & Evidence Provenance Workbench  
**Specification Reference**: `DESIGN.md` (Root Authoritative Specification)

---

## 1. Executive Summary

The BIDGUARD application has been redesigned in accordance with the **Evidence Ledger** design specification (`DESIGN.md`) while preserving all IndexedDB user records, deterministic compliance engines, real browser document processing (PDF.js `v6.5.438`, Mammoth.js `v1.13.0`, SheetJS `xlsx` `v0.18.5`), corrigendum diffing, client-side PDF report generation (`pdf-lib` `v1.17.1`), and SHA-256 audit hash chaining.

### Key Architectural & Design Milestones Completed
1. **Three-Layer CSS Token Architecture (`src/index.css`, `src/App.css`, `src/main.tsx`)**:
   - **Layer 1 (Primitive Tokens)**: Warm Alabaster/Paper (`--canvas: #F5F7F4`, `--surface-1: #FFFFFF`, `--surface-2: #F0F3F0`, `--surface-3: #E9EEEA`), Deep Slate Ink (`--ink-950` through `--ink-500`), Ledger Pine (`--pine-900` through `--pine-050`), and semantic compliance status palettes, plus modular typographic scale (`12px` to `30px`), 4px spacing primitives, and subtle elevation shadows.
   - **Layer 2 (Semantic Tokens)**: Surface hierarchy (`--color-page`, `--color-surface`, `--color-surface-muted`, `--color-surface-disabled`), text hierarchy (`--color-text-primary`, `--color-text-secondary`, `--color-text-muted`), exposed hairline border tokens (`--color-border-subtle`, `--color-border`, `--color-border-strong`), primary interactive tokens, and semantic compliance status tokens (`PASS`, `FAIL`, `MISSING`, `EXPIRED`, `CONFLICT`, `NEEDS_REVIEW`, `NOT_EVALUATED`).
   - **Layer 3 (Component Tokens)**: Scoped variables for shell geometry (`--sidebar-w: 240px`, `--topbar-h: 60px`, `--content-px: 32px`, `--content-py: 24px`), card radii (`8px`), table row heights (`50px` / `40px` compact), badge geometry, and input controls (`40px` height).
   - **System Font Stack & Tabular Numerals**: Uses zero-latency native system font stacks defined in `src/App.css` (`--font-sans: "Segoe UI", -apple-system, BlinkMacSystemFont, system-ui, sans-serif` and `--font-mono: "Cascadia Code", "Consolas", ui-monospace, monospace`) with `font-variant-numeric: tabular-nums` enforced on all numeric, financial, date, and hash cells. No external or `@fontsource` webfont packages are required or fetched at runtime.
2. **Application Shell & Reusable UI Primitives**:
   - `src/components/layout/AppLayout.tsx`: Keyboard skip-to-content link, persistent sidebar on desktop (`>= 1024px`), slide-over drawer with backdrop on tablet/mobile (`< 1024px`), and clean flex/grid sizing (`minWidth: 0`) without masking layout overflow via global `overflow-x: hidden`.
   - `src/components/layout/Sidebar.tsx`: BIDGUARD Evidence Ledger wordmark, 4 structured navigation groups (*Workspace*, *Company Records*, *Output & History*, *Preferences*), active route indicator bar, and local/offline status indicator.
   - `src/components/layout/Header.tsx`: Responsive mobile menu button (hidden on `lg+`), contextual breadcrumbs, `SOURCE → REQUIREMENT → EVIDENCE → DECISION` traceability indicator, conditional `Synthetic benchmark data` badge, and local/offline status badge.
   - `src/components/ui/Badge.tsx`, `Button.tsx`, `Card.tsx` (`Card`, `PageHeader`, `KpiStrip`, `StatCard`, `EmptyState`), `Modal.tsx`, and `Toast.tsx`.

---

## 2. Screens Redesigned & Verified (All 12 Routes)

| Route | Component | Redesign & Functional Verification Summary | Status |
| :--- | :--- | :--- | :--- |
| `/` | `src/features/dashboard/DashboardPage.tsx` | Redesigned empty first-run onboarding state and populated workspace overview with 6-cell Swiss KPI strip, actionable attention register, active tender register, recent verification runs, and SHA-256 audit feed. | Verified |
| `/tenders` | `src/features/tenders/TendersPage.tsx` | Redesigned tender register with search/status/company filter bar, wide first column (`Tender ID / Title & Issuer`) with 2-line title clamping and single-line issuer truncation, tabular INR values (`₹15 Cr`), cutoff dates (`15/03/2025`), last verification status pills, responsive column hiding, and zero horizontal scrolling at `1440px`. | Verified |
| `/tenders/:id` | `src/features/tenders/TenderDetailPage.tsx` | Redesigned primary tender workbench with persistent header bar, company selector, compliance verification trigger, PDF export button (`pdf-lib`), and 6 workflow tabs (*Documents & extraction*, *Requirements*, *Evidence mapping*, *Verification*, *Corrigenda & amendments*, *Reports & history*) all visible on a single row at `1440px` with keyboard arrow navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`). | Verified |
| `/requirements` | `src/features/requirements/RequirementsPage.tsx` | Redesigned requirement register with filter bar, structured threshold expression pills (`>= ₹3 Cr`, `7-year look-back: 1 >= ₹8 Cr / 2 >= ₹5 Cr / 3 >= ₹4 Cr` → `10-year look-back: 1 >= ₹6 Cr / 2 >= ₹4 Cr / 3 >= ₹3 Cr`), source page tags (`RFP printed page 28`), and manual requirement creation modal. | Verified |
| `/companies` | `src/features/companies/CompaniesPage.tsx` | Redesigned master-detail company profile registry with 5 streamlined table columns (`Company / Legal name`, `Type`, `PAN / GST status`, `Records`, `Actions`), privacy-masked statutory identifiers, and a collapsible right-hand Company Profile Inspector (`Hide inspector` / `Show inspector`). | Verified |
| `/evidence` | `src/features/evidence-vault/EvidenceVaultPage.tsx` | Redesigned Evidence Vault with 5 streamlined desktop columns (`Document`, `Category & metric`, `Company`, `FY / Value`, `Validity & actions`), single-line truncated filenames with accessible `title` tooltips, typed `FinancialMetricType` badges (`Turnover`, `Net Worth`, `Contract Value`, `Solvency`), and a collapsible right-hand Evidence Record Inspector. | Verified |
| `/experience` | `src/features/experience/ExperiencePage.tsx` | Redesigned Project Experience register with KPI strip, completion certificate verification badges, client organization metadata, contract value in INR Crores, and add-project modal. | Verified |
| `/mapping` | `src/features/mapping/MappingPage.tsx` | Redesigned two-column Evidence Mapping workbench pairing active tender requirements (left) with mapped company evidence & candidate evidence vault records (right), plus cross-requirement evidence reuse matrix powered by `EvidenceDependencyGraph`. | Verified |
| `/verification` | `src/features/verification/VerificationPage.tsx` | Redesigned Compliance Verification Matrix with 6-cell KPI strip, requirement verification table, and side-by-side Decision & Provenance Inspector displaying deterministic explanation, calculated value vs threshold, requirement clause text, and mapped evidence records. | Verified |
| `/reports` | `src/features/reports/ReportsPage.tsx` | Redesigned Reports screen with generated reports register and formal editorial pre-submission compliance dossier preview (`Tender ID & Title`, `Executive status breakdown`, `Requirement-wise verification & provenance detail`, and `Mapped evidence appendix`). | Verified |
| `/audit` | `src/features/audit/AuditPage.tsx` | Redesigned Activity & Integrity ledger with `Verify hash chain` action, green/crimson cryptographic integrity banner, chronological event register, and side-by-side SHA-256 payload & hash link inspector. | Verified |
| `/settings` | `src/features/settings/SettingsPage.tsx` | Redesigned Settings screen with workspace storage counts, MPCB RTWQMS synthetic benchmark loader, JSON workspace export/import backup controls, and destructive workspace reset confirmation modal. | Verified |

---

## 3. Multi-Viewport Responsive Verification

Every target viewport specified in `DESIGN.md` Section 9.4 was tested in headless Chromium (`run_visual_qa.py`) without global `overflow-x: hidden` masking and verified for zero horizontal page overflow (`document.documentElement.scrollWidth === document.documentElement.clientWidth`):

| Viewport | Class | `clientWidth` | `scrollWidth` | Layout Behavior Verified |
| :--- | :--- | :--- | :--- | :--- |
| `1440×900` | Standard Desktop | `1434px` / `1440px` | `1434px` / `1440px` | Full persistent sidebar, 12-column workbench splits, all 6 Tender Detail tabs on one row, zero horizontal table scroll on Tenders, Evidence Vault, and Companies. |
| `1280×720` | Compact Laptop | `1274px` | `1274px` | Persistent sidebar, responsive table containers, zero clipped actions or overlapping controls. |
| `1024×768` | Small Laptop / Landscape Tablet | `1018px` | `1018px` | Persistent sidebar boundary (`lg:block`), responsive column hiding (`col-hide-lg`), clean tab wrapping. |
| `768×1024` | Portrait Tablet | `762px` | `762px` | Sidebar collapses into slide-over drawer (`lg:hidden` menu trigger active), stacked master-detail panels, responsive column hiding (`col-hide-md`). |
| `390×844` | Modern Mobile | `390px` | `390px` | Single-column card stack, mobile navigation drawer, horizontally scrollable data tables within bounded `.ledger-table-wrap` containers. |
| `375×812` | Compact Mobile | `375px` | `375px` | Zero horizontal page overflow, touch-friendly controls, readable status badges and KPI cells. |

---

## 4. Accessibility & Guardrail Verification

- **Semantic Landmarks**: Verified `<aside aria-label="Primary Navigation">`, `<header>`, `<main id="main-content">`, `<nav>`, `<section>`, and `<table>` across all screens.
- **Skip Navigation Link**: Implemented `.skip-link` (`Skip to main content`) focusing `#main-content` on keyboard Tab.
- **Keyboard Focus Rings & Tablist Arrow Navigation**: Global `:focus-visible` outline (`2px solid var(--color-focus)`, `outline-offset: 2px`) active across all interactive controls; Tender Detail `role="tablist"` supports `ArrowRight`, `ArrowLeft`, `Home`, and `End` keyboard navigation.
- **Modal Focus & Escape Handling**: `Modal.tsx` traps initial focus inside the dialog, restores focus on close, supports `Escape` key dismissal, and declares `role="dialog"` and `aria-modal="true"`.
- **Non-Color-Alone Status Encoding**: Every `Badge` renders both a semantic icon (`CheckCircle2`, `XCircle`, `FileQuestion`, `Clock`, `AlertTriangle`, `HelpCircle`, `MinusCircle`) and an explicit text label (`Pass`, `Fail`, `Missing`, `Expired`, `Conflict`, `Needs Review`, `Not Evaluated`).
- **Toast Live Region**: `Toast.tsx` uses `role="status"` and `aria-live="polite"` without stealing keyboard focus, and can be dismissed via button click.

---

## 5. Offline Verification Performed

- **Network-Isolated Execution**: The production bundle (`dist/`) was served and exercised inside a network-isolated Linux sandbox VM with no outbound internet connectivity. All 12 screens, fonts (native system stack), icons (`lucide-react`), PDF extraction (`pdfjs-dist` `v6.5.438` with local worker `/assets/pdf.worker.min-CIqJB0yW.mjs`), DOCX/XLSX extraction, compliance evaluations, PDF report exports (`pdf-lib` `v1.17.1`), and SHA-256 hash chain checks executed 100% locally without any external network requests.
- **Local IndexedDB Persistence**: Verified via `Dexie.js` (`v4.4.7`) that all tenders, versions, requirements, companies, evidence records, mappings, validation runs, and audit events persist locally in IndexedDB (with a non-destructive v2 schema upgrade adding `financialMetric` indexing).
- **PWA Manifest, Brand Icons & Offline Service Worker**: Verified that `public/manifest.webmanifest` (with `#F5F7F4` background, `#164234` theme color, and dedicated BIDGUARD Evidence Ledger icons `/favicon.svg`, `/icon-192.png`, `/icon-512.png`, `/icon-maskable-512.png`, `/apple-touch-icon.png`), `dist/precache-manifest.json`, and `dist/sw.js` (`bidguard-evidence-ledger-v2-d163fc9c2def`) install and activate cleanly (`navigator.serviceWorker.controller.state === "activated"`), precaching all 12 production assets (including main JS, CSS, and `/assets/pdf.worker.min-CIqJB0yW.mjs`). Full offline reload and SPA navigation (`/`, `/tenders`, `/tenders/tnd-mpcb-2025`, `/evidence`, `/requirements`, `/verification`, `/reports`), offline PDF.js text extraction, and offline PDF report generation were verified after disconnecting Chrome via CDP `Network.emulateNetworkConditions({ offline: true })` and terminating the local HTTP server (see `docs/PWA_RELEASE_VERIFICATION.md`).

---

## 6. Functional & Domain Regression Checks (`DESIGN.md` Section 9.5)

1. **IndexedDB Schema & Non-Destructive v2 Migration**: `src/db/database.ts` preserves all version 1 stores and includes a non-destructive version 2 upgrade that adds `financialMetric` to `evidenceDocuments` and backfills existing records without resetting or deleting user data.
2. **Hardened Financial Metric Validation (`src/domain/validation/compliance-engine.ts`)**:
   - **Turnover Filtering (`isSupportedTurnoverEvidence`)**: Accepts only `CA_TURNOVER_CERTIFICATE`, or `AUDITED_FINANCIALS` / `ITR_ACKNOWLEDGEMENT` when the recorded value is explicitly identified as turnover (`financialMetric === 'TURNOVER'` or turnover/revenue metadata). Rejects work orders, completion certificates, and net worth certificates even when `financialValue` is populated.
   - **Net Worth Filtering & Conflict Detection (`isSupportedNetWorthEvidence`, `validatePositiveNetWorth`)**: Accepts only `NET_WORTH_CERTIFICATE` or `AUDITED_FINANCIALS` explicitly identified as net worth (`financialMetric === 'NET_WORTH'`). Rejects turnover certificates and work orders. Groups multiple net worth records per financial year and returns `CONFLICT` (identifying the FY, both source document filenames, and both formatted INR values) whenever two sources differ by more than the documented `INR 1,000` rounding tolerance (`FINANCIAL_ROUNDING_TOLERANCE_INR`), never silently selecting the last database record.
3. **MPCB RT-WQMS (`2025_MPCB_1176492_1`) Ground Truth**:
   - **Reference Date**: `15 March 2025` (`2025-03-15`).
   - **Scenario A (`Nila Demo Water Systems LLP`) under Original RFP (`v1`)**: `5 PASS, 1 FAIL` (both projects `₹6.30 Cr` on `2018-08-12` and `₹4.20 Cr` on `2019-06-05` fall within the 7-year recency window `2018-03-15` to `2025-03-15`, but fail `1 >= ₹8 Cr`, `2 >= ₹5 Cr`, and `3 >= ₹4 Cr`).
   - **Scenario A (`Nila Demo Water Systems LLP`) after Official Corrigendum 2 (`v2`)**: Confirming the amendment (`7 years → 10 years`, `₹8/5/4 Cr → ₹6/4/3 Cr`) creates Requirement Version `v2` (`Technical Experience: Similar Works (Amended: 10 Years)`) and re-evaluating produces `6 PASS, 0 FAIL, 0 CONFLICT` (satisfying `2 projects each >= ₹4.00 Cr` and `1 project >= ₹6.00 Cr` within `2015-03-15` to `2025-03-15`).
   - **Scenario B (`Kaveri Demo Instrumentation LLP`)**: Produces `2 PASS, 2 FAIL, 1 MISSING, 1 CONFLICT` (`CONFLICT` in `FY 2023-24` between `02_CA_Turnover_Certificate_FY23-24_SYNTHETIC.pdf` `₹2.60 Cr` and `03_Audited_Financial_Summary_FY23-24_SYNTHETIC.pdf` `₹2.10 Cr`; `FAIL` on negative net worth `-₹0.20 Cr` in `FY 2021-22`; `FAIL` on experience with 1 project at `₹3.50 Cr`; `MISSING` on GST).
4. **PDF Report Export (`pdf-lib` `v1.17.1`)**: Generating and downloading a PDF compliance report via `pdf-lib` (`src/services/report-generator.ts`) succeeds and archives the report in IndexedDB.
5. **SHA-256 Audit Log Hash Chain**: Running `Verify hash chain` on `/audit` validates all chronological events (`Hash chain verified`).

---

## 7. Build, Lint & Automated Test Results

| Command | Result | Details |
| :--- | :--- | :--- |
| `npm run lint` | **PASS (Exit 0)** | `oxlint`: Found **0 warnings and 0 errors** across 53 files (`src`). |
| `npm test` | **PASS (Exit 0)** | `vitest run`: **8 passed test files, 36 passed tests** in 1.35s (`audit.test.ts`: 2, `compliance-experience.test.ts`: 7, `compliance-financial.test.ts`: 17, `currency.test.ts`: 4, `report-generator.test.ts`: 1, `requirement-extractor.test.ts`: 2, `sanity.test.ts`: 1, `scenarios.test.ts`: 2). |
| `npm run build` | **PASS (Exit 0)** | `tsc -b && vite build`: TypeScript strict project references compiled cleanly with 0 errors; production bundle emitted to `dist/`. |