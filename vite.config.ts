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

        // Generate static per-tool SEO HTML shells for /tools/<slug>
        const assetsDir = path.join(workerDir, 'assets');
        const baseHtmlPath = path.join(assetsDir, 'index.html');
        if (fs.existsSync(baseHtmlPath)) {
          const baseHtml = fs.readFileSync(baseHtmlPath, 'utf8');
          const toolEntries = new Map<string, { slug: string; name: string; description: string }>();

          const parseObjBlocks = (src: string) => {
            const re = /slug:\s*'([a-z0-9-]+)'[\s\S]*?name:\s*'([^']+)'[\s\S]*?description:\s*'([^']+)'/g;
            let m: RegExpExecArray | null;
            while ((m = re.exec(src)) !== null) {
              toolEntries.set(m[1], { slug: m[1], name: m[2], description: m[3] });
            }
          };

          const regFile = fs.readFileSync(path.resolve(process.cwd(), 'src/data/toolRegistry.ts'), 'utf8');
          const rawIdx = regFile.indexOf('export const RAW_TOOL_REGISTRY');
          parseObjBlocks(rawIdx >= 0 ? regFile.slice(rawIdx) : regFile);
          parseObjBlocks(fs.readFileSync(path.resolve(process.cwd(), 'src/data/quickUtilityTools.ts'), 'utf8'));

          const expFile = fs.readFileSync(path.resolve(process.cwd(), 'src/data/expandedTools50.ts'), 'utf8');
          const makeRe = /makeTool\(\s*'([a-z0-9-]+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'/g;
          let mm: RegExpExecArray | null;
          while ((mm = makeRe.exec(expFile)) !== null) {
            toolEntries.set(mm[1], { slug: mm[1], name: mm[2], description: mm[3] });
          }

          const esc = (s: string) =>
            s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

          for (const t of toolEntries.values()) {
            const title = `${t.name} — Free Browser-Local Tool | Makebun`;
            const desc = `${t.description} 100% free, no signup, no watermarks.`;
            const url = `https://makebun.site/tools/${t.slug}`;
            const html = baseHtml
              .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
              .replace(/<meta\s+name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}" />`)
              .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`)
              .replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}" />`)
              .replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}" />`)
              .replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`)
              .replace(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${esc(title)}" />`)
              .replace(/<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${esc(desc)}" />`);

            const toolDir = path.join(assetsDir, 'tools', t.slug);
            fs.mkdirSync(toolDir, { recursive: true });
            fs.writeFileSync(path.join(toolDir, 'index.html'), html, 'utf8');
          }

          // Auto-generate llms.txt & llms-full.txt for all tools
          const toolsList = Array.from(toolEntries.values());
          const llmsHeader = [
            '# Makebun',
            '',
            `> Makebun (https://makebun.site) is a free creative studio offering ${toolsList.length}+ browser-local PDF, image, video, audio, 3D mockup, and AI tools. No signup, no watermarks, and files never leave the user's device.`,
            '',
            '## Highlights',
            '- 100% client-side execution (Canvas 2D, WebAssembly, pdf-lib, pdfjs-dist, Web Audio, Transformers.js ONNX)',
            '- Zero server uploads, zero accounts required, zero watermarks',
            '- Instant Start Over / Reset and direct per-tool URLs (`https://makebun.site/tools/<slug>/`)',
            '',
            `## All ${toolsList.length} Browser-Local Tools`,
          ];
          const llmsLines = toolsList.map(
            (t) => `- [${t.name}](https://makebun.site/tools/${t.slug}/): ${t.description}`
          );
          const llmsTxt = [...llmsHeader, ...llmsLines, '', '## Full Reference', '- [llms-full.txt](https://makebun.site/llms-full.txt)'].join('\n');
          fs.writeFileSync(path.join(assetsDir, 'llms.txt'), llmsTxt, 'utf8');
          fs.writeFileSync(path.join(assetsDir, 'llms-full.txt'), [...llmsHeader, ...llmsLines].join('\n'), 'utf8');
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