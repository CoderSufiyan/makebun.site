import React, { useEffect, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Layers, Lock, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type FlattenMode = 'forms' | 'rasterize';

export const PdfFlattenTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<FlattenMode>('rasterize');
  const [dpi, setDpi] = useState<150 | 200 | 300>(200);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a PDF to permanently flatten form fields, annotations, and selectable text.'
  );

  const loadPdf = async (file: File) => {
    setPdfFile(file);
    setPreviewUrl(null);
    try {
      const buf = await file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      setPageCount(doc.numPages);
      if (doc.numPages > 0) {
        const page = await doc.getPage(1);
        const vp = page.getViewport({ scale: 1.2 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
          setPreviewUrl(canvas.toDataURL('image/png'));
        }
      }
      setStatusMessage(`Loaded ${file.name} (${doc.numPages} page(s)). Choose flatten mode and export.`);
    } catch {
      setStatusMessage(`Could not preview ${file.name}. Make sure it is a valid, unlocked PDF.`);
    }
  };

  useEffect(() => {
    if (initialFile) void loadPdf(initialFile);
  }, [initialFile]);

  const handleExport = async () => {
    if (!pdfFile) return;
    setIsExporting(true);
    setProgress('Starting...');
    try {
      const buf = await pdfFile.arrayBuffer();
      let outBytes: Uint8Array;

      if (mode === 'forms') {
        setProgress('Flattening forms & annotations...');
        const doc = await PDFDocument.load(buf);
        try {
          doc.getForm().flatten();
        } catch {
          // PDF may have no form fields
        }
        if (stripMetadata) {
          doc.setTitle('');
          doc.setAuthor('');
          doc.setSubject('');
          doc.setKeywords([]);
          doc.setProducer('');
          doc.setCreator('');
        }
        outBytes = await doc.save();
      } else {
        const srcDoc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
        const outDoc = await PDFDocument.create();
        const scale = dpi / 72;

        for (let i = 1; i <= srcDoc.numPages; i++) {
          setProgress(`Rasterizing page ${i} of ${srcDoc.numPages} (${dpi} DPI)...`);
          const page = await srcDoc.getPage(i);
          const vp = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(vp.width);
          canvas.height = Math.round(vp.height);
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

          const jpgBlob = await new Promise<Blob | null>((res) =>
            canvas.toBlob(res, 'image/jpeg', 0.92)
          );
          if (!jpgBlob) continue;
          const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
          const img = await outDoc.embedJpg(jpgBytes);
          const pdfPage = outDoc.addPage([vp.width / scale, vp.height / scale]);
          pdfPage.drawImage(img, {
            x: 0,
            y: 0,
            width: vp.width / scale,
            height: vp.height / scale,
          });
        }
        outBytes = await outDoc.save();
      }

      const outName = pdfFile.name.replace(/\.pdf$/i, '') + '-flattened.pdf';
      downloadBlob(new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }), outName);
      setStatusMessage(`Exported ${outName} locally!`);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Failed to flatten PDF.'
      );
    } finally {
      setIsExporting(false);
      setProgress('');
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={progress || statusMessage}
      onReset={() => {
        setPdfFile(null);
        setPageCount(0);
        setPreviewUrl(null);
        setStatusMessage('Drop a PDF to permanently flatten form fields, annotations, and selectable text.');
      }}
      onUploadFile={loadPdf}
      acceptFiles=".pdf,application/pdf"
      uploadLabel="Upload PDF"
      exportLabel="Export Flattened PDF"
      isExporting={isExporting}
      onExport={pdfFile ? handleExport : undefined}
      controls={
        <div className="space-y-5">
          <ControlSection title="Flatten Mode">
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setMode('rasterize')}
                className={`w-full text-left p-3 border-[1.5px] cursor-pointer transition-colors ${
                  mode === 'rasterize'
                    ? 'bg-[#059669]/10 border-[#059669]'
                    : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                }`}
              >
                <div className="font-mono text-xs font-bold uppercase flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#059669]" />
                  Full Rasterize (Recommended)
                </div>
                <p className="text-[11px] text-[var(--bun-text-secondary)] mt-1">
                  Converts every page into a flat image-only PDF. Zero selectable text, zero hidden layers, zero undoable redactions.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('forms')}
                className={`w-full text-left p-3 border-[1.5px] cursor-pointer transition-colors ${
                  mode === 'forms'
                    ? 'bg-[#059669]/10 border-[#059669]'
                    : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                }`}
              >
                <div className="font-mono text-xs font-bold uppercase flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#059669]" />
                  Forms &amp; Annotations Only
                </div>
                <p className="text-[11px] text-[var(--bun-text-secondary)] mt-1">
                  Bakes fillable form fields into the page while keeping vector text searchable.
                </p>
              </button>
            </div>
          </ControlSection>

          {mode === 'rasterize' && (
            <ControlSection title="Render Quality (DPI)">
              <div className="grid grid-cols-3 gap-1.5">
                {([150, 200, 300] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setDpi(val)}
                    className={`py-2 border-[1.5px] font-mono text-xs font-bold cursor-pointer ${
                      dpi === val
                        ? 'bg-[#059669] text-white border-[#059669]'
                        : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                    }`}
                  >
                    {val} DPI
                  </button>
                ))}
              </div>
            </ControlSection>
          )}

          <ControlSection title="Privacy Options">
            <label className="flex items-center justify-between p-2.5 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-solid)] cursor-pointer text-xs font-medium">
              <span>Strip Author &amp; Creator Metadata</span>
              <input
                type="checkbox"
                checked={stripMetadata}
                onChange={(e) => setStripMetadata(e.target.checked)}
                className="accent-[#059669] w-4 h-4"
              />
            </label>
          </ControlSection>
        </div>
      }
    >
      {!pdfFile ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop PDF to Flatten & Lock"
            subtitle="Permanently bake form fields, signatures, and redactions into un-editable pages."
            accept=".pdf,application/pdf"
            onFileSelect={loadPdf}
          />
        </div>
      ) : (
        <div className="p-6 max-w-3xl mx-auto space-y-4">
          <div className="flex items-center justify-between p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)]">
            <div className="flex items-center gap-2 font-mono text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-[#059669]" />
              <span>{pdfFile.name}</span>
            </div>
            <span className="font-mono text-xs text-[var(--bun-text-secondary)]">
              {pageCount} page(s)
            </span>
          </div>
          {previewUrl && (
            <div className="border-[1.5px] border-[var(--bun-border)] bg-white p-2 flex justify-center">
              <img
                src={previewUrl}
                alt="PDF Page 1 preview"
                className="max-h-[520px] object-contain"
              />
            </div>
          )}
        </div>
      )}
    </EditorShell>
  );
};
