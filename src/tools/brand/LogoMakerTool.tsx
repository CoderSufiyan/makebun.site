import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Palette } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { drawRoundedRectPath } from '@/engines/canvas-engine/canvasHelpers';
import {
  downloadSvgString,
  exportCanvasImage,
  formatFileSize,
} from '@/engines/export-engine/imageExport';
import { loadBrandKit, saveBrandKit } from '@/engines/storage/brandKit';

type IconKey =
  | 'monogram'
  | 'sparkle'
  | 'bolt'
  | 'rocket'
  | 'layers'
  | 'terminal'
  | 'diamond'
  | 'orbit'
  | 'shield'
  | 'flame';

type LayoutMode = 'horizontal' | 'stacked' | 'badge' | 'icon-only';
type ShapeMode = 'squircle' | 'circle' | 'hex' | 'none';
type FillMode = 'gradient' | 'solid' | 'outline';
type BgMode = 'transparent' | 'light' | 'white' | 'dark';
type FontMode = 'display' | 'sans' | 'serif' | 'mono';

const ICON_OPTIONS: { id: IconKey; label: string }[] = [
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'rocket', label: 'Rocket' },
  { id: 'layers', label: 'Layers' },
  { id: 'terminal', label: 'Code' },
  { id: 'diamond', label: 'Gem' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'shield', label: 'Shield' },
  { id: 'flame', label: 'Flame' },
  { id: 'monogram', label: 'Letters' },
];

const LOGO_PRESETS = [
  {
    label: 'SaaS Glow',
    primary: '#7C3AED',
    accent: '#EC4899',
    text: '#0F172A',
    bg: 'white' as BgMode,
    icon: 'sparkle' as IconKey,
    shape: 'squircle' as ShapeMode,
    fill: 'gradient' as FillMode,
    font: 'display' as FontMode,
    border: false,
  },
  {
    label: 'Neo-Brutal',
    primary: '#C9A7F5',
    accent: '#FFE58F',
    text: '#171717',
    bg: 'light' as BgMode,
    icon: 'bolt' as IconKey,
    shape: 'squircle' as ShapeMode,
    fill: 'solid' as FillMode,
    font: 'display' as FontMode,
    border: true,
  },
  {
    label: 'Dark AI',
    primary: '#06B6D4',
    accent: '#3B82F6',
    text: '#F8FAFC',
    bg: 'dark' as BgMode,
    icon: 'orbit' as IconKey,
    shape: 'circle' as ShapeMode,
    fill: 'gradient' as FillMode,
    font: 'sans' as FontMode,
    border: false,
  },
  {
    label: 'Dev Tool',
    primary: '#10B981',
    accent: '#34D399',
    text: '#F8FAFC',
    bg: 'dark' as BgMode,
    icon: 'terminal' as IconKey,
    shape: 'squircle' as ShapeMode,
    fill: 'outline' as FillMode,
    font: 'mono' as FontMode,
    border: false,
  },
];

const FONT_CSS: Record<FontMode, string> = {
  display: '"Bricolage Grotesque", sans-serif',
  sans: '"Plus Jakarta Sans", sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
};

function drawIconGlyphCanvas(
  ctx: CanvasRenderingContext2D,
  icon: IconKey,
  cx: number,
  cy: number,
  size: number,
  color: string,
  monogram: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = size * 0.34;

  if (icon === 'monogram') {
    ctx.font = `900 ${Math.round(size * 0.42)}px "Bricolage Grotesque", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((monogram || 'MB').slice(0, 2), cx, cy + 2);
  } else if (icon === 'sparkle') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx, cy, cx + r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy + r);
    ctx.quadraticCurveTo(cx, cy, cx - r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy - r);
    ctx.fill();
  } else if (icon === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.15, cy - r);
    ctx.lineTo(cx - r * 0.55, cy + r * 0.1);
    ctx.lineTo(cx + r * 0.05, cy + r * 0.1);
    ctx.lineTo(cx - r * 0.15, cy + r);
    ctx.lineTo(cx + r * 0.55, cy - r * 0.1);
    ctx.lineTo(cx - r * 0.05, cy - r * 0.1);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.85, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.85, cy);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'layers') {
    ctx.lineWidth = Math.max(3, size * 0.075);
    for (let i = -1; i <= 1; i++) {
      const oy = i * r * 0.45;
      ctx.beginPath();
      ctx.moveTo(cx, cy + oy - r * 0.25);
      ctx.lineTo(cx + r * 0.85, cy + oy);
      ctx.lineTo(cx, cy + oy + r * 0.25);
      ctx.lineTo(cx - r * 0.85, cy + oy);
      ctx.closePath();
      if (i === -1) ctx.fill();
      else ctx.stroke();
    }
  } else if (icon === 'terminal') {
    ctx.lineWidth = Math.max(3.5, size * 0.09);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.65, cy - r * 0.45);
    ctx.lineTo(cx - r * 0.1, cy);
    ctx.lineTo(cx - r * 0.65, cy + r * 0.45);
    ctx.moveTo(cx + r * 0.1, cy + r * 0.45);
    ctx.lineTo(cx + r * 0.7, cy + r * 0.45);
    ctx.stroke();
  } else if (icon === 'orbit') {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = Math.max(3, size * 0.07);
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.95, r * 0.42, -0.45, 0, Math.PI * 2);
    ctx.stroke();
  } else if (icon === 'shield') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.95);
    ctx.lineTo(cx + r * 0.8, cy - r * 0.55);
    ctx.quadraticCurveTo(cx + r * 0.8, cy + r * 0.45, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.8, cy + r * 0.45, cx - r * 0.8, cy - r * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'rocket') {
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.7, cy - r * 0.7);
    ctx.quadraticCurveTo(cx + r * 0.85, cy + r * 0.1, cx - r * 0.15, cy + r * 0.6);
    ctx.lineTo(cx - r * 0.6, cy + r * 0.15);
    ctx.quadraticCurveTo(cx - r * 0.1, cy - r * 0.85, cx + r * 0.7, cy - r * 0.7);
    ctx.fill();
  } else if (icon === 'flame') {
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.1, cy - r * 0.95);
    ctx.quadraticCurveTo(cx + r * 0.9, cy - r * 0.1, cx + r * 0.6, cy + r * 0.65);
    ctx.quadraticCurveTo(cx, cy + r * 1.05, cx - r * 0.6, cy + r * 0.65);
    ctx.quadraticCurveTo(cx - r * 0.9, cy - r * 0.05, cx - r * 0.25, cy - r * 0.55);
    ctx.quadraticCurveTo(cx - r * 0.1, cy - r * 0.15, cx + r * 0.1, cy - r * 0.95);
    ctx.fill();
  }
  ctx.restore();
}

export const LogoMakerTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [brandName, setBrandName] = useState('Makebun');
  const [tagline, setTagline] = useState('CREATE LOCAL. SHIP FAST.');
  const [monogram, setMonogram] = useState('MB');
  const [icon, setIcon] = useState<IconKey>('sparkle');
  const [layout, setLayout] = useState<LayoutMode>('horizontal');
  const [shape, setShape] = useState<ShapeMode>('squircle');
  const [fillMode, setFillMode] = useState<FillMode>('gradient');
  const [bgMode, setBgMode] = useState<BgMode>('white');
  const [fontMode, setFontMode] = useState<FontMode>('display');
  const [showBorder, setShowBorder] = useState(false);

  const [primaryColor, setPrimaryColor] = useState('#7C3AED');
  const [accentColor, setAccentColor] = useState('#EC4899');
  const [textColor, setTextColor] = useState('#0F172A');

  const [iconSize, setIconSize] = useState(112);
  const [fontSize, setFontSize] = useState(64);
  const [gap, setGap] = useState(26);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [savedKit, setSavedKit] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Customize icon, layout, colors, and export transparent PNG or crisp vector SVG.'
  );

  const renderCanvas = useCallback(
    (canvas: HTMLCanvasElement) => {
      const isSquare = layout === 'icon-only';
      canvas.width = isSquare ? 512 : 960;
      canvas.height = isSquare ? 512 : 540;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (bgMode !== 'transparent') {
        ctx.fillStyle =
          bgMode === 'dark' ? '#0F172A' : bgMode === 'light' ? '#FAF7F2' : '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      const drawMark = (cx: number, cy: number, size: number) => {
        const half = size / 2;
        const grad = ctx.createLinearGradient(cx - half, cy - half, cx + half, cy + half);
        grad.addColorStop(0, primaryColor);
        grad.addColorStop(1, accentColor);

        if (shape !== 'none') {
          ctx.beginPath();
          if (shape === 'circle') {
            ctx.arc(cx, cy, half, 0, Math.PI * 2);
          } else if (shape === 'hex') {
            for (let i = 0; i < 6; i++) {
              const a = (Math.PI / 3) * i - Math.PI / 6;
              const px = cx + half * Math.cos(a);
              const py = cy + half * Math.sin(a);
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
          } else {
            drawRoundedRectPath(ctx, cx - half, cy - half, size, size, size * 0.26);
          }

          if (fillMode === 'outline') {
            ctx.lineWidth = Math.max(4, size * 0.055);
            ctx.strokeStyle = primaryColor;
            ctx.stroke();
          } else {
            ctx.fillStyle = fillMode === 'gradient' ? grad : primaryColor;
            ctx.fill();
            if (showBorder) {
              ctx.lineWidth = 4;
              ctx.strokeStyle = '#171717';
              ctx.stroke();
            }
          }
        }

        const glyphColor =
          shape === 'none' || fillMode === 'outline' ? primaryColor : '#FFFFFF';
        drawIconGlyphCanvas(ctx, icon, cx, cy, size, glyphColor, monogram);
      };

      if (layout === 'icon-only') {
        drawMark(256, 256, iconSize * 2.2);
        return;
      }

      const fontFam = FONT_CSS[fontMode];
      ctx.font = `900 ${fontSize}px ${fontFam}`;
      const textWidth = ctx.measureText(brandName || 'Makebun').width;
      const hasTagline = tagline.trim().length > 0;

      if (layout === 'stacked') {
        const markY = hasTagline ? 190 : 210;
        drawMark(480, markY, iconSize);
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${fontSize}px ${fontFam}`;
        ctx.fillText(brandName || 'Makebun', 480, markY + iconSize / 2 + gap + fontSize * 0.4);
        if (hasTagline) {
          ctx.fillStyle = bgMode === 'dark' ? '#94A3B8' : '#64748B';
          ctx.font = `700 16px "Plus Jakarta Sans", sans-serif`;
          ctx.fillText(
            tagline.trim(),
            480,
            markY + iconSize / 2 + gap + fontSize * 0.95 + 16
          );
        }
        return;
      }

      const totalW = iconSize + gap + textWidth;
      const startX = (960 - totalW) / 2;
      const markCx = startX + iconSize / 2;
      const cy = 270;

      if (layout === 'badge') {
        const padX = 36;
        const padY = 24;
        const boxW = totalW + padX * 2;
        const boxH = Math.max(iconSize, fontSize + 24) + padY * 2;
        drawRoundedRectPath(ctx, 480 - boxW / 2, cy - boxH / 2, boxW, boxH, 999);
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      drawMark(markCx, cy, iconSize);

      const textX = startX + iconSize + gap;
      ctx.fillStyle = textColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${fontSize}px ${fontFam}`;
      ctx.fillText(brandName || 'Makebun', textX, hasTagline ? cy - 12 : cy);

      if (hasTagline) {
        ctx.fillStyle = bgMode === 'dark' ? '#94A3B8' : '#64748B';
        ctx.font = `700 15px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(tagline.trim(), textX + 2, cy + fontSize * 0.45 + 10);
      }
    },
    [
      brandName,
      tagline,
      monogram,
      icon,
      layout,
      shape,
      fillMode,
      bgMode,
      fontMode,
      showBorder,
      primaryColor,
      accentColor,
      textColor,
      iconSize,
      fontSize,
      gap,
    ]
  );

  useEffect(() => {
    if (canvasRef.current) renderCanvas(canvasRef.current);
  }, [renderCanvas]);

  const buildSvgString = (): string => {
    const w = layout === 'icon-only' ? 512 : 960;
    const h = layout === 'icon-only' ? 512 : 540;
    const bgRect =
      bgMode === 'transparent'
        ? ''
        : `<rect width="${w}" height="${h}" fill="${
            bgMode === 'dark' ? '#0F172A' : bgMode === 'light' ? '#FAF7F2' : '#FFFFFF'
          }" />`;

    const markSize = layout === 'icon-only' ? iconSize * 2.2 : iconSize;
    const cx = layout === 'icon-only' ? 256 : layout === 'stacked' ? 480 : 320;
    const cy = layout === 'icon-only' ? 256 : layout === 'stacked' ? 190 : 270;
    const half = markSize / 2;

    const markShape =
      shape === 'none'
        ? ''
        : shape === 'circle'
          ? `<circle cx="${cx}" cy="${cy}" r="${half}" fill="${
              fillMode === 'outline' ? 'none' : fillMode === 'gradient' ? 'url(#g)' : primaryColor
            }" stroke="${fillMode === 'outline' ? primaryColor : showBorder ? '#171717' : 'none'}" stroke-width="${
              fillMode === 'outline' ? 6 : 4
            }" />`
          : `<rect x="${cx - half}" y="${cy - half}" width="${markSize}" height="${markSize}" rx="${
              markSize * 0.26
            }" fill="${
              fillMode === 'outline' ? 'none' : fillMode === 'gradient' ? 'url(#g)' : primaryColor
            }" stroke="${fillMode === 'outline' ? primaryColor : showBorder ? '#171717' : 'none'}" stroke-width="${
              fillMode === 'outline' ? 6 : 4
            }" />`;

    const textEl =
      layout === 'icon-only'
        ? ''
        : `<text x="${layout === 'stacked' ? 480 : cx + half + gap}" y="${
            layout === 'stacked' ? cy + half + gap + fontSize * 0.5 : cy + 16
          }" text-anchor="${
            layout === 'stacked' ? 'middle' : 'start'
          }" font-family="sans-serif" font-weight="900" font-size="${fontSize}" fill="${textColor}">${brandName}</text>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${primaryColor}" />
      <stop offset="100%" stop-color="${accentColor}" />
    </linearGradient>
  </defs>
  ${bgRect}
  ${markShape}
  ${textEl}
</svg>`;
  };

  const handleExportPng = async () => {
    if (!canvasRef.current) return;
    const res = await exportCanvasImage(canvasRef.current, `${brandName || 'logo'}-makebun`, 'png');
    setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
  };

  const handleSaveToBrandKit = () => {
    const existing = loadBrandKit();
    const logoUrl = canvasRef.current?.toDataURL('image/png') ?? existing.logoDataUrl;
    saveBrandKit({
      ...existing,
      brandName: brandName || existing.brandName,
      primaryColor,
      accentColor,
      logoDataUrl: logoUrl,
    });
    setSavedKit(true);
    setStatusMessage(`Saved "${brandName}" to Global Brand Kit!`);
    setTimeout(() => setSavedKit(false), 1800);
  };

  const controls = (
    <>
      <ControlSection title="1-Click Styles">
        <div className="grid grid-cols-2 gap-1.5">
          {LOGO_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setPrimaryColor(p.primary);
                setAccentColor(p.accent);
                setTextColor(p.text);
                setBgMode(p.bg);
                setIcon(p.icon);
                setShape(p.shape);
                setFillMode(p.fill);
                setFontMode(p.font);
                setShowBorder(p.border);
              }}
              className="py-1.5 px-2 rounded-none text-[11px] font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] hover:bg-[var(--bun-yellow)] transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>
      </ControlSection>

      <ControlSection title="Brand Text">
        <div className="space-y-1.5">
          <input
            type="text"
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Brand name"
            className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
          />
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Optional tagline..."
            className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-semibold"
          />
          {icon === 'monogram' && (
            <input
              type="text"
              maxLength={2}
              value={monogram}
              onChange={(e) => setMonogram(e.target.value.toUpperCase())}
              placeholder="2 letters"
              className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
            />
          )}
        </div>
      </ControlSection>

      <ControlSection title="Symbol & Shape">
        <div className="grid grid-cols-5 gap-1 mb-2">
          {ICON_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setIcon(opt.id)}
              className={`py-1.5 rounded-none text-[10px] font-bold border-[1.5px] ${
                icon === opt.id
                  ? 'bg-[var(--bun-yellow)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1 mb-2">
          {(['squircle', 'circle', 'hex', 'none'] as ShapeMode[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setShape(s)}
              className={`py-1 rounded-none text-[10px] font-bold capitalize border-[1.5px] ${
                shape === s
                  ? 'bg-[var(--bun-mint)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(['gradient', 'solid', 'outline'] as FillMode[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFillMode(f)}
              className={`py-1 rounded-none text-[10px] font-bold capitalize border-[1.5px] ${
                fillMode === f
                  ? 'bg-[var(--bun-lavender)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </ControlSection>

      <ControlSection title="Layout & Background">
        <div className="grid grid-cols-2 gap-1.5 mb-2">
          {(
            [
              { id: 'horizontal', label: 'Horizontal' },
              { id: 'stacked', label: 'Stacked' },
              { id: 'badge', label: 'Pill Badge' },
              { id: 'icon-only', label: 'Icon Only' },
            ] as const
          ).map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLayout(l.id)}
              className={`py-1.5 rounded-none text-[11px] font-bold border-[1.5px] ${
                layout === l.id
                  ? 'bg-[var(--bun-yellow)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1">
          {(['transparent', 'white', 'light', 'dark'] as BgMode[]).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => {
                setBgMode(b);
                setTextColor(b === 'dark' ? '#F8FAFC' : '#0F172A');
              }}
              className={`py-1 rounded-none text-[10px] font-bold capitalize border-[1.5px] ${
                bgMode === b
                  ? 'bg-[var(--bun-mint)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {b === 'transparent' ? 'Clear' : b}
            </button>
          ))}
        </div>
      </ControlSection>

      <ControlSection title="Colors & Sizing">
        <div className="grid grid-cols-3 gap-2 text-[11px] font-bold mb-2">
          <label className="flex flex-col gap-1">
            <span>Primary</span>
            <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="w-full h-7 rounded cursor-pointer" />
          </label>
          <label className="flex flex-col gap-1">
            <span>Accent</span>
            <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="w-full h-7 rounded cursor-pointer" />
          </label>
          <label className="flex flex-col gap-1">
            <span>Text</span>
            <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="w-full h-7 rounded cursor-pointer" />
          </label>
        </div>
        <RangeControl label="Icon Size" value={iconSize} min={64} max={180} unit="px" onChange={setIconSize} />
        <RangeControl label="Text Size" value={fontSize} min={32} max={104} unit="px" onChange={setFontSize} />
        <RangeControl label="Spacing" value={gap} min={10} max={64} unit="px" onChange={setGap} />
      </ControlSection>

      <ControlSection title="Export & Brand Kit">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              downloadSvgString(buildSvgString(), `${brandName || 'logo'}-makebun`);
              setStatusMessage('Downloaded vector SVG');
            }}
            className="w-full py-2 rounded-none text-xs font-extrabold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-muted)] text-[var(--bun-text)]"
          >
            Download Vector SVG
          </button>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(buildSvgString());
              setCopiedSvg(true);
              setTimeout(() => setCopiedSvg(false), 1400);
            }}
            className="w-full py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] inline-flex items-center justify-center gap-1.5"
          >
            {copiedSvg ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedSvg ? 'Copied SVG!' : 'Copy SVG Code'}
          </button>
          <button
            type="button"
            onClick={handleSaveToBrandKit}
            className="w-full py-2 rounded-none text-xs font-extrabold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-yellow)] text-[#171717] inline-flex items-center justify-center gap-1.5"
          >
            {savedKit ? <Check className="w-3.5 h-3.5" /> : <Palette className="w-3.5 h-3.5" />}
            {savedKit ? 'Saved to Brand Kit!' : 'Save to Global Brand Kit'}
          </button>
        </div>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel="Export PNG"
      onExport={() => void handleExportPng()}
      statusMessage={statusMessage}
      controls={controls}
    >
      <div
        className="rounded-none p-1 border-[1.5px] border-[var(--bun-border)] bun-shadow-md"
        style={
          bgMode === 'transparent'
            ? {
                background:
                  'repeating-conic-gradient(#e5e5e5 0% 25%, #ffffff 0% 50%) 50% / 16px 16px',
              }
            : undefined
        }
      >
        <canvas
          ref={canvasRef}
          className="max-w-full max-h-[72vh] rounded-none object-contain"
        />
      </div>
    </EditorShell>
  );
};
