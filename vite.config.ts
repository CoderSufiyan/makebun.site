import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'cloudflare-pages-wasm-guard',
    generateBundle(_options, bundle) {
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (
          fileName.endsWith('.wasm') &&
          chunk.type === 'asset' &&
          chunk.source.length > 20 * 1024 * 1024
        ) {
          delete bundle[fileName];
        }
      }
    },
    closeBundle() {
      const outDir = path.resolve(process.cwd(), '.cloudflare/output/v1');
      const workerDir = path.join(outDir, 'workers/default');
      if (fs.existsSync(workerDir)) {
        fs.writeFileSync(
          path.join(outDir, 'config.json'),
          JSON.stringify({ producer: { name: 'cf', version: '1.0.0-rc.7' }, buildContext: { isPreview: false } })
        );
        fs.writeFileSync(
          path.join(workerDir, 'worker.config.json'),
          JSON.stringify({
            name: 'makebun',
            compatibilityDate: '2026-11-17',
            observability: { enabled: true },
            assets: { notFoundHandling: 'single-page-application' },
          })
        );
      }
    },
  }, cloudflare()],
  resolve: {
    alias: {
      '@': '/src',
    },
  },
});