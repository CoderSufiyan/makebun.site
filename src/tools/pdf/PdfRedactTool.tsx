import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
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
}

interface RenderedPage {
  dataUrl: string;
  width: number;
  height: number;
}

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
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a PDF, drag black boxes over sensitive text, and export a permanently flattened PDF.'
  );
  const stageRef = useRef<HTMLDivElement | null>(null);

  const loadPdf = async (file: File) => {
    setPdfFile(file);
    setBoxes([]);
    setActivePage(0);
    setStatusMessage(`Rendering ${file.name}...`);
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
        out.push({ dataUrl: canvas.toDataURL('image/png'), width: vp.width, height: vp.height });
      }
      setPages(out);
      setStatusMessage(`Loaded ${out.length} page(s). Drag on the page to blackout text.`);
    } catch {
      setStatusMessage('Failed to load PDF.');
    }
  };

  useEffect(() => {
    if (initialFile) void loadPdf(initialFile);
  }, [initialFile]);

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
      setStatusMessage('Exported flattened redacted PDF (text underneath is permanently removed).');
    } catch {
      setStatusMessage('Failed to export redacted PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const currentPg = pages[activePage];
  const pageBoxes = boxes.filter((b) => b.pageIdx === activePage);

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
      controls={
        <div className="space-y-4">
          <ControlSection title="Page & Redactions">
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
                className="flex-1 rounded-lg border border-[#E4E4E2] bg-white py-1.5 text-xs font-bold disabled:opacity-40"
              >
                Undo Box
              </button>
              <button
                type="button"
                disabled={pageBoxes.length === 0}
                onClick={() => setBoxes((prev) => prev.filter((b) => b.pageIdx !== activePage))}
                className="flex-1 rounded-lg border border-[#E4E4E2] bg-white py-1.5 text-xs font-bold text-red-600 disabled:opacity-40"
              >
                Clear Page
              </button>
            </div>
          </ControlSection>
        </div>
      }
    >
      {!pdfFile ? (
        <ToolDropzoneCard
          accept=".pdf,application/pdf"
          title="Drop your PDF to redact sensitive info"
          subtitle="Draw permanent blackout boxes — exported pages are flattened so underlying text cannot be copied."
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
                    { id: `bx-${Date.now()}`, pageIdx: activePage, x, y, w, h },
                  ]);
                }
                setDraft(null);
              }}
              className="relative max-w-2xl cursor-crosshair select-none overflow-hidden rounded-xl border-2 border-[#111111] bg-white shadow-[4px_4px_0px_0px_#111111]"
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
                  style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }}
                  className="absolute bg-black"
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
                  className="absolute border-2 border-[#FFDE00] bg-black/80"
                />
              )}
            </div>
          </div>
        )
      )}
    </EditorShell>
  );
};
