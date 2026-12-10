import React, { useEffect, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ChevronLeft, ChevronRight, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PageDiffResult {
  pageNumber: number;
  diffPercent: number;
  diffOverlayUrl: string;
  v1Url: string;
  v2Url: string;
  addedLines: string[];
  removedLines: string[];
}

export const PdfDiffTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [file1, setFile1] = useState<File | null>(null);
  const [file2, setFile2] = useState<File | null>(null);
  const [results, setResults] = useState<PageDiffResult[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [viewMode, setViewMode] = useState<'overlay' | 'side-by-side' | 'text'>('overlay');
  const [isComparing, setIsComparing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Select two PDF versions (v1 & v2) to inspect visual & text differences 100% locally.'
  );

  useEffect(() => {
    if (initialFile && !file1) setFile1(initialFile);
  }, [initialFile, file1]);

  const runCompare = async () => {
    if (!file1 || !file2) return;
    setIsComparing(true);
    setStatusMessage('Rendering pages & computing pixel + text diffs...');
    try {
      const [buf1, buf2] = await Promise.all([file1.arrayBuffer(), file2.arrayBuffer()]);
      const [doc1, doc2] = await Promise.all([
        pdfjsLib.getDocument({ data: new Uint8Array(buf1) }).promise,
        pdfjsLib.getDocument({ data: new Uint8Array(buf2) }).promise,
      ]);

      const maxPages = Math.max(doc1.numPages, doc2.numPages);
      const pageResults: PageDiffResult[] = [];

      for (let p = 1; p <= maxPages; p++) {
        const scale = 1.4;
        const p1 = p <= doc1.numPages ? await doc1.getPage(p) : null;
        const p2 = p <= doc2.numPages ? await doc2.getPage(p) : null;

        const vp = (p1 ?? p2)!.getViewport({ scale });
        const w = Math.round(vp.width);
        const h = Math.round(vp.height);

        const renderToCanvas = async (page: pdfjsLib.PDFPageProxy | null) => {
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d')!;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          if (page) {
            await page.render({ canvasContext: ctx, viewport: page.getViewport({ scale }), canvas: c }).promise;
          }
          return { canvas: c, ctx, data: ctx.getImageData(0, 0, w, h) };
        };

        const [r1, r2] = await Promise.all([renderToCanvas(p1), renderToCanvas(p2)]);
        const diffCanvas = document.createElement('canvas');
        diffCanvas.width = w;
        diffCanvas.height = h;
        const dCtx = diffCanvas.getContext('2d')!;
        const dImg = dCtx.createImageData(w, h);

        let changedPixels = 0;
        const totalPixels = w * h;
        for (let i = 0; i < totalPixels * 4; i += 4) {
          const dr = Math.abs(r1.data.data[i] - r2.data.data[i]);
          const dg = Math.abs(r1.data.data[i + 1] - r2.data.data[i + 1]);
          const db = Math.abs(r1.data.data[i + 2] - r2.data.data[i + 2]);
          if (dr + dg + db > 45) {
            changedPixels++;
            // Highlight diff in bright rose/red
            dImg.data[i] = 225;
            dImg.data[i + 1] = 29;
            dImg.data[i + 2] = 72;
            dImg.data[i + 3] = 230;
          } else {
            // Faded grayscale background
            const lum = Math.round(r2.data.data[i] * 0.3 + 175);
            dImg.data[i] = lum;
            dImg.data[i + 1] = lum;
            dImg.data[i + 2] = lum;
            dImg.data[i + 3] = 255;
          }
        }
        dCtx.putImageData(dImg, 0, 0);

        const extractLines = async (page: pdfjsLib.PDFPageProxy | null) => {
          if (!page) return [];
          const tc = await page.getTextContent();
          return tc.items
            .map((it) => ('str' in it ? it.str.trim() : ''))
            .filter(Boolean);
        };

        const [lines1, lines2] = await Promise.all([extractLines(p1), extractLines(p2)]);
        const set1 = new Set(lines1);
        const set2 = new Set(lines2);
        const removedLines = lines1.filter((l) => !set2.has(l));
        const addedLines = lines2.filter((l) => !set1.has(l));

        pageResults.push({
          pageNumber: p,
          diffPercent: Number(((changedPixels / totalPixels) * 100).toFixed(2)),
          diffOverlayUrl: diffCanvas.toDataURL('image/png'),
          v1Url: r1.canvas.toDataURL('image/png'),
          v2Url: r2.canvas.toDataURL('image/png'),
          addedLines,
          removedLines,
        });
      }

      setResults(pageResults);
      setCurrentPage(1);
      const changedPages = pageResults.filter((r) => r.diffPercent > 0.05).length;
      setStatusMessage(
        `Compared ${maxPages} page(s): ${changedPages} page(s) have visual differences.`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to compare PDFs.');
    } finally {
      setIsComparing(false);
    }
  };

  const active = results[currentPage - 1];

  const handleExportReport = () => {
    if (results.length === 0) return;
    const lines = [
      `Makebun PDF Visual & Text Diff Report`,
      `v1: ${file1?.name}`,
      `v2: ${file2?.name}`,
      ``,
      ...results.flatMap((r) => [
        `--- Page ${r.pageNumber} (${r.diffPercent}% visual change) ---`,
        ...r.removedLines.map((l) => `- ${l}`),
        ...r.addedLines.map((l) => `+ ${l}`),
        ``,
      ]),
    ];
    downloadBlob(
      new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }),
      'pdf-diff-report.txt'
    );
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      onReset={() => {
        setFile1(null);
        setFile2(null);
        setResults([]);
        setStatusMessage('Select two PDF versions (v1 & v2) to inspect visual & text differences.');
      }}
      exportLabel={results.length > 0 ? 'Export Diff Report' : 'Compare PDFs'}
      isExporting={isComparing}
      onExport={
        results.length > 0
          ? handleExportReport
          : file1 && file2
          ? runCompare
          : undefined
      }
      controls={
        <div className="space-y-5">
          <ControlSection title="View Mode">
            <div className="space-y-1.5">
              {(
                [
                  { id: 'overlay', label: 'Visual Diff Overlay' },
                  { id: 'side-by-side', label: 'Side-by-Side (v1 vs v2)' },
                  { id: 'text', label: 'Text Changes (+/-)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`w-full text-left px-3 py-2 border-[1.5px] font-mono text-xs font-bold cursor-pointer ${
                    viewMode === m.id
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </ControlSection>

          {results.length > 0 && (
            <ControlSection title="Page Breakdown">
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {results.map((r) => (
                  <button
                    key={r.pageNumber}
                    type="button"
                    onClick={() => setCurrentPage(r.pageNumber)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 border font-mono text-xs cursor-pointer ${
                      currentPage === r.pageNumber
                        ? 'border-[#059669] bg-[#059669]/10 font-bold'
                        : 'border-[var(--bun-border)]/30 bg-[var(--bun-surface-solid)]'
                    }`}
                  >
                    <span>Page {r.pageNumber}</span>
                    <span className={r.diffPercent > 0.05 ? 'text-rose-600' : 'text-[#059669]'}>
                      {r.diffPercent}%
                    </span>
                  </button>
                ))}
              </div>
            </ControlSection>
          )}
        </div>
      }
    >
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { label: 'Original PDF (v1)', file: file1, onPick: setFile1 },
            { label: 'Revised PDF (v2)', file: file2, onPick: setFile2 },
          ].map((slot) => (
            <label
              key={slot.label}
              className="flex flex-col items-center justify-center p-5 border-[1.5px] border-dashed border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] cursor-pointer text-center gap-2"
            >
              <Upload className="w-5 h-5 text-[#059669]" />
              <span className="font-mono text-xs font-bold uppercase">{slot.label}</span>
              <span className="text-xs text-[var(--bun-text-secondary)] truncate max-w-full">
                {slot.file ? slot.file.name : 'Click to choose PDF'}
              </span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    slot.onPick(f);
                    setResults([]);
                  }
                }}
              />
            </label>
          ))}
        </div>

        {file1 && file2 && results.length === 0 && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={runCompare}
              disabled={isComparing}
              className="px-6 py-3 bg-[#059669] text-white font-mono text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {isComparing ? 'Comparing Pages...' : 'Run Visual & Text Diff'}
            </button>
          </div>
        )}

        {active && (
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--bun-border)]/25 pb-2">
              <div className="font-mono text-xs font-bold">
                Page {active.pageNumber} of {results.length} —{' '}
                <span className={active.diffPercent > 0.05 ? 'text-rose-600' : 'text-[#059669]'}>
                  {active.diffPercent}% pixel difference
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 border border-[var(--bun-border)] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={currentPage >= results.length}
                  onClick={() => setCurrentPage((p) => Math.min(results.length, p + 1))}
                  className="p-1.5 border border-[var(--bun-border)] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {viewMode === 'overlay' && (
              <div className="border-[1.5px] border-[var(--bun-border)] bg-white p-2 flex justify-center">
                <img src={active.diffOverlayUrl} alt="Visual diff overlay" className="max-h-[560px] object-contain" />
              </div>
            )}

            {viewMode === 'side-by-side' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="border-[1.5px] border-[var(--bun-border)] bg-white p-2">
                  <div className="font-mono text-[10px] font-bold uppercase mb-1 text-[var(--bun-text-secondary)]">v1</div>
                  <img src={active.v1Url} alt="v1 page" className="w-full object-contain" />
                </div>
                <div className="border-[1.5px] border-[var(--bun-border)] bg-white p-2">
                  <div className="font-mono text-[10px] font-bold uppercase mb-1 text-[#059669]">v2</div>
                  <img src={active.v2Url} alt="v2 page" className="w-full object-contain" />
                </div>
              </div>
            )}

            {viewMode === 'text' && (
              <div className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] p-4 font-mono text-xs space-y-1.5 max-h-[500px] overflow-y-auto">
                {active.removedLines.length === 0 && active.addedLines.length === 0 && (
                  <p className="text-[var(--bun-text-secondary)]">No text changes detected on this page.</p>
                )}
                {active.removedLines.map((l, idx) => (
                  <div key={`r-${idx}`} className="bg-rose-500/15 text-rose-700 dark:text-rose-300 px-2 py-1">
                    - {l}
                  </div>
                ))}
                {active.addedLines.map((l, idx) => (
                  <div key={`a-${idx}`} className="bg-[#059669]/15 text-[#059669] px-2 py-1">
                    + {l}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </EditorShell>
  );
};
