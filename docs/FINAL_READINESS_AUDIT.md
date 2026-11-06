# BIDGUARD — Final Readiness & Financial Validation Hardening Audit

**Date**: 2026-11-06

**Project Version**: `0.0.0` (`package.json`)

**Scope**: Final readiness audit covering (1) Financial validation hardening & typed financial metric classification, (2) Financial regression test suite expansion, (3) Desktop table readability & Tender Detail workspace tab polish, and (4) Documentation reconciliation.

## 1. Financial Validation Findings & Root Causes

During the audit of `src/domain/validation/compliance-engine.ts` and `src/types/index.ts`, four financial validation risks were identified and resolved:

1. **Unrestricted `financialValue` Acceptance in `validateFinancialTurnover`**:

   * **Finding**: `validateFinancialTurnover` filtered `evidenceDocs` using `['CA_TURNOVER_CERTIFICATE', 'AUDITED_FINANCIALS', 'ITR_ACKNOWLEDGEMENT'].includes(e.category) || e.financialValue !== undefined`. Because of `|| e.financialValue !== undefined`, any mapped document carrying a numeric `financialValue` (such as a `WORK_ORDER` contract value, `COMPLETION_CERTIFICATE`, or `NET_WORTH_CERTIFICATE`) was erroneously accepted as annual turnover.

   * **Correction**: Replaced the predicate with `isSupportedTurnoverEvidence(doc)`, which accepts only:

     * `CA_TURNOVER_CERTIFICATE` (unless `financialMetric` is explicitly set to a non-turnover metric),

     * `AUDITED_FINANCIALS` when `financialMetric === 'TURNOVER'` (or for legacy untyped records when filename/description explicitly identifies turnover/revenue/financial summary and does not identify net worth), and

     * `ITR_ACKNOWLEDGEMENT` only when `financialMetric === 'TURNOVER'` (or filename/description explicitly identifies turnover/gross receipts).

2. **Unrestricted `financialValue` Acceptance in `validatePositiveNetWorth`**:

   * **Finding**: `validatePositiveNetWorth` filtered `evidenceDocs` using `e.category === 'NET_WORTH_CERTIFICATE' || e.category === 'AUDITED_FINANCIALS' || (e.financialYear && e.financialValue !== undefined)`. This allowed `CA_TURNOVER_CERTIFICATE` records or turnover-only `AUDITED_FINANCIALS` records to satisfy positive net worth requirements if mapped.

   * **Correction**: Replaced the predicate with `isSupportedNetWorthEvidence(doc)`, which accepts only `NET_WORTH_CERTIFICATE` (unless `financialMetric` is explicitly non-net-worth) and `AUDITED_FINANCIALS` whose recorded metric is explicitly identified as net worth (`financialMetric === 'NET_WORTH'` or net-worth metadata).

3. **Silent Overwrite of Conflicting Net Worth Records for the Same Financial Year**:

   * **Finding**: `validatePositiveNetWorth` accumulated values into `const valuesByYear: Record<string, number> = {}` via `valuesByYear[doc.financialYear.trim()] = doc.financialValue`, silently overwriting earlier records with the last database record when multiple documents reported different net worth values for the same financial year.

   * **Correction**: Grouped all net worth records by financial year (`entriesByYear: Record<string, Array<{ value: number; doc: EvidenceDocument }>>`) and implemented cross-document conflict detection using the documented `FINANCIAL_ROUNDING_TOLERANCE_INR = 1000` (`INR 1,000`) tolerance. When two supporting sources for the same FY differ by `> INR 1,000`, `validatePositiveNetWorth` returns `status: 'CONFLICT'`, listing the financial year, both source document filenames, and both formatted INR values.

4. **Typed Financial Fact Classification & Non-Destructive Database Upgrade**:

   * **Finding**: `EvidenceDocument.financialValue` lacked an explicit metric discriminator distinguishing turnover, net worth, contract value, and bank solvency.

   * **Correction**: Added `FinancialMetricType = 'TURNOVER' | 'NET_WORTH' | 'CONTRACT_VALUE' | 'SOLVENCY' | 'OTHER'` and `financialMetric?: FinancialMetricType` to `EvidenceDocument` (`src/types/index.ts`), added a non-destructive Dexie `version(2)` migration in `src/db/database.ts` that backfills `financialMetric` on existing records without resetting or deleting user data, updated `src/db/seed-scenarios.ts` to populate `financialMetric` explicitly, and added a `Financial metric classification` selector in `src/features/evidence-vault/EvidenceVaultPage.tsx`.

## 2. Visual & Workspace Usability Refinements (Preserving Evidence Ledger Design)

All visual refinements strictly preserve the approved **Evidence Ledger** design tokens, palette, typography, and layout architecture:

1. **Tender Register (`src/features/tenders/TendersPage.tsx`)**:

   * Widened the primary column (`Tender ID / Title & Issuer`, `width: 36%`), clamped long tender titles to 2 lines (`.line-clamp-2`) with full `title` tooltip, and placed the issuing organization as a single-line truncated subtitle directly beneath the title.

   * Consolidated workflow status and last verification badges so all 6 columns (`Tender ID / Title & Issuer`, `Associated company`, `Est. value`, `Deadline`, `Status & Last verification`, `Actions`) fit at `1440px` and `1280px` with **zero horizontal scrollbar**, while hiding lower-priority columns (`Est. value`, `Associated company`, `Deadline`) responsively at narrower breakpoints (`.col-hide-lg`, `.col-hide-md`).

2. **Evidence Vault (`src/features/evidence-vault/EvidenceVaultPage.tsx`)**:

   * Replaced mid-word wrapping (`word-break: break-all`) on long filenames with single-line ellipsis truncation (`.truncate-single`) and accessible `title={doc.filename}` tooltips, while displaying the full filename in the right-hand inspector.

   * Reduced the desktop table from 8 crowded columns to the 5 most useful columns (`Document`, `Category & metric`, `Company`, `FY / Value`, `Validity & actions`), displaying typed `Turnover` / `Net Worth` badges beneath the category.

   * Made the right-hand **Evidence Record Inspector** collapsible (`Hide inspector` / `Show inspector` button in the table header and `×` close button in the inspector header), expanding the table to full width (`lg:col-span-12`) when collapsed and fitting cleanly in `lg:col-span-8` + `lg:col-span-4` with zero horizontal scrolling at `1440px` when open.

3. **Company Register (`src/features/companies/CompaniesPage.tsx`)**:

   * Rebalanced the table to 5 clean columns (`Company / Legal name`, `Type`, `PAN / GST status`, `Records`, `Actions`) with single-line truncated legal names and `title` tooltips.

   * Made the right-hand **Company Profile Inspector** collapsible (`Hide inspector` / `Show inspector` toggle and `×` close button), eliminating horizontal clipping on the `Actions` column at `1440px`.

4. **Tender Detail Workspace Tabs (`src/features/tenders/TenderDetailPage.tsx`)**:

   * Refined tab spacing and sizing with `flexWrap: 'wrap'` so all 6 workflow destinations (*Documents & extraction*, *Requirements*, *Evidence mapping*, *Verification*, *Corrigenda & amendments*, *Reports & history*) are 100% visible on a single row at `1440px` without horizontal clipping or scrollbars, and wrap cleanly onto two rows on smaller screens.

   * Added full WAI-ARIA keyboard arrow navigation (`ArrowRight`, `ArrowLeft`, `Home`, `End`) across the tablist.

5. **General Overflow Hygiene (`src/components/layout/AppLayout.tsx`, `src/App.css`)**:

   * Removed global `overflow-x: hidden` from `body` and `AppLayout.tsx` so horizontal overflow is never globally concealed; horizontal scrolling is scoped exclusively to `.ledger-table-wrap` when needed on compact viewports.

## 3. Files Modified

* `src/types/index.ts` — Added `FinancialMetricType` and `EvidenceDocument.financialMetric`.

* `src/db/database.ts` — Added `inferLegacyFinancialMetric` and non-destructive Dexie `version(2)` schema upgrade.

* `src/domain/validation/compliance-engine.ts` — Added `FINANCIAL_ROUNDING_TOLERANCE_INR`, `isSupportedTurnoverEvidence`, `isSupportedNetWorthEvidence`, hardened `validateFinancialTurnover`, and hardened `validatePositiveNetWorth` with cross-document net-worth conflict detection.

* `src/db/seed-scenarios.ts` — Added explicit `financialMetric: 'TURNOVER'` and `financialMetric: 'NET_WORTH'` tags to seeded benchmark evidence documents.

* `src/test/compliance-financial.test.ts` — Expanded financial test suite to 17 tests and experience test suite to 7 tests (36 total tests across 8 files), including pairwise 3+ document financial conflict detection, default OTHER metric classification for Audited Financials/ITR, strict EvidenceDocument vs ProjectExperience provenance separation, and complete 7-status verification notifications.

* `src/features/tenders/TendersPage.tsx` — Widened first column, clamped titles, consolidated status/verification, and added responsive column hiding.

* `src/features/evidence-vault/EvidenceVaultPage.tsx` — Single-line filename truncation with tooltip, 5-column desktop layout, `financialMetric` upload selector & badges, and collapsible inspector.

* `src/features/companies/CompaniesPage.tsx` — 5-column desktop layout and collapsible company profile inspector.

* `src/features/tenders/TenderDetailPage.tsx` — Unclipped 6-tab navigation bar with keyboard arrow support and single-line source filename truncation.

* `src/components/layout/AppLayout.tsx` & `src/App.css` — Removed global `overflow-x: hidden` and added `.truncate-single`, `.line-clamp-2`, `.col-hide-lg`, and `.col-hide-md` utilities.

* `docs/DESIGN_QA.md`, `docs/BUILD_STATUS.md`, `docs/POST_REDESIGN_DOMAIN_AUDIT.md`, and `docs/FINAL_READINESS_AUDIT.md` — Reconciled documentation accuracy.

## 4. Test, Lint & Build Results

### Automated Tests (`npm test` -> `vitest run`)

```
 RUN  v5.1.0 /working_dir/c_ef56a7daf34833e9/Projects/BIDGUARD

 ✓ src/test/audit.test.ts (2 tests) 6ms
 ✓ src/test/compliance-experience.test.ts (7 tests) 6ms
 ✓ src/test/compliance-financial.test.ts (17 tests) 8ms
 ✓ src/test/currency.test.ts (4 tests) 1ms
 ✓ src/test/report-generator.test.ts (1 tests) 60ms
 ✓ src/test/requirement-extractor.test.ts (2 tests) 8ms
 ✓ src/test/sanity.test.ts (1 tests) 0ms
 ✓ src/test/scenarios.test.ts (2 tests) 2ms

 Test Files  8 passed (8)
      Tests  36 passed (36)
   Duration  0.78s

```

### Linter (`npm run lint` -> `oxlint`)

```
Finished in 350ms on 53 files using 4 threads.
Found 0 warnings and 0 errors.

```

### Production Build (`npm run build` -> `tsc -b && vite build`)

```
vite v8.3.5 building for production...
✓ built in 27.57s
dist/index.html                         0.72 kB
dist/assets/index-DPL666Bx.css            25.89 kB
dist/assets/index-1WbyqcYz.js            2152.11 kB

```

## 5. Offline Verification Performed

1. **Zero External Runtime Dependencies in Isolated Sandbox**: All build, test, and headless Chromium visual QA runs were executed inside an air-gapped Linux VM with no external internet access. The application renders using native system font stacks (`--font-sans` and `--font-mono` in `src/App.css`), local SVG icons (`lucide-react`), local IndexedDB (`Dexie.js` `v4.4.7`), local PDF extraction (`pdfjs-dist` `v6.5.438`), and local PDF generation (`pdf-lib` `v1.17.1`).

2. **Local Persistence & Hash Chain Integrity**: Verified that all benchmark seeding, requirement extraction, evidence mapping, corrigendum confirmation, compliance validation runs, and SHA-256 audit log verification operate entirely against local IndexedDB.

3. **End-to-End Offline PWA Verification**: Verified Service Worker installation and activation (`bidguard-evidence-ledger-v2-d163fc9c2def`), Cache Storage population across all 12 production assets (including hashed JS, CSS, and `/assets/pdf.worker.min-CIqJB0yW.mjs`), full offline page reloads and SPA route transitions after enabling CDP `offline: true` and terminating the local HTTP server (`127.0.0.2:4173`), offline PDF text extraction via the cached PDF.js worker, and offline PDF compliance report generation (`docs/PWA_RELEASE_VERIFICATION.md`).

## 6. Remaining Limitations

* **Scanned Official PDFs**: `test-data/official/MPCB_RT-WQMS_Corrigendum_2_2025.pdf` is a 51-page scanned image PDF with 0 embedded text pages. Direct upload via PDF.js accurately flags it as `SCANNED_NEEDS_OCR` (`isLikelyScanned: true`) requiring human review or OCR, while the benchmark loader provides the transcribed Page 3 Table PQ4 clause text for deterministic comparison.

* **Ambiguous Tender Clauses**: Ongoing projects (`ONGOING`) or project records lacking a certified completion date intentionally return `NEEDS_REVIEW` when needed to satisfy an experience threshold rather than auto-passing without human verification.