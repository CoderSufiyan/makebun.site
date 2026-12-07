import React, { useEffect, useRef, useState, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { drawRoundedRectPath } from '@/engines/canvas-engine/canvasHelpers';
import {
  downloadBlob,
  downloadSvgString,
  exportCanvasImage,
  formatFileSize,
} from '@/engines/export-engine/imageExport';
import {
  exportAnimatedGif,
  exportAnimatedWebM,
} from '@/engines/animation-engine/videoExport';

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export const CreativeGeneratorsStudio: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isAnimated =
    tool.id === 'confetti-burst-maker' || tool.id === 'abstract-waves-maker';
  const isSignature = tool.id === 'email-signature-maker';

  const [primaryText, setPrimaryText] = useState(
    tool.id === 'monogram-generator'
      ? 'MK'
      : tool.id === 'curved-text-generator'
        ? 'MAKEBUN STUDIO • FREE FOREVER • '
        : tool.id === 'word-cloud-maker'
          ? 'Makebun, Design, Motion, Video, Free, Local, Browser, Fast, Creative, Mockups, Audio, Slides'
          : tool.id === 'neon-text-generator'
            ? 'OPEN 24/7'
            : 'Make cool stuff. For free.'
  );
  const [secondaryText, setSecondaryText] = useState('Product Designer · makebun.site');
  const [colorA, setColorA] = useState(
    tool.id === 'neon-text-generator' ? '#FF2E93' : '#C9A7F5'
  );
  const [colorB, setColorB] = useState(
    tool.id === 'color-contrast-checker' ? '#171717' : '#FFE58F'
  );
  const [bgColor, setBgColor] = useState(
    tool.id === 'neon-text-generator'
      ? '#121016'
      : tool.id === 'color-contrast-checker'
        ? '#FFE58F'
        : '#FAF7F2'
  );
  const [sliderVal, setSliderVal] = useState(50);
  const [seed, setSeed] = useState(1);
  const [exportFmt, setExportFmt] = useState<'gif' | 'webm'>('gif');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const renderFrame = useCallback(
    (ctx: CanvasRenderingContext2D, progress: number) => {
      const w = 960;
      const h = 540;

      if (tool.id === 'confetti-burst-maker') {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, w, h);
        const colors = [colorA, colorB, '#FFC5A8', '#D5EFD8', '#F8D5E1'];
        for (let i = 0; i < 45; i++) {
          const x = ((i * 173 + seed * 31) % w);
          const y = ((i * 97 + progress * h * 1.5) % (h + 40)) - 20;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(progress * Math.PI * 4 + i);
          ctx.fillStyle = colors[i % colors.length];
          ctx.fillRect(-8, -5, 16, 10);
          ctx.restore();
        }
        return;
      }

      if (tool.id === 'abstract-waves-maker') {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, w, h);
        const cols = [colorA, colorB, '#FFC5A8'];
        for (let l = 0; l < 3; l++) {
          ctx.beginPath();
          ctx.moveTo(0, h);
          const base = 190 + l * 85;
          for (let x = 0; x <= w; x += 20) {
            const y =
              base +
              Math.sin((x / w) * Math.PI * 3 + progress * Math.PI * 2 + l) *
                (sliderVal * 0.9);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle = cols[l];
          ctx.fill();
        }
        return;
      }

      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);

      if (tool.id === 'monogram-generator') {
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.beginPath();
        ctx.arc(0, 0, 175, 0, Math.PI * 2);
        ctx.fillStyle = colorA;
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#242424';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, 150, 0, Math.PI * 2);
        ctx.strokeStyle = colorB;
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#171717';
        ctx.font = '900 130px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(primaryText.slice(0, 3).toUpperCase(), 0, 8);
        ctx.restore();
      } else if (tool.id === 'gradient-palettes') {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, colorA);
        grad.addColorStop(1, colorB);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        drawRoundedRectPath(ctx, 40, h - 96, 360, 56, 16);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
        ctx.fillStyle = '#171717';
        ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${colorA.toUpperCase()} → ${colorB.toUpperCase()}`, 64, h - 68);
      } else if (tool.id === 'font-pairing-preview') {
        ctx.fillStyle = '#171717';
        ctx.font = '900 68px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(primaryText, 68, 190, w - 136);
        ctx.fillStyle = '#626262';
        ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(secondaryText, 68, 275, w - 136);
        ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#7C3AED';
        ctx.fillText('Heading: Bricolage Grotesque · Body: Plus Jakarta Sans', 68, 360);
      } else if (tool.id === 'color-contrast-checker') {
        const ratio = contrastRatio(colorB, bgColor);
        const passAA = ratio >= 4.5;
        const passAAA = ratio >= 7;
        ctx.fillStyle = colorB;
        ctx.font = '900 84px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${ratio.toFixed(2)}:1`, w / 2, 220);
        ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(
          `WCAG AA: ${passAA ? 'PASS ✓' : 'FAIL ✕'}   ·   WCAG AAA: ${passAAA ? 'PASS ✓' : 'FAIL ✕'}`,
          w / 2,
          300
        );
        ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(primaryText, w / 2, 370, w - 120);
      } else if (tool.id === 'neon-text-generator') {
        ctx.save();
        ctx.shadowColor = colorA;
        ctx.shadowBlur = sliderVal * 0.7;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = colorA;
        ctx.lineWidth = 4;
        ctx.font = '900 96px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText(primaryText, w / 2, h / 2, w - 80);
        ctx.fillText(primaryText, w / 2, h / 2, w - 80);
        ctx.restore();
      } else if (tool.id === 'curved-text-generator') {
        const chars = primaryText.split('');
        const radius = 165;
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.fillStyle = '#171717';
        ctx.font = '900 28px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        chars.forEach((ch, idx) => {
          const angle = (idx / Math.max(1, chars.length)) * Math.PI * 2 - Math.PI / 2;
          ctx.save();
          ctx.rotate(angle);
          ctx.translate(0, -radius);
          ctx.fillText(ch, 0, 0);
          ctx.restore();
        });
        ctx.beginPath();
        ctx.arc(0, 0, 95, 0, Math.PI * 2);
        ctx.fillStyle = colorA;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
        ctx.restore();
      } else if (tool.id === 'word-cloud-maker') {
        const words = primaryText.split(',').map((s) => s.trim()).filter(Boolean);
        const palette = ['#171717', '#7C3AED', '#EA580C', '#059669', '#DB2777'];
        words.forEach((word, i) => {
          const size = Math.max(22, 68 - i * 4);
          const x = 140 + ((i * 211 + seed * 47) % (w - 280));
          const y = 80 + ((i * 113 + seed * 29) % (h - 160));
          ctx.fillStyle = palette[i % palette.length];
          ctx.font = `900 ${size}px "Bricolage Grotesque", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(word, x, y);
        });
      } else if (tool.id === 'noise-texture-generator') {
        const img = ctx.createImageData(w, h);
        const d = img.data;
        const amt = sliderVal * 1.4;
        for (let i = 0; i < d.length; i += 4) {
          const v = 225 + (Math.random() - 0.5) * amt;
          d[i] = v;
          d[i + 1] = v - 4;
          d[i + 2] = v - 10;
          d[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
      } else if (tool.id === 'geometric-pattern-maker') {
        const tile = Math.max(40, sliderVal * 1.5);
        const cols = [colorA, colorB, '#FFC5A8', '#D5EFD8'];
        let idx = 0;
        for (let y = 0; y < h; y += tile) {
          for (let x = 0; x < w; x += tile) {
            ctx.fillStyle = cols[(idx + seed) % cols.length];
            if ((idx + seed) % 2 === 0) {
              ctx.beginPath();
              ctx.arc(x + tile / 2, y + tile / 2, tile * 0.38, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillRect(x + 8, y + 8, tile - 16, tile - 16);
            }
            idx++;
          }
        }
      }
    },
    [tool.id, bgColor, colorA, colorB, primaryText, secondaryText, sliderVal, seed]
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || isSignature) return;
    c.width = 960;
    c.height = 540;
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
  }, [renderFrame, isAnimated, isSignature]);

  const signatureHtml = `<table cellpadding="0" cellspacing="0" style="font-family:sans-serif;color:#171717;border-left:4px solid ${colorA};padding-left:14px;">
  <tr><td style="font-weight:800;font-size:16px;">${primaryText}</td></tr>
  <tr><td style="font-size:13px;color:#626262;padding-top:2px;">${secondaryText}</td></tr>
</table>`;

  const handleExport = async () => {
    if (isSignature) {
      downloadBlob(new Blob([signatureHtml], { type: 'text/html' }), 'email-signature.html');
      setStatusMessage('Downloaded email-signature.html');
      return;
    }

    if (isAnimated) {
      setIsExporting(true);
      try {
        const opts = {
          width: 960,
          height: 540,
          fps: exportFmt === 'gif' ? 20 : 30,
          durationMs: 3500,
          renderFrame,
          onProgress: (p: number) => setStatusMessage(`Encoding ${exportFmt.toUpperCase()}... ${p}%`),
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
      return;
    }

    if (!canvasRef.current) return;
    const res = await exportCanvasImage(canvasRef.current, tool.slug, 'png');
    setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
  };

  const controls = (
    <>
      <ControlSection title="Content">
        <input
          type="text"
          value={primaryText}
          onChange={(e) => setPrimaryText(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold mb-1.5"
        />
        {(tool.id === 'font-pairing-preview' || isSignature) && (
          <input
            type="text"
            value={secondaryText}
            onChange={(e) => setSecondaryText(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs"
          />
        )}
      </ControlSection>

      <ControlSection title="Colors">
        <div className="grid grid-cols-3 gap-2 text-[11px] font-bold">
          <label className="flex flex-col gap-1">
            Color A
            <input type="color" value={colorA} onChange={(e) => setColorA(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            Color B
            <input type="color" value={colorB} onChange={(e) => setColorB(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            Background
            <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
          </label>
        </div>
      </ControlSection>

      <ControlSection title="Generator Controls">
        <RangeControl label="Intensity / Scale" value={sliderVal} min={10} max={100} onChange={setSliderVal} />
        <button
          type="button"
          onClick={() => setSeed((s) => s + 1)}
          className="w-full py-1.5 rounded-none text-xs font-bold border border-[var(--bun-border)] bg-[var(--bun-bg)] inline-flex items-center justify-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Randomize Seed
        </button>
      </ControlSection>

      {isAnimated && (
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

      {tool.id === 'monogram-generator' && (
        <ControlSection title="Vector">
          <button
            type="button"
            onClick={() => {
              const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><circle cx="200" cy="200" r="175" fill="${colorA}" stroke="#242424" stroke-width="10"/><text x="200" y="210" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-weight="900" font-size="130" fill="#171717">${primaryText.slice(0, 3).toUpperCase()}</text></svg>`;
              downloadSvgString(svg, tool.slug);
              setStatusMessage(`Exported ${tool.slug}.svg`);
            }}
            className="w-full py-1.5 rounded-none text-xs font-bold border border-[var(--bun-border)] bg-[var(--bun-surface-muted)] text-[var(--bun-text)]"
          >
            Download SVG
          </button>
        </ControlSection>
      )}
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel={isSignature ? 'Download HTML' : isAnimated ? `Export ${exportFmt.toUpperCase()}` : 'Export PNG'}
      isExporting={isExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      {isSignature ? (
        <div className="bun-card rounded-none p-8 max-w-lg w-full space-y-4">
          <div className="text-xs font-bold uppercase text-[var(--bun-text-secondary)]">
            Live Signature Preview
          </div>
          <div
            className="p-5 rounded-none bg-white border border-[var(--bun-border)]"
            dangerouslySetInnerHTML={{ __html: signatureHtml }}
          />
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(signatureHtml);
              setStatusMessage('Copied HTML signature!');
            }}
            className="px-4 py-2 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn"
          >
            Copy HTML Snippet
          </button>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
        />
      )}
    </EditorShell>
  );
};
