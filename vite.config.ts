import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
// @ts-expect-error -- Node ESM build helper
import { generatePrecacheManifest } from './scripts/generate-precache-manifest.mjs';

function bidguardPwaPrecachePlugin(): Plugin {
  return {
    name: 'bidguard-pwa-precache',
    apply: 'build',
    closeBundle() {
      generatePrecacheManifest();
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), bidguardPwaPrecachePlugin()],
});
