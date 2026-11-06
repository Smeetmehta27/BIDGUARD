# BIDGUARD — Final PWA Installation Fix, Brand Assets & Offline Release Verification

**Date**: 2026-11-06  
**Project Version**: `0.0.0` (`package.json`)  
**Scope**: Resolution of the Service Worker `/vite.svg` precache installation bug, content-based SHA-256 build hashing (`scripts/generate-precache-manifest.mjs`), exact `CACHE_PREFIX` cache cleanup (`public/sw.js`), creation of dedicated BIDGUARD Evidence Ledger brand icons, regeneration of `docs/qa_screenshots/`, and complete 12-route end-to-end offline PWA verification in headless Chromium.

## 1. Root Cause Analysis & Fixes Applied

1. **Broken `/vite.svg` Precache Entry & Content-Based Build Hashing (`public/sw.js`, `scripts/generate-precache-manifest.mjs`)**:
   - **Root Cause**: `public/sw.js` previously hardcoded `STATIC_ASSETS = ['/', '/index.html', '/manifest.webmanifest', '/vite.svg']`. Because `/vite.svg` did not exist in `public/` or `dist/`, `cache.addAll(STATIC_ASSETS)` rejected during the Service Worker `install` event.
   - **Fix**: Removed `/vite.svg` and implemented `scripts/generate-precache-manifest.mjs` (integrated into `vite.config.ts` via `bidguardPwaPrecachePlugin()`). After Vite emits `dist/`, the script walks `dist/` in deterministic order (excluding `sw.js`, `precache-manifest.json`, `.map`, and `.LICENSE.txt` to avoid circular generation), hashes both the normalized URL path and the **actual binary file contents** (`fs.readFileSync(fullPath)`) of every precached asset using SHA-256 (`v2-d163fc9c2def`), writes `dist/precache-manifest.json` with per-asset `contentSha256` digests, and injects the verified URL list and `CACHE_VERSION` into `dist/sw.js`.
   - **Content Hash Verification (`src/test/sanity.test.ts`)**: Verified via automated tests that (a) identical build contents produce an identical `buildHash` across repeated runs, and (b) changing a static file's contents without changing its byte length (`"VERSION_A"` → `"VERSION_B"`, 25 bytes each) produces a new `buildHash`.

2. **Exact `CACHE_PREFIX` Cleanup & Safe Lifecycle (`public/sw.js`)**:
   - **Install Phase**: Opens the versioned cache (`bidguard-evidence-ledger-v2-d163fc9c2def`), awaits `cache.addAll(PRECACHE_ASSETS)`, and only then calls `await self.skipWaiting()`. Failed installations do not modify or destroy the previously active cache.
   - **Activate Phase**: Filters existing caches strictly by `key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME` (`CACHE_PREFIX = 'bidguard-evidence-ledger-'`) so unrelated caches that happen to start with `bidguard-` are never deleted, and obsolete `bidguard-evidence-ledger-*` caches are removed only after the new cache is completely populated and ready.
   - **Fetch Phase**:
     - Serves SPA navigation requests (`request.mode === 'navigate'`) network-first when online (updating `/index.html` in cache on HTTP `200`) and falls back to the precached `/index.html` shell when offline across all 12 application routes.
     - Serves static and hashed production assets (JS, CSS, PDF.js worker `.mjs`, icons, manifest) cache-first.
     - Strictly checks `networkResponse && networkResponse.ok && networkResponse.status === 200` before runtime caching so failed (`4xx`/`5xx`) or opaque responses are never cached.

3. **Dedicated BIDGUARD Evidence Ledger Brand Assets & Branding Consistency**:
   - Removed all leftover Vite starter template files (`public/icons.svg`, `src/assets/vite.svg`, `src/assets/react.svg`, `src/assets/hero.png`) and replaced the purple Vite logo in `public/favicon.svg`.
   - Created dedicated BIDGUARD Evidence Ledger brand assets in `public/` using Deep Ink (`#101614`), Ledger Pine (`#164234`), Pine Tint (`#DCE8E2`), and Warm Paper (`#F5F7F4`):
     - `public/favicon.svg` (`1,499 bytes`, scalable vector favicon & app icon)
     - `public/icon-192.png` (`14,570 bytes`, `192×192` PNG application icon)
     - `public/icon-512.png` (`40,415 bytes`, `512×512` PNG application icon)
     - `public/icon-maskable-512.png` (`32,701 bytes`, `512×512` maskable PNG application icon with W3C safe-zone padding)
     - `public/apple-touch-icon.png` (`13,790 bytes`, `180×180` Apple touch icon)
   - Updated `public/manifest.webmanifest` and `index.html` to reference the new icons and use the approved Evidence Ledger light-theme background (`#F5F7F4`) and Ledger Pine theme color (`#164234`).

4. **WinAnsi Currency/Symbol Sanitization for Offline PDF Export (`src/services/report-generator.ts`)**:
   - Added `sanitizePdfText()` in `src/services/report-generator.ts` to normalize `₹` (`U+20B9`) to `INR ` and Unicode bullets/dashes to WinAnsi-safe ASCII characters before drawing text with `StandardFonts.Helvetica` in `pdf-lib`.

## 2. Service Worker Installation Result

Tested against the production build (`dist/`) served from `http://127.0.0.2:4173` in headless Chromium (`Chrome 156.0.8078.73`):

- **Secure Context (`window.isSecureContext`)**: `true`
- **Registration Scope (`registration.scope`)**: `http://127.0.0.2:4173/`
- **Active Worker Script (`registration.active.scriptURL`)**: `http://127.0.0.2:4173/sw.js`
- **Active Worker State (`registration.active.state`)**: `"activated"`
- **Controller Present (`Boolean(navigator.serviceWorker.controller)`)**: `true`
- **Controller State (`navigator.serviceWorker.controller.state`)**: `"activated"`
- **Active Cache Storage Name**: `"bidguard-evidence-ledger-v2-d163fc9c2def"`

## 3. Exact Precache Manifest Contents (`dist/precache-manifest.json`)

```json
{
  "cacheName": "bidguard-evidence-ledger-v2-d163fc9c2def",
  "buildHash": "v2-d163fc9c2def",
  "generatedAt": "2026-11-06T22:44:28.348Z",
  "assets": [
    "/",
    "/apple-touch-icon.png",
    "/assets/index-1WbyqcYz.js",
    "/assets/index-DPL666Bx.css",
    "/assets/pdf.worker.min-CIqJB0yW.mjs",
    "/favicon.svg",
    "/icon-192.png",
    "/icon-512.png",
    "/icon-maskable-512.png",
    "/index.html",
    "/manifest.webmanifest",
    "/pdf.worker.min.mjs"
  ],
  "assetDetails": [
    {
      "url": "/apple-touch-icon.png",
      "sizeBytes": 13790,
      "contentSha256": "28e26103e2e25af39ba6d141719585db9e64daf92b927c376f22f5954a838bc1"
    },
    {
      "url": "/assets/index-1WbyqcYz.js",
      "sizeBytes": 2215664,
      "contentSha256": "7d37f0e5128256f19370b4d1a3523642e18fd04d7b932d8977fb82277e69f040"
    },
    {
      "url": "/assets/index-DPL666Bx.css",
      "sizeBytes": 26546,
      "contentSha256": "a0d6c0d493539ea7f5b00dce08791bd9acc45885f6460fb50636f5bcbb91e558"
    },
    {
      "url": "/assets/pdf.worker.min-CIqJB0yW.mjs",
      "sizeBytes": 1271915,
      "contentSha256": "1e64c8240e54735ec5913b37acd5134747799cb8c6bb3777c70adbc01232d2aa"
    },
    {
      "url": "/favicon.svg",
      "sizeBytes": 1499,
      "contentSha256": "2a5aad262078c9a2ac2b47e69e0d9801abfad72965e00c4c1631217c0f2dcf76"
    },
    {
      "url": "/icon-192.png",
      "sizeBytes": 14570,
      "contentSha256": "369d93f55a5794d56ed3c066e20f33fe8ead3d3465e51caeebc707e6309fe3e8"
    },
    {
      "url": "/icon-512.png",
      "sizeBytes": 40415,
      "contentSha256": "820de0086ad68ccf16de20659acc9939eface2ca3aa2230bf3a7124049fac17a"
    },
    {
      "url": "/icon-maskable-512.png",
      "sizeBytes": 32701,
      "contentSha256": "63c4ceaa8184ddbcb5de4781643c98e1e9b70a7ec07001f4bfcc37b55ff180fa"
    },
    {
      "url": "/index.html",
      "sizeBytes": 964,
      "contentSha256": "78f4ae0ee60b4587b582d68629cc17c238791c0ec5a8279e6229ef5136ccf279"
    },
    {
      "url": "/manifest.webmanifest",
      "sizeBytes": 894,
      "contentSha256": "797e4bee1974715a6ae6f9b96b5b0b16bac10e7c04d7c7774aca1acd53626c0e"
    },
    {
      "url": "/pdf.worker.min.mjs",
      "sizeBytes": 1271915,
      "contentSha256": "1e64c8240e54735ec5913b37acd5134747799cb8c6bb3777c70adbc01232d2aa"
    }
  ]
}
```

## 4. All Cached Production Assets Verified in Cache Storage

Every entry in `caches.open("bidguard-evidence-ledger-v2-d163fc9c2def")` was inspected via `cache.keys()` and `cache.match()`:

| Cached URL Path | HTTP Status | `response.ok` | Content-Type | Size (Bytes) |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `200` | `true` | `text/html; charset=utf-8` | `964` |
| `/index.html` | `200` | `true` | `text/html; charset=utf-8` | `964` |
| `/manifest.webmanifest` | `200` | `true` | `application/manifest+json; charset=utf-8` | `894` |
| `/favicon.svg` | `200` | `true` | `image/svg+xml` | `1,499` |
| `/icon-192.png` | `200` | `true` | `image/png` | `14,570` |
| `/icon-512.png` | `200` | `true` | `image/png` | `40,415` |
| `/icon-maskable-512.png` | `200` | `true` | `image/png` | `32,701` |
| `/apple-touch-icon.png` | `200` | `true` | `image/png` | `13,790` |
| `/assets/index-DPL666Bx.css` | `200` | `true` | `text/css; charset=utf-8` | `26,546` |
| `/assets/index-1WbyqcYz.js` | `200` | `true` | `application/javascript; charset=utf-8` | `2,215,664` |
| `/assets/pdf.worker.min-CIqJB0yW.mjs` | `200` | `true` | `application/javascript; charset=utf-8` | `1,271,915` |
| `/pdf.worker.min.mjs` | `200` | `true` | `application/javascript; charset=utf-8` | `1,271,915` |

## 5. Complete 12-Route Offline Reload & Navigation Result

After populating the MPCB benchmark dataset, Chrome network connectivity was disabled using Chrome DevTools Protocol (`Network.emulateNetworkConditions({ offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 })`) **and** the local Node HTTP server process was terminated (`server_proc.terminate()`).

Both full offline page reloads (`driver.get(...)`) and client-side sidebar navigation were tested across **all 12 application routes**:

| Offline Route Tested | `navigator.onLine` | Rendered Page Heading (`<h1>`) | IndexedDB Accessible | Rendered Content Verified | Outcome |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | `false` | `Workspace overview` | `true` (`tenders: 1, companies: 2, evidence: 18, audit: 30`) | `11` table rows across Active Tenders, Recent Verification & Audit | **PASS** |
| `/tenders` | `false` | `Tenders` | `true` | `1` tender row (`2025_MPCB_1176492_1`) | **PASS** |
| `/tenders/tnd-mpcb-2025` | `false` | `Supply, Testing, Commissioning and Maintenance of Real-Time Water Quality Monitoring Stations (RTWQMS)` | `true` | 6-tab tender workbench & document extractor | **PASS** |
| `/requirements` | `false` | `Requirements` | `true` | `6` requirement rows with threshold pills | **PASS** |
| `/companies` | `false` | `Companies` | `true` | `2` company rows (`Nila Demo`, `Kaveri Demo`) + profile inspector | **PASS** |
| `/evidence` | `false` | `Evidence Vault` | `true` | `18` evidence document rows + record inspector | **PASS** |
| `/experience` | `false` | `Project Experience` | `true` | `3` project experience rows + KPI strip | **PASS** |
| `/mapping` | `false` | `Evidence Mapping` | `true` | Requirement-to-evidence mapping workbench & reuse matrix | **PASS** |
| `/verification` | `false` | `Verification` | `true` | `6` verification result rows + decision inspector | **PASS** |
| `/reports` | `false` | `Reports` | `true` | `6` requirement rows in editorial report preview | **PASS** |
| `/audit` | `false` | `Activity & Integrity` | `true` | `30` SHA-256 hash-chained audit event rows | **PASS** |
| `/settings` | `false` | `Settings` | `true` | `4` workspace management & backup cards | **PASS** |

## 6. IndexedDB Persistence & Offline PDF.js / PDF Report Verification

1. **IndexedDB (`BidGuardDB`) Record Counts Verified Offline**:
   - `workspaces`: `1`
   - `tenders`: `1`
   - `tenderVersions`: `2`
   - `sourceDocuments`: `3` (2 benchmark PDFs + 1 offline-uploaded PDF)
   - `extractedPages`: `5` (4 benchmark pages + 1 offline-extracted page)
   - `requirements`: `6`
   - `requirementVersions`: `7`
   - `companies`: `2`
   - `evidenceDocuments`: `18`
   - `evidenceMappings`: `9`
   - `projectExperiences`: `3`
   - `validationRuns`: `4`
   - `validationResults`: `24`
   - `auditEvents`: `30`
   - `reportExports`: `1`

2. **Offline PDF Processing via Cached PDF.js Worker (`/assets/pdf.worker.min-CIqJB0yW.mjs`)**:
   - While completely offline (`navigator.onLine === false`, HTTP server terminated), `Offline_Test_Addendum.pdf` was uploaded on `/tenders/tnd-mpcb-2025`.
   - **Result**:
     - `extractionStatus`: `"COMPLETED"`
     - `pageCount`: `1`
     - `wordCount`: `19`
     - `sha256Hash`: `"eaca691c2111f1ec5a5a64830133c4fa75f854017bb6cbe8ba39cbcabbe8dc18"`
     - `extractedText`: `"OFFLINE PWA PDF EXTRACTION VERIFICATION Clause PQ2: Average annual financial turnover of INR 3.00 crore during last 3 years."`

3. **Offline PDF Compliance Report Generation (`pdf-lib`)**:
   - While completely offline on `/reports`, triggered `Generate & download PDF`.
   - **Result**:
     - `filename`: `"BIDGUARD_Verification_2025_MPCB_1176492_1.pdf"`
     - `blobSize`: `4,791 bytes`
     - `pdfHeader`: `"%PDF-1.7"`
     - Stored in `BidGuardDB.reportExports` (`reportCount: 1`).

## 7. Screenshots Regenerated (`docs/qa_screenshots/`)

All 23 screenshots in `docs/qa_screenshots/` were regenerated from the final production build:
- `01_dashboard_empty_1440x900.png`
- `02_dashboard_populated_1440x900.png` (confirmed 6-column `Active tenders` table: `TENDER ID / TITLE & ISSUER`, `ASSOCIATED COMPANY`, `EST. VALUE`, `DEADLINE`, `STATUS & LAST VERIFICATION`, `ACTION` with `wrapScrollW === wrapClientW === 1128px` and `wrapOverflow === 0`)
- `03_tender_detail_documents_1440x900.png`
- `04_tender_detail_verification_v1_1440x900.png`
- `05_tender_detail_corrigenda_1440x900.png`
- `06_tender_detail_verification_v2_1440x900.png`
- `07_tenders_register_1440x900.png`
- `08_requirements_1440x900.png`
- `09_companies_1440x900.png`
- `10_evidence_vault_1440x900.png`
- `11_experience_1440x900.png`
- `12_mapping_1440x900.png`
- `13_verification_kaveri_conflict_1440x900.png`
- `14_reports_1440x900.png`
- `15_audit_verified_1440x900.png`
- `16_settings_1440x900.png`
- `17_responsive_dashboard_1280x720.png`
- `17_responsive_dashboard_1024x768.png`
- `17_responsive_dashboard_768x1024.png`
- `17_responsive_dashboard_390x844.png`
- `17_responsive_dashboard_375x812.png`
- `18_responsive_tender_workbench_390x844.png`
- `19_offline_pwa_reload_dashboard_1440x900.png`

## 8. Build, Lint & Automated Test Results

- **`npm run lint` (`oxlint`)**: `Finished in 333ms on 53 files using 4 threads. Found 0 warnings and 0 errors.`
- **`npm test` (`vitest run`)**: `8 passed test files, 36 passed tests` in `1.34s`.
- **`npm run build` (`tsc -b && vite build`)**: Built cleanly in `28.04s` with `dist/precache-manifest.json` (`bidguard-evidence-ledger-v2-d163fc9c2def`) and `dist/sw.js` generated automatically.

## 9. Remaining Limitations

- **Scanned Image PDFs Without Embedded Text Layer**: Official scanned image PDFs (such as `test-data/official/MPCB_RT-WQMS_Corrigendum_2_2025.pdf`, which contains 51 scanned image pages and 0 embedded text characters) are deterministically flagged as `SCANNED_NEEDS_OCR` (`isLikelyScanned: true`) for human review or external OCR rather than fabricating text.
- **Ambiguous Tender Clause Dates & Ongoing Projects**: Ongoing projects (`ONGOING`) or project records lacking a certified completion date intentionally return `NEEDS_REVIEW` when needed to satisfy an experience threshold rather than auto-passing without human confirmation.
- **Cross-Browser / OS Native PWA Install Prompt**: Automated headless verification was executed in Linux Chromium (`Chrome 156.0.8078.73`). Native OS desktop/mobile "Add to Home Screen / Install App" window chrome on Windows Edge, macOS Safari, iOS, or Android was not separately tested in this headless Linux environment.
