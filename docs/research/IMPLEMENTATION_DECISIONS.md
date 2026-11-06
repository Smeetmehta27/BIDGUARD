# BIDGUARD Implementation Decisions & Trade-Offs

## 1. Local Processing Engine Choices

### 1.1 PDF.js Worker Configuration in Vite & Node
- **Decision**: In the Vite client application, dynamically resolve the PDF.js worker using `import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url'`.
- **Trade-off / Context**: Modern ESM builds of `pdfjs-dist` (v6.5+) require Web Worker initialization. In Vitest/Node unit test environments, Node can execute PDF extraction in simulated mode or use mocks/direct text fixtures without Web Workers, ensuring test speed and stability.
- **Hardware constraint**: To respect the 8GB RAM Windows environment, PDF documents are read page-by-page, accumulating text into typed records and releasing intermediate page views immediately.

### 1.2 Deterministic Parsing Over Generative LLM
- **Decision**: Requirement candidates are identified using deterministic regular expression patterns and keyword extractors tuned to Indian public procurement terminology (Central Public Procurement Portal, GeM, State tenders like MPCB).
- **Rationale**: Generative models are non-deterministic, hallucinatory, computationally expensive for 8GB laptops, and require either cloud connectivity (prohibited by prompt) or heavy local LLM inference engines (unrealistic on an Iris Xe GPU with 8GB RAM). Deterministic extraction gives 100% predictable, explainable, and reproducible candidate suggestions.

### 1.3 IndexedDB (Dexie.js) with Blob Storage
- **Decision**: Persist files directly as native Blobs in IndexedDB.
- **Rationale**: `localStorage` is capped at 5MB and serializes to UTF-16 strings, which quickly exhausts memory and crashes on PDFs. Dexie provides robust transaction management, multi-index queries, and seamless Blob storage suitable for dozens of tender documents and evidence certificates.

### 1.4 PDF Report Generation (pdf-lib)
- **Decision**: Generate downloadable audit PDF reports client-side using `pdf-lib`.
- **Formatting**: Use standard PDF typography with clean layouts, status-coded badges, tables, and INR notation (e.g. `₹` or `INR`).
- **Disclaimers**: Every report embeds the required disclaimer stating that BIDGUARD is an assistive verification tool and does not guarantee legal eligibility.

### 1.5 Hash-Linked Audit Trail
- **Decision**: Every significant user action (tender creation, document upload, mapping, verification, amendment confirmation) creates an `AuditEvent` with a SHA-256 hash computed via the browser's native `window.crypto.subtle.digest`.
- **Integrity**: Each event incorporates the hash of the prior event, establishing a tamper-evident audit log. The system documentation explicitly disclaims that this is client-side integrity rather than cryptographic legal proof against a local database administrator.

### 1.6 Offline PWA Strategy
- **Decision**: Provide a clean Service Worker (`sw.js`) that caches core application shell assets and handles offline requests, along with an installable `manifest.webmanifest`.
- **Validation**: Core functionality will be tested with network disabled.

