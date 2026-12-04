import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import {
  BackdropPicker,
  ControlSection,
  RangeControl,
} from '@/components/editor/SharedControls';
import {
  BACKDROP_PRESETS,
  createSampleScreenshotCanvas,
  drawRoundedRectPath,
  paintBackdrop,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';
import {
  exportAnimatedGif,
  exportAnimatedWebM,
} from '@/engines/animation-engine/videoExport';

export const Mockup3DStudio: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isAnimated = tool.id === 'animated-device-mockup';

  const [source, setSource] = useState<HTMLCanvasElement>(() =>
    createSampleScreenshotCanvas()
  );
  const [backdropId, setBackdropId] = useState('lavender-dream');
  const [tiltDeg, setTiltDeg] = useState(14);
  const [skewDeg, setSkewDeg] = useState(-8);
  const [deviceFinish, setDeviceFinish] = useState<'dark' | 'light'>('dark');
  const [exportFmt, setExportFmt] = useState<'png' | 'gif' | 'webm'>(
    isAnimated ? 'gif' : 'png'
  );
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSource(off);
      setStatusMessage(`Loaded ${file.name}`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load image');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleUpload(initialFile);
    }
  }, [initialFile]);

  const renderFrame = useCallback(
    (ctx: CanvasRenderingContext2D, progress: number) => {
      const w = 960;
      const h = 600;
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];
      paintBackdrop(ctx, w, h, backdrop);

      const angleOffset = isAnimated ? Math.sin(progress * Math.PI * 2) * 10 : 0;
      const floatY = isAnimated ? Math.cos(progress * Math.PI * 2) * 14 : 0;
      const curTilt = ((tiltDeg + angleOffset) * Math.PI) / 180;
      const curSkew = (skewDeg * Math.PI) / 180;

      const phoneW = 240;
      const phoneH = 470;

      ctx.save();
      ctx.translate(w / 2, h / 2 + floatY);
      ctx.transform(
        Math.cos(curTilt),
        Math.sin(curSkew) * 0.35,
        -Math.sin(curTilt) * 0.2,
        1,
        0,
        0
      );

      // 3D Extruded edge thickness
      const depth = 16;
      for (let d = depth; d >= 1; d--) {
        drawRoundedRectPath(
          ctx,
          -phoneW / 2 - d * 0.8,
          -phoneH / 2 + d * 0.4,
          phoneW,
          phoneH,
          36
        );
        ctx.fillStyle = deviceFinish === 'dark' ? '#2E2B38' : '#C5C0B6';
        ctx.fill();
      }

      // Shadow
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.38)';
      ctx.shadowBlur = 36;
      ctx.shadowOffsetY = 24;
      drawRoundedRectPath(ctx, -phoneW / 2, -phoneH / 2, phoneW, phoneH, 36);
      ctx.fillStyle = deviceFinish === 'dark' ? '#17161B' : '#F3F1EC';
      ctx.fill();
      ctx.restore();

      // Screen
      const bezel = 12;
      const sw = phoneW - bezel * 2;
      const sh = phoneH - bezel * 2;
      ctx.save();
      drawRoundedRectPath(ctx, -sw / 2, -sh / 2, sw, sh, 26);
      ctx.clip();
      const s = Math.max(sw / source.width, sh / source.height);
      ctx.drawImage(
        source,
        (-source.width * s) / 2,
        (-source.height * s) / 2,
        source.width * s,
        source.height * s
      );

      // Specular reflection sheen
      const sheen = ctx.createLinearGradient(-sw / 2, -sh / 2, sw / 2, sh / 2);
      sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
      ctx.restore();

      // Dynamic Island
      drawRoundedRectPath(ctx, -36, -sh / 2 + 10, 72, 18, 9);
      ctx.fillStyle = '#111';
      ctx.fill();

      ctx.restore();
    },
    [backdropId, isAnimated, tiltDeg, skewDeg, deviceFinish, source]
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = 960;
    c.height = 600;
    const ctx = c.getContext('2d')!;

    if (!isAnimated) {
      renderFrame(ctx, 0);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      renderFrame(ctx, ((now - start) % 3500) / 3500);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [renderFrame, isAnimated]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      if (exportFmt === 'png') {
        const off = document.createElement('canvas');
        off.width = 960;
        off.height = 600;
        renderFrame(off.getContext('2d')!, 0);
        const res = await exportCanvasImage(off, tool.slug, 'png');
        setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
        return;
      }

      const opts = {
        width: 960,
        height: 600,
        fps: exportFmt === 'gif' ? 20 : 30,
        durationMs: 3500,
        renderFrame: (ctx: CanvasRenderingContext2D, p: number) => renderFrame(ctx, p),
        onProgress: (pct: number) =>
          setStatusMessage(`Encoding ${exportFmt.toUpperCase()}... ${pct}%`),
      };
      if (exportFmt === 'gif') {
        const res = await exportAnimatedGif(opts, tool.slug);
        setStatusMessage(`Exported ${tool.slug}.gif (${formatFileSize(res.sizeBytes)})`);
      } else {
        const res = await exportAnimatedWebM(opts, tool.slug);
        setStatusMessage(`Exported ${tool.slug}.webm (${formatFileSize(res.sizeBytes)})`);
      }
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Backdrop">
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
      </ControlSection>
      <ControlSection title="3D Perspective">
        <RangeControl label="Tilt Angle" value={tiltDeg} min={-30} max={30} unit="°" onChange={setTiltDeg} />
        <RangeControl label="Perspective Skew" value={skewDeg} min={-25} max={25} unit="°" onChange={setSkewDeg} />
        <div className="grid grid-cols-2 gap-2 pt-1">
          {(['dark', 'light'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setDeviceFinish(f)}
              className={`py-1.5 rounded-lg text-xs font-bold capitalize border-[1.5px] ${
                deviceFinish === f
                  ? 'bg-[#E8DAFA] text-[#171717] border-[#242424]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {f === 'dark' ? 'Obsidian' : 'Titanium'}
            </button>
          ))}
        </div>
      </ControlSection>
      <ControlSection title="Export Format">
        <div className="grid grid-cols-3 gap-1.5">
          {(['png', 'gif', 'webm'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setExportFmt(fmt)}
              className={`py-1.5 rounded-lg text-xs font-bold uppercase border-[1.5px] ${
                exportFmt === fmt
                  ? 'bg-[#FFE58F] text-[#171717] border-[#242424]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      exportLabel={`Export ${exportFmt.toUpperCase()}`}
      isExporting={isExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      <canvas
        ref={canvasRef}
        className="max-w-full max-h-[72vh] rounded-xl border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
      />
    </EditorShell>
  );
};
