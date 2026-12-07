import React, { useEffect, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { canvasToBlob, downloadBlob } from '@/engines/export-engine/imageExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface RenderedPage {
  pageNum: number;
  dataUrl: string;
  width: number;
  height: number;
}

export const PdfToImagesTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [format, setFormat] = useState<'png' | 'jpeg'>('png');
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [isRendering, setIsRendering] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop any PDF to convert every page into crisp PNG or JPG images locally.'
  );

  const renderPdf = async (file: File, targetScale: number, fmt: 'png' | 'jpeg') => {
    setIsRendering(true);
    setStatusMessage(`Rendering ${file.name}...`);
    try {
      const buf = await file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      const rendered: RenderedPage[] = [];

      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const viewport = page.getViewport({ scale: targetScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d')!;
        if (fmt === 'jpeg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        rendered.push({
          pageNum: i,
          dataUrl: canvas.toDataURL(fmt === 'jpeg' ? 'image/jpeg' : 'image/png', 0.92),
          width: canvas.width,
          height: canvas.height,
        });
      }

      setPages(rendered);
      setStatusMessage(`Rendered ${rendered.length} page(s) from ${file.name} at ${targetScale}×.`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to render PDF pages.');
    } finally {
      setIsRendering(false);
    }
  };

  const handleFile = (file: File) => {
    setPdfFile(file);
    void renderPdf(file, scale, format);
  };

  useEffect(() => {
    if (initialFile && (initialFile.type === 'application/pdf' || initialFile.name.toLowerCase().endsWith('.pdf'))) {
      handleFile(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  useEffect(() => {
    if (pdfFile) {
      void renderPdf(pdfFile, scale, format);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scale, format]);

  const dataUrlToBlob = async (url: string): Promise<Blob> => {
    const res = await fetch(url);
    return res.blob();
  };

  const handleDownloadSingle = async (p: RenderedPage) => {
    const base = pdfFile?.name.replace(/\.pdf$/i, '') || 'page';
    const ext = format === 'jpeg' ? 'jpg' : 'png';
    const blob = await dataUrlToBlob(p.dataUrl);
    downloadBlob(blob, `${base}-page-${p.pageNum}.${ext}`);
  };

  const handleExportAllZip = async () => {
    if (pages.length === 0) return;
    setIsRendering(true);
    try {
      const zip = new JSZip();
      const base = pdfFile?.name.replace(/\.pdf$/i, '') || 'pdf';
      const ext = format === 'jpeg' ? 'jpg' : 'png';
      for (const p of pages) {
        const blob = await dataUrlToBlob(p.dataUrl);
        zip.file(`${base}-page-${p.pageNum}.${ext}`, blob);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, `${base}-${pages.length}-pages.zip`);
      setStatusMessage(`Exported ${pages.length} ${ext.toUpperCase()} pages as .zip`);
    } finally {
      setIsRendering(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Output Format">
        <div className="grid grid-cols-2 gap-1.5">
          {(['png', 'jpeg'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setFormat(fmt)}
              className={`py-1.5 rounded-none text-xs font-bold uppercase border-[1.5px] ${
                format === fmt
                  ? 'bg-[var(--bun-yellow)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {fmt === 'jpeg' ? 'JPG' : 'PNG'}
            </button>
          ))}
        </div>
      </ControlSection>
      <ControlSection title="Resolution Scale">
        <div className="grid grid-cols-3 gap-1.5">
          {([1, 2, 3] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScale(s)}
              className={`py-1.5 rounded-none text-xs font-bold border-[1.5px] ${
                scale === s
                  ? 'bg-[var(--bun-mint)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
      </ControlSection>
    </>
  );

  // Keep canvasToBlob referenced cleanly if needed
  void canvasToBlob;

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={handleFile}
      acceptFiles="application/pdf,.pdf"
      exportLabel={
        pages.length > 0 ? `Download All ${pages.length} (.zip)` : 'Download All (.zip)'
      }
      isExporting={isRendering}
      onExport={pages.length > 0 ? () => void handleExportAllZip() : undefined}
      statusMessage={statusMessage}
      controls={controls}
    >
      {pages.length === 0 ? (
        <ToolDropzoneCard
          title="Drop a PDF to convert to JPG / PNG"
          subtitle="Every page renders locally at 1×–3× resolution. Click any page to save or export all as .zip."
          accept="application/pdf,.pdf"
          onFileSelect={handleFile}
        />
      ) : (
        <div className="w-full max-w-4xl grid grid-cols-2 sm:grid-cols-3 gap-4">
          {pages.map((p) => (
            <button
              key={p.pageNum}
              type="button"
              onClick={() => void handleDownloadSingle(p)}
              title={`Click to download Page ${p.pageNum}`}
              className="group relative rounded-none overflow-hidden border-[1.5px] border-[var(--bun-border)] bg-white bun-shadow-sm hover:-translate-y-0.5 transition-transform"
            >
              <img src={p.dataUrl} alt={`Page ${p.pageNum}`} className="w-full h-auto block" />
              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--bun-yellow)] text-[#171717] border border-[var(--bun-border)]">
                Save Page {p.pageNum}
              </span>
            </button>
          ))}
        </div>
      )}
    </EditorShell>
  );
};
