# BIDGUARD — Release Candidate Domain Edge-Case & Final Polish Audit

**Date**: 2026-11-06

**Project Version**: `0.0.0` (`package.json`)

**Scope**: Resolution of five remaining domain and UI edge cases identified during independent source-code inspection prior to release cut, without altering the approved **Evidence Ledger** visual design system.

## 1. Issues Discovered & Root Causes

1. **First-Record-Only Comparison in Financial Conflict Detection (`src/domain/validation/compliance-engine.ts`)**:

   * **Issue**: Both `validateFinancialTurnover()` and `validatePositiveNetWorth()` previously compared every supporting document's value only against the first record (`entries[0].value`) for each financial year (`Math.abs(e.value - firstVal) > FINANCIAL_ROUNDING_TOLERANCE_INR`).

   * **Root Cause**: When three or more supporting documents exist for the same financial year—for example, Document A = `INR 100,000`, Document B = `INR 100,900`, and Document C = `INR 99,100`—both `|B - A| = 900` and `|C - A| = 900` are within the documented `INR 1,000` tolerance, so comparing only against `A` missed the conflict even though `|B - C| = 1,800 > INR 1,000`.

2. **Ambiguous Financial Statements Defaulting to Turnover (`src/features/evidence-vault/EvidenceVaultPage.tsx`, `src/db/database.ts`, `src/domain/validation/compliance-engine.ts`)**:

   * **Issue**: `defaultMetricForCategory()` in `EvidenceVaultPage.tsx` returned `'TURNOVER'` for `AUDITED_FINANCIALS` and `ITR_ACKNOWLEDGEMENT`, and `inferLegacyFinancialMetric()` in `src/db/database.ts` matched generic phrases such as `"Financial Summary"` or untyped `ITR_ACKNOWLEDGEMENT` records as `'TURNOVER'`.

   * **Root Cause**: Audited financial statements and income-tax return acknowledgements can record multiple distinct figures (turnover, net worth, profit after tax, total taxable income, or tax paid). Assuming `'TURNOVER'` by default risked treating an unspecified monetary figure as compliant annual turnover without explicit user selection.

3. **`ProjectExperience` IDs Stored in `evidenceDocumentIds` (`src/domain/validation/compliance-engine.ts`, `src/types/index.ts`)**:

   * **Issue**: `validateTechnicalExperience()` constructed `evidenceDocumentIds` using `projects.map((p) => p.workOrderDocId || p.completionCertDocId || p.id)`. When `workOrderDocId` or `completionCertDocId` was absent—or when only one of the two was present—`p.id` (a `ProjectExperience` primary key) was inserted into `evidenceDocumentIds`, or the second certificate ID was dropped.

   * **Root Cause**: `ValidationResult` lacked a dedicated `projectExperienceIds?: string[]` field to separate `ProjectExperience` record references from `EvidenceDocument` references.

4. **Incomplete Verification Completion Notifications (`src/features/verification/VerificationPage.tsx`, `src/features/tenders/TenderDetailPage.tsx`)**:

   * **Issue**: Completion toasts displayed only `Pass`, `Fail`, and `Conflict` counts (`Verification complete: X Pass, Y Fail, Z Conflict`) and always invoked the green `success()` toast variant.

   * **Root Cause**: If a verification run resulted in `0 Fail` and `0 Conflict` but had `Missing`, `Expired`, `Needs Review`, or `Not Evaluated` items, the notification omitted those counts and presented a green success toast that could be misread as a clean pass.

5. **Dashboard `Active tenders` Table Horizontal Width at `1280px` (`src/features/dashboard/DashboardPage.tsx`)**:

   * **Issue**: The `Active tenders` table on `DashboardPage.tsx` rendered 8 separate columns (`Tender ID / Title`, `Issuing organization`, `Associated company`, `Estimated value`, `Submission deadline`, `Workflow status`, `Last verification`, `Action`), which required wider horizontal space at `1280×720`.

   * **Root Cause**: `Issuing organization` and `Workflow status` / `Last verification` were split into separate wide columns rather than using the compact 6-column ledger structure established on `TendersPage.tsx`.

## 2. Corrections Applied

1. **Deterministic Full-Range / Pairwise Financial Conflict Detection**:

   * Implemented `hasPairwiseFinancialConflict(entries, toleranceInr)` in `src/domain/validation/compliance-engine.ts`, which evaluates every pair `(i, j)` (`i < j`) and computes `minValue`, `maxValue`, and `spreadInr = maxValue - minValue`. Whenever `spreadInr > FINANCIAL_ROUNDING_TOLERANCE_INR` (`INR 1,000`), a deterministic `CONFLICT` is returned.

   * Applied identical conflict-detection logic to both `validateFinancialTurnover()` and `validatePositiveNetWorth()`, recording `minValue`, `maxValue`, `spreadInr`, and all contributing document filenames/values inside `calculationDetails.conflicts`.

2. **Explicit Metric Classification for Audited Financials & ITR Documents**:

   * Updated `defaultMetricForCategory()` in `src/features/evidence-vault/EvidenceVaultPage.tsx` so `AUDITED_FINANCIALS` and `ITR_ACKNOWLEDGEMENT` default to `'OTHER'`, while preserving unambiguous defaults (`CA_TURNOVER_CERTIFICATE → 'TURNOVER'`, `NET_WORTH_CERTIFICATE → 'NET_WORTH'`, `WORK_ORDER → 'CONTRACT_VALUE'`, `COMPLETION_CERTIFICATE → 'CONTRACT_VALUE'`, `SOLVENCY_CERTIFICATE → 'SOLVENCY'`).

   * Added form validation in `EvidenceVaultPage.tsx` requiring the user to explicitly select the financial metric (e.g. `Annual Turnover` or `Net Worth`) before saving a numeric `financialValue` on `AUDITED_FINANCIALS` or `ITR_ACKNOWLEDGEMENT`.

   * Tightened `inferLegacyFinancialMetric()` in `src/db/database.ts` and `isSupportedTurnoverEvidence()` / `isSupportedNetWorthEvidence()` / `isAmbiguousFinancialStatement()` in `src/domain/validation/compliance-engine.ts` so generic filenames like `"Audited Financial Summary"` or untyped ITRs are not auto-classified as `'TURNOVER'`. When mapped without an explicit metric, they are flagged as `NEEDS_REVIEW` (while still participating in cross-document conflict detection if their value contradicts another certificate for the same FY).

3. **Strict Experience Evidence Provenance Separation**:

   * Added `projectExperienceIds?: string[]` to `ValidationResult` (`src/types/index.ts`).

   * Updated `validateTechnicalExperience()` (`src/domain/validation/compliance-engine.ts`) so `evidenceDocumentIds` contains strictly valid `EvidenceDocument` IDs (`[p.workOrderDocId, p.completionCertDocId]` filtered for non-empty IDs, retaining both work-order and completion-certificate IDs) and never `p.id`. `ProjectExperience` IDs are stored in `result.projectExperienceIds` and `result.calculationDetails.projectExperienceIds`.

   * Seeded the linked work-order and completion-certificate `EvidenceDocument` records (`evi-nila-wo1`, `evi-nila-cc1`, `evi-nila-wo2`, `evi-nila-cc2`, `evi-kaveri-wo1`, `evi-kaveri-cc1`) in `src/db/seed-scenarios.ts`.

   * Updated `VerificationPage.tsx`, `TenderDetailPage.tsx`, `ReportsPage.tsx`, and `src/services/report-generator.ts` so the UI inspector and exported PDF reports display both `evidenceDocumentIds` (with navigation to `/evidence-vault`) and `projectExperienceIds` (with navigation to `/projects`).

4. **Complete 7-Status Verification Notifications**:

   * Added `formatVerificationSummaryNotification(summary)` in `src/domain/validation/compliance-engine.ts`, formatting all 7 status counts (`Pass`, `Fail`, `Conflict`, `Missing`, `Expired`, `Needs Review`, `Not Evaluated`) and computing `isCleanPass: boolean` (`true` only when `passed === total` and all 6 non-pass counts are `0`).

   * Updated `VerificationPage.tsx` and `TenderDetailPage.tsx` to display `success(notif.title, notif.message)` only when `notif.isCleanPass` is true, and `warning(notif.title, notif.message)` whenever any unresolved item exists.

5. **Dashboard `Active tenders` Table Refinement**:

   * Rebalanced the `Active tenders` table in `src/features/dashboard/DashboardPage.tsx` into 6 clean columns (`Tender ID / Title & Issuer`, `Associated company`, `Est. value`, `Deadline`, `Status & Last verification`, `Action`) with 2-line title clamping (`.line-clamp-2`) and single-line issuer truncation (`.truncate-single`).

   * Verified in headless Chromium at both `1440×900` (`scrollWidth === clientWidth === 1128px`) and `1280×720` (`scrollWidth === clientWidth === 968px`) that the table has **zero horizontal scrolling** (`overflow: 0`) without globally suppressing overflow.

## 3. Files Modified

* `src/types/index.ts` — Added `projectExperienceIds?: string[]` to `ValidationResult`.

* `src/db/database.ts` — Tightened `inferLegacyFinancialMetric()` so generic `"Audited Financial Summary"` and untyped `ITR_ACKNOWLEDGEMENT` records are not auto-classified as `'TURNOVER'`.

* `src/db/seed-scenarios.ts` — Added `EvidenceDocument` records for project work orders and completion certificates (`evi-nila-wo1`, `evi-nila-cc1`, `evi-nila-wo2`, `evi-nila-cc2`, `evi-kaveri-wo1`, `evi-kaveri-cc1`).

* `src/domain/validation/compliance-engine.ts` — Added `hasPairwiseFinancialConflict()`, `isAmbiguousFinancialStatement()`, `formatVerificationSummaryNotification()`, updated `validateFinancialTurnover()`, `validatePositiveNetWorth()`, and `validateTechnicalExperience()`.

* `src/features/evidence-vault/EvidenceVaultPage.tsx` — Exported `defaultMetricForCategory()` returning `'OTHER'` for `AUDITED_FINANCIALS` and `ITR_ACKNOWLEDGEMENT`, and enforced explicit metric selection when uploading a monetary value for those categories.

* `src/features/verification/VerificationPage.tsx` — Integrated `formatVerificationSummaryNotification()`, updated calculation breakdown renderers, and displayed separate `EvidenceDocument` and `ProjectExperience` provenance lists with navigation links.

* `src/features/tenders/TenderDetailPage.tsx` — Integrated `formatVerificationSummaryNotification()` and added separate `EvidenceDocument` and `ProjectExperience` provenance lists in the Verification tab inspector.

* `src/features/reports/ReportsPage.tsx` & `src/services/report-generator.ts` — Included `EvidenceDocument` and `ProjectExperience` provenance in both the Editorial Report Preview and exported PDF reports.

* `src/features/dashboard/DashboardPage.tsx` — Refined the `Active tenders` table to 6 balanced columns with zero horizontal overflow at `1440px` and `1280px`.

* `src/test/compliance-financial.test.ts` — Added 7 new edge-case regression tests (17 total financial tests).

* `src/test/compliance-experience.test.ts` — Added experience provenance separation regression test (7 total experience tests).

* `docs/RELEASE_CANDIDATE_AUDIT.md`, `docs/FINAL_READINESS_AUDIT.md`, `docs/BUILD_STATUS.md`, `docs/DESIGN_QA.md` — Updated engineering and QA documentation.

## 4. Exact Test, Lint & Build Outcomes

### Linter (`npm run lint` -> `oxlint`)

```
> bidguard@0.0.0 lint
> oxlint

Finished in 382ms on 53 files using 4 threads.
Found 0 warnings and 0 errors.

```

### Unit & Regression Test Suite (`npm test` -> `vitest run`)

```
> bidguard@0.0.0 test
> vitest run

 RUN  v5.1.0 /working_dir/c_ef56a7daf34833e9/Projects/BIDGUARD

 ✓ src/test/audit.test.ts (2 tests) 8ms
 ✓ src/test/compliance-experience.test.ts (7 tests) 6ms
 ✓ src/test/compliance-financial.test.ts (17 tests) 8ms
 ✓ src/test/currency.test.ts (4 tests) 2ms
 ✓ src/test/report-generator.test.ts (1 tests) 60ms
 ✓ src/test/requirement-extractor.test.ts (2 tests) 9ms
 ✓ src/test/sanity.test.ts (1 tests) 0ms
 ✓ src/test/scenarios.test.ts (2 tests) 4ms

 Test Files  8 passed (8)
      Tests  36 passed (36)
   Duration  1.35s

```

### Production Build (`npm run build` -> `tsc -b && vite build`)

```
> bidguard@0.0.0 build
> tsc -b && vite build

vite v8.3.5 building for production...
✓ built in 27.73s
dist/index.html                         0.72 kB
dist/assets/index-DPL666Bx.css            25.89 kB
dist/assets/index-1WbyqcYz.js            2163.22 kB

```

## 5. Remaining Limitations

1. **Scanned Image PDFs Without Embedded Text Layer**: Official scanned PDFs (such as `test-data/official/MPCB_RT-WQMS_Corrigendum_2_2025.pdf`, which has 51 scanned image pages and 0 embedded text characters) are deterministically detected (`isLikelyScanned: true`, status `SCANNED_NEEDS_OCR`) and flagged for human review or external OCR rather than silently fabricating text. For the MPCB benchmark workflow, the transcribed Page 3 Table PQ4 clause text is provided via the benchmark loader.

2. **Ambiguous Tender Clause Dates & Ongoing Projects**: Where a bidder's qualification depends on an `ONGOING` project or a record lacking a certified completion date within the look-back window, `validateTechnicalExperience()` returns `NEEDS_REVIEW` rather than assuming eligibility.

3. **Offline Service Worker Verification Completed**: Resolved the `/vite.svg` precache defect in `public/sw.js`, added build-time precache manifest generation (`scripts/generate-precache-manifest.mjs` & `vite.config.ts`), created dedicated BIDGUARD Evidence Ledger brand icons (`favicon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`), and verified all 17 offline PWA steps and all 12 application routes (`/`, `/tenders`, `/tenders/tnd-mpcb-2025`, `/requirements`, `/companies`, `/evidence`, `/experience`, `/mapping`, `/verification`, `/reports`, `/audit`, `/settings`) in headless Chromium with CDP `offline: true` and the local HTTP server terminated, using content-based SHA-256 precache hashing (`v2-d163fc9c2def`) and exact `CACHE_PREFIX` cache cleanup (documented in `docs/PWA_RELEASE_VERIFICATION.md`).

## 6. Manual Release Checklist

* \[ \] **1. Install & Build Verification**: Run `npm ci && npm run lint && npm test && npm run build` on target release workstation and confirm 0 lint errors, 36 passing tests, and clean `dist/` output.

* \[ \] **2. Benchmark Scenario A Verification**: Load the MPCB benchmark dataset from Dashboard or Settings, run compliance verification for **Nila Demo Water Systems LLP** under Original RFP (`v1`) and confirm `5 Pass • 1 Fail` (with warning toast showing all 7 status counts). Confirm Corrigendum 2 (`v2`), re-run verification, and confirm `6 Pass` clean-pass toast.

* \[ \] **3. Benchmark Scenario B Verification**: Switch active company to **Kaveri Demo Instrumentation LLP**, run verification, and confirm `2 Pass • 2 Fail • 1 Conflict • 1 Missing` (detecting the `₹2.60 Cr` vs `₹2.10 Cr` turnover conflict in `FY 2023-24`).

* \[ \] **4. Evidence Vault Upload Guard**: Open **Evidence Vault → Upload evidence**, select `Audited Financials` or `ITR Acknowledgement`, confirm `Financial metric classification` defaults to `Other / Unspecified metric`, and verify that submitting a numeric value without selecting `Annual Turnover` or `Net Worth` prompts an explicit validation message.

* \[ \] **5. Provenance Navigation & PDF Export**: In **Verification**, inspect the Technical Experience result, verify that work-order/completion-certificate documents appear under `Supporting evidence documents` and project records appear under `Associated project experience records`, and export the PDF report on `/reports` to confirm provenance lines render cleanly.

* \[ \] **6. PWA Offline Reload Check**: Serve `dist/` (`npx serve dist`), load the app once in Chrome/Edge, toggle **Network → Offline** in DevTools, reload the page, and verify cached shell and IndexedDB data access.