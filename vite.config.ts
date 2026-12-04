import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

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
  }, cloudflare()],
  resolve: {
    alias: {
      '@': '/src',
    },
  },
});