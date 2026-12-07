import React, { useEffect, useState } from 'react';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const COLOR_PRESETS = [
  { label: 'Slate', hex: '#475569', rgb: [0.28, 0.33, 0.41] as const },
  { label: 'Red', hex: '#DC2626', rgb: [0.86, 0.15, 0.15] as const },
  { label: 'Ink', hex: '#111111', rgb: [0.07, 0.07, 0.07] as const },
  { label: 'Blue', hex: '#2563EB', rgb: [0.15, 0.39, 0.92] as const },
];

export const PdfWatermarkTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [text, setText] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(44);
  const [opacity, setOpacity] = useState(0.28);
  const [angle, setAngle] = useState(-35);
  const [tiled, setTiled] = useState(false);
  const [colorIdx, setColorIdx] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a PDF to stamp diagonal text watermarks across every page locally.'
  );

  const loadPdf = async (file: File) => {
    setPdfFile(file);
    setStatusMessage(`Loaded ${file.name}.`);
    try {
      const buf = await file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      setPageCount(doc.numPages);
      const page = await doc.getPage(1);
      const viewport = page.getViewport({ scale: 1.4 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        setPreviewUrl(canvas.toDataURL('image/png'));
      }
    } catch {
      setStatusMessage('Could not preview PDF. Try another file.');
    }
  };

  useEffect(() => {
    if (initialFile) void loadPdf(initialFile);
  }, [initialFile]);

  const handleExport = async () => {
    if (!pdfFile || !text.trim()) return;
    setIsExporting(true);
    try {
      const bytes = await pdfFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(bytes);
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const c = COLOR_PRESETS[colorIdx].rgb;
      const col = rgb(c[0], c[1], c[2]);

      for (const page of pdfDoc.getPages()) {
        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(text, fontSize);
        if (tiled) {
          for (let y = 80; y < height; y += 180) {
            for (let x = 40; x < width; x += Math.max(200, textWidth + 70)) {
              page.drawText(text, {
                x,
                y,
                size: fontSize * 0.7,
                font,
                color: col,
                opacity,
                rotate: degrees(angle),
              });
            }
          }
        } else {
          page.drawText(text, {
            x: Math.max(24, (width - textWidth * Math.cos((angle * Math.PI) / 180)) / 2),
            y: height / 2,
            size: fontSize,
            font,
            color: col,
            opacity,
            rotate: degrees(angle),
          });
        }
      }

      const out = await pdfDoc.save();
      downloadBlob(
        new Blob([new Uint8Array(out)], { type: 'application/pdf' }),
        pdfFile.name.replace(/\.pdf$/i, '') + '-watermarked.pdf'
      );
      setStatusMessage(`Exported watermarked PDF (${pageCount || pdfDoc.getPageCount()} pages).`);
    } catch {
      setStatusMessage('Failed to stamp watermark. Check PDF file.');
    } finally {
      setIsExporting(false);
    }
  };

  const activeColor = COLOR_PRESETS[colorIdx].hex;

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles=".pdf,application/pdf"
      onUploadFile={(file) => void loadPdf(file)}
      exportLabel="Download Watermarked PDF"
      isExporting={isExporting}
      onExport={pdfFile ? handleExport : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Watermark Text">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="CONFIDENTIAL"
              className="w-full rounded-none border border-[#E4E4E2] bg-white px-3 py-2 text-xs font-bold text-[#111111]"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {['CONFIDENTIAL', 'DRAFT', 'INTERNAL USE', 'COPY'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setText(preset)}
                  className="rounded border border-[#E4E4E2] bg-[#FAFAFA] px-2 py-1 text-[10px] font-bold hover:border-[var(--bun-border)]"
                >
                  {preset}
                </button>
              ))}
            </div>
          </ControlSection>

          <ControlSection title="Style & Placement">
            <RangeControl
              label="Font Size"
              value={fontSize}
              min={18}
              max={96}
              onChange={setFontSize}
              unit="px"
            />
            <RangeControl
              label="Opacity"
              value={Math.round(opacity * 100)}
              min={5}
              max={85}
              onChange={(v) => setOpacity(v / 100)}
              unit="%"
            />
            <RangeControl
              label="Rotation"
              value={angle}
              min={-65}
              max={65}
              onChange={setAngle}
              unit="°"
            />
            <label className="mt-2 flex items-center justify-between text-xs font-semibold text-[#111111]">
              <span>Tile across full page</span>
              <input
                type="checkbox"
                checked={tiled}
                onChange={(e) => setTiled(e.target.checked)}
                className="accent-[#111111]"
              />
            </label>
            <div className="mt-3 flex gap-2">
              {COLOR_PRESETS.map((c, i) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setColorIdx(i)}
                  className={`flex-1 rounded-none border py-1.5 text-[11px] font-bold ${
                    colorIdx === i
                      ? 'border-[var(--bun-border)] bg-[#111111] text-white'
                      : 'border-[#E4E4E2] bg-white text-[#111111]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </ControlSection>
        </div>
      }
    >
      {!pdfFile ? (
        <ToolDropzoneCard
          accept=".pdf,application/pdf"
          title="Drop your PDF to add a watermark"
          subtitle="Runs 100% locally in your browser — nothing leaves your device."
          onFileSelect={(file) => void loadPdf(file)}
        />
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div className="text-xs font-semibold text-[#52525B]">
            Page 1 Preview ({pageCount} total pages)
          </div>
          <div className="relative max-w-lg overflow-hidden rounded-none border-2 border-[var(--bun-border)] bg-white ">
            {previewUrl && <img src={previewUrl} alt="PDF Page 1" className="block w-full" />}
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none"
              style={{ opacity }}
            >
              {tiled ? (
                <div className="grid grid-cols-2 gap-12">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <span
                      key={i}
                      className="font-extrabold tracking-widest whitespace-nowrap"
                      style={{
                        color: activeColor,
                        fontSize: `${Math.round(fontSize * 0.48)}px`,
                        transform: `rotate(${-angle}deg)`,
                      }}
                    >
                      {text}
                    </span>
                  ))}
                </div>
              ) : (
                <span
                  className="font-extrabold tracking-widest whitespace-nowrap"
                  style={{
                    color: activeColor,
                    fontSize: `${Math.round(fontSize * 0.65)}px`,
                    transform: `rotate(${-angle}deg)`,
                  }}
                >
                  {text}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </EditorShell>
  );
};
