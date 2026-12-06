import React, { useEffect, useRef, useState } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';

export const ImageUpscalerTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [scale, setScale] = useState<2 | 4>(2);
  const [sharpness, setSharpness] = useState(35);
  const [dims, setDims] = useState<{ srcW: number; srcH: number; outW: number; outH: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop an image to upscale 2× or 4× locally with crisp edge sharpening.'
  );

  const runUpscale = async (f: File, factor: 2 | 4, sharpAmount: number) => {
    const img = await loadImageFromFile(f);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const outW = srcW * factor;
    const outH = srcH * factor;
    setDims({ srcW, srcH, outW, outH });

    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, outW, outH);

    if (sharpAmount > 0 && outW * outH <= 16_000_000) {
      const k = (sharpAmount / 100) * 0.65;
      const srcData = ctx.getImageData(0, 0, outW, outH);
      const outData = ctx.createImageData(outW, outH);
      const s = srcData.data;
      const o = outData.data;
      for (let y = 1; y < outH - 1; y++) {
        for (let x = 1; x < outW - 1; x++) {
          const i = (y * outW + x) * 4;
          for (let c = 0; c < 3; c++) {
            const center = s[i + c] * (1 + 4 * k);
            const neighbors =
              (s[i - 4 + c] + s[i + 4 + c] + s[i - outW * 4 + c] + s[i + outW * 4 + c]) * k;
            o[i + c] = Math.max(0, Math.min(255, center - neighbors));
          }
          o[i + 3] = s[i + 3];
        }
      }
      ctx.putImageData(outData, 0, 0);
    }

    setStatusMessage(`Upscaled ${srcW}×${srcH} → ${outW}×${outH} (${factor}×).`);
  };

  useEffect(() => {
    if (initialFile) setFile(initialFile);
  }, [initialFile]);

  useEffect(() => {
    if (file) void runUpscale(file, scale, sharpness);
  }, [file, scale, sharpness]);

  const handleExport = async () => {
    if (!canvasRef.current || !file) return;
    const blob = await canvasToBlob(canvasRef.current, 'png');
    downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, '')}-${scale}x.png`);
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles="image/*"
      onUploadFile={setFile}
      exportLabel={`Download ${scale}× PNG`}
      onExport={file ? handleExport : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Upscale Factor & Sharpening">
            <div className="grid grid-cols-2 gap-2">
              {([2, 4] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setScale(f)}
                  className={`rounded-lg border py-2 text-xs font-bold ${
                    scale === f
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#E4E4E2] bg-white text-[#111111]'
                  }`}
                >
                  {f}× Upscale
                </button>
              ))}
            </div>
            <div className="mt-3">
              <RangeControl
                label="Edge Sharpening"
                value={sharpness}
                min={0}
                max={100}
                onChange={setSharpness}
                unit="%"
              />
            </div>
            {dims && (
              <div className="mt-3 rounded-lg border border-[#E4E4E2] bg-[#FAFAFA] p-2.5 font-mono text-[11px] text-[#111111]">
                {dims.srcW}×{dims.srcH} → <strong>{dims.outW}×{dims.outH}</strong>
              </div>
            )}
          </ControlSection>
        </div>
      }
    >
      {!file ? (
        <ToolDropzoneCard
          accept="image/*"
          title="Drop an image to upscale 2× or 4×"
          subtitle="High-quality bicubic resize + edge sharpening 100% locally in your browser."
          onFileSelect={setFile}
        />
      ) : (
        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            className="max-h-[480px] max-w-full rounded-2xl border-2 border-[#111111] bg-white shadow-[4px_4px_0px_0px_#111111]"
          />
        </div>
      )}
    </EditorShell>
  );
};
