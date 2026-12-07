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
  drawRoundedRectPath,
  paintBackdrop,
  wrapCanvasText,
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

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export const MotionExpansionTools: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const is3DText = tool.id === '3d-text';
  const isLogoAnim = tool.id === 'logo-animator';
  const isBgAnim = tool.id === 'animated-backgrounds';
  const isIntro = tool.id === 'intro-maker';
  const isAnnouncement = tool.id === 'animated-announcements';

  const [headline, setHeadline] = useState(
    isIntro
      ? 'MAKEBUN STUDIO'
      : isAnnouncement
        ? 'Introducing Makebun 1.0'
        : is3DText
          ? 'MAKEBUN'
          : 'Create Cool Stuff.'
  );
  const [subtext, setSubtext] = useState(
    isIntro
      ? 'Presentations · Motion · Design'
      : isAnnouncement
        ? '50 creative browser tools — completely free.'
        : '100% browser-local motion'
  );
  const [badge, setBadge] = useState(isAnnouncement ? 'NEW RELEASE' : '✦ STUDIO');
  const [backdropId, setBackdropId] = useState(
    isBgAnim ? 'peach-sunrise' : isIntro ? 'midnight' : 'lavender-dream'
  );
  const [aspect, setAspect] = useState<'16:9' | '1:1' | '9:16'>('16:9');
  const [bgFx, setBgFx] = useState<'sparkles' | 'grid' | 'clean'>('sparkles');
  const [accentColor, setAccentColor] = useState('#FFE58F');
  const [motionPreset, setMotionPreset] = useState<'pop' | 'slide' | 'spin' | 'float'>('pop');
  const [fontSize, setFontSize] = useState(is3DText ? 116 : 68);
  const [extrudeDepth, setExtrudeDepth] = useState(14);
  const [durationSec, setDurationSec] = useState(3);
  const [isPlaying, setIsPlaying] = useState(true);
  const [exportFmt, setExportFmt] = useState<'gif' | 'webm' | 'png'>(
    is3DText ? 'png' : 'gif'
  );
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      setLogoImg(img);
      setStatusMessage(`Loaded logo: ${file.name}`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load image');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleUpload(initialFile);
    }
  }, [initialFile]);

  const getDims = useCallback(() => {
    if (aspect === '1:1') return { w: 720, h: 720 };
    if (aspect === '9:16') return { w: 540, h: 960 };
    return { w: 960, h: 540 };
  }, [aspect]);

  const renderFrame = useCallback(
    (ctx: CanvasRenderingContext2D, progress: number) => {
      const { w, h } = getDims();
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];

      paintBackdrop(ctx, w, h, backdrop);
      const isDark = backdropId === 'midnight' || backdropId === 'ocean-deep';
      const fg = isDark ? '#F7F4ED' : '#171717';

      if (bgFx === 'sparkles') {
        ctx.save();
        ctx.fillStyle = isDark ? 'rgba(255,229,143,0.45)' : 'rgba(23,23,23,0.16)';
        for (let i = 0; i < 16; i++) {
          const sx = ((i * 193) % (w - 60)) + 30;
          const sy = ((i * 127 + progress * 80) % (h - 60)) + 30;
          const sr = 2 + Math.abs(Math.sin(progress * Math.PI * 2 + i)) * 3.5;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (bgFx === 'grid') {
        ctx.save();
        ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(23,23,23,0.07)';
        ctx.lineWidth = 1.5;
        for (let x = 0; x < w; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 0; y < h; y += 48) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (isBgAnim) {
        const angle = progress * Math.PI * 2;
        const orbs = [
          { x: w * 0.28 + Math.cos(angle) * 90, y: h * 0.35 + Math.sin(angle) * 60, r: 170, c: 'rgba(201,167,245,0.55)' },
          { x: w * 0.72 + Math.sin(angle) * 80, y: h * 0.65 + Math.cos(angle) * 70, r: 190, c: 'rgba(255,197,168,0.55)' },
          { x: w * 0.5 + Math.cos(angle * 2) * 110, y: h * 0.5 + Math.sin(angle) * 50, r: 140, c: 'rgba(213,239,216,0.5)' },
        ];
        for (const orb of orbs) {
          ctx.beginPath();
          ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
          ctx.fillStyle = orb.c;
          ctx.fill();
        }
        return;
      }

      if (is3DText) {
        ctx.font = `900 ${fontSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let d = extrudeDepth; d >= 1; d--) {
          ctx.fillStyle = d % 2 === 0 ? '#242424' : '#7C3AED';
          ctx.fillText(headline, w / 2 + d, h / 2 + d, w - 80);
        }
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#242424';
        ctx.strokeText(headline, w / 2, h / 2, w - 80);
        ctx.fillStyle = '#FFE58F';
        ctx.fillText(headline, w / 2, h / 2, w - 80);
        return;
      }

      if (isLogoAnim) {
        const enter = easeOutBack(Math.min(1, progress * 1.6));
        ctx.save();
        ctx.translate(w / 2, h / 2);
        if (motionPreset === 'spin') {
          ctx.rotate(progress * Math.PI * 2);
        } else if (motionPreset === 'float') {
          ctx.translate(0, Math.sin(progress * Math.PI * 2) * 18);
        } else {
          ctx.scale(enter, enter);
        }

        if (logoImg) {
          const maxDim = 220;
          const s = Math.min(maxDim / logoImg.width, maxDim / logoImg.height);
          const dw = logoImg.width * s;
          const dh = logoImg.height * s;
          ctx.drawImage(logoImg, -dw / 2, -dh / 2, dw, dh);
        } else {
          // Default Makebun emblem
          drawRoundedRectPath(ctx, -84, -84, 168, 168, 40);
          ctx.fillStyle = '#FFE58F';
          ctx.fill();
          ctx.lineWidth = 6;
          ctx.strokeStyle = '#242424';
          ctx.stroke();
          ctx.fillStyle = '#171717';
          ctx.font = '900 54px "Bricolage Grotesque", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('MB', 0, 4);
        }
        ctx.restore();
        return;
      }

      if (isAnnouncement) {
        const cardT = easeOutBack(Math.min(1, progress * 2));
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.scale(cardT, cardT);
        const cw = 720;
        const ch = 340;
        drawRoundedRectPath(ctx, -cw / 2 + 8, -ch / 2 + 8, cw, ch, 28);
        ctx.fillStyle = '#242424';
        ctx.fill();

        drawRoundedRectPath(ctx, -cw / 2, -ch / 2, cw, ch, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#242424';
        ctx.stroke();

        // Badge
        drawRoundedRectPath(ctx, -cw / 2 + 42, -ch / 2 + 36, 170, 38, 19);
        ctx.fillStyle = '#FFE58F';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#171717';
        ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badge, -cw / 2 + 127, -ch / 2 + 55);

        ctx.textAlign = 'left';
        ctx.font = `900 ${Math.min(54, fontSize)}px "Bricolage Grotesque", sans-serif`;
        ctx.fillText(headline, -cw / 2 + 42, -20, cw - 84);

        ctx.fillStyle = '#626262';
        ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(subtext, -cw / 2 + 42, 46, cw - 84);

        // CTA Pill
        drawRoundedRectPath(ctx, -cw / 2 + 42, ch / 2 - 84, 210, 46, 14);
        ctx.fillStyle = '#FFC5A8';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
        ctx.fillStyle = '#171717';
        ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('Try free →', -cw / 2 + 102, ch / 2 - 61);
        ctx.restore();
        return;
      }

      // Kinetic Text / Intro / Text Reveal
      const enter = easeOutCubic(Math.min(1, progress * 1.8));
      const pop = easeOutBack(Math.min(1, progress * 1.6));
      ctx.save();
      ctx.globalAlpha = Math.min(1, progress * 3);
      ctx.font = `900 ${fontSize}px "Bricolage Grotesque", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const lines = wrapCanvasText(ctx, headline, w - 120);
      const lineH = fontSize * 1.15;
      const startY = h / 2 - ((lines.length - 1) * lineH) / 2;

      lines.forEach((line, idx) => {
        const y = startY + idx * lineH;
        if (tool.id === 'text-reveal-animation') {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, y - lineH / 2, w * enter, lineH);
          ctx.clip();
          ctx.fillStyle = fg;
          ctx.fillText(line, w / 2, y);
          ctx.restore();
        } else if (motionPreset === 'pop') {
          ctx.save();
          ctx.translate(w / 2, y);
          ctx.scale(pop, pop);
          ctx.fillStyle = fg;
          ctx.fillText(line, 0, 0);
          ctx.restore();
        } else {
          const offsetY = (1 - enter) * 60;
          ctx.fillStyle = fg;
          ctx.fillText(line, w / 2, y + offsetY);
        }
      });

      if (isIntro && subtext.trim()) {
        ctx.globalAlpha = Math.max(0, Math.min(1, (progress - 0.25) * 2.5));
        ctx.fillStyle = isDark ? '#FFE58F' : '#626262';
        ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(subtext, w / 2, startY + lines.length * lineH + 22);
      }
      ctx.restore();
    },
    [
      backdropId,
      isBgAnim,
      is3DText,
      isLogoAnim,
      isAnnouncement,
      isIntro,
      headline,
      subtext,
      badge,
      fontSize,
      extrudeDepth,
      motionPreset,
      logoImg,
      tool.id,
    ]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = getDims();
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (is3DText || !isPlaying) {
      renderFrame(ctx, 1);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const durationMs = durationSec * 1000;

    const loop = (now: number) => {
      const progress = ((now - start) % durationMs) / durationMs;
      renderFrame(ctx, progress);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [renderFrame, getDims, is3DText, isPlaying, durationSec]);

  const handleExport = async () => {
    setIsExporting(true);
    const { w, h } = getDims();
    try {
      if (is3DText) {
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        renderFrame(off.getContext('2d')!, 1);
        const res = await exportCanvasImage(off, tool.slug, 'png');
        setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
        return;
      }

      const opts = {
        width: w,
        height: h,
        fps: exportFmt === 'gif' ? 20 : 30,
        durationMs: durationSec * 1000,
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
      {!isBgAnim && !isLogoAnim && (
        <ControlSection title="Copy">
          {isAnnouncement && (
            <input
              type="text"
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold mb-1.5"
            />
          )}
          <textarea
            rows={2}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
          />
          {(isIntro || isAnnouncement) && (
            <input
              type="text"
              value={subtext}
              onChange={(e) => setSubtext(e.target.value)}
              className="mt-1.5 w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium"
            />
          )}
        </ControlSection>
      )}

      <ControlSection title="Backdrop & FX">
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
        <div className="grid grid-cols-3 gap-1.5 pt-2">
          {(['sparkles', 'grid', 'clean'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setBgFx(f)}
              className={`py-1 rounded-none text-[10px] font-bold capitalize border-[1.5px] ${
                bgFx === f
                  ? 'bg-[var(--bun-surface-muted)] text-[var(--bun-text)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </ControlSection>

      <ControlSection title="Aspect & Accent">
        <div className="grid grid-cols-3 gap-1.5 mb-2">
          {(['16:9', '1:1', '9:16'] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAspect(a)}
              className={`py-1 rounded-none text-[11px] font-bold border-[1.5px] ${
                aspect === a
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {a}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold">Accent</span>
          <div className="flex gap-1.5">
            {['#FFE58F', '#FFC5A8', '#C9A7F5', '#D5EFD8'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setAccentColor(c)}
                style={{ backgroundColor: c }}
                className={`w-6 h-6 rounded-full border-[1.5px] ${
                  accentColor === c ? 'border-[var(--bun-border)] ring-2 ring-[#FF4F00]' : 'border-[var(--bun-border)]'
                }`}
                aria-label={c}
              />
            ))}
          </div>
        </div>
      </ControlSection>

      {is3DText ? (
        <ControlSection title="3D Style">
          <RangeControl label="Font Size" value={fontSize} min={40} max={180} unit="px" onChange={setFontSize} />
          <RangeControl label="3D Depth" value={extrudeDepth} min={2} max={28} unit="px" onChange={setExtrudeDepth} />
        </ControlSection>
      ) : (
        <ControlSection title="Motion & Timing">
          {(isLogoAnim || tool.id === 'animated-text-maker') && (
            <div className="grid grid-cols-2 gap-1.5 mb-2">
              {(['pop', 'slide', 'spin', 'float'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMotionPreset(m)}
                  className={`py-1.5 rounded-none text-xs font-bold capitalize border-[1.5px] ${
                    motionPreset === m
                      ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                      : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
          {!isBgAnim && !isLogoAnim && (
            <RangeControl label="Font Size" value={fontSize} min={32} max={120} unit="px" onChange={setFontSize} />
          )}
          <RangeControl label="Loop Duration" value={durationSec} min={2} max={8} unit="s" onChange={setDurationSec} />
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="w-full py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] inline-flex items-center justify-center gap-1.5"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
        </ControlSection>
      )}

      {!is3DText && (
        <ControlSection title="Export Format">
          <div className="grid grid-cols-2 gap-2">
            {(['gif', 'webm'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setExportFmt(fmt)}
                className={`py-1.5 rounded-none text-xs font-bold uppercase border-[1.5px] ${
                  exportFmt === fmt
                    ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                    : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </ControlSection>
      )}
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={isLogoAnim ? (f) => void handleUpload(f) : undefined}
      uploadLabel="Upload Logo"
      exportLabel={is3DText ? 'Export PNG' : `Export ${exportFmt.toUpperCase()}`}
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
