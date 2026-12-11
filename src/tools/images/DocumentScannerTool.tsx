import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { FileText, RotateCw, Trash2 } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { copyCanvasToClipboard, downloadBlob } from '@/engines/export-engine/imageExport';

type ScanPreset = 'bw-crisp' | 'magic-color' | 'grayscale' | 'original';

interface ScanPage {
  id: string;
  name: string;
  url: string;
  rotation: number;
}

export const DocumentScannerTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [preset, setPreset] = useState<ScanPreset>('magic-color');
  const [shadowRemoval, setShadowRemoval] = useState(75);
  const [contrast, setContrast] = useState(30);
  const [copiedImage, setCopiedImage] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a dim or shadowed photo of a document, receipt, or whiteboard to enhance & export as clean PNG or PDF.'
  );

  const addFiles = (incoming: File[]) => {
    const next = incoming.map((f, i) => ({
      id: `${Date.now()}-${i}`,
      name: f.name,
      url: URL.createObjectURL(f),
      rotation: 0,
    }));
    setPages((prev) => {
      const merged = [...prev, ...next];
      if (prev.length === 0) setActiveIdx(0);
      return merged;
    });
    setStatusMessage(`Loaded ${incoming.length} page(s). Adjust shadow removal & scan mode.`);
  };

  useEffect(() => {
    if (initialFile) addFiles([initialFile]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const activePage = pages[activeIdx] ?? null;

  const renderEnhancedToCanvas = async (
    page: ScanPage,
    targetCanvas?: HTMLCanvasElement | null
  ): Promise<HTMLCanvasElement | null> => {
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej();
      img.src = page.url;
    });

    const rot = ((page.rotation % 360) + 360) % 360;
    const swap = rot === 90 || rot === 270;
    const w = swap ? img.naturalHeight : img.naturalWidth;
    const h = swap ? img.naturalWidth : img.naturalHeight;

    const canvas = targetCanvas ?? document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();

    if (preset === 'original') return canvas;

    // Illumination / shadow map estimation via downscaled blur
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    let bgData: Uint8ClampedArray | null = null;
    if (shadowRemoval > 0) {
      const smallW = Math.max(16, Math.round(w / 24));
      const smallH = Math.max(16, Math.round(h / 24));
      const bgCanvas = document.createElement('canvas');
      bgCanvas.width = smallW;
      bgCanvas.height = smallH;
      const bCtx = bgCanvas.getContext('2d')!;
      bCtx.filter = 'blur(4px)';
      bCtx.drawImage(canvas, 0, 0, smallW, smallH);

      const upCanvas = document.createElement('canvas');
      upCanvas.width = w;
      upCanvas.height = h;
      const uCtx = upCanvas.getContext('2d')!;
      uCtx.drawImage(bgCanvas, 0, 0, w, h);
      bgData = uCtx.getImageData(0, 0, w, h).data;
    }

    const strength = shadowRemoval / 100;
    const contrastFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (bgData && strength > 0) {
        const bgR = Math.max(30, bgData[i]);
        const bgG = Math.max(30, bgData[i + 1]);
        const bgB = Math.max(30, bgData[i + 2]);
        const normR = Math.min(255, (r / bgR) * 245);
        const normG = Math.min(255, (g / bgG) * 245);
        const normB = Math.min(255, (b / bgB) * 245);
        r = r * (1 - strength) + normR * strength;
        g = g * (1 - strength) + normG * strength;
        b = b * (1 - strength) + normB * strength;
      }

      if (preset === 'grayscale' || preset === 'bw-crisp') {
        let lum = 0.299 * r + 0.587 * g + 0.114 * b;
        lum = contrastFactor * (lum - 128) + 128;
        if (preset === 'bw-crisp') {
          lum = lum > 175 ? 255 : lum < 110 ? 15 : lum;
        }
        const v = Math.max(0, Math.min(255, lum));
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
      } else {
        // Magic Color: crisp white background + boosted ink
        r = contrastFactor * (r - 128) + 128;
        g = contrastFactor * (g - 128) + 128;
        b = contrastFactor * (b - 128) + 128;
        data[i] = Math.max(0, Math.min(255, r));
        data[i + 1] = Math.max(0, Math.min(255, g));
        data[i + 2] = Math.max(0, Math.min(255, b));
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas;
  };

  useEffect(() => {
    if (!activePage || !previewCanvasRef.current) return;
    void renderEnhancedToCanvas(activePage, previewCanvasRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage, preset, shadowRemoval, contrast]);

  const handleExportPdf = async () => {
    if (pages.length === 0) return;
    setIsExportingPdf(true);
    try {
      const pdfDoc = await PDFDocument.create();
      for (let i = 0; i < pages.length; i++) {
        setStatusMessage(`Enhancing & packing page ${i + 1} of ${pages.length} into PDF...`);
        const canvas = await renderEnhancedToCanvas(pages[i]);
        if (!canvas) continue;
        const jpgBlob = await new Promise<Blob | null>((res) =>
          canvas.toBlob(res, 'image/jpeg', 0.92)
        );
        if (!jpgBlob) continue;
        const img = await pdfDoc.embedJpg(new Uint8Array(await jpgBlob.arrayBuffer()));
        const page = pdfDoc.addPage([canvas.width, canvas.height]);
        page.drawImage(img, { x: 0, y: 0, width: canvas.width, height: canvas.height });
      }
      const bytes = await pdfDoc.save();
      downloadBlob(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), 'scanned-document.pdf');
      setStatusMessage(`Exported ${pages.length}-page scanned PDF locally!`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => addFiles([f])}
      acceptFiles="image/*"
      uploadLabel="Add Scan Page"
      exportLabel="Download Clean PNG"
      onExport={
        activePage
          ? () => {
              if (!previewCanvasRef.current) return;
              previewCanvasRef.current.toBlob((b) => {
                if (b) downloadBlob(b, activePage.name.replace(/\.[^.]+$/, '') + '-scanned.png');
              }, 'image/png');
            }
          : undefined
      }
      onCopyImage={
        activePage
          ? async () => {
              if (!previewCanvasRef.current) return;
              await copyCanvasToClipboard(previewCanvasRef.current);
              setCopiedImage(true);
              setTimeout(() => setCopiedImage(false), 1600);
            }
          : undefined
      }
      copiedImage={copiedImage}
      onReset={
        pages.length > 0
          ? () => {
              pages.forEach((p) => URL.revokeObjectURL(p.url));
              setPages([]);
              setActiveIdx(0);
              setStatusMessage('Drop a photo of a document or receipt to enhance locally.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Scan Filter">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'magic-color', label: 'Magic Color' },
                  { id: 'bw-crisp', label: 'B&W Document' },
                  { id: 'grayscale', label: 'Grayscale' },
                  { id: 'original', label: 'Original' },
                ] as { id: ScanPreset; label: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPreset(p.id)}
                  className={`py-2 px-2 border text-xs font-semibold cursor-pointer ${
                    preset === p.id
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </ControlSection>

          <ControlSection title="Enhancement">
            <RangeControl
              label="Shadow Removal"
              value={shadowRemoval}
              min={0}
              max={100}
              unit="%"
              onChange={setShadowRemoval}
            />
            <RangeControl
              label="Ink Contrast"
              value={contrast}
              min={-20}
              max={90}
              onChange={setContrast}
            />
            {activePage && (
              <button
                type="button"
                onClick={() =>
                  setPages((prev) =>
                    prev.map((p, idx) =>
                      idx === activeIdx ? { ...p, rotation: (p.rotation + 90) % 360 } : p
                    )
                  )
                }
                className="w-full py-2 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" /> Rotate 90°
              </button>
            )}
          </ControlSection>

          {pages.length > 0 && (
            <ControlSection title="Multi-Page PDF">
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={() => void handleExportPdf()}
                className="w-full py-2.5 bg-[#059669] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5" />
                {isExportingPdf ? 'Building PDF...' : `Export ${pages.length}-Page PDF`}
              </button>
            </ControlSection>
          )}
        </div>
      }
    >
      {!activePage ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop Document, Receipt, or Whiteboard Photos"
            subtitle="Removes camera shadows, boosts crisp text contrast, and exports clean PNGs or multi-page PDFs locally."
            accept="image/*"
            multiple
            onFileSelect={(f) => addFiles([f])}
            onFilesSelect={addFiles}
          />
        </div>
      ) : (
        <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-4">
          <div className="border border-[var(--bun-border)] rounded-xl bg-white p-3 flex justify-center">
            <canvas ref={previewCanvasRef} className="max-h-[520px] max-w-full object-contain" />
          </div>

          {pages.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {pages.map((p, idx) => (
                <div
                  key={p.id}
                  onClick={() => setActiveIdx(idx)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    idx === activeIdx
                      ? 'border-[#059669] bg-[#059669]/10 text-[#059669]'
                      : 'border-[var(--bun-border)] bg-[var(--bun-surface-solid)]'
                  }`}
                >
                  <span>Page {idx + 1}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      URL.revokeObjectURL(p.url);
                      setPages((prev) => prev.filter((_, i) => i !== idx));
                      setActiveIdx(0);
                    }}
                    className="text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </EditorShell>
  );
};
