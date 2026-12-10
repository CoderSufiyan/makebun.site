<div align="center">
  <a href="https://makebun.site">
    <img src="./.github/assets/banner.svg" alt="makebun — 170+ Free Browser-Local Creative & Document Tools" width="100%" />
  </a>

  <br /><br />

  [![CI](https://github.com/CoderSufiyan/makebun.site/actions/workflows/ci.yml/badge.svg)](https://github.com/CoderSufiyan/makebun.site/actions/workflows/ci.yml)
  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
  [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)
  [![Live App](https://img.shields.io/badge/Live-makebun.site-059669)](https://makebun.site)

  **[Try it Live](https://makebun.site)** · **[Changelog](https://makebun.site/changelog)** · **[Report a Bug](https://github.com/CoderSufiyan/makebun.site/issues/new?template=bug_report.yml)** · **[Request a Tool](https://github.com/CoderSufiyan/makebun.site/issues/new?template=feature_request.yml)** · **[llms.txt](https://makebun.site/llms.txt)**
</div>

---

## Wait, what is Makebun?

Ever needed to merge a PDF, run OCR on a scan, strip EXIF location data from a photo, or redact sensitive text, and ended up on a sketchy website with a 10 MB limit, 4 popups, and a *"Sign up to download"* paywall?

Yeah, same. So we built **Makebun**.

It's a fast, open-source creative &amp; privacy studio with **170+ browser-local tools** for PDFs, OCR, image privacy, encryption, video, audio, 3D mockups, and on-device AI. Everything runs right inside your browser tab. **No accounts, no watermarks, no file-upload waits, and your files never leave your device.**

---

## How it works (no backend!)

<div align="center">
  <img src="./.github/assets/architecture.svg" alt="How Makebun runs 100% locally in your browser" width="100%" />
</div>

- **100% Private by Design**: Turn off your Wi-Fi after the page loads and the tools still work.
- **Instant File Inspector**: Drop or press `⌘V` anywhere on the site to inspect dimensions, PDF page count, binary JPEG EXIF/GPS warnings, PDF metadata, and scanned pages in milliseconds.
- **Direct Tool URLs**: Every single tool has its own clean link (`/tools/<slug>/`), static metadata, `sitemap.xml`, and `llms.txt`.

---

## What's inside? (170+ Tools)

| Category | Highlights |
| :--- | :--- |
| **PDF & OCR** | **Local OCR & Searchable PDF** (`Tesseract.js`), **Search & Blackout PDF Redactor**, **PDF Password Protect & Unlock**, **Interactive Form Filler**, **PDF Flatten & Rasterize**, **Visual PDF Diff**, Merge/Split/Sign/Organize/Watermark/Metadata |
| **Image & Privacy** | **HEIC & AVIF Converter**, **Secret & PII Sanitizer** (text + screenshot), **Auto Face & Plate Blur**, **Batch Sanitize & ZIP**, **AES-256 File Vault**, **CSV/JSON PII Scrubber**, **EXIF & GPS Inspector/Stripper**, **Image Steganography**, **Copy Redacted PNG** |
| **Video, Screen & Audio** | Timeline Video Editor Studio, **Video Subtitle Burner**, **Video Frame Extractor**, **Audio Silence Remover**, **Voice Anonymizer**, Video Compressor/Trimmer/GIF, Screen & Webcam Recorder |
| **Mockups, Branding & Dev** | 3D Device Showcase (`Three.js`), **Open Graph Card Studio**, **Local JWT Debugger**, **Text/JSON Diff**, **SHA-256 Hash Verifier**, **QR Safety Scanner**, **Passphrase Generator**, Screenshot Beautifier, SVG Optimizer |
| **On-Device AI** | Neural Background Removal (`MODNet`), Whisper Speech-to-Text, Object Detection & Auto-Blur (`DETR`), Image Classifier (`ViT`) via `Transformers.js` |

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
├── components/     # Header, CommandPalette, EditorShell, Dropzones, Changelog
├── data/           # Tool registry, categories, quickUtilityTools.ts, changelog.ts
├── engines/        # Client-side IndexedDB storage, fileInspector, export engine
├── tools/          # 144+ lazy-loaded tool workspaces & ToolWorkspaceRouter.tsx
scripts/            # Build-time sitemap, llms.txt, and per-tool HTML generators
```

---

## Wanna contribute?

Contributions are super welcome, especially new **100% browser-local** utilities, bug fixes, or UX polish!
Check out [`CONTRIBUTING.md`](./CONTRIBUTING.md) for the quick 4-step guide to adding a brand-new tool.
