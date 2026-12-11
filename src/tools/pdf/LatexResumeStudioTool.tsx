import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FileText,
  Plus,
  Sparkles,
  Target,
} from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

type TemplateKey =
  | 'jakes-latex'
  | 'modern-two-col'
  | 'academic-cv'
  | 'product-exec'
  | 'student-intern'
  | 'cover-letter'
  | 'clean-markdown';

type FontChoice = 'sans' | 'serif' | 'mono';

interface InlineSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  href?: string;
}

interface ResumeBlock {
  kind: 'name' | 'contact' | 'section' | 'subheading' | 'bullet' | 'paragraph';
  text: string;
  spans?: InlineSpan[];
  right?: string;
  sub?: string;
  subRight?: string;
}

const STORAGE_KEY = 'makebun_latex_resume_draft_v1';

const TEMPLATES: Record<
  TemplateKey,
  { label: string; badge: string; mode: 'latex' | 'markdown'; font: FontChoice; content: string }
> = {
  'jakes-latex': {
    label: "Jake's Resume",
    badge: 'SWE',
    mode: 'latex',
    font: 'sans',
    content: `% Overleaf-compatible LaTeX Resume (100% Browser-Local)
\\documentclass[letterpaper,11pt]{article}

\\begin{document}

\\name{Alex Mercer}
\\contact{San Francisco, CA | alex@mercer.dev | github.com/alexmercer | linkedin.com/in/alexmercer}

\\section{Education}
\\resumeSubheading{University of California, Berkeley}{Aug 2019 -- May 2023}{B.S. in Electrical Engineering & Computer Sciences (GPA: 3.9/4.0)}{Berkeley, CA}

\\section{Experience}
\\resumeSubheading{Stripe}{Jun 2023 -- Present}{Software Engineer, Payments Infrastructure}{San Francisco, CA}
\\begin{itemize}
  \\resumeItem{Designed a low-latency idempotency layer handling \\textbf{45,000+ req/sec} with \\textbf{99.999\\%} availability.}
  \\resumeItem{Reduced p99 checkout API latency by \\textbf{38\\%} by migrating hot-path serialization to Rust & WebAssembly.}
  \\resumeItem{Built automated webhook replay diagnostics used by 120+ enterprise merchants.}
\\end{itemize}

\\resumeSubheading{Cloudflare}{May 2022 -- Aug 2022}{Systems Engineering Intern}{Austin, TX}
\\begin{itemize}
  \\resumeItem{Implemented edge-cached TLS session resumption in Workers, cutting cold-start handshakes by \\textbf{24ms}.}
  \\resumeItem{Authored TypeScript integration tests and CI benchmarks across 18 global POPs.}
\\end{itemize}

\\section{Projects}
\\resumeSubheading{LocalVault}{2024}{Zero-Knowledge Browser PDF & File Encryption (MIT)}{TypeScript, WebCrypto}
\\begin{itemize}
  \\resumeItem{Built client-side AES-256-GCM encryption and OCR redaction pipeline with zero server uploads.}
\\end{itemize}

\\section{Technical Skills}
\\textbf{Languages:} TypeScript, Rust, Python, Go, SQL
\\textbf{Frameworks & Tools:} React, Node.js, PostgreSQL, Docker, Kubernetes, Cloudflare Workers

\\end{document}`,
  },
  'modern-two-col': {
    label: 'Modern Tech Lead',
    badge: 'Staff',
    mode: 'latex',
    font: 'sans',
    content: `\\name{Elena Rostova}
\\contact{New York, NY | elena@rostova.io | +1 (212) 555-0194 | github.com/erostova}

\\section{Summary}
Staff Frontend & Systems Architect with 8+ years scaling high-traffic web applications, design systems, and edge-native developer tools.

\\section{Experience}
\\resumeSubheading{Linear}{2022 -- Present}{Staff Software Engineer}{Remote}
\\begin{itemize}
  \\resumeItem{Architected local-first IndexedDB sync engine handling \\textbf{250k+ objects} with sub-10ms search.}
  \\resumeItem{Led performance engineering initiative cutting initial bundle size by \\textbf{47\\%} across 40+ routes.}
\\end{itemize}

\\resumeSubheading{Figma}{2019 -- 2022}{Senior Software Engineer, Canvas}{San Francisco, CA}
\\begin{itemize}
  \\resumeItem{Built WebGL vector path snapping and multiplayer cursor interpolation at 120fps.}
  \\resumeItem{Mentored 6 engineers and authored internal RFCs for plugin sandboxing.}
\\end{itemize}

\\section{Education}
\\resumeSubheading{Carnegie Mellon University}{2015 -- 2019}{B.S. in Computer Science}{Pittsburgh, PA}

\\section{Core Competencies}
\\textbf{Architecture:} Local-first sync, WebAssembly, Canvas 2D/WebGL, Edge Workers
\\textbf{Stack:} TypeScript, React, Rust, GraphQL, PostgreSQL, Redis`,
  },
  'academic-cv': {
    label: 'Academic / Ph.D. CV',
    badge: 'Serif',
    mode: 'latex',
    font: 'serif',
    content: `\\name{Dr. Priya Nair}
\\contact{priya.nair@research.org | scholar.google.com/priya | Cambridge, MA}

\\section{Research Interests}
On-device machine learning, quantized vision transformers, and privacy-preserving browser inference.

\\section{Academic Appointments}
\\resumeSubheading{MIT CSAIL}{Sep 2023 -- Present}{Postdoctoral Researcher}{Cambridge, MA}
\\begin{itemize}
  \\resumeItem{Co-authored \\textit{EdgeViT} (NeurIPS 2024), achieving \\textbf{3.2x speedup} in WebGPU browser inference.}
  \\resumeItem{Open-sourced ONNX quantization toolkit with \\textbf{4,100+ GitHub stars}.}
\\end{itemize}

\\section{Education}
\\resumeSubheading{Stanford University}{2018 -- 2023}{Ph.D. in Computer Science (Advisor: Prof. A. Chen)}{Stanford, CA}
\\resumeSubheading{IIT Bombay}{2014 -- 2018}{B.Tech. in Computer Science & Engineering}{Mumbai, India}

\\section{Selected Publications}
\\begin{itemize}
  \\resumeItem{Nair, P. et al. "Zero-Upload Document Understanding in WebAssembly." \\textit{ICML}, 2024.}
  \\resumeItem{Nair, P. et al. "Sub-8-bit Attention Kernels for Mobile Browsers." \\textit{NeurIPS}, 2023.}
\\end{itemize}

\\section{Grants & Fellowships}
\\begin{itemize}
  \\resumeItem{NSF Computing Innovation Fellow (2023 -- 2025) — \\$220,000 award.}
  \\resumeItem{Stanford Graduate Fellowship in Science & Engineering (2019 -- 2022).}
\\end{itemize}`,
  },
  'product-exec': {
    label: 'Product / Growth PM',
    badge: 'PM',
    mode: 'latex',
    font: 'sans',
    content: `\\name{Marcus Vance}
\\contact{London, UK | marcus@vance.pm | linkedin.com/in/marcusvance}

\\section{Executive Summary}
Product leader with 7+ years driving 0-to-1 launches and PLG monetization across B2B SaaS and developer infrastructure.

\\section{Experience}
\\resumeSubheading{PostHog}{2022 -- Present}{Lead Product Manager, Analytics}{London, UK}
\\begin{itemize}
  \\resumeItem{Launched Session Replay & Feature Flags v2, growing paid conversion by \\textbf{+34\\% YoY}.}
  \\resumeItem{Partnered with engineering to ship self-serve usage billing, adding \\textbf{\\$4.2M ARR}.}
\\end{itemize}

\\resumeSubheading{Notion}{2019 -- 2022}{Senior Product Manager, Teams}{San Francisco, CA}
\\begin{itemize}
  \\resumeItem{Led workspace permissions & enterprise audit log redesign for 15,000+ orgs.}
  \\resumeItem{Drove \\textbf{22\\% reduction} in onboarding drop-off via interactive template galleries.}
\\end{itemize}

\\section{Education}
\\resumeSubheading{London School of Economics}{2015 -- 2018}{B.Sc. in Economics & Management}{London, UK}`,
  },
  'student-intern': {
    label: 'New Grad / Internship',
    badge: 'Intern',
    mode: 'latex',
    font: 'sans',
    content: `\\name{Maya Lin}
\\contact{Seattle, WA | mayalin@uw.edu | github.com/mayalin | (206) 555-0148}

\\section{Education}
\\resumeSubheading{University of Washington}{Expected Jun 2026}{B.S. in Computer Science (GPA: 3.85/4.0)}{Seattle, WA}
\\textbf{Relevant Coursework:} Data Structures, Operating Systems, Distributed Systems, Machine Learning

\\section{Projects}
\\resumeSubheading{SnapRedact}{2025}{Browser-Local Screenshot Secret Blurrer}{React, Tesseract.js}
\\begin{itemize}
  \\resumeItem{Built OCR regex pipeline that auto-detects and blurs API keys & emails in \\textbf{<400ms}.}
  \\resumeItem{Won \\textbf{1st Place} among 90 teams at DubHacks 2025.}
\\end{itemize}

\\resumeSubheading{SplitStream}{2024}{Peer-to-Peer WebRTC File Transfer}{TypeScript, WebRTC}
\\begin{itemize}
  \\resumeItem{Implemented chunked encrypted file streaming between browsers with zero relay storage.}
\\end{itemize}

\\section{Technical Skills}
\\textbf{Languages:} Python, TypeScript, Java, C++, SQL
\\textbf{Tools:} React, Tailwind CSS, Node.js, Git, Docker, Linux`,
  },
  'cover-letter': {
    label: 'Cover Letter',
    badge: 'Letter',
    mode: 'latex',
    font: 'serif',
    content: `\\name{Alex Mercer}
\\contact{San Francisco, CA | alex@mercer.dev | github.com/alexmercer}

\\section{Cover Letter}
\\textbf{Date:} December 12, 2026
\\textbf{To:} Hiring Team, Core Infrastructure

Dear Hiring Manager,

I am writing to express my strong interest in the Software Engineer role. Over the past two years at Stripe, I have focused on building high-throughput, fault-tolerant payment APIs and migrating latency-critical serialization paths to Rust and WebAssembly.

What excites me most about your team is your commitment to fast, local-first software that respects user privacy. Recently, I open-sourced \\textbf{LocalVault}, a zero-knowledge browser encryption and PDF redaction suite built with TypeScript and WebCrypto.

I would welcome the opportunity to discuss how my background in distributed systems and client-side performance can contribute to your roadmap.

Sincerely,
\\textbf{Alex Mercer}`,
  },
  'clean-markdown': {
    label: 'Minimalist Markdown',
    badge: 'MD',
    mode: 'markdown',
    font: 'sans',
    content: `# Jordan Lee
San Francisco, CA · jordan@lee.design · github.com/jordanlee

## Summary
Product-minded full-stack engineer with 6+ years building fast, privacy-first web applications and design tools.

## Experience
### Senior Frontend Engineer — Linear — 2022–Present
- Architected offline-first **IndexedDB** sync engine supporting 100k+ issues with instant local search.
- Led design system migration to accessible, keyboard-first components (⌘K command palette).

### Software Engineer — Vercel — 2020–2022
- Built real-time deployment logs streaming and edge preview diagnostics in **Next.js & TypeScript**.
- Improved dashboard LCP by **42%** through bundle splitting and Web Worker offloading.

## Education
### B.S. Computer Science — University of Washington — 2016–2020

## Skills
TypeScript, React, Next.js, Tailwind CSS, WebAssembly, Canvas 2D, PostgreSQL`,
  },
};

function parseLatexSpans(raw: string): InlineSpan[] {
  const unescaped = raw
    .replace(/\\&/g, '&')
    .replace(/\\%/g, '%')
    .replace(/\\\$/g, '$')
    .replace(/\\_/g, '_')
    .replace(/--/g, '–')
    .replace(/\\\\/g, ' ');

  const spans: InlineSpan[] = [];
  const tokenRe = /\\textbf\{([^}]*)\}|\\textit\{([^}]*)\}|\\emph\{([^}]*)\}|\\href\{([^}]*)\}\{([^}]*)\}/g;
  let last = 0;
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(unescaped)) !== null) {
    if (m.index > last) {
      spans.push({ text: unescaped.slice(last, m.index) });
    }
    if (m[1] !== undefined) spans.push({ text: m[1], bold: true });
    else if (m[2] !== undefined) spans.push({ text: m[2], italic: true });
    else if (m[3] !== undefined) spans.push({ text: m[3], italic: true });
    else if (m[4] !== undefined && m[5] !== undefined) {
      spans.push({ text: m[5], href: m[4] });
    }
    last = tokenRe.lastIndex;
  }
  if (last < unescaped.length) {
    spans.push({ text: unescaped.slice(last) });
  }
  return spans;
}

function parseMarkdownSpans(raw: string): InlineSpan[] {
  const spans: InlineSpan[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    if (m.index > last) spans.push({ text: raw.slice(last, m.index) });
    if (m[1]) spans.push({ text: m[1], bold: true });
    else if (m[2]) spans.push({ text: m[2], italic: true });
    else if (m[3] && m[4]) spans.push({ text: m[3], href: m[4] });
    last = re.lastIndex;
  }
  if (last < raw.length) spans.push({ text: raw.slice(last) });
  return spans;
}

function spansToPlain(spans: InlineSpan[]): string {
  return spans.map((s) => s.text).join('').replace(/\s+/g, ' ').trim();
}

function extractBraceArgs(line: string, cmd: string): string[] {
  const idx = line.indexOf(cmd);
  if (idx === -1) return [];
  let pos = idx + cmd.length;
  const args: string[] = [];
  while (pos < line.length) {
    while (pos < line.length && /\s/.test(line[pos])) pos++;
    if (line[pos] !== '{') break;
    let depth = 0;
    const start = pos + 1;
    while (pos < line.length) {
      if (line[pos] === '{') depth++;
      else if (line[pos] === '}') {
        depth--;
        if (depth === 0) {
          args.push(line.slice(start, pos));
          pos++;
          break;
        }
      }
      pos++;
    }
  }
  return args;
}

function parseResumeSource(source: string, mode: 'latex' | 'markdown'): ResumeBlock[] {
  const blocks: ResumeBlock[] = [];
  const lines = source.split(/\r?\n/);

  if (mode === 'markdown') {
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('# ')) {
        blocks.push({ kind: 'name', text: line.slice(2).trim() });
      } else if (blocks.length === 1 && blocks[0].kind === 'name' && !line.startsWith('#')) {
        blocks.push({ kind: 'contact', text: line });
      } else if (line.startsWith('## ')) {
        blocks.push({ kind: 'section', text: line.slice(3).trim() });
      } else if (line.startsWith('### ')) {
        const parts = line.slice(4).split('—').map((s) => s.trim());
        blocks.push({
          kind: 'subheading',
          text: parts[0] ?? '',
          right: parts[2] ?? '',
          sub: parts[1] ?? '',
        });
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        const spans = parseMarkdownSpans(line.slice(2));
        blocks.push({ kind: 'bullet', text: spansToPlain(spans), spans });
      } else {
        const spans = parseMarkdownSpans(line);
        blocks.push({ kind: 'paragraph', text: spansToPlain(spans), spans });
      }
    }
    return blocks;
  }

  for (const raw of lines) {
    const noComment = raw.replace(/(^|[^\\])%.*$/, '$1').trim();
    if (!noComment) continue;
    if (
      noComment.startsWith('\\documentclass') ||
      noComment.startsWith('\\usepackage') ||
      noComment === '\\begin{document}' ||
      noComment === '\\end{document}' ||
      noComment === '\\begin{itemize}' ||
      noComment === '\\end{itemize}' ||
      noComment.startsWith('\\begin{center}') ||
      noComment.startsWith('\\end{center}')
    ) {
      continue;
    }

    if (noComment.includes('\\name{')) {
      const args = extractBraceArgs(noComment, '\\name');
      if (args[0]) blocks.push({ kind: 'name', text: spansToPlain(parseLatexSpans(args[0])) });
    } else if (noComment.includes('\\contact{')) {
      const args = extractBraceArgs(noComment, '\\contact');
      if (args[0]) blocks.push({ kind: 'contact', text: spansToPlain(parseLatexSpans(args[0])) });
    } else if (noComment.includes('\\section{') || noComment.includes('\\section*{')) {
      const cmd = noComment.includes('\\section*{') ? '\\section*' : '\\section';
      const args = extractBraceArgs(noComment, cmd);
      if (args[0]) blocks.push({ kind: 'section', text: spansToPlain(parseLatexSpans(args[0])) });
    } else if (noComment.includes('\\resumeSubheading{')) {
      const args = extractBraceArgs(noComment, '\\resumeSubheading');
      blocks.push({
        kind: 'subheading',
        text: spansToPlain(parseLatexSpans(args[0] ?? '')),
        right: spansToPlain(parseLatexSpans(args[1] ?? '')),
        sub: spansToPlain(parseLatexSpans(args[2] ?? '')),
        subRight: spansToPlain(parseLatexSpans(args[3] ?? '')),
      });
    } else if (noComment.includes('\\resumeItem{')) {
      const args = extractBraceArgs(noComment, '\\resumeItem');
      if (args[0]) {
        const spans = parseLatexSpans(args[0]);
        blocks.push({ kind: 'bullet', text: spansToPlain(spans), spans });
      }
    } else if (noComment.startsWith('\\item')) {
      const spans = parseLatexSpans(noComment.replace(/^\\item\s*/, ''));
      blocks.push({ kind: 'bullet', text: spansToPlain(spans), spans });
    } else {
      const spans = parseLatexSpans(noComment);
      const plain = spansToPlain(spans);
      if (plain) blocks.push({ kind: 'paragraph', text: plain, spans });
    }
  }
  return blocks;
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars) {
      if (cur) lines.push(cur);
      cur = w;
    } else {
      cur = cur ? `${cur} ${w}` : w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export const LatexResumeStudioTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [templateKey, setTemplateKey] = useState<TemplateKey>('jakes-latex');
  const [mode, setMode] = useState<'latex' | 'markdown'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).mode ?? 'latex';
    } catch {
      // ignore
    }
    return 'latex';
  });
  const [source, setSource] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).source ?? TEMPLATES['jakes-latex'].content;
    } catch {
      // ignore
    }
    return TEMPLATES['jakes-latex'].content;
  });
  const [fontChoice, setFontChoice] = useState<FontChoice>('sans');
  const [pageSize, setPageSize] = useState<'letter' | 'a4'>('letter');
  const [fontScale, setFontScale] = useState(10.5);
  const [lineDensity, setLineDensity] = useState(1.0);
  const [accentHex, setAccentHex] = useState('#059669');
  const [jobDescription, setJobDescription] = useState('');
  const [copiedSource, setCopiedSource] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode, source }));
    } catch {
      // ignore
    }
  }, [mode, source]);

  useEffect(() => {
    if (initialFile) {
      void initialFile.text().then((txt) => {
        setSource(txt);
        setMode(initialFile.name.toLowerCase().endsWith('.md') ? 'markdown' : 'latex');
      });
    }
  }, [initialFile]);

  const blocks = useMemo(() => parseResumeSource(source, mode), [source, mode]);

  // Estimate page fill / 1-page fit
  const estimatedPages = useMemo(() => {
    const pageH = pageSize === 'a4' ? 841.89 : 792;
    const usable = pageH - 84;
    let used = 0;
    for (const b of blocks) {
      if (b.kind === 'name') used += 26;
      else if (b.kind === 'contact') used += 18;
      else if (b.kind === 'section') used += 26 * lineDensity;
      else if (b.kind === 'subheading') used += (b.sub ? 28 : 15) * lineDensity;
      else {
        const lines = wrapText(b.text, 88).length;
        used += lines * 12.5 * lineDensity;
      }
    }
    return { pct: Math.round((used / usable) * 100), pages: Math.max(1, Math.ceil(used / usable)) };
  }, [blocks, pageSize, lineDensity]);

  const atsAnalysis = useMemo(() => {
    if (!jobDescription.trim()) return null;
    const stop = new Set([
      'with', 'that', 'this', 'from', 'have', 'will', 'your', 'about', 'into', 'more',
      'such', 'work', 'team', 'years', 'experience', 'using', 'able', 'role', 'skills',
    ]);
    const jdWords = Array.from(
      new Set(
        jobDescription
          .toLowerCase()
          .replace(/[^a-z0-9+#.\s-]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 3 && !stop.has(w))
      )
    ).slice(0, 28);
    const resumeLower = source.toLowerCase();
    const matched = jdWords.filter((w) => resumeLower.includes(w));
    const missing = jdWords.filter((w) => !resumeLower.includes(w));
    const pct = jdWords.length > 0 ? Math.round((matched.length / jdWords.length) * 100) : 0;
    return { matched, missing, pct };
  }, [jobDescription, source]);

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setSource((prev) => `${prev.trimEnd()}\n\n${snippet}\n`);
      return;
    }

    const endDocIdx = source.lastIndexOf('\\end{document}');
    const hasCursor =
      document.activeElement === el ||
      (el.selectionStart !== undefined && el.selectionStart > 0);
    const insertAt = hasCursor
      ? el.selectionStart
      : endDocIdx !== -1
      ? endDocIdx
      : source.length;
    const endAt = hasCursor ? el.selectionEnd : insertAt;

    const prefix = source.slice(0, insertAt);
    const suffix = source.slice(endAt);
    const padBefore = prefix.length > 0 && !prefix.endsWith('\n') ? '\n\n' : prefix.length > 0 && !prefix.endsWith('\n\n') ? '\n' : '';
    const padAfter = suffix.length > 0 && !suffix.startsWith('\n') ? '\n\n' : '';
    const nextText = `${prefix}${padBefore}${snippet}${padAfter}${suffix}`;

    setSource(nextText);
    const newStart = prefix.length + padBefore.length;
    const newEnd = newStart + snippet.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(newStart, newEnd);
    });
  };

  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      const pdfDoc = await PDFDocument.create();
      const fontRegular = await pdfDoc.embedFont(
        fontChoice === 'serif'
          ? StandardFonts.TimesRoman
          : fontChoice === 'mono'
          ? StandardFonts.Courier
          : StandardFonts.Helvetica
      );
      const fontBold = await pdfDoc.embedFont(
        fontChoice === 'serif'
          ? StandardFonts.TimesRomanBold
          : fontChoice === 'mono'
          ? StandardFonts.CourierBold
          : StandardFonts.HelveticaBold
      );
      const fontItalic = await pdfDoc.embedFont(
        fontChoice === 'serif'
          ? StandardFonts.TimesRomanItalic
          : fontChoice === 'mono'
          ? StandardFonts.CourierOblique
          : StandardFonts.HelveticaOblique
      );

      const pageW = pageSize === 'a4' ? 595.28 : 612;
      const pageH = pageSize === 'a4' ? 841.89 : 792;
      const margin = 42;
      let page = pdfDoc.addPage([pageW, pageH]);
      let y = pageH - margin;

      const ensureSpace = (needed: number) => {
        if (y - needed < margin) {
          page = pdfDoc.addPage([pageW, pageH]);
          y = pageH - margin;
        }
      };

      const r = parseInt(accentHex.slice(1, 3), 16) / 255;
      const g = parseInt(accentHex.slice(3, 5), 16) / 255;
      const b = parseInt(accentHex.slice(5, 7), 16) / 255;
      const accent = rgb(r, g, b);
      const dark = rgb(0.06, 0.09, 0.16);
      const muted = rgb(0.35, 0.4, 0.48);

      for (const blk of blocks) {
        if (blk.kind === 'name') {
          ensureSpace(28);
          const w = fontBold.widthOfTextAtSize(blk.text, 20);
          page.drawText(blk.text, { x: (pageW - w) / 2, y, size: 20, font: fontBold, color: dark });
          y -= 20 * lineDensity;
        } else if (blk.kind === 'contact') {
          ensureSpace(16);
          const w = fontRegular.widthOfTextAtSize(blk.text, 9.5);
          page.drawText(blk.text, {
            x: Math.max(margin, (pageW - w) / 2),
            y,
            size: 9.5,
            font: fontRegular,
            color: muted,
          });
          y -= 16 * lineDensity;
        } else if (blk.kind === 'section') {
          ensureSpace(24);
          y -= 6 * lineDensity;
          page.drawText(blk.text.toUpperCase(), { x: margin, y, size: 10.5, font: fontBold, color: accent });
          y -= 4;
          page.drawLine({
            start: { x: margin, y },
            end: { x: pageW - margin, y },
            thickness: 0.9,
            color: accent,
          });
          y -= 13 * lineDensity;
        } else if (blk.kind === 'subheading') {
          ensureSpace(26);
          page.drawText(blk.text, { x: margin, y, size: fontScale, font: fontBold, color: dark });
          if (blk.right) {
            const rw = fontRegular.widthOfTextAtSize(blk.right, fontScale - 0.5);
            page.drawText(blk.right, {
              x: pageW - margin - rw,
              y,
              size: fontScale - 0.5,
              font: fontRegular,
              color: muted,
            });
          }
          y -= 13 * lineDensity;
          if (blk.sub || blk.subRight) {
            if (blk.sub) {
              page.drawText(blk.sub, {
                x: margin,
                y,
                size: fontScale - 0.5,
                font: fontItalic,
                color: muted,
              });
            }
            if (blk.subRight) {
              const srw = fontItalic.widthOfTextAtSize(blk.subRight, fontScale - 0.5);
              page.drawText(blk.subRight, {
                x: pageW - margin - srw,
                y,
                size: fontScale - 0.5,
                font: fontItalic,
                color: muted,
              });
            }
            y -= 13 * lineDensity;
          }
        } else if (blk.kind === 'bullet') {
          const wrapped = wrapText(blk.text, 88);
          for (let i = 0; i < wrapped.length; i++) {
            ensureSpace(13);
            if (i === 0) {
              page.drawText('•', { x: margin + 6, y, size: fontScale, font: fontBold, color: accent });
            }
            page.drawText(wrapped[i], {
              x: margin + 18,
              y,
              size: fontScale - 0.5,
              font: fontRegular,
              color: dark,
            });
            y -= 12.5 * lineDensity;
          }
        } else {
          const wrapped = wrapText(blk.text, 94);
          for (const line of wrapped) {
            ensureSpace(13);
            page.drawText(line, {
              x: margin,
              y,
              size: fontScale - 0.5,
              font: fontRegular,
              color: dark,
            });
            y -= 12.5 * lineDensity;
          }
        }
      }

      const bytes = await pdfDoc.save();
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
        'resume.pdf'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const renderSpans = (spans?: InlineSpan[], fallback = '') => {
    if (!spans || spans.length === 0) return fallback;
    return spans.map((sp, idx) => {
      if (sp.href) {
        return (
          <a
            key={idx}
            href={sp.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
            style={{ color: accentHex }}
          >
            {sp.text}
          </a>
        );
      }
      if (sp.bold) return <strong key={idx}>{sp.text}</strong>;
      if (sp.italic) return <em key={idx}>{sp.text}</em>;
      return <React.Fragment key={idx}>{sp.text}</React.Fragment>;
    });
  };

  const previewFontFamily =
    fontChoice === 'serif'
      ? 'Georgia, "Times New Roman", serif'
      : fontChoice === 'mono'
      ? 'ui-monospace, SFMono-Regular, Menlo, monospace'
      : 'Inter, system-ui, -apple-system, sans-serif';

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={async (f) => {
        setSource(await f.text());
        setMode(f.name.toLowerCase().endsWith('.md') ? 'markdown' : 'latex');
      }}
      acceptFiles=".tex,.md,.txt"
      uploadLabel="Load .TEX / .MD"
      exportLabel="Download Vector PDF"
      isExporting={isExporting}
      savedIndicator="Auto-saved locally"
      onExport={() => void handleExportPdf()}
      statusMessage={`Overleaf-style ${mode.toUpperCase()} Resume Studio — 7 templates, ATS matcher & selectable-text PDF export.`}
      controls={
        <div className="space-y-4">
          <ControlSection title="Templates (7)">
            <div className="grid grid-cols-1 gap-1.5">
              {(Object.keys(TEMPLATES) as TemplateKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setTemplateKey(key);
                    setMode(TEMPLATES[key].mode);
                    setFontChoice(TEMPLATES[key].font);
                    setSource(TEMPLATES[key].content);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 border text-xs font-semibold cursor-pointer ${
                    templateKey === key
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)] hover:border-[#059669]'
                  }`}
                >
                  <span>{TEMPLATES[key].label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      templateKey === key ? 'bg-white/20 text-white' : 'bg-[var(--bun-surface-muted)] text-[var(--bun-text-secondary)]'
                    }`}
                  >
                    {TEMPLATES[key].badge}
                  </span>
                </button>
              ))}
            </div>
          </ControlSection>

          <ControlSection title="Typography & Page Fit">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'sans', label: 'Sans' },
                  { id: 'serif', label: 'Serif' },
                  { id: 'mono', label: 'Mono' },
                ] as { id: FontChoice; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFontChoice(f.id)}
                  className={`py-1.5 border text-xs font-semibold cursor-pointer ${
                    fontChoice === f.id
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['letter', 'a4'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPageSize(sz)}
                  className={`py-1.5 border text-xs font-semibold uppercase cursor-pointer ${
                    pageSize === sz
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
            <RangeControl
              label="Body Font Size"
              value={fontScale}
              min={9}
              max={12}
              step={0.5}
              unit="pt"
              onChange={setFontScale}
            />
            <RangeControl
              label="Line Spacing"
              value={lineDensity}
              min={0.8}
              max={1.25}
              step={0.05}
              unit="×"
              onChange={setLineDensity}
            />
            <div className="flex items-center gap-2 pt-1">
              {['#059669', '#0F172A', '#1D4ED8', '#7C3AED', '#B91C1C'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAccentHex(c)}
                  style={{ backgroundColor: c }}
                  className={`w-6 h-6 rounded-full cursor-pointer ${
                    accentHex === c ? 'ring-2 ring-offset-2 ring-[#059669]' : ''
                  }`}
                />
              ))}
            </div>
          </ControlSection>

          <ControlSection title="1-Page Fit Meter">
            <div
              className={`p-2.5 rounded-lg border text-xs font-semibold flex items-center justify-between ${
                estimatedPages.pages === 1
                  ? 'border-[#059669] bg-[#059669]/10 text-[#059669]'
                  : 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {estimatedPages.pages === 1 ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                {estimatedPages.pages === 1 ? 'Fits 1 Page' : `~${estimatedPages.pages} Pages`}
              </span>
              <span>{estimatedPages.pct}% full</span>
            </div>
          </ControlSection>

          <ControlSection title="Local ATS Keyword Checker">
            <textarea
              rows={3}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste a job description to check keyword match locally..."
              className="w-full p-2 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-xs focus:outline-none focus:border-[#059669]"
            />
            {atsAnalysis && (
              <div className="p-2.5 rounded-lg border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] space-y-2 text-xs">
                <div className="flex items-center justify-between font-bold">
                  <span className="flex items-center gap-1 text-[#059669]">
                    <Target className="w-3.5 h-3.5" /> Match Score
                  </span>
                  <span>{atsAnalysis.pct}%</span>
                </div>
                {atsAnalysis.missing.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold text-amber-600 mb-1">Missing Keywords:</div>
                    <div className="flex flex-wrap gap-1">
                      {atsAnalysis.missing.slice(0, 10).map((w) => (
                        <span key={w} className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[10px]">
                          {w}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </ControlSection>
        </div>
      }
    >
      <div className="w-full max-w-6xl mx-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: LaTeX / Markdown Editor */}
        <div className="flex flex-col border border-[var(--bun-border)] rounded-xl bg-[var(--bun-surface-solid)] overflow-hidden shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[var(--bun-border)] bg-[var(--bun-surface-muted)]">
            <div className="flex items-center gap-2 text-xs font-bold">
              <FileCode2 className="w-4 h-4 text-[#059669]" />
              <span>{mode === 'latex' ? 'main.tex (LaTeX)' : 'resume.md (Markdown)'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(source);
                  setCopiedSource(true);
                  setTimeout(() => setCopiedSource(false), 1500);
                }}
                className="px-2.5 py-1 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedSource ? <Check className="w-3 h-3 text-[#059669]" /> : <Copy className="w-3 h-3" />}
                {copiedSource ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    new Blob([source], { type: 'text/plain;charset=utf-8' }),
                    mode === 'latex' ? 'resume.tex' : 'resume.md'
                  )
                }
                className="px-2.5 py-1 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" /> .{mode === 'latex' ? 'tex' : 'md'}
              </button>
            </div>
          </div>

          {/* Quick Snippet Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 border-b border-[var(--bun-border)]/50 bg-[var(--bun-bg)]">
            <span className="text-[10px] font-bold uppercase text-[var(--bun-text-secondary)] mr-1">
              Insert:
            </span>
            {mode === 'latex' ? (
              <>
                <button
                  type="button"
                  onClick={() => insertSnippet('\\section{New Section}')}
                  className="px-2 py-0.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Section
                </button>
                <button
                  type="button"
                  onClick={() =>
                    insertSnippet('\\resumeSubheading{Company}{2024 -- Present}{Role Title}{Location}')
                  }
                  className="px-2 py-0.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Role
                </button>
                <button
                  type="button"
                  onClick={() =>
                    insertSnippet('\\begin{itemize}\n  \\resumeItem{Delivered \\textbf{25\\% improvement} in latency.}\n\\end{itemize}')
                  }
                  className="px-2 py-0.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Bullet
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => insertSnippet('## New Section')}
                  className="px-2 py-0.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Section
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('### Role Title — Company — 2024–Present\n- Impact bullet here.')}
                  className="px-2 py-0.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Role
                </button>
              </>
            )}
          </div>

          <textarea
            ref={textareaRef}
            value={source}
            onChange={(e) => setSource(e.target.value)}
            rows={25}
            spellCheck={false}
            className="w-full flex-1 p-4 bg-transparent font-mono text-xs leading-relaxed focus:outline-none resize-none"
          />
        </div>

        {/* Right: Crisp Live Resume Preview */}
        <div className="flex flex-col border border-[var(--bun-border)] rounded-xl bg-white text-slate-900 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
            <span className="flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#059669]" />
              Live {pageSize.toUpperCase()} Preview
            </span>
            <span className="inline-flex items-center gap-1 text-[#059669]">
              <Sparkles className="w-3.5 h-3.5" /> Selectable Vector PDF
            </span>
          </div>
          <div
            style={{ fontFamily: previewFontFamily, lineHeight: 1.35 * lineDensity }}
            className="p-6 sm:p-8 space-y-2 text-[11px] overflow-y-auto max-h-[680px]"
          >
            {blocks.map((blk, i) => {
              if (blk.kind === 'name') {
                return (
                  <div key={i} className="text-center text-2xl font-extrabold tracking-tight text-slate-900">
                    {blk.text}
                  </div>
                );
              }
              if (blk.kind === 'contact') {
                return (
                  <div key={i} className="text-center text-[11px] text-slate-500 pb-1">
                    {blk.text}
                  </div>
                );
              }
              if (blk.kind === 'section') {
                return (
                  <div
                    key={i}
                    className="pt-2 pb-0.5 text-xs font-bold uppercase tracking-wider border-b"
                    style={{ color: accentHex, borderColor: accentHex }}
                  >
                    {blk.text}
                  </div>
                );
              }
              if (blk.kind === 'subheading') {
                return (
                  <div key={i} className="pt-1">
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>{blk.text}</span>
                      <span className="font-normal text-slate-500">{blk.right}</span>
                    </div>
                    {(blk.sub || blk.subRight) && (
                      <div className="flex justify-between italic text-slate-600">
                        <span>{blk.sub}</span>
                        <span>{blk.subRight}</span>
                      </div>
                    )}
                  </div>
                );
              }
              if (blk.kind === 'bullet') {
                return (
                  <div key={i} className="flex gap-2 pl-2 text-slate-800">
                    <span style={{ color: accentHex }} className="font-bold">•</span>
                    <span>{renderSpans(blk.spans, blk.text)}</span>
                  </div>
                );
              }
              return (
                <p key={i} className="text-slate-700">
                  {renderSpans(blk.spans, blk.text)}
                </p>
              );
            })}
          </div>
        </div>
      </div>
    </EditorShell>
  );
};
