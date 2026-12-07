import React, { useEffect, useRef, useState, useCallback } from 'react';
import { FlipHorizontal, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import {
  BackdropPicker,
  ControlSection,
  RangeControl,
} from '@/components/editor/SharedControls';
import {
  BACKDROP_PRESETS,
  drawArrow,
  drawRoundedRectPath,
  drawWindowChrome,
  paintBackdrop,
  wrapCanvasText,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  downloadBlob,
  exportCanvasImage,
  formatFileSize,
} from '@/engines/export-engine/imageExport';

/**
 * 1. Code Screenshot Beautifier
 */
export const CodeScreenshotTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [code, setCode] = useState(
    `function makebunStudio() {\n  const free = true;\n  const watermarks = 0;\n  return "Make cool stuff. For free.";\n}`
  );
  const [filename, setFilename] = useState('studio.ts');
  const [backdropId, setBackdropId] = useState('lavender-dream');
  const [darkWindow, setDarkWindow] = useState(true);
  const [showLineNums, setShowLineNums] = useState(true);
  const [fontSize, setFontSize] = useState(22);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const lines = code.split('\n');
    const pad = 64;
    const winW = 860;
    const chromeH = 40;
    const lineH = fontSize * 1.48;
    const winH = chromeH + 44 + lines.length * lineH;

    c.width = winW + pad * 2;
    c.height = Math.max(420, winH + pad * 2);
    const ctx = c.getContext('2d')!;
    const backdrop =
      BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];
    paintBackdrop(ctx, c.width, c.height, backdrop);

    const wy = (c.height - winH) / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.32)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    drawRoundedRectPath(ctx, pad, wy, winW, winH, 18);
    ctx.fillStyle = darkWindow ? '#17161B' : '#FFFFFF';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRectPath(ctx, pad, wy, winW, winH, 18);
    ctx.clip();
    drawWindowChrome(
      ctx,
      pad,
      wy,
      winW,
      chromeH,
      18,
      darkWindow ? 'browser-dark' : 'browser-light',
      filename
    );

    ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textBaseline = 'top';

    lines.forEach((line, idx) => {
      const y = wy + chromeH + 22 + idx * lineH;
      if (showLineNums) {
        ctx.fillStyle = darkWindow ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.3)';
        ctx.fillText(String(idx + 1).padStart(2, ' '), pad + 24, y);
      }
      const codeX = pad + (showLineNums ? 74 : 28);
      // Simple keyword coloring
      const isComment = line.trim().startsWith('//');
      ctx.fillStyle = isComment
        ? '#6B7280'
        : line.includes('function') || line.includes('const') || line.includes('return')
          ? '#C9A7F5'
          : darkWindow
            ? '#F7F4ED'
            : '#171717';
      ctx.fillText(line, codeX, y, winW - (codeX - pad) - 24);
    });
    ctx.restore();
  }, [code, filename, backdropId, darkWindow, showLineNums, fontSize]);

  const handleExport = async () => {
    if (!canvasRef.current) return;
    const res = await exportCanvasImage(canvasRef.current, tool.slug, 'png');
    setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel="Export PNG"
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={
        <>
          <ControlSection title="Code">
            <input
              type="text"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold mb-1.5"
            />
            <textarea
              rows={7}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-mono"
            />
          </ControlSection>
          <ControlSection title="Backdrop & Theme">
            <BackdropPicker value={backdropId} onChange={setBackdropId} />
            <div className="pt-2 space-y-1.5">
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input type="checkbox" checked={darkWindow} onChange={(e) => setDarkWindow(e.target.checked)} className="accent-[#FF4F00]" />
                Dark editor window
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input type="checkbox" checked={showLineNums} onChange={(e) => setShowLineNums(e.target.checked)} className="accent-[#FF4F00]" />
                Line numbers
              </label>
              <RangeControl label="Font Size" value={fontSize} min={14} max={32} unit="px" onChange={setFontSize} />
            </div>
          </ControlSection>
        </>
      }
    >
      <canvas
        ref={canvasRef}
        className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
      />
    </EditorShell>
  );
};

/**
 * 2. Interactive HTML Demo Builder (exports self-contained interactive .html!)
 */
export const InteractiveHtmlDemoTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const [title, setTitle] = useState('Makebun Product Tour');
  const [steps, setSteps] = useState([
    { title: '1. Drop any file', desc: 'Drag & drop screenshots, videos, or audio right on the homepage.' },
    { title: '2. Customize locally', desc: 'Tweak presets, frames, and typography with zero server lag.' },
    { title: '3. Export watermark-free', desc: 'Download PNG, GIF, WebM, WAV, or PDF in one click.' },
  ]);
  const [activeStep, setActiveStep] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const buildHtml = () => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>body{font-family:sans-serif;background:#FAF7F2;color:#171717;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0}
.card{background:#fff;border:2px solid #242424;box-shadow:4px 4px 0 #242424;border-radius:20px;padding:28px;max-width:520px;width:90%}
.btn{background:#FFC5A8;border:2px solid #242424;padding:8px 16px;border-radius:12px;font-weight:800;cursor:pointer}</style></head>
<body><div class="card"><h2>${title}</h2><div id="step"></div><div style="margin-top:18px;display:flex;justify-content:space-between">
<button class="btn" onclick="go(-1)">Prev</button><span id="cnt"></span><button class="btn" onclick="go(1)">Next</button></div></div>
<script>const steps=${JSON.stringify(steps)};let i=0;function r(){document.getElementById('step').innerHTML='<h3>'+steps[i].title+'</h3><p>'+steps[i].desc+'</p>';document.getElementById('cnt').textContent=(i+1)+' / '+steps.length;}function go(d){i=Math.max(0,Math.min(steps.length-1,i+d));r();}r();</script></body></html>`;

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel="Export .HTML Demo"
      onExport={() => {
        downloadBlob(new Blob([buildHtml()], { type: 'text/html' }), 'makebun-demo.html');
        setStatusMessage('Exported self-contained makebun-demo.html');
      }}
      statusMessage={statusMessage}
      controls={
        <>
          <ControlSection title="Demo Title">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
            />
          </ControlSection>
          <ControlSection title={`Steps (${steps.length})`}>
            <div className="space-y-2">
              {steps.map((s, idx) => (
                <div key={idx} className="p-2 rounded-none border border-[var(--bun-border)]/40 bg-[var(--bun-bg)] space-y-1">
                  <input
                    type="text"
                    value={s.title}
                    onChange={(e) =>
                      setSteps((p) => p.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                    }
                    className="w-full px-2 py-1 rounded border border-[var(--bun-border)] bg-[var(--bun-surface)] text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={s.desc}
                    onChange={(e) =>
                      setSteps((p) => p.map((x, i) => (i === idx ? { ...x, desc: e.target.value } : x)))
                    }
                    className="w-full px-2 py-1 rounded border border-[var(--bun-border)] bg-[var(--bun-surface)] text-xs"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setSteps((p) => [...p, { title: `${p.length + 1}. New Step`, desc: 'Describe this step.' }])
                }
                className="w-full py-1.5 rounded-none bg-[var(--bun-surface-muted)] text-[var(--bun-text)] border border-[var(--bun-border)] text-xs font-bold inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Step
              </button>
            </div>
          </ControlSection>
        </>
      }
    >
      <div className="bun-card rounded-none p-6 sm:p-8 max-w-lg w-full space-y-4">
        <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--bun-text-secondary)]">
          Interactive Preview · {title}
        </div>
        <div className="p-5 rounded-none bg-[#FF4F00] text-white border-[1.5px] border-[var(--bun-border)] space-y-2">
          <h3 className="font-display font-extrabold text-xl">{steps[activeStep]?.title}</h3>
          <p className="text-sm">{steps[activeStep]?.desc}</p>
        </div>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveStep((i) => Math.max(0, i - 1))}
            className="px-4 py-1.5 rounded-none bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] text-xs font-bold"
          >
            Previous
          </button>
          <span className="text-xs font-bold">
            {activeStep + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={() => setActiveStep((i) => Math.min(steps.length - 1, i + 1))}
            className="px-4 py-1.5 rounded-none bg-[#FF4F00] text-white text-xs font-bold bun-btn"
          >
            Next
          </button>
        </div>
      </div>
    </EditorShell>
  );
};

/**
 * 3. Teleprompter
 */
export const TeleprompterTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const [script, setScript] = useState(
    'Hey everyone! Today I want to show you Makebun — a completely free, browser-based creative studio with over 100 tools.\n\nNo signup. No watermarks. Your files never leave your device.'
  );
  const [speed, setSpeed] = useState(40);
  const [fontSize, setFontSize] = useState(42);
  const [mirror, setMirror] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setScrollY((y) => y + speed * dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed]);

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      controls={
        <>
          <ControlSection title="Script">
            <textarea
              rows={6}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs"
            />
          </ControlSection>
          <ControlSection title="Playback">
            <div className="flex gap-2 mb-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="flex-1 py-2 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {playing ? 'Pause' : 'Start Scroll'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setScrollY(0);
                }}
                className="p-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)]"
                aria-label="Reset scroll"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
            <RangeControl label="Scroll Speed" value={speed} min={10} max={140} unit=" px/s" onChange={setSpeed} />
            <RangeControl label="Font Size" value={fontSize} min={24} max={72} unit="px" onChange={setFontSize} />
            <button
              type="button"
              onClick={() => setMirror((m) => !m)}
              className="w-full py-1.5 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <FlipHorizontal className="w-3.5 h-3.5" /> {mirror ? 'Unmirror' : 'Mirror Text'}
            </button>
          </ControlSection>
        </>
      }
    >
      <div className="w-full max-w-3xl h-[68vh] rounded-none bg-[#141318] text-[#F7F4ED] border-[2px] border-[var(--bun-border)] bun-shadow-md p-8 overflow-hidden relative">
        <div className="absolute left-0 right-0 top-1/2 h-0.5 bg-[#FF4F00]/35 pointer-events-none" />
        <div
          style={{
            transform: `translateY(${120 - scrollY}px) ${mirror ? 'scaleX(-1)' : ''}`,
            fontSize: `${fontSize}px`,
          }}
          className="font-display font-bold leading-snug whitespace-pre-wrap transition-none"
        >
          {script}
        </div>
      </div>
    </EditorShell>
  );
};

/**
 * 4, 5, 6 & 7. Flowchart, Timeline, Radar Chart, and Sticky Notes Board
 */
export const DiagramAndNotesStudio: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [title, setTitle] = useState(
    tool.id === 'flowchart-maker'
      ? 'Creator Workflow'
      : tool.id === 'timeline-maker'
        ? '2026 Product Roadmap'
        : tool.id === 'radar-chart-maker'
          ? 'Studio Capabilities'
          : 'Brainstorm Board'
  );
  const [itemsText, setItemsText] = useState(
    tool.id === 'radar-chart-maker'
      ? 'Speed, 95\nPrivacy, 100\nDesign, 90\nMotion, 85\nAudio, 80'
      : tool.id === 'timeline-maker'
        ? 'Q1, Foundation & Registry\nQ2, Image & Mockup Studios\nQ3, Motion & Video\nQ4, 115+ Tools Live'
        : 'Drop File\nEdit Locally\nPreview Live\nExport Free'
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const render = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = 960;
    c.height = 540;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, 960, 540);

    ctx.fillStyle = '#171717';
    ctx.font = '900 32px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, 52, 58);

    const lines = itemsText.split('\n').map((s) => s.trim()).filter(Boolean);
    const colors = ['#E8DAFA', '#FFE58F', '#D5EFD8', '#FFC5A8', '#DCEBFA'];

    if (tool.id === 'radar-chart-maker') {
      const pairs = lines
        .map((l) => l.split(','))
        .filter((p) => p.length >= 2)
        .map((p) => ({ label: p[0].trim(), val: Math.min(100, Math.max(0, Number(p[1]) || 50)) }));
      if (pairs.length < 3) return;

      const cx = 480;
      const cy = 295;
      const maxR = 165;

      // Web rings
      ctx.strokeStyle = 'rgba(36,36,36,0.18)';
      ctx.lineWidth = 1.5;
      [0.25, 0.5, 0.75, 1].forEach((rScale) => {
        ctx.beginPath();
        pairs.forEach((_, idx) => {
          const a = (idx / pairs.length) * Math.PI * 2 - Math.PI / 2;
          const x = cx + Math.cos(a) * maxR * rScale;
          const y = cy + Math.sin(a) * maxR * rScale;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.stroke();
      });

      // Data polygon
      ctx.beginPath();
      pairs.forEach((p, idx) => {
        const a = (idx / pairs.length) * Math.PI * 2 - Math.PI / 2;
        const r = (p.val / 100) * maxR;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(201, 167, 245, 0.55)';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#242424';
      ctx.stroke();

      // Labels
      ctx.fillStyle = '#171717';
      ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      pairs.forEach((p, idx) => {
        const a = (idx / pairs.length) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * (maxR + 28);
        const y = cy + Math.sin(a) * (maxR + 28);
        ctx.fillText(`${p.label} (${p.val})`, x, y);
      });
      return;
    }

    if (tool.id === 'sticky-notes-board') {
      const cols = Math.min(3, Math.max(1, lines.length));
      const noteW = 240;
      const noteH = 170;
      lines.slice(0, 6).forEach((note, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const nx = 75 + col * 280;
        const ny = 105 + row * 200;

        ctx.save();
        ctx.translate(nx + noteW / 2, ny + noteH / 2);
        ctx.rotate(((idx % 2 === 0 ? -1 : 1) * 2 * Math.PI) / 180);
        drawRoundedRectPath(ctx, -noteW / 2 + 5, -noteH / 2 + 5, noteW, noteH, 12);
        ctx.fillStyle = '#242424';
        ctx.fill();
        drawRoundedRectPath(ctx, -noteW / 2, -noteH / 2, noteW, noteH, 12);
        ctx.fillStyle = colors[idx % colors.length];
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#242424';
        ctx.stroke();

        ctx.fillStyle = '#171717';
        ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        wrapCanvasText(ctx, note, noteW - 36).forEach((l, li) => {
          ctx.fillText(l, -noteW / 2 + 18, -noteH / 2 + 34 + li * 28);
        });
        ctx.restore();
      });
      return;
    }

    // Flowchart & Timeline
    const count = Math.min(5, Math.max(1, lines.length));
    const boxW = Math.min(180, (860 - (count - 1) * 34) / count);
    const boxH = 120;
    const startX = (960 - (count * boxW + (count - 1) * 34)) / 2;
    const cy = 285;

    if (tool.id === 'timeline-maker') {
      ctx.strokeStyle = '#242424';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(60, cy);
      ctx.lineTo(900, cy);
      ctx.stroke();
    }

    lines.slice(0, 5).forEach((item, idx) => {
      const x = startX + idx * (boxW + 34);
      const y = cy - boxH / 2;

      drawRoundedRectPath(ctx, x + 4, y + 4, boxW, boxH, 16);
      ctx.fillStyle = '#242424';
      ctx.fill();

      drawRoundedRectPath(ctx, x, y, boxW, boxH, 16);
      ctx.fillStyle = colors[idx % colors.length];
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#242424';
      ctx.stroke();

      ctx.fillStyle = '#171717';
      ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      wrapCanvasText(ctx, item, boxW - 20).forEach((l, li, arr) => {
        ctx.fillText(l, x + boxW / 2, cy - ((arr.length - 1) * 11) + li * 22);
      });

      if (tool.id === 'flowchart-maker' && idx < count - 1) {
        drawArrow(ctx, x + boxW + 4, cy, x + boxW + 30, cy, '#242424', 3.5);
      }
    });
  }, [title, itemsText, tool.id]);

  useEffect(() => {
    render();
  }, [render]);

  const handleExport = async () => {
    if (!canvasRef.current) return;
    const res = await exportCanvasImage(canvasRef.current, tool.slug, 'png');
    setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel="Export PNG"
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={
        <>
          <ControlSection title="Title">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
            />
          </ControlSection>
          <ControlSection title="Items (one per line)">
            <textarea
              rows={6}
              value={itemsText}
              onChange={(e) => setItemsText(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-mono"
            />
          </ControlSection>
        </>
      }
    >
      <canvas
        ref={canvasRef}
        className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
      />
    </EditorShell>
  );
};
