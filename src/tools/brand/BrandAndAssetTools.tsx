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

const PALETTES = [
  ['#C9A7F5', '#FFC5A8', '#FFE58F', '#D5EFD8', '#171717'],
  ['#2563EB', '#60A5FA', '#DBEAFE', '#F59E0B', '#0F172A'],
  ['#EC4899', '#F472B6', '#FCE7F3', '#10B981', '#1F2937'],
  ['#14B8A6', '#99F6E4', '#FEF08A', '#FB923C', '#18181B'],
];

export const BrandAndAssetTools: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [brandName, setBrandName] = useState('Makebun');
  const [symbolChar, setSymbolChar] = useState('MB');
  const [primaryColor, setPrimaryColor] = useState('#C9A7F5');
  const [accentColor, setAccentColor] = useState('#FFE58F');
  const [palette, setPalette] = useState<string[]>(PALETTES[0]);
  const [waveAmp, setWaveAmp] = useState(60);
  const [waveLayers, setWaveLayers] = useState(3);
  const [meshSeed, setMeshSeed] = useState(1);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const renderCanvas = useCallback(
    (canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext('2d')!;

      if (tool.id === 'favicon-generator') {
        canvas.width = 512;
        canvas.height = 512;
        ctx.clearRect(0, 0, 512, 512);
        drawRoundedRectPath(ctx, 24, 24, 464, 464, 112);
        ctx.fillStyle = primaryColor;
        ctx.fill();
        ctx.lineWidth = 18;
        ctx.strokeStyle = '#242424';
        ctx.stroke();

        ctx.fillStyle = accentColor;
        ctx.font = '900 220px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 12;
        ctx.strokeText(symbolChar.slice(0, 2), 256, 268);
        ctx.fillText(symbolChar.slice(0, 2), 256, 268);
        return;
      }

      canvas.width = 960;
      canvas.height = 540;

      if (tool.id === 'logo-maker') {
        ctx.fillStyle = '#FAF7F2';
        ctx.fillRect(0, 0, 960, 540);
        // Emblem
        drawRoundedRectPath(ctx, 320, 195, 110, 110, 28);
        ctx.fillStyle = primaryColor;
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#242424';
        ctx.stroke();

        ctx.fillStyle = accentColor;
        ctx.font = '900 44px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(symbolChar.slice(0, 2), 375, 252);

        // Wordmark
        ctx.fillStyle = '#171717';
        ctx.font = '900 68px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(brandName, 454, 254);
        return;
      }

      if (tool.id === 'colour-palettes') {
        ctx.fillStyle = '#FAF7F2';
        ctx.fillRect(0, 0, 960, 540);
        const colW = 160;
        const gap = 16;
        const startX = (960 - (colW * 5 + gap * 4)) / 2;
        palette.forEach((hex, idx) => {
          const x = startX + idx * (colW + gap);
          drawRoundedRectPath(ctx, x, 70, colW, 340, 20);
          ctx.fillStyle = hex;
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#242424';
          ctx.stroke();

          ctx.fillStyle = '#171717';
          ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(hex.toUpperCase(), x + colW / 2, 445);
        });
        return;
      }

      if (tool.id === 'mesh-gradients') {
        ctx.fillStyle = primaryColor;
        ctx.fillRect(0, 0, 960, 540);
        const blobs = [
          { x: 200 + (meshSeed * 73) % 240, y: 150 + (meshSeed * 41) % 140, r: 280, c: accentColor },
          { x: 640 + (meshSeed * 59) % 180, y: 340 - (meshSeed * 37) % 140, r: 300, c: '#FFC5A8' },
          { x: 480, y: 270, r: 240, c: '#D5EFD8' },
        ];
        ctx.save();
        ctx.filter = 'blur(85px)';
        for (const b of blobs) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fillStyle = b.c;
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      // SVG Waves
      ctx.fillStyle = '#FAF7F2';
      ctx.fillRect(0, 0, 960, 540);
      const colors = [primaryColor, accentColor, '#FFC5A8', '#D5EFD8'];
      for (let l = 0; l < waveLayers; l++) {
        const baseY = 200 + l * 75;
        ctx.beginPath();
        ctx.moveTo(0, 540);
        ctx.lineTo(0, baseY);
        for (let x = 0; x <= 960; x += 24) {
          const y = baseY + Math.sin((x / 960) * Math.PI * 2 + l * 1.3) * waveAmp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(960, 540);
        ctx.closePath();
        ctx.fillStyle = colors[l % colors.length];
        ctx.fill();
      }
    },
    [tool.id, brandName, symbolChar, primaryColor, accentColor, palette, waveAmp, waveLayers, meshSeed]
  );

  useEffect(() => {
    if (canvasRef.current) renderCanvas(canvasRef.current);
  }, [renderCanvas]);

  const handleExport = async () => {
    if (!canvasRef.current) return;
    const res = await exportCanvasImage(canvasRef.current, tool.slug, 'png');
    setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
  };

  const handleExportSvg = () => {
    const svg =
      tool.id === 'svg-waves'
        ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540"><rect width="960" height="540" fill="#FAF7F2"/><path d="M0 240 Q 240 ${240 - waveAmp} 480 240 T 960 240 L 960 540 L 0 540 Z" fill="${primaryColor}"/><path d="M0 320 Q 240 ${320 + waveAmp} 480 320 T 960 320 L 960 540 L 0 540 Z" fill="${accentColor}"/></svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect x="24" y="24" width="464" height="464" rx="112" fill="${primaryColor}" stroke="#242424" stroke-width="18"/><text x="256" y="270" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-weight="900" font-size="220" fill="${accentColor}" stroke="#242424" stroke-width="10">${symbolChar.slice(0, 2)}</text></svg>`;
    downloadSvgString(svg, tool.slug);
    setStatusMessage(`Exported ${tool.slug}.svg`);
  };

  const randomizePalette = () => {
    const hex = () =>
      '#' +
      Math.floor(Math.random() * 0xffffff)
        .toString(16)
        .padStart(6, '0');
    setPalette([hex(), hex(), hex(), hex(), '#171717']);
  };

  const controls = (
    <>
      {(tool.id === 'logo-maker' || tool.id === 'favicon-generator') && (
        <ControlSection title="Brand Mark">
          {tool.id === 'logo-maker' && (
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold mb-1.5"
            />
          )}
          <input
            type="text"
            maxLength={2}
            value={symbolChar}
            onChange={(e) => setSymbolChar(e.target.value.toUpperCase())}
            placeholder="Monogram (2 chars)"
            className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
          />
        </ControlSection>
      )}

      {tool.id === 'colour-palettes' && (
        <ControlSection title="Palette Generator">
          <button
            type="button"
            onClick={randomizePalette}
            className="w-full py-2 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5 mb-2"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Randomize Palette
          </button>
          <button
            type="button"
            onClick={() => {
              const css = palette.map((c, i) => `--brand-${i + 1}: ${c};`).join('\n');
              downloadBlob(new Blob([css], { type: 'text/css' }), 'makebun-palette.css');
              setStatusMessage('Exported makebun-palette.css');
            }}
            className="w-full py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
          >
            Download CSS Variables
          </button>
        </ControlSection>
      )}

      {tool.id === 'mesh-gradients' && (
        <ControlSection title="Mesh Controls">
          <button
            type="button"
            onClick={() => setMeshSeed((s) => s + 1)}
            className="w-full py-2 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Shuffle Mesh
          </button>
        </ControlSection>
      )}

      {tool.id === 'svg-waves' && (
        <ControlSection title="Wave Geometry">
          <RangeControl label="Amplitude" value={waveAmp} min={15} max={120} unit="px" onChange={setWaveAmp} />
          <RangeControl label="Layers" value={waveLayers} min={1} max={4} onChange={setWaveLayers} />
        </ControlSection>
      )}

      <ControlSection title="Colors">
        <div className="grid grid-cols-2 gap-2 text-xs font-bold">
          <label className="flex items-center gap-2">
            <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
            Primary
          </label>
          <label className="flex items-center gap-2">
            <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} />
            Accent
          </label>
        </div>
      </ControlSection>

      {(tool.id === 'logo-maker' || tool.id === 'favicon-generator' || tool.id === 'svg-waves') && (
        <ControlSection title="Vector Export">
          <button
            type="button"
            onClick={handleExportSvg}
            className="w-full py-2 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-muted)] text-[var(--bun-text)]"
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
      exportLabel="Export PNG"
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
