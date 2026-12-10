import React, { useEffect, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type PositionKey =
  | 'bottom-center'
  | 'bottom-right'
  | 'bottom-left'
  | 'top-center'
  | 'top-right'
  | 'top-left';

type FormatStyle = 'number' | 'slash' | 'page-of' | 'bates';

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return [0.06, 0.09, 0.16];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export const PdfPageNumbersTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [activePage, setActivePage] = useState(0);
  const [position, setPosition] = useState<PositionKey>('bottom-center');
  const [formatStyle, setFormatStyle] = useState<FormatStyle>('page-of');
  const [batesPrefix, setBatesPrefix] = useState('DOC-');
  const [startNumber, setStartNumber] = useState(1);
  const [fontSize, setFontSize] = useState(11);
  const [margin, setMargin] = useState(28);
  const [color, setColor] = useState('#0F172A');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a PDF to add vector page numbers or Bates stamps locally.'
  );

  const handleReset = () => {
    setPdfFile(null);
    setPreviews([]);
    setActivePage(0);
    setStatusMessage('Drop a PDF to add vector page numbers or Bates stamps locally.');
  };

  const loadPdf = async (file: File) => {
    setPdfFile(file);
    setActivePage(0);
    setStatusMessage(`Loading ${file.name}...`);
    try {
      const buf = await file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      const imgs: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 1.4 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        }
        imgs.push(canvas.toDataURL('image/png'));
      }
      setPreviews(imgs);
      setStatusMessage(`Loaded ${imgs.length} page(s). Configure numbering & export vector PDF.`);
    } catch {
      setStatusMessage('Failed to load PDF.');
    }
  };

  useEffect(() => {
    if (initialFile) void loadPdf(initialFile);
  }, [initialFile]);

  const formatLabel = (idx: number, total: number) => {
    const num = startNumber + idx;
    if (formatStyle === 'number') return `${num}`;
    if (formatStyle === 'slash') return `${num} / ${startNumber + total - 1}`;
    if (formatStyle === 'bates') return `${batesPrefix}${String(num).padStart(4, '0')}`;
    return `Page ${num} of ${startNumber + total - 1}`;
  };

  const handleExport = async () => {
    if (!pdfFile) return;
    setIsExporting(true);
    try {
      const buf = await pdfFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
      const font = await pdfDoc.embedFont(
        formatStyle === 'bates' ? StandardFonts.CourierBold : StandardFonts.HelveticaBold
      );
      const [r, g, b] = hexToRgb01(color);
      const pages = pdfDoc.getPages();

      pages.forEach((page, idx) => {
        const { width, height } = page.getSize();
        const label = formatLabel(idx, pages.length);
        const textWidth = font.widthOfTextAtSize(label, fontSize);

        let x = (width - textWidth) / 2;
        if (position.endsWith('left')) x = margin;
        if (position.endsWith('right')) x = Math.max(margin, width - textWidth - margin);

        const y = position.startsWith('top') ? height - margin - fontSize : margin;

        page.drawText(label, {
          x,
          y,
          size: fontSize,
          font,
          color: rgb(r, g, b),
        });
      });

      const bytes = await pdfDoc.save();
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
        pdfFile.name.replace(/\.pdf$/i, '') + '-numbered.pdf'
      );
      setStatusMessage(`Stamped ${pages.length} page(s) and exported vector PDF.`);
    } catch {
      setStatusMessage('Failed to export numbered PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const previewText = previews.length > 0 ? formatLabel(activePage, previews.length) : '';

  const previewPositionClass = {
    'bottom-center': 'bottom-4 left-1/2 -translate-x-1/2',
    'bottom-left': 'bottom-4 left-5',
    'bottom-right': 'bottom-4 right-5',
    'top-center': 'top-4 left-1/2 -translate-x-1/2',
    'top-left': 'top-4 left-5',
    'top-right': 'top-4 right-5',
  }[position];

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles=".pdf,application/pdf"
      uploadLabel="Upload PDF"
      onUploadFile={(f) => void loadPdf(f)}
      exportLabel="Download Numbered PDF"
      isExporting={isExporting}
      onExport={pdfFile ? handleExport : undefined}
      onReset={pdfFile ? handleReset : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Format">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'number', label: '1, 2, 3' },
                  { id: 'slash', label: '1 / 12' },
                  { id: 'page-of', label: 'Page 1 of 12' },
                  { id: 'bates', label: 'Bates (0001)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormatStyle(opt.id)}
                  className={`py-1.5 px-2 text-xs font-bold border-[1.5px] cursor-pointer ${
                    formatStyle === opt.id
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {formatStyle === 'bates' && (
              <input
                type="text"
                value={batesPrefix}
                onChange={(e) => setBatesPrefix(e.target.value)}
                placeholder="Prefix (e.g. DOC-)"
                className="mt-2 w-full border border-[var(--bun-border)] bg-[var(--bun-bg)] px-2.5 py-1.5 font-mono text-xs font-bold"
              />
            )}
          </ControlSection>

          <ControlSection title="Position">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'top-left', label: 'Top L' },
                  { id: 'top-center', label: 'Top C' },
                  { id: 'top-right', label: 'Top R' },
                  { id: 'bottom-left', label: 'Bot L' },
                  { id: 'bottom-center', label: 'Bot C' },
                  { id: 'bottom-right', label: 'Bot R' },
                ] as const
              ).map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => setPosition(pos.id)}
                  className={`py-1.5 text-[11px] font-bold border-[1.5px] cursor-pointer ${
                    position === pos.id
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>
          </ControlSection>

          <ControlSection title="Typography & Start">
            <RangeControl
              label="Start Number"
              value={startNumber}
              min={1}
              max={500}
              onChange={setStartNumber}
            />
            <RangeControl
              label="Font Size"
              value={fontSize}
              min={8}
              max={24}
              unit="pt"
              onChange={setFontSize}
            />
            <RangeControl
              label="Edge Margin"
              value={margin}
              min={12}
              max={72}
              unit="pt"
              onChange={setMargin}
            />
            <div className="flex items-center gap-2 pt-1">
              <span className="text-xs font-semibold">Color:</span>
              {['#0F172A', '#059669', '#475569'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-6 h-6 border-2 cursor-pointer ${
                    color === c ? 'border-[#059669] ring-2 ring-[#059669]/40' : 'border-[var(--bun-border)]'
                  }`}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </ControlSection>

          {previews.length > 1 && (
            <ControlSection title="Preview Page">
              <div className="flex items-center justify-between text-xs font-bold">
                <button
                  type="button"
                  disabled={activePage === 0}
                  onClick={() => setActivePage((p) => Math.max(0, p - 1))}
                  className="border border-[var(--bun-border)] px-2.5 py-1 disabled:opacity-40"
                >
                  Prev
                </button>
                <span>
                  Page {activePage + 1} / {previews.length}
                </span>
                <button
                  type="button"
                  disabled={activePage >= previews.length - 1}
                  onClick={() => setActivePage((p) => Math.min(previews.length - 1, p + 1))}
                  className="border border-[var(--bun-border)] px-2.5 py-1 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </ControlSection>
          )}
        </div>
      }
    >
      {!pdfFile ? (
        <ToolDropzoneCard
          accept=".pdf,application/pdf"
          title="Drop your PDF to add page numbers or Bates stamps"
          subtitle="Adds crisp vector numbering without rasterizing your document — 100% browser-local."
          onFileSelect={(f) => void loadPdf(f)}
        />
      ) : (
        previews[activePage] && (
          <div className="relative max-w-2xl border-[1.5px] border-[var(--bun-border)] bg-white">
            <img
              src={previews[activePage]}
              alt={`Page ${activePage + 1}`}
              className="block w-full"
            />
            <span
              style={{ color, fontSize: `${Math.max(11, fontSize)}px` }}
              className={`absolute font-bold pointer-events-none px-2 py-0.5 bg-white/80 ${previewPositionClass}`}
            >
              {previewText}
            </span>
          </div>
        )
      )}
    </EditorShell>
  );
};
