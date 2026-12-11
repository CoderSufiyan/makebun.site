import React, { useEffect, useMemo, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Check, Copy, Download, FileCode2, FileText, Sparkles, Target } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

type TemplateKey = 'jakes-latex' | 'modern-latex' | 'clean-markdown';

interface ResumeBlock {
  kind: 'name' | 'contact' | 'section' | 'subheading' | 'bullet' | 'paragraph';
  text: string;
  right?: string;
  sub?: string;
  subRight?: string;
}

const TEMPLATES: Record<TemplateKey, { label: string; mode: 'latex' | 'markdown'; content: string }> = {
  'jakes-latex': {
    label: "Jake's Resume (LaTeX)",
    mode: 'latex',
    content: `% Overleaf-compatible LaTeX Resume (Runs 100% Locally)
\\documentclass[letterpaper,11pt]{article}

\\begin{document}

\\name{Alex Mercer}
\\contact{San Francisco, CA | alex@mercer.dev | github.com/alexmercer | linkedin.com/in/alexmercer}

\\section{Education}
\\resumeSubheading{University of California, Berkeley}{Aug 2019 -- May 2023}{B.S. in Electrical Engineering & Computer Sciences}{Berkeley, CA}

\\section{Experience}
\\resumeSubheading{Stripe}{Jun 2023 -- Present}{Software Engineer, Payments Infrastructure}{San Francisco, CA}
\\begin{itemize}
  \\resumeItem{Designed a low-latency idempotency layer handling \\textbf{45,000+ req/sec} with 99.999\\% availability.}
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
  'modern-latex': {
    label: 'Academic / ML CV (LaTeX)',
    mode: 'latex',
    content: `\\name{Dr. Priya Nair}
\\contact{priya.nair@research.org | scholar.google.com/priya | Boston, MA}

\\section{Research Interests}
On-device machine learning, quantized vision transformers, and privacy-preserving inference.

\\section{Experience}
\\resumeSubheading{MIT CSAIL}{Sep 2023 -- Present}{Postdoctoral Researcher}{Cambridge, MA}
\\begin{itemize}
  \\resumeItem{Co-authored \\textit{EdgeViT} (NeurIPS 2024), achieving \\textbf{3.2x speedup} in WebGPU browser inference.}
  \\resumeItem{Open-sourced ONNX quantization toolkit with 4,100+ GitHub stars.}
\\end{itemize}

\\section{Education}
\\resumeSubheading{Stanford University}{2018 -- 2023}{Ph.D. in Computer Science}{Stanford, CA}

\\section{Selected Publications}
\\begin{itemize}
  \\resumeItem{Nair, P. et al. "Zero-Upload Document Understanding in WebAssembly." \\textit{ICML}, 2024.}
  \\resumeItem{Nair, P. et al. "Sub-8-bit Attention Kernels for Mobile Browsers." \\textit{NeurIPS}, 2023.}
\\end{itemize}`,
  },
  'clean-markdown': {
    label: 'Minimalist (Markdown)',
    mode: 'markdown',
    content: `# Jordan Lee
San Francisco, CA · jordan@lee.design · github.com/jordanlee

## Summary
Product-minded full-stack engineer with 6+ years building fast, privacy-first web applications and design tools.

## Experience
### Senior Frontend Engineer — Linear — 2022–Present
- Architected offline-first IndexedDB sync engine supporting 100k+ issues with instant local search.
- Led design system migration to accessible, keyboard-first components (⌘K command palette).

### Software Engineer — Vercel — 2020–2022
- Built real-time deployment logs streaming and edge preview diagnostics in Next.js & TypeScript.
- Improved dashboard LCP by 42% through bundle splitting and Web Worker offloading.

## Education
### B.S. Computer Science — University of Washington — 2016–2020

## Skills
TypeScript, React, Next.js, Tailwind CSS, WebAssembly, Canvas 2D, PostgreSQL`,
  },
};

function cleanLatexInline(raw: string): string {
  return raw
    .replace(/\\textbf\{([^}]*)\}/g, '$1')
    .replace(/\\textit\{([^}]*)\}/g, '$1')
    .replace(/\\emph\{([^}]*)\}/g, '$1')
    .replace(/\\underline\{([^}]*)\}/g, '$1')
    .replace(/\\href\{[^}]*\}\{([^}]*)\}/g, '$1')
    .replace(/\\url\{([^}]*)\}/g, '$1')
    .replace(/\\&/g, '&')
    .replace(/\\%/g, '%')
    .replace(/\\\$/g, '$')
    .replace(/\\_/g, '_')
    .replace(/--/g, '–')
    .replace(/\\\\/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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
        blocks.push({
          kind: 'bullet',
          text: line.slice(2).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1'),
        });
      } else {
        blocks.push({
          kind: 'paragraph',
          text: line.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1'),
        });
      }
    }
    return blocks;
  }

  // LaTeX parser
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
      if (args[0]) blocks.push({ kind: 'name', text: cleanLatexInline(args[0]) });
    } else if (noComment.includes('\\contact{')) {
      const args = extractBraceArgs(noComment, '\\contact');
      if (args[0]) blocks.push({ kind: 'contact', text: cleanLatexInline(args[0]) });
    } else if (noComment.includes('\\section{') || noComment.includes('\\section*{')) {
      const cmd = noComment.includes('\\section*{') ? '\\section*' : '\\section';
      const args = extractBraceArgs(noComment, cmd);
      if (args[0]) blocks.push({ kind: 'section', text: cleanLatexInline(args[0]) });
    } else if (noComment.includes('\\resumeSubheading{')) {
      const args = extractBraceArgs(noComment, '\\resumeSubheading');
      blocks.push({
        kind: 'subheading',
        text: cleanLatexInline(args[0] ?? ''),
        right: cleanLatexInline(args[1] ?? ''),
        sub: cleanLatexInline(args[2] ?? ''),
        subRight: cleanLatexInline(args[3] ?? ''),
      });
    } else if (noComment.includes('\\resumeItem{')) {
      const args = extractBraceArgs(noComment, '\\resumeItem');
      if (args[0]) blocks.push({ kind: 'bullet', text: cleanLatexInline(args[0]) });
    } else if (noComment.startsWith('\\item')) {
      blocks.push({ kind: 'bullet', text: cleanLatexInline(noComment.replace(/^\\item\s*/, '')) });
    } else {
      const cleaned = cleanLatexInline(noComment);
      if (cleaned) blocks.push({ kind: 'paragraph', text: cleaned });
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
  const [mode, setMode] = useState<'latex' | 'markdown'>('latex');
  const [source, setSource] = useState(TEMPLATES['jakes-latex'].content);
  const [pageSize, setPageSize] = useState<'letter' | 'a4'>('letter');
  const [fontScale, setFontScale] = useState(10.5);
  const [accentHex, setAccentHex] = useState('#059669');
  const [jobDescription, setJobDescription] = useState('');
  const [copiedSource, setCopiedSource] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (initialFile) {
      void initialFile.text().then((txt) => {
        setSource(txt);
        setMode(initialFile.name.toLowerCase().endsWith('.md') ? 'markdown' : 'latex');
      });
    }
  }, [initialFile]);

  const blocks = useMemo(() => parseResumeSource(source, mode), [source, mode]);

  // ATS Keyword Matcher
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

  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      const pdfDoc = await PDFDocument.create();
      const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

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
          y -= 20;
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
          y -= 16;
        } else if (blk.kind === 'section') {
          ensureSpace(24);
          y -= 6;
          page.drawText(blk.text.toUpperCase(), { x: margin, y, size: 10.5, font: fontBold, color: accent });
          y -= 4;
          page.drawLine({
            start: { x: margin, y },
            end: { x: pageW - margin, y },
            thickness: 0.9,
            color: accent,
          });
          y -= 13;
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
          y -= 13;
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
            y -= 13;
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
            y -= 12.5;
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
            y -= 12.5;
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
      onExport={() => void handleExportPdf()}
      statusMessage={`Overleaf-style ${mode.toUpperCase()} Resume Studio — live preview, ATS keyword matcher & selectable-text PDF export.`}
      controls={
        <div className="space-y-4">
          <ControlSection title="Starter Templates">
            <div className="space-y-1.5">
              {(Object.keys(TEMPLATES) as TemplateKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setTemplateKey(key);
                    setMode(TEMPLATES[key].mode);
                    setSource(TEMPLATES[key].content);
                  }}
                  className={`w-full text-left px-3 py-2 border text-xs font-semibold cursor-pointer ${
                    templateKey === key
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)] hover:border-[#059669]'
                  }`}
                >
                  {TEMPLATES[key].label}
                </button>
              ))}
            </div>
          </ControlSection>

          <ControlSection title="Page & Typography">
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
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[var(--bun-border)] bg-[var(--bun-surface-muted)]">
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
          <textarea
            value={source}
            onChange={(e) => setSource(e.target.value)}
            rows={26}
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
          <div className="p-6 sm:p-8 space-y-2.5 text-[11px] leading-snug overflow-y-auto max-h-[680px]">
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
                    <span>{blk.text}</span>
                  </div>
                );
              }
              return (
                <p key={i} className="text-slate-700">
                  {blk.text}
                </p>
              );
            })}
          </div>
        </div>
      </div>
    </EditorShell>
  );
};
