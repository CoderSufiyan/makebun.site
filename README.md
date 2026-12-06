# Makebun — 143+ Free Browser-Local Creative & Document Tools

[![CI](https://github.com/CoderSufiyan/makebun.site/actions/workflows/ci.yml/badge.svg)](https://github.com/CoderSufiyan/makebun.site/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)
[![Live App](https://img.shields.io/badge/Live-makebun.site-orange)](https://makebun.site)

> **Live App:** [https://makebun.site](https://makebun.site) · **LLM Index:** [llms.txt](https://makebun.site/llms.txt)

**Makebun** is an open-source creative studio packed with **143+ browser-local PDF, image, video, audio, 3D mockup, and on-device AI tools**. Everything runs 100% locally in your browser — **no signups, no watermarks, and files never leave your device.**

---

## Why Makebun?

- **100% Client-Side Privacy**: PDFs, photos, videos, and audio are processed directly in your browser using Canvas 2D, WebAssembly, `pdf-lib`, `pdfjs-dist`, Web Audio, and `Transformers.js` ONNX.
- **Zero Friction**: No accounts, no paywalls, no file-size upload waits, and an instant **Start Over / Reset** button in every tool.
- **Direct Per-Tool URLs & SEO**: Every tool has its own clean URL (`/tools/<slug>/`) with static HTML metadata, `sitemap.xml`, and `llms.txt`.

## Tool Categories (143 Tools)

- **PDF & Documents**: Merge PDF, Split PDF, Compress/Clean PDF, Sign PDF, PDF Watermark Stamper, PDF Page Organizer & Rotator, PDF Redact & Blackout, Invoice PDF Generator, Markdown to PDF, PDF to Images, Images to PDF.
- **Image & Privacy**: Batch Image Format Converter (PNG/JPEG/WebP + ZIP), EXIF Metadata Viewer & Stripper, Batch Photo Watermarker, Color Blindness UI Simulator, 2×/4× Image Upscaler & Sharpener, Smart Background Remover, Image Compressor & Cropper.
- **Video, Screen & Audio**: Timeline Video Editor Studio, Video Compressor, Video Trimmer/Cropper/Merger/Speed, Video to GIF/Audio, Screen & Webcam Recorder, Audio Trimmer, Voice Enhancement, Podcast Audiogram Maker.
- **Mockups, Design & Social**: 3D Device Showcase, Phone/Laptop/Browser Mockups, Screenshot Beautifier, Blur & Annotations, Carousel Splitter, QR Code Studio, Favicon Pack Generator, SVG Optimizer, Logo Maker.
- **On-Device AI (`Transformers.js`)**: Neural Background Removal (MODNet), Whisper Speech-to-Text, Object Detection & Auto-Blur (DETR), Image Classifier (ViT).

---

## Local Development

**Requirements**: Node.js `>= 20`

```bash
git clone https://github.com/CoderSufiyan/makebun.site.git
cd makebun.site
npm install
npm run dev
```

Run tests and production build:

```bash
npm test
npm run build
```

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite 6, Lucide Icons
- **Client Engines**: `pdf-lib`, `pdfjs-dist`, `jszip`, `gifenc`, `qrcode`, `three`, `@huggingface/transformers`
- **Hosting**: Cloudflare Workers Static Assets (`cf deploy` / `cloudflare.config.ts`)

## Project Structure

```text
src/
├── components/     # Shared UI & EditorShell (Dropzone, Export Bar, Reset, Quick Switch)
├── data/           # Tool registry, categories, quickUtilityTools.ts
├── engines/        # Client-side storage (IndexedDB), export engine, brand kit
├── tools/          # 143+ lazy-loaded tool workspaces & ToolWorkspaceRouter.tsx
scripts/            # Build-time sitemap, llms.txt, and per-tool HTML generators
```

## Self-Hosting

Makebun is a 100% static client-side app — after running `npm run build`, serve `dist/` on any static host (Cloudflare Workers/Pages, Vercel, Netlify, GitHub Pages, or Nginx) with SPA fallback to `index.html`.

---

## Contributing

Contributions are welcome — especially new 100% browser-local utilities! See [CONTRIBUTING.md](./CONTRIBUTING.md) for the 4-step guide to adding a tool.

## Ecosystem

Built by **Makebun Technologies**:
- **[DemoBun](https://demobun.com)** — Interactive product demos, Showcase Deal Rooms, and SOP guides in 60 seconds.
- **[Apimend](https://apimend.com)** — Transactional email infrastructure and sandbox testing built for developers & AI agents.

## License

[MIT](./LICENSE) © 2026 Makebun Technologies
