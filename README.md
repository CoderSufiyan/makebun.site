<div align="center">
  <a href="https://makebun.site">
    <img src="./.github/assets/banner.svg" alt="Makebun — 143+ Free Browser-Local Creative & Document Tools" width="100%" />
  </a>

  <br /><br />

  [![CI](https://github.com/CoderSufiyan/makebun.site/actions/workflows/ci.yml/badge.svg)](https://github.com/CoderSufiyan/makebun.site/actions/workflows/ci.yml)
  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
  [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)
  [![Live App](https://img.shields.io/badge/Live-makebun.site-orange)](https://makebun.site)

  **[Try it Live](https://makebun.site)** · **[Report a Bug](https://github.com/CoderSufiyan/makebun.site/issues/new?template=bug_report.yml)** · **[Request a Tool](https://github.com/CoderSufiyan/makebun.site/issues/new?template=feature_request.yml)** · **[llms.txt](https://makebun.site/llms.txt)**
</div>

---

## Wait, what is Makebun?

Ever needed to merge a PDF, strip EXIF location data from a photo, or trim a quick video — and ended up on a sketchy website with a 10 MB limit, 4 popups, and a *"Sign up to download"* paywall?

Yeah, same. So we built **Makebun**.

It's a fast, open-source creative studio with **143+ browser-local tools** for PDFs, images, video, audio, 3D mockups, and even on-device AI. Everything runs right inside your browser tab. **No accounts, no watermarks, no file-upload waits — and your files literally never leave your device.**

---

## How it works (no backend!)

<div align="center">
  <img src="./.github/assets/architecture.svg" alt="How Makebun runs 100% locally in your browser" width="100%" />
</div>

- **100% Private by Design**: Turn off your Wi-Fi after the page loads and the tools still work.
- **Zero Friction**: Drop a file on the homepage, jump straight into any tool via `⌘K`, or hit **Start Over** anytime for a clean reset.
- **Direct Tool URLs**: Every single tool has its own clean link (`/tools/<slug>/`), static metadata, `sitemap.xml`, and `llms.txt`.

---

## What's inside? (143+ Tools)

| Category | Highlights |
| :--- | :--- |
| **PDF & Docs** | Merge PDF, Split PDF, Compress/Clean, Sign PDF, Watermark Stamper, Page Organizer & Rotator, Redact & Blackout, Invoice Generator, Markdown → PDF, PDF ↔ Images |
| **Image & Privacy** | Batch Format Converter (PNG/JPEG/WebP + ZIP), EXIF Viewer & Stripper, Batch Photo Watermarker, Color Blindness Simulator, 2×/4× Upscaler, Smart Background Remover, Cropper |
| **Video, Screen & Audio** | Timeline Video Editor Studio, Video Compressor, Trimmer/Cropper/Merger/Speed, Video → GIF/Audio, Screen & Webcam Recorder, Audio Trimmer, Voice Enhancer, Audiogram Maker |
| **Mockups & Design** | 3D Device Showcase (`Three.js`), Phone/Laptop/Browser Mockups, Screenshot Beautifier, Blur & Annotations, Carousel Splitter, QR Studio, Favicon Pack, SVG Optimizer, Logo Maker |
| **On-Device AI** | Neural Background Removal (`MODNet`), Whisper Speech-to-Text, Object Detection & Auto-Blur (`DETR`), Image Classifier (`ViT`) — powered by `Transformers.js` |

---

## Run it locally

You'll need **Node.js 20+** (or Bun).

```bash
git clone https://github.com/CoderSufiyan/makebun.site.git
cd makebun.site
npm install
npm run dev
```

Useful scripts:

```bash
npm run typecheck   # TypeScript check
npm test            # Vitest unit tests
npm run build       # Production build + sitemap, llms.txt & per-tool HTML shells
```

### Self-Hosting

Since Makebun is 100% static client-side code, run `npm run build` and drop the `dist/` folder onto **any** static host (Cloudflare Workers/Pages, Vercel, Netlify, GitHub Pages, or Nginx) with SPA fallback to `index.html`.

---

## Project Structure

```text
src/
├── components/     # Shared UI & EditorShell (Dropzone, Export Bar, Reset, ⌘K Switch)
├── data/           # Tool registry, categories, quickUtilityTools.ts
├── engines/        # Client-side IndexedDB storage, export engine, brand kit
├── tools/          # 143+ lazy-loaded tool workspaces & ToolWorkspaceRouter.tsx
scripts/            # Build-time sitemap, llms.txt, and per-tool HTML generators
```

---

## Wanna contribute?

Contributions are super welcome — especially new **100% browser-local** utilities, bug fixes, or UX polish!
Check out [`CONTRIBUTING.md`](./CONTRIBUTING.md) for the quick 4-step guide to adding a brand-new tool.
