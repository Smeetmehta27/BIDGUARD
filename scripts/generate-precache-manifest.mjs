import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * Inspects the actual emitted dist/ directory after Vite bundles all assets
 * (including hashed JS, CSS, PDF.js worker, manifest, and BIDGUARD brand icons),
 * hashes the normalized URL path AND actual binary file contents of every
 * precached asset in deterministic order (excluding sw.js and precache-manifest.json
 * to avoid circular generation), writes dist/precache-manifest.json, and injects
 * the deterministic content build hash and precache URL list into dist/sw.js.
 */
export function generatePrecacheManifest(distDir = path.resolve(process.cwd(), 'dist')) {
  if (!fs.existsSync(distDir)) {
    throw new Error(`dist directory does not exist: ${distDir}`);
  }

  const collectedFiles = [];

  function walkDir(currentDir) {
    const entries = fs
      .readdirSync(currentDir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walkDir(fullPath);
        continue;
      }

      // Exclude generated service-worker and precache-manifest files to avoid circular generation,
      // plus source maps and license sidecars.
      if (
        entry.name === 'sw.js' ||
        entry.name === 'precache-manifest.json' ||
        entry.name.endsWith('.map') ||
        entry.name.endsWith('.LICENSE.txt')
      ) {
        continue;
      }

      const relPath = path.relative(distDir, fullPath).split(path.sep).join('/');
      const urlPath = `/${relPath}`;
      collectedFiles.push({ urlPath, fullPath });
    }
  }

  walkDir(distDir);

  // Enforce deterministic ordering by normalized URL path
  collectedFiles.sort((a, b) => a.urlPath.localeCompare(b.urlPath));

  const hash = crypto.createHash('sha256');
  const collectedUrls = ['/'];
  const assetMetadata = [];

  for (const item of collectedFiles) {
    const fileBuffer = fs.readFileSync(item.fullPath);
    const contentSha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

    // Hash both the normalized URL path and the actual file contents
    hash.update(`url:${item.urlPath}\0size:${fileBuffer.length}\0content:`);
    hash.update(fileBuffer);
    hash.update('\0');

    collectedUrls.push(item.urlPath);
    assetMetadata.push({
      url: item.urlPath,
      sizeBytes: fileBuffer.length,
      contentSha256,
    });
  }

  const uniqueUrls = Array.from(new Set(collectedUrls));
  const buildHash = `v2-${hash.digest('hex').slice(0, 12)}`;
  const cacheName = `bidguard-evidence-ledger-${buildHash}`;

  const manifestPayload = {
    cacheName,
    buildHash,
    generatedAt: new Date().toISOString(),
    assets: uniqueUrls,
    assetDetails: assetMetadata,
  };

  fs.writeFileSync(
    path.join(distDir, 'precache-manifest.json'),
    JSON.stringify(manifestPayload, null, 2) + '\n',
    'utf8'
  );

  const swPath = path.join(distDir, 'sw.js');
  if (fs.existsSync(swPath)) {
    let swContent = fs.readFileSync(swPath, 'utf8');
    swContent = swContent.replace(
      /const CACHE_VERSION = ['"][^'"]+['"];/,
      `const CACHE_VERSION = '${buildHash}';`
    );
    swContent = swContent.replace(
      /\/\* __BIDGUARD_PRECACHE_MANIFEST__ \*\/ \[[\s\S]*?\];/,
      `/* __BIDGUARD_PRECACHE_MANIFEST__ */ ${JSON.stringify(uniqueUrls, null, 2)};`
    );
    fs.writeFileSync(swPath, swContent, 'utf8');
  }

  return manifestPayload;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = generatePrecacheManifest();
  console.log(
    `Generated PWA precache manifest (${result.cacheName}) with ${result.assets.length} verified assets.`
  );
}
