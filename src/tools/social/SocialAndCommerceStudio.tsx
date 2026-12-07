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

const SOCIAL_SPECS: Record<
  string,
  { w: number; h: number; headline: string; sub: string; badge: string; price: string; backdrop: string }
> = {
  'youtube-banner-maker': { w: 1280, h: 720, headline: 'MAKEBUN CREATORS', sub: 'New tutorials every Tuesday · Subscribe!', badge: 'CHANNEL', price: '', backdrop: 'lavender-dream' },
  'x-post-designer': { w: 1200, h: 675, headline: 'Stop paying $30/mo for simple edits.', sub: 'Use 115+ free browser tools at makebun.site', badge: 'THREAD 🧵', price: '', backdrop: 'peach-sunrise' },
  'x-header-maker': { w: 1500, h: 500, headline: 'One creative studio. A world of tools.', sub: '@makebun_site · 100% browser-local', badge: 'FREE FOREVER', price: '', backdrop: 'lavender-dream' },
  'linkedin-banner-maker': { w: 1584, h: 396, headline: 'Helping creators ship faster.', sub: 'Design · Motion · Video · Presentations', badge: 'OPEN TO COLLAB', price: '', backdrop: 'mint-breeze' },
  'facebook-cover-maker': { w: 1200, h: 456, headline: 'Welcome to Our Studio', sub: 'Weekly templates, guides & free resources.', badge: 'COMMUNITY', price: '', backdrop: 'berry-pop' },
  'pinterest-pin-maker': { w: 1000, h: 1500, headline: '10 Free Design Tricks You Should Try Today', sub: 'Save this pin for your next creative project!', badge: 'DESIGN TIPS', price: '', backdrop: 'peach-sunrise' },
  'meme-generator': { w: 1000, h: 1000, headline: 'WHEN THE EXPORT WORKS', sub: 'WITHOUT SIGNING UP FOR AN ACCOUNT', badge: 'TOP TEXT', price: '', backdrop: 'warm-cream' },
  'product-card-maker': { w: 1080, h: 1080, headline: 'Brioche Desk Lamp', sub: 'Warm ambient LED · Rechargeable USB-C', badge: 'BESTSELLER', price: '$49', backdrop: 'mint-breeze' },
  'pricing-card-maker': { w: 960, h: 1080, headline: 'Pro Studio Plan', sub: '✓ Unlimited exports\n✓ 4K video & GIF\n✓ Zero watermarks\n✓ 100% local privacy', badge: 'MOST POPULAR', price: '$0/mo', backdrop: 'lavender-dream' },
  'sale-announcement-maker': { w: 1080, h: 1080, headline: 'FLASH SALE', sub: 'Use code MAKEBUN50 at checkout · Ends tonight', badge: '50% OFF', price: 'LIMITED', backdrop: 'sunset-pro' },
  'testimonial-card-maker': { w: 1200, h: 675, headline: '“Hands down the fastest creative toolset on the web.”', sub: 'Alex Rivera · Product Designer', badge: '★★★★★ 5.0', price: '', backdrop: 'warm-cream' },
  'newsletter-graphic-maker': { w: 1200, h: 600, headline: 'The Sunday Creative Brief', sub: 'Issue #42 · 5 browser workflows that save hours', badge: 'NEWSLETTER', price: '', backdrop: 'peach-sunrise' },
};

export const SocialAndCommerceStudio: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spec = SOCIAL_SPECS[tool.id] ?? SOCIAL_SPECS['x-post-designer'];

  const isMeme = tool.id === 'meme-generator';
  const isPricing = tool.id === 'pricing-card-maker';
  const isProduct = tool.id === 'product-card-maker';
  const isYtBanner = tool.id === 'youtube-banner-maker';

  const [backdropId, setBackdropId] = useState(spec.backdrop);
  const [customGrad, setCustomGrad] = useState({ enabled: false, color1: '#C9A7F5', color2: '#FFC5A8', angle: 135 });
  const [fontFamily, setFontFamily] = useState<FontFamilyChoice>('display');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');
  const [textColor, setTextColor] = useState('#171717');
  const [badge, setBadge] = useState(spec.badge);
  const [headline, setHeadline] = useState(spec.headline);
  const [subtext, setSubtext] = useState(spec.sub);
  const [priceTag, setPriceTag] = useState(spec.price);
  const [fontSize, setFontSize] = useState(isMeme ? 64 : 58);
  const [showSafeZone, setShowSafeZone] = useState(isYtBanner);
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
    (canvas: HTMLCanvasElement, withGuides = true) => {
      canvas.width = spec.w;
      canvas.height = spec.h;
      const ctx = canvas.getContext('2d')!;
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];

      paintCustomOrPresetBackdrop(ctx, spec.w, spec.h, backdrop, customGrad);
      const isDark = backdropId === 'midnight' || backdropId === 'ocean-deep';
      const fg = isDark ? '#F7F4ED' : textColor;

      if (isMeme) {
        if (uploadedImg) {
          const s = Math.max(spec.w / uploadedImg.width, spec.h / uploadedImg.height);
          ctx.drawImage(
            uploadedImg,
            (spec.w - uploadedImg.width * s) / 2,
            (spec.h - uploadedImg.height * s) / 2,
            uploadedImg.width * s,
            uploadedImg.height * s
          );
        }
        ctx.font = `900 ${fontSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#000000';
        ctx.fillStyle = '#FFFFFF';
        ctx.lineJoin = 'round';

        ctx.textBaseline = 'top';
        wrapCanvasText(ctx, headline.toUpperCase(), spec.w - 80).forEach((l, i) => {
          ctx.strokeText(l, spec.w / 2, 40 + i * (fontSize * 1.1));
          ctx.fillText(l, spec.w / 2, 40 + i * (fontSize * 1.1));
        });

        ctx.textBaseline = 'bottom';
        const botLines = wrapCanvasText(ctx, subtext.toUpperCase(), spec.w - 80);
        botLines.forEach((l, i) => {
          const y = spec.h - 40 - (botLines.length - 1 - i) * (fontSize * 1.1);
          ctx.strokeText(l, spec.w / 2, y);
          ctx.fillText(l, spec.w / 2, y);
        });
        return;
      }

      if (isPricing || isProduct) {
        const cw = Math.round(spec.w * 0.78);
        const ch = Math.round(spec.h * 0.8);
        const cx = (spec.w - cw) / 2;
        const cy = (spec.h - ch) / 2;

        drawRoundedRectPath(ctx, cx + 10, cy + 10, cw, ch, 28);
        ctx.fillStyle = '#242424';
        ctx.fill();

        drawRoundedRectPath(ctx, cx, cy, cw, ch, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#242424';
        ctx.stroke();

        const pad = 44;
        let y = cy + pad;

        if (badge.trim()) {
          ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
          const bw = ctx.measureText(badge).width + 34;
          drawRoundedRectPath(ctx, cx + pad, y, bw, 38, 19);
          ctx.fillStyle = '#FFE58F';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = '#171717';
          ctx.textBaseline = 'middle';
          ctx.fillText(badge, cx + pad + 17, y + 19);
          y += 64;
        }

        if (isProduct && uploadedImg) {
          const ih = Math.round(ch * 0.36);
          ctx.save();
          drawRoundedRectPath(ctx, cx + pad, y, cw - pad * 2, ih, 18);
          ctx.clip();
          const s = Math.max((cw - pad * 2) / uploadedImg.width, ih / uploadedImg.height);
          ctx.drawImage(uploadedImg, cx + pad, y, uploadedImg.width * s, uploadedImg.height * s);
          ctx.restore();
          y += ih + 28;
        }

        ctx.fillStyle = '#171717';
        ctx.font = `900 ${fontSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textBaseline = 'top';
        ctx.fillText(headline, cx + pad, y, cw - pad * 2);
        y += fontSize + 14;

        if (priceTag.trim()) {
          ctx.fillStyle = '#7C3AED';
          ctx.font = '900 54px "Bricolage Grotesque", sans-serif';
          ctx.fillText(priceTag, cx + pad, y);
          y += 72;
        }

        ctx.fillStyle = '#626262';
        ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
        wrapCanvasText(ctx, subtext, cw - pad * 2).forEach((l) => {
          ctx.fillText(l, cx + pad, y);
          y += 40;
        });
        return;
      }

      // Standard banner / pin / post / card
      const padX = Math.round(spec.w * 0.08);
      let curY = Math.round(spec.h * 0.22);
      if (spec.h < 520) curY = Math.round(spec.h * 0.16);

      if (badge.trim()) {
        ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
        const bw = ctx.measureText(badge).width + 36;
        drawRoundedRectPath(ctx, padX, curY, bw, 38, 19);
        ctx.fillStyle = '#FFE58F';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
        ctx.fillStyle = '#171717';
        ctx.textBaseline = 'middle';
        ctx.fillText(badge, padX + 18, curY + 19);
        curY += 62;
      }

      ctx.fillStyle = fg;
      ctx.font = `900 ${fontSize}px ${FONT_FAMILY_CSS[fontFamily]}`;
      ctx.textAlign = textAlign;
      ctx.textBaseline = 'top';
      const drawX =
        textAlign === 'center'
          ? spec.w / 2
          : textAlign === 'right'
            ? spec.w - padX
            : padX;
      const lines = wrapCanvasText(ctx, headline, spec.w - padX * 2);
      for (const l of lines) {
        ctx.fillText(l, drawX, curY);
        curY += fontSize * 1.12;
      }

      ctx.fillStyle = isDark ? 'rgba(247,244,237,0.8)' : 'rgba(23,23,23,0.78)';
      ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
      wrapCanvasText(ctx, subtext, spec.w - padX * 2).forEach((l) => {
        ctx.fillText(l, drawX, curY + 12);
        curY += 34;
      });

      if (withGuides && showSafeZone && isYtBanner) {
        ctx.save();
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.strokeRect(spec.w * 0.2, spec.h * 0.34, spec.w * 0.6, spec.h * 0.32);
        ctx.restore();
      }
    },
    [spec, backdropId, customGrad, fontFamily, textAlign, textColor, isMeme, isPricing, isProduct, isYtBanner, uploadedImg, fontSize, headline, subtext, badge, priceTag, showSafeZone]
  );

  useEffect(() => {
    if (canvasRef.current) renderCanvas(canvasRef.current, true);
  }, [renderCanvas]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const off = document.createElement('canvas');
      renderCanvas(off, false);
      const res = await exportCanvasImage(off, tool.slug, format, 0.92);
      setStatusMessage(`Exported ${res.filename} (${off.width}×${off.height}, ${formatFileSize(res.sizeBytes)})`);
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Backdrop">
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
      </ControlSection>
      <ControlSection title="Typography">
        <FontAndAlignControls
          font={fontFamily}
          align={textAlign}
          textColor={textColor}
          onFontChange={setFontFamily}
          onAlignChange={setTextAlign}
          onTextColorChange={setTextColor}
        />
      </ControlSection>
      <ControlSection title="Content">
        {!isMeme && (
          <input
            type="text"
            value={badge}
            onChange={(e) => setBadge(e.target.value)}
            placeholder="Badge..."
            className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold mb-1.5"
          />
        )}
        <textarea
          rows={2}
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold mb-1.5"
        />
        <textarea
          rows={3}
          value={subtext}
          onChange={(e) => setSubtext(e.target.value)}
          className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs mb-1.5"
        />
        {(isPricing || isProduct || tool.id === 'sale-announcement-maker') && (
          <input
            type="text"
            value={priceTag}
            onChange={(e) => setPriceTag(e.target.value)}
            placeholder="Price / Tag..."
            className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
          />
        )}
        <RangeControl label="Font Size" value={fontSize} min={28} max={96} unit="px" onChange={setFontSize} />
        {isYtBanner && (
          <label className="flex items-center gap-2 text-xs font-semibold pt-1 cursor-pointer">
            <input type="checkbox" checked={showSafeZone} onChange={(e) => setShowSafeZone(e.target.checked)} className="accent-[#FF4F00]" />
            Show YouTube safe zone
          </label>
        )}
      </ControlSection>
      <ControlSection title="Export">
        <FormatScaleControls format={format} onFormatChange={setFormat} />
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
