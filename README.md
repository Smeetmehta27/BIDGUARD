# BIDGUARD — Tender Compliance & Evidence Intelligence Platform

BIDGUARD is an offline-first, local-in-browser document intelligence and tender compliance verification platform designed for Indian MSMEs, tender consultants, and bid management teams.

It assists human bid managers in understanding tender requirements, organizing corporate evidence, verifying mandatory eligibility conditions, detecting cross-document inconsistencies, tracking tender amendments (corrigenda), and preparing traceable pre-submission verification reports.

> **Important Notice**: BIDGUARD is an assistive verification intelligence tool. It does **not** discover tenders, does **not** automatically submit tenders, and does **not** guarantee legal eligibility or contract qualification. All verification outputs are deterministic, explainable, and require appropriate human review.

---

## 1. Key Capabilities & Modules

- **Deterministic Compliance Validation**: Pure TypeScript business rule engine executing explainable mathematical calculations and criteria checks without generative LLM hallucinations.
- **Financial Validation & Inconsistency Detection**:
  - Exact Average Annual Turnover calculation across required financial years.
  - Automatic detection of missing financial years.
  - Cross-document conflict detection (e.g. flagging disparities between CA turnover certificates and audited balance sheets for the same FY).
  - Positive net worth verification across audited years.
- **Alternative Experience Conditions**:
  - Independent evaluation of alternative tender criteria (e.g., 1 project ≥ ₹8 Cr OR 2 projects ≥ ₹5 Cr OR 3 projects ≥ ₹4 Cr).
  - Look-back window calculation relative to tender reference or cutoff dates.
- **Document Processing**:
  - Asynchronous page-by-page PDF.js text extraction with memory-efficient page cleanup.
  - DOCX extraction using Mammoth.js.
  - Spreadsheet parsing using SheetJS.
  - Detection of scanned/image-based documents requiring OCR.
- **Corrigendum & Amendment Management**:
  - Multi-version tender lifecycle management (Original RFP vs Corrigenda/Addenda).
  - Clause difference and threshold relaxation detection (e.g., MPCB Corrigendum 2).
  - Incremental revalidation of affected requirements while preserving historical audit runs.
- **Centralized Evidence Vault**:
  - Reusable company evidence repository (PAN, GSTIN, CA Certificates, Audited Financials, Net Worth Certificates, Work Orders, Completion Certificates, Non-Blacklisting Declarations).
  - Many-to-many requirement-to-evidence mapping.
- **Traceable PDF Verification Reports**:
  - Client-side downloadable PDF reports generated using `pdf-lib` containing executive summaries, calculation formulas, source page provenance, and statutory disclaimers.
- **Cryptographic Audit Trail**:
  - SHA-256 hash-linked audit log tracking every user action, requirement modification, and validation run.
  - 1-click cryptographic chain integrity verification.
- **Offline-First Architecture & Data Portability**:
  - 100% operational without an internet connection using IndexedDB (Dexie.js v4).
  - Installable PWA with Service Worker (`sw.js`) and Web Manifest.
  - Full JSON backup export and transactional restore with binary Blob preservation.

---

## 2. Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router DOM v7, Lucide React
- **Local Database**: IndexedDB via Dexie.js v4
- **Document Processing**: PDF.js (`pdfjs-dist` v6.5), Mammoth.js, SheetJS (`xlsx`)
- **Reporting**: `pdf-lib`
- **Validation**: Deterministic rule engine & Zod
- **Testing**: Vitest, React Testing Library, jsdom
- **Linting**: Oxlint

---

## 3. Getting Started

### Prerequisites

- Node.js v18+ (tested on Node v24)
- npm v9+

### Installation

From the project root:

```powershell
npm install
```

### Local Development

Start the local Vite development server:

```powershell
npm run dev
```

Open the local URL displayed in the terminal (typically `http://localhost:5173`).

### Production Build

Compile TypeScript and bundle client assets for production:

```powershell
npm run build
```

The output bundle is generated in `dist/`.

### Automated Testing

Run the Vitest test suite:

```powershell
npm test
```

To run tests in watch mode:

```powershell
npm run test:watch
```

### Linting

Check code quality with Oxlint:

```powershell
npm run lint
```

---

## 4. Benchmark Dataset & Verification Scenarios

BIDGUARD includes a built-in benchmark seeder based on official tender documents and ground-truth annotations located in `test-data/`:

1. **Primary Benchmark: MPCB RT-WQMS (Tender ID: 2025_MPCB_1176492_1)**
   - Baseline requirements: PAN, GST, Turnover (avg ≥ ₹3.00 Cr across FY 21-22, 22-23, 23-24), Positive Net Worth, Original Technical Experience (last 7 years: 1 ≥ ₹8 Cr OR 2 ≥ ₹5 Cr OR 3 ≥ ₹4 Cr), Non-Blacklisting Declaration.
   - Corrigendum 2: Relaxed experience criteria (last 10 years: 1 ≥ ₹6 Cr OR 2 ≥ ₹4 Cr OR 3 ≥ ₹3 Cr).
2. **Synthetic Scenario A: Nila Demo Water Systems LLP**
   - Turnover: ₹3.5 Cr, ₹4.1 Cr, ₹3.8 Cr (Average = ₹3.8 Cr ≥ ₹3.0 Cr: **PASS**)
   - Net Worth: Positive in all three required FYs (**PASS**)
   - Experience: 2 projects (₹6.3 Cr, 12 Aug 2018 & ₹4.2 Cr, 5 Jun 2019)
   - *Outcome*: **FAILS** under Original RFP criteria; **PASSES** after Corrigendum 2 amendment.
3. **Synthetic Scenario B: Kaveri Demo Instrumentation LLP**
   - CA Certificate FY 2023-24 turnover: ₹2.6 Cr
   - Audited Summary FY 2023-24 turnover: ₹2.1 Cr
   - *Outcome*: Automatically flags **CONFLICT** with exact filenames and figures; detects negative net worth in FY 2022-23 (**FAIL**); detects experience shortfall (**FAIL**).

To test these scenarios in the UI, navigate to the **Dashboard** or **Settings** and click **"Load Benchmark Dataset"**.

---

## 5. Offline Operation & Data Storage

- **Zero Remote Dependencies**: The platform makes no network requests to external APIs, LLMs, cloud databases, or third-party CDNs.
- **Storage**: All tenders, requirements, and document binary blobs reside in browser-managed IndexedDB.
- **Data Portability**: Users can export their entire database as a standalone JSON backup file and restore it on any machine running BIDGUARD.
