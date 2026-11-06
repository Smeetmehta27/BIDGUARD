# BIDGUARD Test Corpus & Ground-Truth Benchmark

This directory contains the authoritative test corpus for BIDGUARD:
- `ground-truth/ground_truth_annotations.json` — Human-authored ground-truth annotations for `MPCB-RTWQMS-2025` (`2025_MPCB_1176492_1`), `IITK-CANTEEN-2025-26`, `EPFO-BI-MIS-2019`, `EPFO-ILL-2023`, and synthetic company scenarios:
  - **Scenario A (`Nila Demo Water Systems LLP`)**: Fails under Original RFP (`7-year` look-back, `1 >= ₹8 Cr OR 2 >= ₹5 Cr OR 3 >= ₹4 Cr`); passes under Official Corrigendum 2 (`10-year` look-back, `1 >= ₹6 Cr OR 2 >= ₹4 Cr OR 3 >= ₹3 Cr`) with two completed projects (`₹6.30 Cr` on `2018-08-12` and `₹4.20 Cr` on `2019-06-05`).
  - **Scenario B (`Kaveri Demo Instrumentation LLP`)**: Fails turnover threshold (CA average `₹2.40 Cr < ₹3.00 Cr`), triggers cross-document conflict in `FY 2023-24` (`CA Certificate ₹2.60 Cr` vs `Audited Summary ₹2.10 Cr`), fails positive net worth (`FY 2021-22: -₹0.20 Cr`), and fails experience (`1 project @ ₹3.50 Cr`).
- `official/` — Official historical tender and corrigendum PDFs.
- `synthetic/` — Synthetic company evidence PDFs for Scenario A and Scenario B.
- `metadata/` — File inventory and SHA-256 checksum manifests.
