import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Search, ShieldAlert, Trash2 } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface RedactBox {
  id: string;
  pageIdx: number;
  x: number; // 0..100 %
  y: number;
  w: number;
  h: number;
  source?: 'manual' | 'search';
  label?: string;
}

interface TextSpan {
  str: string;
  start: number;
  end: number;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

interface RenderedPage {
  dataUrl: string;
  width: number;
  height: number;
  fullText: string;
  spans: TextSpan[];
}

const PII_PRESETS = [
  {
    id: 'email',
    label: 'Emails',
    pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}',
  },
  {
    id: 'phone',
    label: 'Phones',
    pattern: '(?:\\+?\\d{1,3}[-.\\s]?)?(?:\\(?\\d{3}\\)?[-.\\s]?)\\d{3}[-.\\s]?\\d{4}',
  },
  {
    id: 'ssn',
    label: 'SSNs',
    pattern: '\\b\\d{3}-\\d{2}-\\d{4}\\b',
  },
  {
    id: 'card',
    label: 'Cards',
    pattern: '\\b(?:\\d{4}[- ]?){3}\\d{4}\\b',
  },
];

export const PdfRedactTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [activePage, setActivePage] = useState(0);
  const [boxes, setBoxes] = useState<RedactBox[]>([]);
  const [draft, setDraft] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [query, setQuery] = useState('');
  const [useRegex, setUseRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a PDF to auto-redact by keyword/regex/PII or drag manual blackout boxes.'
  );
  const stageRef = useRef<HTMLDivElement | null>(null);

  const handleReset = () => {
    setPdfFile(null);
    setPages([]);
    setActivePage(0);
    setBoxes([]);
    setDraft(null);
    setQuery('');
    setStatusMessage('Drop a PDF to auto-redact by keyword/regex/PII or drag manual blackout boxes.');
  };

  const loadPdf = async (file: File) => {
    setPdfFile(file);
    setBoxes([]);
    setActivePage(0);
    setStatusMessage(`Indexing ${file.name} for Search & Blackout...`);
    try {
      const buf = await file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      const out: RenderedPage[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 1.75 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        }

        // Extract text spans & viewport coordinates for bulk Search & Blackout
        const textContent = await page.getTextContent();
        let fullText = '';
        const spans: TextSpan[] = [];

        for (const rawItem of textContent.items) {
          if (!('str' in rawItem) || !rawItem.str) continue;
          const str = rawItem.str;
          const tx = rawItem.transform[4];
          const ty = rawItem.transform[5];
          const fontH =
            rawItem.height && rawItem.height > 0
              ? rawItem.height
              : Math.hypot(rawItem.transform[2], rawItem.transform[3]) || 12;
          const itemW = Math.max(2, rawItem.width || str.length * fontH * 0.5);

          const p1 = vp.convertToViewportPoint(tx, ty);
          const p2 = vp.convertToViewportPoint(tx + itemW, ty + fontH);
          const minX = Math.min(p1[0], p2[0]);
          const maxX = Math.max(p1[0], p2[0]);
          const minY = Math.min(p1[1], p2[1]);
          const maxY = Math.max(p1[1], p2[1]);

          const start = fullText.length;
          fullText += str;
          const end = fullText.length;
          fullText += ' ';

          spans.push({
            str,
            start,
            end,
            xPct: Math.max(0, (minX / vp.width) * 100),
            yPct: Math.max(0, (minY / vp.height) * 100),
            wPct: Math.min(100, ((maxX - minX) / vp.width) * 100),
            hPct: Math.min(100, ((maxY - minY) / vp.height) * 100),
          });
        }

        out.push({
          dataUrl: canvas.toDataURL('image/png'),
          width: vp.width,
          height: vp.height,
          fullText,
          spans,
        });
      }
      setPages(out);
      const totalChars = out.reduce((acc, p) => acc + p.fullText.trim().length, 0);
      setStatusMessage(
        totalChars > 0
          ? `Indexed ${out.length} page(s). Search text/regex to bulk blackout, or drag boxes manually.`
          : `Loaded ${out.length} page(s) (scanned PDF — drag boxes manually or run Local OCR first).`
      );
    } catch {
      setStatusMessage('Failed to load PDF.');
    }
  };

  useEffect(() => {
    if (initialFile) void loadPdf(initialFile);
  }, [initialFile]);

  const runSearchAndBlackout = (patternStr: string, isRegex: boolean, matchCase: boolean) => {
    const trimmed = patternStr.trim();
    if (!trimmed || pages.length === 0) return;

    let regex: RegExp;
    try {
      const source = isRegex ? trimmed : trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      regex = new RegExp(source, matchCase ? 'g' : 'gi');
    } catch {
      setStatusMessage('Invalid regular expression.');
      return;
    }

    const newBoxes: RedactBox[] = [];
    let matchCount = 0;
    const matchedPages = new Set<number>();

    pages.forEach((pg, pageIdx) => {
      regex.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(pg.fullText)) !== null) {
        if (m[0].length === 0) {
          regex.lastIndex += 1;
          continue;
        }
        const mStart = m.index;
        const mEnd = mStart + m[0].length;
        let hitOnPage = false;

        for (const sp of pg.spans) {
          if (sp.end <= mStart || sp.start >= mEnd) continue;
          const overlapStart = Math.max(sp.start, mStart) - sp.start;
          const overlapEnd = Math.min(sp.end, mEnd) - sp.start;
          const len = Math.max(1, sp.str.length);
          const pad = 0.25;

          const x = Math.max(0, sp.xPct + (overlapStart / len) * sp.wPct - pad);
          const w = Math.min(100 - x, ((overlapEnd - overlapStart) / len) * sp.wPct + pad * 2);
          const y = Math.max(0, sp.yPct - 0.15);
          const h = Math.min(100 - y, sp.hPct + 0.35);

          newBoxes.push({
            id: `sr-${pageIdx}-${matchCount}-${newBoxes.length}-${Date.now()}`,
            pageIdx,
            x,
            y,
            w,
            h,
            source: 'search',
            label: m[0],
          });
          hitOnPage = true;
        }

        if (hitOnPage) {
          matchCount += 1;
          matchedPages.add(pageIdx);
        }
      }
    });

    if (matchCount === 0) {
      setStatusMessage(`No matches found for "${trimmed}".`);
      return;
    }

    setBoxes((prev) => [...prev, ...newBoxes]);
    const firstMatchedPage = Math.min(...Array.from(matchedPages));
    setActivePage(firstMatchedPage);
    setStatusMessage(
      `Blacked out ${matchCount} match(es) across ${matchedPages.size} page(s) for "${trimmed}".`
    );
  };

  const toPct = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - r.top) / r.height) * 100)),
    };
  };

  const handleExport = async () => {
    if (!pdfFile || pages.length === 0) return;
    setIsExporting(true);
    try {
      const outDoc = await PDFDocument.create();
      for (let i = 0; i < pages.length; i++) {
        const pg = pages[i];
        const canvas = document.createElement('canvas');
        canvas.width = pg.width;
        canvas.height = pg.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        const img = new Image();
        await new Promise<void>((res) => {
          img.onload = () => res();
          img.src = pg.dataUrl;
        });
        ctx.drawImage(img, 0, 0);
        ctx.fillStyle = '#000000';
        for (const b of boxes.filter((bx) => bx.pageIdx === i)) {
          ctx.fillRect(
            (b.x / 100) * pg.width,
            (b.y / 100) * pg.height,
            (b.w / 100) * pg.width,
            (b.h / 100) * pg.height
          );
        }
        const pngBytes = await fetch(canvas.toDataURL('image/png')).then((r) => r.arrayBuffer());
        const embedded = await outDoc.embedPng(pngBytes);
        const page = outDoc.addPage([pg.width, pg.height]);
        page.drawImage(embedded, { x: 0, y: 0, width: pg.width, height: pg.height });
      }
      const bytes = await outDoc.save();
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
        pdfFile.name.replace(/\.pdf$/i, '') + '-redacted.pdf'
      );
      setStatusMessage(
        `Exported flattened redacted PDF (${boxes.length} blackout(s) permanently burned in).`
      );
    } catch {
      setStatusMessage('Failed to export redacted PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const currentPg = pages[activePage];
  const pageBoxes = boxes.filter((b) => b.pageIdx === activePage);
  const searchBoxCount = boxes.filter((b) => b.source === 'search').length;

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles=".pdf,application/pdf"
      onUploadFile={(file) => void loadPdf(file)}
      exportLabel="Download Redacted PDF"
      isExporting={isExporting}
      onExport={pdfFile ? handleExport : undefined}
      onReset={pdfFile ? handleReset : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Search & Blackout (All Pages)">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 rounded-none border border-[var(--bun-border)] bg-white px-2.5 py-1.5">
                <Search className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') runSearchAndBlackout(query, useRegex, caseSensitive);
                  }}
                  placeholder={useRegex ? 'Regex (e.g. \\b\\d{4}\\b)...' : 'Name, email, ID...'}
                  className="w-full bg-transparent text-xs font-semibold text-[#171717] outline-none"
                />
              </div>

              <div className="flex items-center justify-between text-[11px] font-bold text-[#52525B]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useRegex}
                    onChange={(e) => setUseRegex(e.target.checked)}
                  />
                  Regex
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={caseSensitive}
                    onChange={(e) => setCaseSensitive(e.target.checked)}
                  />
                  Match case
                </label>
              </div>

              <button
                type="button"
                disabled={!pdfFile || !query.trim()}
                onClick={() => runSearchAndBlackout(query, useRegex, caseSensitive)}
                className="w-full rounded-none border-[1.5px] border-[var(--bun-border)] bg-[#059669] py-2 text-xs font-extrabold text-[#171717] disabled:opacity-40"
              >
                Blackout All Matches
              </button>

              <div className="pt-1">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#71717A] mb-1.5 flex items-center gap-1">
                  <ShieldAlert className="w-3 h-3" />
                  1-Click PII Presets
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {PII_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={!pdfFile}
                      onClick={() => {
                        setUseRegex(true);
                        setQuery(preset.pattern);
                        runSearchAndBlackout(preset.pattern, true, false);
                      }}
                      className="rounded-none border border-[var(--bun-border)] bg-white px-2 py-1 text-[11px] font-bold text-[#171717] hover:bg-[#059669] hover:text-white transition-colors disabled:opacity-40"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {searchBoxCount > 0 && (
                <button
                  type="button"
                  onClick={() => setBoxes((prev) => prev.filter((b) => b.source !== 'search'))}
                  className="w-full inline-flex items-center justify-center gap-1 rounded-none border border-[#E4E4E2] bg-white py-1.5 text-[11px] font-bold text-red-600"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear Search Matches ({searchBoxCount})
                </button>
              )}
            </div>
          </ControlSection>

          <ControlSection title="Page & Manual Boxes">
            <div className="flex items-center justify-between text-xs font-bold text-[#111111]">
              <button
                type="button"
                disabled={activePage === 0}
                onClick={() => setActivePage((p) => Math.max(0, p - 1))}
                className="rounded border border-[#E4E4E2] px-2.5 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <span>
                Page {pages.length ? activePage + 1 : 0} / {pages.length}
              </span>
              <button
                type="button"
                disabled={activePage >= pages.length - 1}
                onClick={() => setActivePage((p) => Math.min(pages.length - 1, p + 1))}
                className="rounded border border-[#E4E4E2] px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={pageBoxes.length === 0}
                onClick={() => {
                  const last = pageBoxes[pageBoxes.length - 1];
                  if (last) setBoxes((prev) => prev.filter((b) => b.id !== last.id));
                }}
                className="flex-1 rounded-none border border-[#E4E4E2] bg-white py-1.5 text-xs font-bold disabled:opacity-40"
              >
                Undo Box
              </button>
              <button
                type="button"
                disabled={pageBoxes.length === 0}
                onClick={() => setBoxes((prev) => prev.filter((b) => b.pageIdx !== activePage))}
                className="flex-1 rounded-none border border-[#E4E4E2] bg-white py-1.5 text-xs font-bold text-red-600 disabled:opacity-40"
              >
                Clear Page
              </button>
            </div>
            <p className="mt-2 text-[11px] text-[#71717A]">
              Tip: Click any blackout box on the page to remove it, or drag to draw a new one.
            </p>
          </ControlSection>
        </div>
      }
    >
      {!pdfFile ? (
        <ToolDropzoneCard
          accept=".pdf,application/pdf"
          title="Drop your PDF for Search & Blackout Redaction"
          subtitle="Auto-redact names, emails, SSNs, or regex across all pages — exported pages are permanently flattened."
          onFileSelect={(file) => void loadPdf(file)}
        />
      ) : (
        currentPg && (
          <div className="flex justify-center">
            <div
              ref={stageRef}
              onPointerDown={(e) => {
                const pt = toPct(e.clientX, e.clientY);
                setDraft({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
              }}
              onPointerMove={(e) => {
                if (!draft) return;
                const pt = toPct(e.clientX, e.clientY);
                setDraft({ ...draft, x1: pt.x, y1: pt.y });
              }}
              onPointerUp={() => {
                if (!draft) return;
                const x = Math.min(draft.x0, draft.x1);
                const y = Math.min(draft.y0, draft.y1);
                const w = Math.abs(draft.x1 - draft.x0);
                const h = Math.abs(draft.y1 - draft.y0);
                if (w > 1.5 && h > 1) {
                  setBoxes((prev) => [
                    ...prev,
                    { id: `bx-${Date.now()}`, pageIdx: activePage, x, y, w, h, source: 'manual' },
                  ]);
                }
                setDraft(null);
              }}
              className="relative max-w-2xl cursor-crosshair select-none overflow-hidden rounded-none border-2 border-[var(--bun-border)] bg-white "
            >
              <img
                src={currentPg.dataUrl}
                alt={`Page ${activePage + 1}`}
                draggable={false}
                className="block w-full"
              />
              {pageBoxes.map((b) => (
                <div
                  key={b.id}
                  title={b.label ? `Redacted "${b.label}" (click to remove)` : 'Click to remove blackout'}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setBoxes((prev) => prev.filter((item) => item.id !== b.id));
                  }}
                  style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }}
                  className="absolute bg-black hover:ring-2 hover:ring-[#059669] cursor-pointer"
                />
              ))}
              {draft && (
                <div
                  style={{
                    left: `${Math.min(draft.x0, draft.x1)}%`,
                    top: `${Math.min(draft.y0, draft.y1)}%`,
                    width: `${Math.abs(draft.x1 - draft.x0)}%`,
                    height: `${Math.abs(draft.y1 - draft.y0)}%`,
                  }}
                  className="absolute border-2 border-[#059669] bg-black/80"
                />
              )}
            </div>
          </div>
        )
      )}
    </EditorShell>
  );
};
