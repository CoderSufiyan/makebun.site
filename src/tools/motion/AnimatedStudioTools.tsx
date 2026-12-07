import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Pause, Play } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import {
  BackdropPicker,
  ControlSection,
  RangeControl,
} from '@/components/editor/SharedControls';
import {
  BACKDROP_PRESETS,
  paintBackdrop,
  wrapCanvasText,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  downloadSvgString,
  exportCanvasImage,
  formatFileSize,
} from '@/engines/export-engine/imageExport';
import {
  exportAnimatedGif,
  exportAnimatedWebM,
} from '@/engines/animation-engine/videoExport';

export const AnimatedStudioTools: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isGradientStatic = tool.id === 'gradient-text';
  const isCountdown = tool.id === 'countdown-maker';
  const isGlitch = tool.id === 'glitch-text';

  const [text, setText] = useState(
    isGradientStatic
      ? 'Makebun Studio'
      : isGlitch
        ? 'LAUNCH DAY'
        : 'Build cool stuff. For free.'
  );
  const [countdownFrom, setCountdownFrom] = useState(5);
  const [backdropId, setBackdropId] = useState(
    isGlitch ? 'midnight' : isGradientStatic ? 'transparent' : 'lavender-dream'
  );
  const [fontSize, setFontSize] = useState(isCountdown ? 180 : 68);
  const [durationSec, setDurationSec] = useState(isCountdown ? 5 : 3);
  const [isPlaying, setIsPlaying] = useState(true);
  const [exportFmt, setExportFmt] = useState<'gif' | 'webm' | 'png'>(
    isGradientStatic ? 'png' : 'gif'
  );
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const renderFrame = useCallback(
    (ctx: CanvasRenderingContext2D, progress: number, elapsedMs: number) => {
      const w = 960;
      const h = 540;
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];

      paintBackdrop(ctx, w, h, backdrop);
      const isDarkBg = backdropId === 'midnight' || backdropId === 'ocean-deep';

      if (isGradientStatic) {
        const grad = ctx.createLinearGradient(120, 120, w - 120, h - 120);
        grad.addColorStop(0, '#C9A7F5');
        grad.addColorStop(0.5, '#FF6A88');
        grad.addColorStop(1, '#FFC5A8');

        ctx.font = `900 ${fontSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#242424';
        ctx.strokeText(text, w / 2, h / 2, w - 80);
        ctx.fillStyle = grad;
        ctx.fillText(text, w / 2, h / 2, w - 80);
        return;
      }

      if (isCountdown) {
        const currentNum = Math.max(
          0,
          Math.ceil(countdownFrom * (1 - progress))
        );
        const subProgress = (progress * countdownFrom) % 1;
        const scale = 1 + Math.sin(subProgress * Math.PI) * 0.14;

        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.scale(scale, scale);

        // Ring
        ctx.beginPath();
        ctx.arc(0, 0, 150, 0, Math.PI * 2);
        ctx.strokeStyle = isDarkBg ? 'rgba(255,255,255,0.18)' : 'rgba(36,36,36,0.15)';
        ctx.lineWidth = 14;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(
          0,
          0,
          150,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * (1 - subProgress)
        );
        ctx.strokeStyle = isDarkBg ? '#FFE58F' : '#242424';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.fillStyle = isDarkBg ? '#F7F4ED' : '#171717';
        ctx.font = `900 ${fontSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(currentNum), 0, 8);
        ctx.restore();
        return;
      }

      if (isGlitch) {
        const jitterX = Math.sin(elapsedMs * 0.05) * 6;
        const jitterY = Math.cos(elapsedMs * 0.08) * 2;
        ctx.font = `900 ${fontSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Cyan & Pink RGB channels
        ctx.fillStyle = 'rgba(0, 240, 255, 0.78)';
        ctx.fillText(text, w / 2 - jitterX, h / 2 + jitterY, w - 80);
        ctx.fillStyle = 'rgba(255, 45, 130, 0.78)';
        ctx.fillText(text, w / 2 + jitterX, h / 2 - jitterY, w - 80);

        ctx.fillStyle = isDarkBg ? '#FFFFFF' : '#171717';
        ctx.fillText(text, w / 2, h / 2, w - 80);

        // Scanline slice
        const sliceY = ((elapsedMs * 0.35) % h);
        ctx.fillStyle = isDarkBg ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, sliceY, w, 6);
        return;
      }

      // Typewriter Animation
      const charsToShow = Math.floor(text.length * Math.min(1, progress * 1.25));
      const visible = text.slice(0, charsToShow);
      const cursorOn = Math.floor(elapsedMs / 350) % 2 === 0;

      ctx.fillStyle = isDarkBg ? '#F7F4ED' : '#171717';
      ctx.font = `800 ${fontSize}px "Bricolage Grotesque", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      const display = visible + (cursorOn ? '|' : '');
      const lines = wrapCanvasText(ctx, display, w - 140);
      const lineH = fontSize * 1.22;
      const startY = h / 2 - ((lines.length - 1) * lineH) / 2;
      lines.forEach((line, i) => {
        ctx.fillText(line, 70, startY + i * lineH);
      });
    },
    [backdropId, isGradientStatic, isCountdown, isGlitch, text, fontSize, countdownFrom]
  );

  // Live preview loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (isGradientStatic || !isPlaying) {
      renderFrame(ctx, 1, 0);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const durationMs = (isCountdown ? countdownFrom : durationSec) * 1000;

    const loop = (now: number) => {
      const elapsed = (now - start) % durationMs;
      const progress = elapsed / durationMs;
      renderFrame(ctx, progress, elapsed);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [renderFrame, isGradientStatic, isPlaying, isCountdown, countdownFrom, durationSec]);

  const handleExport = async () => {
    setIsExporting(true);
    setStatusMessage('Rendering frames locally...');
    try {
      if (isGradientStatic) {
        const off = document.createElement('canvas');
        off.width = 960;
        off.height = 540;
        const ctx = off.getContext('2d')!;
        renderFrame(ctx, 1, 0);
        const res = await exportCanvasImage(off, tool.slug, 'png');
        setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
        return;
      }

      const durationMs = (isCountdown ? countdownFrom : durationSec) * 1000;
      const opts = {
        width: 960,
        height: 540,
        fps: exportFmt === 'gif' ? 20 : 30,
        durationMs,
        renderFrame,
        onProgress: (pct: number) => setStatusMessage(`Encoding ${exportFmt.toUpperCase()}... ${pct}%`),
      };

      if (exportFmt === 'gif') {
        const res = await exportAnimatedGif(opts, tool.slug);
        setStatusMessage(`Exported ${tool.slug}.gif (${formatFileSize(res.sizeBytes)})`);
      } else {
        const res = await exportAnimatedWebM(opts, tool.slug);
        setStatusMessage(`Exported ${tool.slug}.webm (${formatFileSize(res.sizeBytes)})`);
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSvg = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#C9A7F5"/>
      <stop offset="50%" stop-color="#FF6A88"/>
      <stop offset="100%" stop-color="#FFC5A8"/>
    </linearGradient>
  </defs>
  <text x="480" y="270" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-weight="900" font-size="${fontSize}" fill="url(#g)" stroke="#242424" stroke-width="4">${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>
</svg>`;
    downloadSvgString(svg, tool.slug);
    setStatusMessage(`Exported ${tool.slug}.svg`);
  };

  const controls = (
    <>
      {!isCountdown ? (
        <ControlSection title="Text">
          <textarea
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
          />
        </ControlSection>
      ) : (
        <ControlSection title="Countdown">
          <RangeControl
            label="Start From"
            value={countdownFrom}
            min={3}
            max={15}
            unit="s"
            onChange={setCountdownFrom}
          />
        </ControlSection>
      )}

      <ControlSection title="Backdrop">
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
      </ControlSection>

      <ControlSection title="Typography & Timing">
        <RangeControl
          label="Font Size"
          value={fontSize}
          min={32}
          max={220}
          unit="px"
          onChange={setFontSize}
        />
        {!isGradientStatic && !isCountdown && (
          <RangeControl
            label="Duration"
            value={durationSec}
            min={2}
            max={8}
            unit="s"
            onChange={setDurationSec}
          />
        )}
        {!isGradientStatic && (
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="w-full py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] inline-flex items-center justify-center gap-1.5"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause Preview' : 'Play Preview'}
          </button>
        )}
      </ControlSection>

      <ControlSection title="Export Format">
        {isGradientStatic ? (
          <button
            type="button"
            onClick={handleExportSvg}
            className="w-full py-2 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[#059669] text-white"
          >
            Download Vector SVG
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {(['gif', 'webm'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setExportFmt(fmt)}
                className={`py-1.5 rounded-none text-xs font-bold uppercase border-[1.5px] ${
                  exportFmt === fmt
                    ? 'bg-[#059669] text-white border-[var(--bun-border)]'
                    : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        )}
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel={isGradientStatic ? 'Export PNG' : `Export ${exportFmt.toUpperCase()}`}
      isExporting={isExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      <canvas
        ref={canvasRef}
        className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
      />
    </EditorShell>
  );
};
