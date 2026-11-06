import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
// @ts-expect-error -- Node ESM build helper
import { generatePrecacheManifest } from '../../scripts/generate-precache-manifest.mjs';

describe('Sanity & PWA Precache Content Hash Verification', () => {
  it('should run basic assertions and verify deterministic content-based PWA build hashing and CACHE_PREFIX restriction', () => {
    expect(1 + 1).toBe(2);

    // 1. Verify public/sw.js restricts cache cleanup strictly to CACHE_PREFIX
    const swSource = fs.readFileSync(path.resolve(process.cwd(), 'public', 'sw.js'), 'utf8');
    expect(swSource).toContain("const CACHE_PREFIX = 'bidguard-evidence-ledger-';");
    expect(swSource).toContain('key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME');
    expect(swSource).not.toContain("key.startsWith('bidguard-')");
    expect(swSource).not.toContain('/vite.svg');

    // 2. Verify content-based build hash stability and sensitivity to equal-length content changes
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bidguard-precache-test-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'assets'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'index.html'), '<html><body>v1</body></html>', 'utf8');
      fs.writeFileSync(path.join(tmpDir, 'assets', 'app.js'), 'console.log("VERSION_A");', 'utf8');
      fs.writeFileSync(
        path.join(tmpDir, 'sw.js'),
        "const CACHE_VERSION = '__BIDGUARD_BUILD_HASH__';\nconst PRECACHE_ASSETS = /* __BIDGUARD_PRECACHE_MANIFEST__ */ [];\n",
        'utf8'
      );

      // First generation
      const run1 = generatePrecacheManifest(tmpDir);
      // Second generation with identical content (must be stable and exclude sw.js / precache-manifest.json)
      const run2 = generatePrecacheManifest(tmpDir);
      expect(run1.buildHash).toBe(run2.buildHash);
      expect(run1.cacheName).toBe(run2.cacheName);

      // Modify static file content WITHOUT changing file byte size (25 bytes -> 25 bytes)
      fs.writeFileSync(path.join(tmpDir, 'assets', 'app.js'), 'console.log("VERSION_B");', 'utf8');
      const run3 = generatePrecacheManifest(tmpDir);
      expect(run3.buildHash).not.toBe(run1.buildHash);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
