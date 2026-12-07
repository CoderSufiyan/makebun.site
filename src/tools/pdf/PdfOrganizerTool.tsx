import React, { useEffect, useState } from 'react';
import { PDFDocument, degrees } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ArrowDown, ArrowUp, RotateCw, Trash2 } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PageItem {
  id: string;
  originalIndex: number;
  rotation: number;
  thumbUrl: string;
}

export const PdfOrganizerTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a PDF to reorder, rotate, or delete pages visually.'
  );

  const loadPdf = async (file: File) => {
    setPdfFile(file);
    setIsLoading(true);
    setStatusMessage(`Rendering page thumbnails for ${file.name}...`);
    try {
      const buf = await file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      const items: PageItem[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 0.45 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        }
        items.push({
          id: `pg-${i}-${Date.now()}`,
          originalIndex: i - 1,
          rotation: 0,
          thumbUrl: canvas.toDataURL('image/png'),
        });
      }
      setPages(items);
      setStatusMessage(`Loaded ${items.length} pages. Reorder, rotate, or delete.`);
    } catch {
      setStatusMessage('Failed to load PDF pages.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialFile) void loadPdf(initialFile);
  }, [initialFile]);

  const movePage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= pages.length) return;
    setPages((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const rotatePage = (idx: number) => {
    setPages((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
    );
  };

  const deletePage = (idx: number) => {
    if (pages.length <= 1) return;
    setPages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleExport = async () => {
    if (!pdfFile || pages.length === 0) return;
    setIsExporting(true);
    try {
      const srcBytes = await pdfFile.arrayBuffer();
      const srcDoc = await PDFDocument.load(srcBytes);
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(
        srcDoc,
        pages.map((p) => p.originalIndex)
      );
      copied.forEach((page, i) => {
        const extraRot = pages[i].rotation;
        if (extraRot !== 0) {
          const current = page.getRotation().angle;
          page.setRotation(degrees((current + extraRot) % 360));
        }
        outDoc.addPage(page);
      });
      const outBytes = await outDoc.save();
      downloadBlob(
        new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
        pdfFile.name.replace(/\.pdf$/i, '') + '-organized.pdf'
      );
      setStatusMessage(`Exported organized PDF (${pages.length} pages).`);
    } catch {
      setStatusMessage('Failed to export organized PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles=".pdf,application/pdf"
      onUploadFile={(file) => void loadPdf(file)}
      exportLabel={`Download PDF (${pages.length} pages)`}
      isExporting={isExporting}
      onExport={pdfFile && pages.length > 0 ? handleExport : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Quick Actions">
            <button
              type="button"
              onClick={() =>
                setPages((prev) => prev.map((p) => ({ ...p, rotation: (p.rotation + 90) % 360 })))
              }
              className="w-full rounded-none border border-[#E4E4E2] bg-white px-3 py-2 text-xs font-bold text-[#111111] hover:border-[var(--bun-border)]"
            >
              Rotate All Pages +90°
            </button>
            <button
              type="button"
              onClick={() => setPages((prev) => [...prev].reverse())}
              className="mt-2 w-full rounded-none border border-[#E4E4E2] bg-white px-3 py-2 text-xs font-bold text-[#111111] hover:border-[var(--bun-border)]"
            >
              Reverse Page Order
            </button>
          </ControlSection>
        </div>
      }
    >
      {!pdfFile ? (
        <ToolDropzoneCard
          accept=".pdf,application/pdf"
          title="Drop your PDF to organize pages"
          subtitle="Drag-free reorder, rotate 90°, or remove unwanted pages locally."
          onFileSelect={(file) => void loadPdf(file)}
        />
      ) : isLoading ? (
        <div className="py-12 text-center text-xs font-bold text-[#52525B]">
          Rendering thumbnails...
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {pages.map((p, idx) => (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-none border-2 border-[var(--bun-border)] bg-white p-2.5 shadow-[3px_3px_0px_0px_#111111]"
            >
              <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-[#111111]">
                <span>Page {idx + 1}</span>
                <span className="font-mono text-[10px] text-[#666666]">
                  orig #{p.originalIndex + 1}
                </span>
              </div>
              <div className="flex flex-1 items-center justify-center overflow-hidden rounded-none bg-[#FAFAFA] p-2">
                <img
                  src={p.thumbUrl}
                  alt={`Page ${idx + 1}`}
                  className="max-h-40 object-contain transition-transform"
                  style={{ transform: `rotate(${p.rotation}deg)` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => movePage(idx, -1)}
                  disabled={idx === 0}
                  className="rounded border border-[#E4E4E2] p-1 text-[#111111] disabled:opacity-30"
                  title="Move earlier"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => movePage(idx, 1)}
                  disabled={idx === pages.length - 1}
                  className="rounded border border-[#E4E4E2] p-1 text-[#111111] disabled:opacity-30"
                  title="Move later"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => rotatePage(idx)}
                  className="rounded border border-[#E4E4E2] p-1 text-[#111111]"
                  title="Rotate 90°"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deletePage(idx)}
                  disabled={pages.length <= 1}
                  className="rounded border border-[#E4E4E2] p-1 text-red-600 disabled:opacity-30"
                  title="Delete page"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </EditorShell>
  );
};
