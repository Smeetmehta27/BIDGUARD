# BIDGUARD — Post-Redesign Benchmark Correction & Domain Validation Audit

**Date**: 2026-11-06  
**Project Version**: `0.0.0` (`package.json`)  
**Scope**: Functional correctness audit of MPCB RT-WQMS (`2025_MPCB_1176492_1`) Corrigendum 2 criteria, technical experience look-back recency window semantics, financial metric isolation & net-worth conflict detection, Scenario A & Scenario B ground-truth consistency, and PDF report generation (`pdf-lib` `^1.17.1`).  
**UI Constraint**: All approved **Evidence Ledger** visual tokens, system typography, shell geometry, and responsive layouts remain preserved.

---

## 1. Problems Identified & Root Causes

### Problem 1: MPCB Corrigendum 2 Amendment Misreported as `7 Years → 5 Years` and Active Requirement Title Not Updated Upon Confirmation
- **Observation**:
  1. Earlier QA notes erroneously described the MPCB Corrigendum 2 amendment as `7 Years → 5 Years` instead of `7 Years → 10 Years` (`1 >= ₹8 Cr / 2 >= ₹5 Cr / 3 >= ₹4 Cr` → `1 >= ₹6 Cr / 2 >= ₹4 Cr / 3 >= ₹3 Cr`).
  2. When confirming the Corrigendum 2 amendment in the application (`applyCorrigendumAmendment` in `src/services/corrigendum-service.ts` -> `requirementRepository.addAmendedVersion` in `src/repositories/requirement-repository.ts`), the database updated `activeVersionId` to `v2` (`lookBackYears: 10`, `₹6/4/3 Cr`), **but did not update `Requirement.title` or `Requirement.description` on the parent `Requirement` record**.
  3. In `src/services/corrigendum-service.ts`, `analyzeCorrigendumDiff` did not carry forward `referenceDate` onto `amendedConfig`, and defaulted `sourceCorrigendumPage` to `Corrigendum Page 2` rather than `Corrigendum 2, Page 3 (Table PQ4)` (as verified by inspecting `test-data/official/MPCB_RT-WQMS_Corrigendum_2_2025.pdf` Page 3).
  4. In `src/services/requirement-extractor.ts`, `parseExperienceAlternatives` matched numeric strings (`last 7 years`, `1 project >= INR 8 crore`) but did not match the word+parenthetical-number format used in the official MPCB RFP Page 29 and Corrigendum 2 Page 3 (`during last Seven (07) years`, `during last Ten (10) years`, `One (01) project with "Similar works" costing at least ₹ 8.00 Crore`).

### Problem 2: Experience Look-Back Date Semantics & Ambiguous/Ongoing Project Handling
- **Observation**:
  1. Earlier QA notes summarized the Scenario A `v1` failure as `6.08 years vs 7 years required before cutoff 2025-03-15`, phrasing the look-back period as if it were a minimum number of years of experience rather than a recency window (`cutoffDate = referenceDate - lookBackYears`).
  2. In `src/lib/date.ts`, `isWithinLookBackPeriod` used local-timezone `Date.prototype.setFullYear` rather than deterministic UTC calendar arithmetic (`Date.UTC`).
  3. In `src/domain/validation/compliance-engine.ts` (`validateTechnicalExperience`), projects with `completionStatus === 'ONGOING'` or missing `completionDate` (commencement-date-only records) were silently filtered out rather than triggering `NEEDS_REVIEW` when qualification depended on them.

### Problem 3: Financial Metric Contamination & Silent Overwrite of Conflicting Net Worth Records
- **Observation**:
  1. In `validateFinancialTurnover` (`src/domain/validation/compliance-engine.ts`), the relevant evidence predicate included `|| e.financialValue !== undefined`, allowing non-turnover documents (`WORK_ORDER`, `COMPLETION_CERTIFICATE`, `NET_WORTH_CERTIFICATE`) to be evaluated as annual turnover if mapped.
  2. In `validatePositiveNetWorth` (`src/domain/validation/compliance-engine.ts`), the relevant evidence predicate included `|| (e.financialYear && e.financialValue !== undefined)`, allowing turnover certificates (`CA_TURNOVER_CERTIFICATE`) to be evaluated as net worth if mapped.
  3. Furthermore, `validatePositiveNetWorth` stored values in a flat `Record<string, number>` (`valuesByYear[fy] = doc.financialValue`), silently overwriting earlier records with the last database record when multiple documents reported different net worth figures for the same financial year.

### Problem 4: Scenario B (`Kaveri Demo Instrumentation LLP`) & Documentation Alignment
- **Observation**:
  1. Earlier QA notes mistakenly referred to Scenario B as `Kaveri Demo Infra Controls Pvt Ltd` with `₹3.20 Cr vs ₹2.45 Cr` and `-₹0.35 Cr`, whereas the authoritative ground truth (`test-data/ground-truth/ground_truth_annotations.json` and `test-data/synthetic/Scenario_B_Fails_and_Has_Mismatch/*.pdf`) establishes `Kaveri Demo Instrumentation LLP`, `CA Certificate ₹2.60 Cr` vs `Audited Summary ₹2.10 Cr` in `FY 2023-24`, negative net worth `-₹0.20 Cr` in `FY 2021-22`, and 1 project at `₹3.50 Cr`.
  2. Documentation in `docs/DESIGN_QA.md` and `docs/BUILD_STATUS.md` required reconciliation with `package.json` (`version: "0.0.0"`, `pdfjs-dist: "^6.5.438"`, `pdf-lib: "^1.17.1"`, and the native system font stack in `src/App.css`).

---

## 2. Files Modified & Corrections Implemented

| File | Corrections Implemented |
| :--- | :--- |
| `src/types/index.ts` | Added `FinancialMetricType` (`'TURNOVER' \| 'NET_WORTH' \| 'CONTRACT_VALUE' \| 'SOLVENCY' \| 'OTHER'`) and `financialMetric?: FinancialMetricType` on `EvidenceDocument`. |
| `src/db/database.ts` | Added non-destructive Dexie version 2 migration indexing `financialMetric` and backfilling existing `evidenceDocuments` via `inferLegacyFinancialMetric` without resetting or deleting user data. |
| `src/lib/date.ts` | Replaced local-timezone `Date` math in `isWithinLookBackPeriod` and `isDocumentExpired` with deterministic UTC calendar arithmetic (`parseUtcDate`, `Date.UTC`) so `cutoffDate = referenceDate minus lookBackYears` (`2025-03-15` minus 7 years = `2018-03-15`; minus 10 years = `2015-03-15`) is invariant across timezones. |
| `src/domain/validation/compliance-engine.ts` | (1) Hardened `validateFinancialTurnover` via `isSupportedTurnoverEvidence` (`CA_TURNOVER_CERTIFICATE`, or `AUDITED_FINANCIALS` / `ITR_ACKNOWLEDGEMENT` explicitly identified as turnover). (2) Hardened `validatePositiveNetWorth` via `isSupportedNetWorthEvidence` (`NET_WORTH_CERTIFICATE`, or `AUDITED_FINANCIALS` explicitly identified as net worth) and added cross-document net worth conflict detection (`CONFLICT` when values for the same FY differ by `> INR 1,000`). (3) Updated `validateTechnicalExperience` to enforce recency window semantics, return `NEEDS_REVIEW` for ongoing/missing-completion-date projects, evaluate all alternatives independently, and report `cutoffDate`. |
| `src/services/requirement-extractor.ts` | Enhanced `parseExperienceAlternatives` and `extractCandidateRequirements` to parse official MPCB RFP Page 29 (`during last Seven (07) years`, `One (01) project with "Similar works" costing at least ₹ 8.00 Crore...`) and Corrigendum 2 Page 3 (`during last Ten (10) years`, `₹ 6.00 / 4.00 / 3.00 Crore`). |
| `src/services/corrigendum-service.ts` | Updated `analyzeCorrigendumDiff` to preserve `referenceDate` on `amendedConfig`, provide `amendedTitle: 'Technical Experience: Similar Works (Amended: 10 Years)'`, cite `Corrigendum 2, Page 3 (Table PQ4)`, and pass `updatedTitle` and `updatedDescription` to `requirementRepository.addAmendedVersion`. |
| `src/repositories/requirement-repository.ts` | Updated `addAmendedVersion` to accept optional `updatedTitle` and `updatedDescription` and atomically update the parent `Requirement` record alongside `activeVersionId` while preserving all historical `RequirementVersion` rows (`v1`, `v2`). |
| `src/features/tenders/TenderDetailPage.tsx` | Synchronized requirement title/description on Corrigendum 2 confirmation and version switching (`v1` <-> `v2`), cited Page 3 for Corrigendum 2 Table PQ4, and refined the 6 workflow tabs so all 6 fit on a single row at `1440px` with keyboard arrow navigation. |
| `src/features/tenders/TendersPage.tsx`, `src/features/evidence-vault/EvidenceVaultPage.tsx`, `src/features/companies/CompaniesPage.tsx`, `src/components/layout/AppLayout.tsx`, `src/App.css` | Polished desktop table readability, single-line filename truncation with tooltips, collapsible right-hand inspectors on Evidence Vault and Companies, and removed global `overflow-x: hidden` masking. |
| `src/db/seed-scenarios.ts` | Aligned Scenario A (`Nila Demo Water Systems LLP`) and Scenario B (`Kaveri Demo Instrumentation LLP`) metadata, `financialMetric` tags (`'TURNOVER'` and `'NET_WORTH'`), SHA-256 hashes, net worth values (`Nila: +1.20 / +1.45 / +1.62 Cr`; `Kaveri: -0.20 / +0.10 / +0.20 Cr`), turnover conflict (`CA ₹2.60 Cr vs Audited ₹2.10 Cr` in FY 2023-24), and project experience citations with `test-data/ground-truth/ground_truth_annotations.json` and `test-data/synthetic/`. |
| `src/test/compliance-financial.test.ts`, `src/test/compliance-experience.test.ts`, `src/test/requirement-extractor.test.ts`, `src/test/scenarios.test.ts` | Expanded automated test suite from 19 to **28 tests** covering all MPCB experience regressions and all financial metric / net-worth conflict regressions. |

---

## 3. Exact Test, Lint & Build Results

### `npm test` (`vitest run`)
```text
 RUN  v5.1.0 /working_dir/c_ef56a7daf34833e9/Projects/BIDGUARD

 ✓ src/test/audit.test.ts (2 tests) 6ms
 ✓ src/test/compliance-experience.test.ts (6 tests) 4ms
 ✓ src/test/compliance-financial.test.ts (10 tests) 6ms
 ✓ src/test/currency.test.ts (4 tests) 1ms
 ✓ src/test/report-generator.test.ts (1 tests) 60ms
 ✓ src/test/requirement-extractor.test.ts (2 tests) 8ms
 ✓ src/test/sanity.test.ts (1 tests) 0ms
 ✓ src/test/scenarios.test.ts (2 tests) 2ms

 Test Files  8 passed (8)
      Tests  28 passed (28)
   Duration  0.78s
```

### `npm run lint` (`oxlint`)
```text
Finished in 350ms on 53 files using 4 threads.
Found 0 warnings and 0 errors.
```

### `npm run build` (`tsc -b && vite build`)
```text
vite v8.3.5 building for production...
✓ built in 27.57s
dist/index.html                         0.72 kB
dist/assets/index-DPL666Bx.css            25.89 kB
dist/assets/index-1WbyqcYz.js            2152.11 kB
```

---

## 4. Remaining Limitations

- **Scanned / Image-Only Official PDFs**: As noted in `test-data/ground-truth/ground_truth_annotations.json`, the official `MPCB_RT-WQMS_Corrigendum_2_2025.pdf` file is a scanned image PDF without an embedded text layer (`0` extractable text pages via PDF.js `v6.5.438` without OCR). When uploaded directly via file input, `processDocumentFile` accurately flags it as `isLikelyScanned: true` (`SCANNED_NEEDS_OCR`) and prompts for human review, while the workbench's benchmark loader (`handleLoadBenchmarkPages`) and `analyzeCorrigendumDiff` provide the transcribed Page 3 Table PQ4 text for deterministic diffing.
- **Ambiguous Tender Clauses**: Where a tender clause or bidder record relies on ongoing projects (`ONGOING`) or commencement dates without a certified completion date, BIDGUARD intentionally returns `NEEDS_REVIEW` rather than making an automated legal determination.
