# BIDGUARD

Offline-first tender compliance and evidence verification prototype.

## Local development

```powershell
npm run dev -- --host 127.0.0.1
```

Open the local URL printed by Vite. Stop the server with `Ctrl+C`.

## Build verification

```powershell
npm run build
```

## Offline dependency restore

The initial online install populates the local npm cache. Test that cache before travelling:

```powershell
npm ci --offline --no-audit --no-fund
npm run build
```

Do not delete `package-lock.json` or the npm cache before the journey.

## Product principles

- Core verification must be deterministic and explainable; AI is optional assistance only.
- Every extracted requirement and verification result must retain its source reference.
- Never represent a bid as legally eligible or guaranteed to win.
- Preserve document originals; record hashes and revisions rather than silently replacing evidence.
- Keep the first prototype local-first. Cloud sync and paid multi-user features come later.
