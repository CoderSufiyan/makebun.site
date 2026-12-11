export type ChangelogCategory = 'Feature' | 'Design' | 'Privacy' | 'Open Source' | 'SEO';

export interface ChangelogEntry {
  id: string;
  date: string;
  version: string;
  title: string;
  category: ChangelogCategory;
  summary: string;
  details: string[];
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    id: '2026-12-12-resume-table-scanner-docx-dup',
    date: '2026-12-12',
    version: 'v2.8',
    title: 'LaTeX Resume Studio, PDF Table → CSV, Scan Enhancer, DOCX Converter & Duplicate Cleaner (175 Tools)',
    category: 'Feature',
    summary:
      'Added 5 everyday power tools that almost no site runs 100% locally — bringing Makebun to 175 browser-local tools.',
    details: [
      'LaTeX & Markdown Resume Studio (/tools/latex-resume-studio): Overleaf-style local LaTeX/Markdown resume builder with Jake’s Resume templates, ATS keyword matcher & selectable vector PDF export.',
      'PDF Table & Statement → CSV (/tools/pdf-table-extractor): Reconstructs tables from PDF text coordinates into editable CSV & JSON locally.',
      'Document & Receipt Scan Enhancer (/tools/document-scanner): Removes camera shadows, boosts B&W/Magic Color contrast & exports multi-page PDFs.',
      'Word (.docx) to PDF & Markdown (/tools/docx-converter): Parses .docx headings, lists, links & tables locally into PDF or Markdown.',
      'Duplicate Photo Cleaner (/tools/duplicate-photo-finder): Perceptual dHash clustering to auto-keep highest-res photos and export a clean ZIP.',
    ],
  },
  {
    id: '2026-12-10-top-10-category-expansion',
    date: '2026-12-10',
    version: 'v2.7',
    title: 'HEIC Converter, Subtitle Burner, PDF Form Filler & 6 More Category-Gap Tools (170 Tools)',
    category: 'Feature',
    summary:
      'Shipped 9 new browser-local tools and upgraded Video Frame Extractor across Images, Video, PDF, Audio, Captions, Branding & Dev Utilities — bringing Makebun to 170 local tools.',
    details: [
      'HEIC & AVIF Converter (/tools/heic-converter): Batch convert iPhone .heic/.heif & .avif photos to JPG/PNG/WebP locally.',
      'Video Subtitle Burner (/tools/video-subtitle-burner): Hardcode .srt/.vtt captions onto video locally.',
      'Interactive PDF Form Filler (/tools/pdf-form-filler): Auto-detects AcroForm text inputs, checkboxes, dropdowns & radio groups.',
      'Audio Silence Remover (/tools/audio-silence-remover): Automatically trims dead air & pauses from podcasts/voiceovers.',
      'Video Frame Extractor (/tools/video-frame-extractor): Capture or copy full-resolution PNG stills from any video timestamp.',
      'SRT / VTT Subtitle Converter (/tools/subtitle-converter): Convert .srt/.vtt/.txt and shift timestamps (+/- seconds).',
      'EXIF & GPS Leak Inspector (/tools/exif-inspector): View hidden camera, software & GPS tags before stripping in 1 click.',
      'Local JWT & Token Debugger (/tools/jwt-inspector): Decode headers/payloads and verify HS256/HS512 signatures offline.',
      'Text, Code & JSON Diff (/tools/text-diff): Side-by-side local diffing with .diff patch export.',
      'Open Graph Card & Meta Studio (/tools/og-preview-generator): Preview social cards, copy OG tags & export 1200×630 PNGs.',
    ],
  },
  {
    id: '2026-12-10-hash-qr-stego-passgen',
    date: '2026-12-10',
    version: 'v2.6',
    title: 'Hash Verifier, QR Safety Scanner, Image Steganography & Passphrase Generator (161 Tools)',
    category: 'Privacy',
    summary:
      'Added 4 cryptographic & inspection utilities plus 1-click Copy Image to clipboard across redacted image tools, bringing Makebun to 161 browser-local tools.',
    details: [
      'File Hash & Checksum Verifier (/tools/hash-verifier): Computes SHA-256, SHA-384, SHA-512, and SHA-1 digests locally and verifies expected publisher checksums.',
      'QR Code Safety Scanner (/tools/qr-scanner): Decodes QR screenshots locally and flags shortened URLs, HTTP links, or IP hosts before opening.',
      'Image Steganography (/tools/image-steganography): Hides and extracts passphrase-protected secret notes inside lossless PNGs via LSB pixel encoding.',
      'Passphrase & Secret Generator (/tools/password-generator): Generates Diceware passphrases, random passwords, API tokens, and UUIDs with an offline entropy meter.',
    ],
  },
  {
    id: '2026-12-10-privacy-diff-flatten-scrubber',
    date: '2026-12-10',
    version: 'v2.5',
    title: 'CSV/JSON PII Scrubber, PDF Flatten, Visual PDF Diff & Voice Anonymizer (157 Tools)',
    category: 'Privacy',
    summary:
      'Expanded Makebun to 157 local browser tools with structured data PII scrubbing, anti-copy PDF flattening, visual contract diffing, and Web Audio voice anonymization.',
    details: [
      'CSV / JSON PII Scrubber (/tools/data-pii-scrubber): Auto-detects & masks, SHA-256 hashes, or fake-replaces emails, phones, SSNs, cards, IPs & API keys before sharing with AI.',
      'PDF Flatten & Rasterize (/tools/pdf-flatten): Permanently bakes form fields & annotations or rasterizes pages into image-only PDFs.',
      'Visual PDF Compare & Diff (/tools/pdf-diff): Side-by-side, pixel overlay, and text diff for two PDF versions 100% locally.',
      'Audio Voice Anonymizer (/tools/voice-anonymizer): Pitch & formant shifting, room-tone masking, and metadata-free WAV export via Web Audio API.',
    ],
  },
  {
    id: '2026-12-10-privacy-vault-suite',
    date: '2026-12-10',
    version: 'v2.4',
    title: 'PDF Password Lock, Auto Face Blur, Batch Sanitize & ZIP, & AES-256 Vault (153 Tools)',
    category: 'Privacy',
    summary:
      'Shipped 4 new zero-upload privacy power tools plus a "Just Shipped" spotlight strip below the hero — bringing Makebun to 153 local browser tools.',
    details: [
      'PDF Password Protect & Lock (/tools/pdf-protect): Encrypt any PDF locally with a user/owner password and disable printing, copying, or editing.',
      'Auto Face & Plate Blur (/tools/face-blur): On-device Transformers.js object detection automatically blurs people and vehicles, with manual drag-to-blur/pixelate boxes.',
      'Batch Sanitize & ZIP (/tools/batch-privacy-zip): Drop 10–50 mixed photos and PDFs to strip EXIF GPS, strip PDF metadata, compress images, and export one clean .zip with a privacy report.',
      'AES-256 File Encryptor (/tools/file-vault): Encrypt or decrypt any file (.pdf, .zip, .env, photo) with Web Crypto AES-256-GCM + PBKDF2 inside your browser.',
    ],
  },
  {
    id: '2026-12-10-privacy-pdf-expansion',
    date: '2026-12-10',
    version: 'v2.3',
    title: 'PDF Password Remover, Secret Sanitizer & 3 New PDF Utilities (149 Tools)',
    category: 'Privacy',
    summary:
      'Added 5 new high-demand browser-local privacy & PDF tools — unlock PDFs, sanitize API keys/secrets in text or screenshots, add Bates page numbers, strip PDF metadata, and extract text.',
    details: [
      'Secret & PII Sanitizer (/tools/secret-sanitizer): Auto-detects & masks API keys, JWTs, DB URLs, emails, & IPs in pasted text/logs, or scans screenshots via local OCR to auto-blur/blackout secrets.',
      'Remove PDF Password & Unlock (/tools/pdf-unlock): Decrypts user-locked or restriction-locked PDFs 100% locally and exports an unlocked copy.',
      'PDF Metadata Editor & Stripper (/tools/pdf-metadata): Inspects hidden Author, Creator, Producer, & Keywords fields and strips them in 1 click without rasterizing.',
      'PDF Page Numbers & Bates Stamp (/tools/pdf-page-numbers): Adds vector page numbers or DOC-0001 Bates stamps to any corner.',
      'PDF Text Extractor (/tools/pdf-to-text): Instant multi-page text extraction with .TXT and .MD download.',
    ],
  },
  {
    id: '2026-12-07-swiss-redesign',
    date: '2026-12-07',
    version: 'v2.2',
    title: 'Editorial Swiss Craft Redesign & Geometric Logo',
    category: 'Design',
    summary:
      'Complete UI overhaul to a full-width, sidebar-free Editorial Swiss layout with Signal Orange accents and a simplified geometric M favicon.',
    details: [
      'Removed the sidebar for a full-width architectural workspace with a 5/7 split Hero + enlarged Drop Inspector.',
      'Redesigned Header, Command Palette (⌘K), Tool Cards, EditorShell, SharedControls, Dropzone, and custom Sort dropdown.',
      'Created a new minimalist Signal Orange (#FF4F00) geometric M logo and SVG favicon.',
      'Streamlined mobile layout by removing clutter and making the Attach / Drop zone tap-friendly above the fold.',
    ],
  },
  {
    id: '2026-12-07-ocr-redact-inspector',
    date: '2026-12-07',
    version: 'v2.1',
    title: 'Local OCR, Search & Blackout PDF Redactor & Instant File Inspector',
    category: 'Privacy',
    summary:
      'Three flagship browser-local tools that replace paid desktop suites — zero files ever leave your device.',
    details: [
      'Local OCR & Searchable PDF (/tools/local-ocr): Run Tesseract.js WebAssembly OCR on scanned PDFs & photos across 10 languages, copy text, export .TXT, or download a searchable PDF with an invisible selectable text layer.',
      'PDF Search & Blackout (/tools/pdf-redact): Search keywords or regex across all pages, apply 1-click PII presets (Emails, Phones, SSNs, Cards), and export permanently flattened PDFs.',
      'Instant File Inspector: Drop or ⌘V any file anywhere on the site to inspect resolution, PDF page count, binary JPEG EXIF/GPS warnings, PDF author metadata, and scanned-PDF detection.',
    ],
  },
  {
    id: '2026-12-07-open-source',
    date: '2026-12-07',
    version: 'v2.0',
    title: 'Makebun Goes 100% Open Source (MIT)',
    category: 'Open Source',
    summary:
      'Published the full source code on GitHub under the MIT license with live GitHub stars integration and contributor tooling.',
    details: [
      'Open-sourced CoderSufiyan/makebun.site under MIT with README, CONTRIBUTING.md, SECURITY.md, CODE_OF_CONDUCT.md, and CODEOWNERS.',
      'Added hardened GitHub Actions CI (typecheck, Vitest, Vite build) and Dependabot security updates.',
      'Added live GitHub star counter in the Header, Hero, and Open Source callout banner.',
    ],
  },
  {
    id: '2026-12-06-privacy-pdf-packs',
    date: '2026-12-06',
    version: 'v1.4',
    title: '10 New Image Privacy & PDF Tools (143 Tools Total)',
    category: 'Feature',
    summary:
      'Expanded the PDF and Image & Privacy suites with batch conversion, EXIF GPS removal, watermarking, and PDF organization.',
    details: [
      'Image & Privacy Pack: Batch Format Converter (PNG/JPEG/WebP + ZIP), EXIF Metadata Viewer & Stripper, Batch Photo Watermarker, Color Blindness UI Simulator, and 2×/4× Image Upscaler.',
      'PDF Pack: PDF Watermark Stamper, PDF Page Organizer & Rotator, PDF Redact & Blackout, Invoice & Receipt PDF Generator, and Markdown to PDF.',
      'Added universal Start Over reset across tools and preserved direct /tools/<slug> URLs on reload.',
    ],
  },
  {
    id: '2026-12-06-seo-llms',
    date: '2026-12-06',
    version: 'v1.3',
    title: 'Auto-Generated llms.txt, Per-Tool SEO & Sitemap',
    category: 'SEO',
    summary:
      'Automated build-time generation of AI-readable documentation and static per-tool HTML metadata for all tools.',
    details: [
      'Generated llms.txt and llms-full.txt dynamically during Vite build.',
      'Generated static per-tool HTML shells with canonical URLs, OpenGraph tags, FAQs, and related tool links.',
      'Added robots.txt, sitemap.xml, and search engine verification.',
    ],
  },
  {
    id: '2026-12-04-studios-ai-launch',
    date: '2026-12-04',
    version: 'v1.0',
    title: 'Initial Studio Launch: Video Editor, 3D Mockups & On-Device AI',
    category: 'Feature',
    summary:
      'Launched Makebun with 133 browser-local creative tools powered by Canvas 2D, WebCodecs, Three.js, pdf-lib, and Transformers.js.',
    details: [
      'Built multi-track Timeline Video Editor Studio, Video Compressor, Trimmer, Merger, and Video-to-GIF/Audio.',
      'Built Three.js 3D Device Showcase, Screenshot Beautifier, Annotations, Blur, and Comparison tools.',
      'Integrated on-device AI via Transformers.js: Neural Background Removal (MODNet), Whisper Speech-to-Text, Object Detection (DETR), and Image Classifier (ViT).',
      'Added IndexedDB local project persistence, Brand Kit storage, and .makebun.json export.',
    ],
  },
];
