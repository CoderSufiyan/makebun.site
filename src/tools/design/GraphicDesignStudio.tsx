import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import {
  BackdropPicker,
  ControlSection,
  CustomGradientControls,
  FontAndAlignControls,
  FormatScaleControls,
  RangeControl,
  TemplatePresetsBar,
} from '@/components/editor/SharedControls';
import {
  BACKDROP_PRESETS,
  FONT_FAMILY_CSS,
  drawRoundedRectPath,
  paintCustomOrPresetBackdrop,
  wrapCanvasText,
  type FontFamilyChoice,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
  type ImageExportFormat,
} from '@/engines/export-engine/imageExport';
import { exportCanvasesToPdf } from '@/engines/export-engine/pdfExport';

type DesignStyle = 'neo-brutal' | 'editorial' | 'minimal' | 'bold-dark' | 'retro';

const PRESET_MAP: Record<
  string,
  { w: number; h: number; title: string; subtitle: string; badge: string; footer: string; backdrop: string }
> = {
  'poster-maker': { w: 900, h: 1200, title: 'DESIGN FEST 2026', subtitle: 'A celebration of independent creators & browser tools.', badge: 'OCT 24 · LIVE', footer: 'makebun.site · Free Entry', backdrop: 'lavender-dream' },
  'flyer-maker': { w: 960, h: 1200, title: 'CREATOR WORKSHOP', subtitle: 'Learn motion graphics, UI mockups & video editing in 1 hour.', badge: 'THIS SATURDAY', footer: 'Room 402 · Open to all', backdrop: 'peach-sunrise' },
  'banner-designer': { w: 1280, h: 640, title: 'Build Faster. Ship Free.', subtitle: '65+ creative browser tools with zero watermarks.', badge: 'NEW RELEASE', footer: 'makebun.site', backdrop: 'mint-breeze' },
  'business-card-maker': { w: 1050, h: 600, title: 'Sufiyan Khan', subtitle: 'Founder & Creative Technologist\nhello@makebun.site · @makebun_site', badge: 'MAKEBUN', footer: 'makebun.site', backdrop: 'warm-cream' },
  'invitation-maker': { w: 900, h: 1200, title: 'You’re Invited!', subtitle: 'Join us for Demo Night & Pizza\nFriday, 7:00 PM · Studio Loft', badge: 'RSVP', footer: 'Bring your laptop & ideas', backdrop: 'berry-pop' },
  'greeting-cards': { w: 900, h: 1200, title: 'Happy Birthday!', subtitle: 'Wishing you a year full of creativity, joy, and big wins.', badge: '🎉 CELEBRATE', footer: 'Sent with Makebun', backdrop: 'peach-sunrise' },
  'certificate-maker': { w: 1280, h: 900, title: 'Certificate of Achievement', subtitle: 'Proudly presented to\nALEXANDER MORGAN\nfor completing the Creative Studio Bootcamp.', badge: 'OFFICIAL AWARD', footer: 'Issued Dec 2026 · Makebun Academy', backdrop: 'warm-cream' },
  'menu-designer': { w: 900, h: 1200, title: 'BUN & BREW CAFE', subtitle: 'Matcha Latte — $5\nBrioche Bun — $4\nCold Brew — $4.50\nAlmond Croissant — $5', badge: 'DAILY MENU', footer: 'Open 8am – 6pm · 100% Fresh', backdrop: 'warm-cream' },
  'magazine-cover-maker': { w: 900, h: 1200, title: 'CREATIVE', subtitle: 'THE FUTURE OF BROWSER TOOLS\nInside: How 115 free tools changed everything', badge: 'ISSUE 01 · DEC', footer: '$0.00 · FREE EDITION', backdrop: 'sunset-pro' },
  'book-cover-maker': { w: 900, h: 1350, title: 'THE LOCAL-FIRST WEB', subtitle: 'Building fast, private creative software in the browser.', badge: 'A PRACTICAL GUIDE', footer: 'By Makebun Press', backdrop: 'ocean-deep' },
  'album-cover-maker': { w: 1080, h: 1080, title: 'MIDNIGHT SYNTH', subtitle: 'TRACK 01–12 · DELUXE', badge: 'STEREO LP', footer: 'PRODUCED IN BROWSER', backdrop: 'midnight' },
  'wallpaper-generator': { w: 1440, h: 900, title: 'STAY CURIOUS.', subtitle: 'Make cool stuff. For free.', badge: '✦ WALLPAPER', footer: 'makebun.site', backdrop: 'lavender-dream' },
};

export const GraphicDesignStudio: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const preset = PRESET_MAP[tool.id] ?? PRESET_MAP['poster-maker'];

  const [style, setStyle] = useState<DesignStyle>('neo-brutal');
  const [backdropId, setBackdropId] = useState(preset.backdrop);
  const [customGrad, setCustomGrad] = useState({ enabled: false, color1: '#C9A7F5', color2: '#FFC5A8', angle: 135 });
  const [fontFamily, setFontFamily] = useState<FontFamilyChoice>('display');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>(
    tool.id === 'certificate-maker' ? 'center' : 'left'
  );
  const [textColor, setTextColor] = useState('#171717');
  const [badge, setBadge] = useState(preset.badge);
  const [title, setTitle] = useState(preset.title);
  const [subtitle, setSubtitle] = useState(preset.subtitle);
  const [footer, setFooter] = useState(preset.footer);
  const [accentColor, setAccentColor] = useState('#FFE58F');
  const [titleSize, setTitleSize] = useState(68);
  const [borderFrame, setBorderFrame] = useState(true);
  const [patternDots, setPatternDots] = useState(true);
  const [uploadedImg, setUploadedImg] = useState<HTMLImageElement | null>(null);
  const [hasEnteredCanvas, setHasEnteredCanvas] = useState(() => Boolean(initialFile));

  const [format, setFormat] = useState<ImageExportFormat>('png');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      setUploadedImg(img);
      setHasEnteredCanvas(true);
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

  const renderCanvas = useCallback(
    (canvas: HTMLCanvasElement) => {
      canvas.width = preset.w;
      canvas.height = preset.h;
      const ctx = canvas.getContext('2d')!;
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];

      paintCustomOrPresetBackdrop(ctx, preset.w, preset.h, backdrop, customGrad);

      const isDark =
        style === 'bold-dark' || backdropId === 'midnight' || backdropId === 'ocean-deep';
      if (style === 'bold-dark') {
        ctx.fillStyle = '#15141A';
        ctx.fillRect(0, 0, preset.w, preset.h);
      }

      const fg = isDark ? '#F7F4ED' : textColor;

      if (patternDots) {
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(23,23,23,0.08)';
        for (let x = 32; x < preset.w; x += 42) {
          for (let y = 32; y < preset.h; y += 42) {
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      const margin = Math.round(Math.min(preset.w, preset.h) * 0.06);

      if (borderFrame) {
        drawRoundedRectPath(
          ctx,
          margin,
          margin,
          preset.w - margin * 2,
          preset.h - margin * 2,
          28
        );
        ctx.fillStyle =
          style === 'editorial' || style === 'minimal'
            ? isDark
              ? 'rgba(30,28,36,0.9)'
              : 'rgba(255,255,255,0.9)'
            : 'rgba(255,255,255,0.22)';
        ctx.fill();
        ctx.lineWidth = style === 'neo-brutal' ? 5 : 2.5;
        ctx.strokeStyle = isDark ? '#F7F4ED' : '#242424';
        ctx.stroke();
      }

      const innerPad = margin + 48;
      let cursorY = innerPad;

      // Badge
      if (badge.trim()) {
        ctx.font = '900 20px "Plus Jakarta Sans", sans-serif';
        const bw = ctx.measureText(badge).width + 40;
        drawRoundedRectPath(ctx, innerPad, cursorY, bw, 44, 22);
        ctx.fillStyle = accentColor;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
        ctx.fillStyle = '#171717';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(badge, innerPad + 20, cursorY + 22);
        cursorY += 78;
      }

      // Optional uploaded photo in middle/right
      if (uploadedImg) {
        const boxW = preset.w - innerPad * 2;
        const boxH = Math.min(preset.h * 0.36, 360);
        ctx.save();
        drawRoundedRectPath(ctx, innerPad, cursorY, boxW, boxH, 20);
        ctx.clip();
        const s = Math.max(boxW / uploadedImg.width, boxH / uploadedImg.height);
        ctx.drawImage(
          uploadedImg,
          innerPad + (boxW - uploadedImg.width * s) / 2,
          cursorY + (boxH - uploadedImg.height * s) / 2,
          uploadedImg.width * s,
          uploadedImg.height * s
        );
        ctx.restore();
        drawRoundedRectPath(ctx, innerPad, cursorY, boxW, boxH, 20);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
        cursorY += boxH + 34;
      }

      // Title
      ctx.fillStyle = fg;
      ctx.font = `900 ${titleSize}px ${FONT_FAMILY_CSS[fontFamily]}`;
      ctx.textAlign = textAlign;
      ctx.textBaseline = 'top';
      const tx =
        textAlign === 'center'
          ? preset.w / 2
          : textAlign === 'right'
            ? preset.w - innerPad
            : innerPad;
      const lines = wrapCanvasText(ctx, title, preset.w - innerPad * 2);
      for (const line of lines) {
        ctx.fillText(line, tx, cursorY);
        cursorY += titleSize * 1.12;
      }

      // Subtitle
      cursorY += 18;
      ctx.fillStyle = isDark ? 'rgba(247,244,237,0.82)' : 'rgba(23,23,23,0.78)';
      ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
      const subLines = wrapCanvasText(ctx, subtitle, preset.w - innerPad * 2);
      for (const line of subLines) {
        ctx.fillText(line, tx, cursorY);
        cursorY += 40;
      }

      // Footer
      if (footer.trim()) {
        ctx.fillStyle = fg;
        ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
        ctx.textBaseline = 'bottom';
        ctx.fillText(footer, tx, preset.h - margin - 32);
      }
    },
    [
      preset,
      backdropId,
      style,
      patternDots,
      borderFrame,
      badge,
      accentColor,
      uploadedImg,
      title,
      titleSize,
      subtitle,
      footer,
      customGrad,
      fontFamily,
      textAlign,
      textColor,
    ]
  );

  useEffect(() => {
    if (canvasRef.current) renderCanvas(canvasRef.current);
  }, [renderCanvas]);

  const handleExport = async () => {
    if (!canvasRef.current) return;
    setIsExporting(true);
    try {
      const res = await exportCanvasImage(canvasRef.current, tool.slug, format, 0.92);
      setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPdf = async () => {
    if (!canvasRef.current) return;
    setIsExporting(true);
    try {
      const res = await exportCanvasesToPdf([canvasRef.current], tool.slug);
      setStatusMessage(`Exported ${tool.slug}.pdf (${formatFileSize(res.sizeBytes)})`);
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <TemplatePresetsBar
        templates={[
          {
            label: 'Demo Night Poster',
            apply: () => {
              setStyle('neo-brutal');
              setBackdropId('lavender-dream');
              setBadge('FRIDAY · 7PM');
              setTitle('CREATOR DEMO NIGHT');
              setSubtitle('Live 5-minute lightning demos, snacks, and open studio.');
              setFooter('Free Entry · makebun.site');
            },
          },
          {
            label: 'Minimal Cafe Menu',
            apply: () => {
              setStyle('editorial');
              setBackdropId('warm-cream');
              setBadge('FRESH DAILY');
              setTitle('BUN & BREW');
              setSubtitle('Matcha Latte — $5\nBrioche Bun — $4\nCold Brew — $4.50');
              setFooter('Open 8am – 6pm');
            },
          },
          {
            label: 'Midnight Album',
            apply: () => {
              setStyle('bold-dark');
              setBackdropId('midnight');
              setBadge('DELUXE LP');
              setTitle('NEON HORIZON');
              setSubtitle('Side A: 01–06 · Side B: 07–12');
              setFooter('STEREO · 33 RPM');
            },
          },
          {
            label: 'Official Certificate',
            apply: () => {
              setStyle('editorial');
              setBackdropId('warm-cream');
              setTextAlign('center');
              setBadge('CERTIFICATE OF EXCELLENCE');
              setTitle('Awarded to Alex Morgan');
              setSubtitle('For outstanding achievement in Creative Design.');
              setFooter('Dec 2026 · Makebun Academy');
            },
          },
        ]}
      />

      <ControlSection title="Design Style">
        <div className="grid grid-cols-3 gap-1">
          {(['neo-brutal', 'editorial', 'minimal', 'bold-dark', 'retro'] as DesignStyle[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStyle(s)}
              className={`py-1 px-1.5 rounded-none text-[10px] font-bold capitalize border-[1.5px] ${
                style === s
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </ControlSection>

      <ControlSection title="Backdrop & Accent">
        <BackdropPicker
          value={backdropId}
          onChange={(id) => {
            setBackdropId(id);
            setCustomGrad((g) => ({ ...g, enabled: false }));
          }}
        />
        <CustomGradientControls
          enabled={customGrad.enabled}
          color1={customGrad.color1}
          color2={customGrad.color2}
          angle={customGrad.angle}
          onChange={(p) => setCustomGrad((g) => ({ ...g, ...p }))}
        />
        <div className="flex items-center justify-between gap-2 pt-2">
          <span className="text-xs font-bold">Badge Color</span>
          <div className="flex gap-1.5">
            {['#FFE58F', '#FFC5A8', '#C9A7F5', '#D5EFD8', '#F8D5E1'].map((c) => (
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

      <ControlSection title="Content">
        <input
          type="text"
          value={badge}
          onChange={(e) => setBadge(e.target.value)}
          placeholder="Badge..."
          className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold mb-1.5"
        />
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title..."
          className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold mb-1.5"
        />
        <textarea
          rows={3}
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Body / Details..."
          className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs mb-1.5"
        />
        <input
          type="text"
          value={footer}
          onChange={(e) => setFooter(e.target.value)}
          placeholder="Footer..."
          className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs"
        />
      </ControlSection>

      <ControlSection title="Typography & Frame">
        <FontAndAlignControls
          font={fontFamily}
          align={textAlign}
          textColor={textColor}
          onFontChange={setFontFamily}
          onAlignChange={setTextAlign}
          onTextColorChange={setTextColor}
        />
        <RangeControl label="Title Size" value={titleSize} min={36} max={110} unit="px" onChange={setTitleSize} />
        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" checked={borderFrame} onChange={(e) => setBorderFrame(e.target.checked)} className="accent-[#FF4F00]" />
          Card border frame
        </label>
        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" checked={patternDots} onChange={(e) => setPatternDots(e.target.checked)} className="accent-[#FF4F00]" />
          Background dot pattern
        </label>
      </ControlSection>

      <ControlSection title="Export">
        <FormatScaleControls format={format} onFormatChange={setFormat} />
        <button
          type="button"
          onClick={() => void handleExportPdf()}
          className="mt-2 w-full py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[#FF4F00] text-white"
        >
          Export Print PDF
        </button>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      uploadLabel="Add Photo"
      exportLabel={`Export ${format.toUpperCase()}`}
      isExporting={isExporting}
      onExport={hasEnteredCanvas ? () => void handleExport() : undefined}
      onReset={hasEnteredCanvas ? () => { setUploadedImg(null); setHasEnteredCanvas(false); } : undefined}
      statusMessage={statusMessage}
      controls={controls}
    >
      {!hasEnteredCanvas ? (
        <ToolDropzoneCard
          accept="image/*"
          title={`Drop a photo to start in ${tool.name}`}
          subtitle="Upload an image or start with a customizable local canvas."
          onFileSelect={(f) => void handleUpload(f)}
          onUseSample={() => setHasEnteredCanvas(true)}
          sampleLabel="Or start with a blank template canvas"
        />
      ) : (
        <canvas
          ref={canvasRef}
          className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
        />
      )}
    </EditorShell>
  );
};
