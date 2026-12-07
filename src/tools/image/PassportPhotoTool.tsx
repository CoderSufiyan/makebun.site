import React, { useEffect, useRef, useState } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { createSampleScreenshotCanvas } from '@/engines/canvas-engine/canvasHelpers';
import {
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';

const PASSPORT_PRESETS = [
  { id: 'us', label: 'US (2×2 in)', w: 600, h: 600 },
  { id: 'india', label: 'India / EU (35×45 mm)', w: 413, h: 531 },
  { id: 'uk', label: 'UK (35×45 mm)', w: 413, h: 531 },
  { id: 'visa', label: 'Visa Square', w: 600, h: 600 },
] as const;

export const PassportPhotoTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [presetId, setPresetId] = useState<string>('us');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [zoom, setZoom] = useState(110);
  const [offsetY, setOffsetY] = useState(0);
  const [sheetMode, setSheetMode] = useState<'single' | 'sheet'>('single');
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Upload a portrait photo, align your face, and export a single photo or 4×6 printable sheet.'
  );

  const preset = PASSPORT_PRESETS.find((p) => p.id === presetId) ?? PASSPORT_PRESETS[0];

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSource(off);
      setStatusMessage(`Loaded ${file.name} (${off.width}×${off.height})`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load photo.');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleUpload(initialFile);
    }
  }, [initialFile]);

  const renderSingle = (): HTMLCanvasElement => {
    const out = document.createElement('canvas');
    out.width = preset.w;
    out.height = preset.h;
    const ctx = out.getContext('2d')!;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, out.width, out.height);
    if (!source) return out;

    const baseScale = Math.max(out.width / source.width, out.height / source.height);
    const scale = baseScale * (zoom / 100);
    const dw = source.width * scale;
    const dh = source.height * scale;
    const dx = (out.width - dw) / 2;
    const dy = (out.height - dh) / 2 + (offsetY / 100) * out.height;
    ctx.drawImage(source, dx, dy, dw, dh);
    return out;
  };

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas || !source) return;
    const single = renderSingle();
    if (sheetMode === 'single') {
      canvas.width = single.width;
      canvas.height = single.height;
      canvas.getContext('2d')?.drawImage(single, 0, 0);
    } else {
      // 4x6 printable sheet (1800 x 1200 @ 300dpi) with 6 photos
      canvas.width = 1800;
      canvas.height = 1200;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 1800, 1200);
      const cols = 3;
      const rows = 2;
      const cellW = 540;
      const cellH = Math.round((single.height / single.width) * cellW);
      const startX = (1800 - cols * cellW - (cols - 1) * 30) / 2;
      const startY = (1200 - rows * cellH - (rows - 1) * 30) / 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = startX + c * (cellW + 30);
          const y = startY + r * (cellH + 30);
          ctx.drawImage(single, x, y, cellW, cellH);
          ctx.strokeStyle = '#D4D4D4';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, cellW, cellH);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, preset, bgColor, zoom, offsetY, sheetMode]);

  const handleExport = async () => {
    if (!previewRef.current) return;
    const res = await exportCanvasImage(
      previewRef.current,
      `makebun-passport-${preset.id}-${sheetMode}`,
      'jpeg',
      0.95
    );
    setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
  };

  const controls = (
    <>
      <ControlSection title="Country / Size Preset">
        <div className="grid grid-cols-2 gap-1.5">
          {PASSPORT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPresetId(p.id)}
              className={`py-1.5 px-2 rounded-none text-[11px] font-bold border-[1.5px] ${
                presetId === p.id
                  ? 'bg-[var(--bun-yellow)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </ControlSection>
      <ControlSection title="Background & Framing">
        <div className="grid grid-cols-3 gap-1.5 mb-2">
          {[
            { label: 'White', val: '#FFFFFF' },
            { label: 'Off-White', val: '#F8FAFC' },
            { label: 'Light Blue', val: '#DBEAFE' },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              onClick={() => setBgColor(b.val)}
              className={`py-1.5 rounded-none text-[11px] font-bold border-[1.5px] ${
                bgColor === b.val
                  ? 'bg-[var(--bun-mint)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
        <RangeControl label="Zoom" value={zoom} min={80} max={220} unit="%" onChange={setZoom} />
        <RangeControl
          label="Vertical Offset"
          value={offsetY}
          min={-30}
          max={30}
          unit="%"
          onChange={setOffsetY}
        />
      </ControlSection>
      <ControlSection title="Export Layout">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setSheetMode('single')}
            className={`py-1.5 rounded-none text-xs font-bold border-[1.5px] ${
              sheetMode === 'single'
                ? 'bg-[var(--bun-lavender)] border-[var(--bun-border)]'
                : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
            }`}
          >
            Single Photo
          </button>
          <button
            type="button"
            onClick={() => setSheetMode('sheet')}
            className={`py-1.5 rounded-none text-xs font-bold border-[1.5px] ${
              sheetMode === 'sheet'
                ? 'bg-[var(--bun-lavender)] border-[var(--bun-border)]'
                : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
            }`}
          >
            4×6 Sheet (6×)
          </button>
        </div>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      acceptFiles="image/*"
      exportLabel={sheetMode === 'sheet' ? 'Download 4×6 Sheet' : 'Download Passport JPG'}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      {!source ? (
        <ToolDropzoneCard
          title="Drop a portrait photo"
          subtitle="Crop to US, India, UK/EU passport or visa dimensions and export a single photo or 4×6 sheet."
          accept="image/*"
          onFileSelect={(f) => void handleUpload(f)}
          onUseSample={() => setSource(createSampleScreenshotCanvas())}
        />
      ) : (
        <canvas
          ref={previewRef}
          className="max-w-full max-h-[68vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-white"
        />
      )}
    </EditorShell>
  );
};
