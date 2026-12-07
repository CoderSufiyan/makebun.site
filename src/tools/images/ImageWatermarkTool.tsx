import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';

type Position = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'center' | 'tiled';

export const ImageWatermarkTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [text, setText] = useState('© Makebun Studio');
  const [position, setPosition] = useState<Position>('bottom-right');
  const [opacity, setOpacity] = useState(55);
  const [fontSize, setFontSize] = useState(32);
  const [angle, setAngle] = useState(-25);
  const [color, setColor] = useState('#FFFFFF');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop 1 or more photos to stamp corner or tiled text watermarks locally.'
  );

  const addFiles = (incoming: File[]) => {
    const valid = incoming.filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) return;
    setFiles((prev) => [...prev, ...valid]);
    if (!previewUrl) setPreviewUrl(URL.createObjectURL(valid[0]));
    setStatusMessage(`Loaded ${valid.length} photo(s).`);
  };

  useEffect(() => {
    if (initialFile) addFiles([initialFile]);
  }, [initialFile]);

  const stampImage = async (file: File): Promise<Blob> => {
    const img = await loadImageFromFile(file);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0);

    ctx.save();
    ctx.globalAlpha = opacity / 100;
    ctx.fillStyle = color;
    const scaledSize = Math.max(16, Math.round((fontSize / 800) * canvas.width));
    ctx.font = `800 ${scaledSize}px sans-serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 6;

    const pad = Math.round(scaledSize * 0.9);
    if (position === 'tiled') {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const stepX = Math.max(220, ctx.measureText(text).width + 90);
      const stepY = Math.max(140, scaledSize * 4);
      for (let y = stepY / 2; y < canvas.height; y += stepY) {
        for (let x = stepX / 2; x < canvas.width; x += stepX) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate((angle * Math.PI) / 180);
          ctx.fillText(text, 0, 0);
          ctx.restore();
        }
      }
    } else if (position === 'center') {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.fillText(text, 0, 0);
    } else {
      const isRight = position.includes('right');
      const isBottom = position.includes('bottom');
      ctx.textAlign = isRight ? 'right' : 'left';
      ctx.textBaseline = isBottom ? 'bottom' : 'top';
      ctx.fillText(
        text,
        isRight ? canvas.width - pad : pad,
        isBottom ? canvas.height - pad : pad
      );
    }
    ctx.restore();
    return canvasToBlob(canvas, 'png');
  };

  const handleExport = async () => {
    if (files.length === 0) return;
    setIsExporting(true);
    try {
      if (files.length === 1) {
        const blob = await stampImage(files[0]);
        const base = files[0].name.replace(/\.[^.]+$/, '');
        downloadBlob(blob, `${base}-watermarked.png`);
        setStatusMessage(`Exported ${base}-watermarked.png`);
      } else {
        const zip = new JSZip();
        for (const f of files) {
          const blob = await stampImage(f);
          const base = f.name.replace(/\.[^.]+$/, '');
          zip.file(`${base}-watermarked.png`, blob);
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(zipBlob, 'watermarked-photos.zip');
        setStatusMessage(`Exported ${files.length} watermarked photos as ZIP.`);
      }
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles="image/*"
      onUploadFile={(f) => addFiles([f])}
      exportLabel={files.length > 1 ? `Download All (${files.length}) ZIP` : 'Download Watermarked PNG'}
      isExporting={isExporting}
      onExport={files.length > 0 ? handleExport : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Watermark Text & Color">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full rounded-none border border-[#E4E4E2] px-3 py-2 text-xs font-bold"
            />
            <div className="mt-2 flex gap-2">
              {['#FFFFFF', '#111111', '#FFDE00'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 flex-1 rounded-none border-2 ${
                    color === c ? 'border-[var(--bun-border)] ring-2 ring-[#FF4F00]' : 'border-[#E4E4E2]'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </ControlSection>
          <ControlSection title="Placement & Style">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                ['bottom-right', 'bottom-left', 'top-right', 'top-left', 'center', 'tiled'] as const
              ).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setPosition(pos)}
                  className={`rounded-none border px-2 py-1.5 text-[11px] font-bold capitalize ${
                    position === pos
                      ? 'border-[var(--bun-border)] bg-[#111111] text-white'
                      : 'border-[#E4E4E2] bg-white text-[#111111]'
                  }`}
                >
                  {pos.replace('-', ' ')}
                </button>
              ))}
            </div>
            <div className="mt-3 space-y-2">
              <RangeControl label="Opacity" value={opacity} min={10} max={100} onChange={setOpacity} unit="%" />
              <RangeControl label="Size" value={fontSize} min={16} max={72} onChange={setFontSize} unit="px" />
              {(position === 'center' || position === 'tiled') && (
                <RangeControl label="Angle" value={angle} min={-60} max={60} onChange={setAngle} unit="°" />
              )}
            </div>
          </ControlSection>
        </div>
      }
    >
      {files.length === 0 ? (
        <ToolDropzoneCard
          accept="image/*"
          multiple
          title="Drop photos to stamp watermarks"
          subtitle="Corner-stamp or tile text watermarks across 1 or 20+ photos locally."
          onFileSelect={(f) => addFiles([f])}
          onFilesSelect={(fs) => addFiles(fs)}
        />
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div className="text-xs font-bold text-[#52525B]">
            Previewing 1 of {files.length} photo(s)
          </div>
          <div className="relative max-w-xl overflow-hidden rounded-none border-2 border-[var(--bun-border)] bg-white ">
            {previewUrl && <img src={previewUrl} alt="Preview" className="block max-h-[420px] w-full object-contain" />}
            <div
              className="pointer-events-none absolute inset-0 flex p-5 select-none"
              style={{
                opacity: opacity / 100,
                alignItems:
                  position === 'center' || position === 'tiled'
                    ? 'center'
                    : position.includes('bottom')
                    ? 'flex-end'
                    : 'flex-start',
                justifyContent:
                  position === 'center' || position === 'tiled'
                    ? 'center'
                    : position.includes('right')
                    ? 'flex-end'
                    : 'flex-start',
              }}
            >
              <span
                className="font-extrabold drop-shadow"
                style={{
                  color,
                  fontSize: `${Math.round(fontSize * 0.65)}px`,
                  transform:
                    position === 'center' || position === 'tiled' ? `rotate(${angle}deg)` : undefined,
                }}
              >
                {text}
              </span>
            </div>
          </div>
        </div>
      )}
    </EditorShell>
  );
};
