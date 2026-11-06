# Pre-boarding checklist

- [ ] Confirm `ollama list` shows the intended Qwen 2.5 Coder 3B model.
- [ ] Confirm OpenCode launches from this project folder.
- [ ] Confirm `npm ci --offline --no-audit --no-fund` succeeds.
- [ ] Confirm `npm run build` succeeds after the offline install.
- [ ] Save a few public tender PDFs in `test-data/samples` (respect their terms and remove personal data).
- [ ] Create synthetic company documents for testing; do not use confidential customer documents.
- [ ] Keep private/sample source documents out of `public/`; only synthetic or expressly public demo material may be shipped.
- [ ] Keep the project folder, `package-lock.json`, and npm cache intact.
- [ ] Keep laptop charger and enough free disk space for the project and sample files.

## Constraints for the 28-hour sprint

- Build and test the deterministic verification engine before optional AI features.
- Work in small OpenCode tasks; ask for one feature or one file group at a time.
- Do not install new packages during the train journey.
- Do not depend on hosted APIs, external fonts, remote scripts, or internet-based authentication.
