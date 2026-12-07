import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import {
  BackdropPicker,
  ControlSection,
  FormatScaleControls,
  RangeControl,
  TemplatePresetsBar,
} from '@/components/editor/SharedControls';
import {
  BACKDROP_PRESETS,
  drawArrow,
  drawRoundedRectPath,
  paintBackdrop,
  wrapCanvasText,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
  type ImageExportFormat,
} from '@/engines/export-engine/imageExport';
import { loadBrandKit } from '@/engines/storage/brandKit';

type CreativeStyleId = 'brutalist' | 'creator-bold' | 'editorial' | 'cyber' | 'split';

const CREATIVE_STYLES: { id: CreativeStyleId; label: string; backdrop: string }[] = [
  { id: 'creator-bold', label: 'Creator High-CTR', backdrop: 'sunset-pro' },
  { id: 'brutalist', label: 'Neo-Brutalist', backdrop: 'peach-sunrise' },
  { id: 'cyber', label: 'Midnight Pop', backdrop: 'midnight' },
  { id: 'editorial', label: 'Clean Editorial', backdrop: 'warm-cream' },
  { id: 'split', label: 'Split Spotlight', backdrop: 'lavender-dream' },
];

export const SocialGraphicStudio: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isStory = tool.id === 'instagram-story-maker';
  const isThumb = tool.id === 'youtube-thumbnail-maker';
  const isQuote = tool.id === 'quote-card-maker';

  const [styleId, setStyleId] = useState<CreativeStyleId>(
    isThumb ? 'creator-bold' : 'brutalist'
  );
  const [backdropId, setBackdropId] = useState(
    isThumb ? 'sunset-pro' : isStory ? 'berry-pop' : 'lavender-dream'
  );
  const [badgeText, setBadgeText] = useState(
    isThumb ? '🔥 NO SIGNUP' : isQuote ? 'VERIFIED' : 'MAKEBUN'
  );
  const [headline, setHeadline] = useState(
    isQuote
      ? '“Makebun replaced three paid subscriptions for our whole design team.”'
      : isThumb
        ? 'I Built 65 Free Creative Tools!'
        : 'Create Cool Stuff. For Free.'
  );
  const [subtext, setSubtext] = useState(
    isQuote ? 'Sufiyan Khan · @makebun_site' : '100% browser · zero watermarks'
  );
  const [stickerEmoji, setStickerEmoji] = useState(isThumb ? '🚀' : '✨');
  const [showArrow, setShowArrow] = useState(isThumb);
  const [fontSize, setFontSize] = useState(isThumb ? 82 : isQuote ? 44 : 64);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [aspect, setAspect] = useState<'16:9' | '1:1' | '4:5' | '9:16'>(
    isThumb ? '16:9' : isStory ? '9:16' : '1:1'
  );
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

  const getDimensions = useCallback(() => {
    if (aspect === '16:9') return { w: 1280, h: 720 };
    if (aspect === '4:5') return { w: 1080, h: 1350 };
    if (aspect === '9:16') return { w: 1080, h: 1920 };
    return { w: 1080, h: 1080 };
  }, [aspect]);

  const renderCanvas = useCallback(
    (target: HTMLCanvasElement, includeGuides = true) => {
      const { w, h } = getDimensions();
      target.width = w;
      target.height = h;
      const ctx = target.getContext('2d')!;
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];

      paintBackdrop(ctx, w, h, backdrop);

      const isDarkBg = backdropId === 'midnight' || backdropId === 'ocean-deep';

      // Subtle radial spotlight & decorative grid for creative depth
      ctx.save();
      const rad = ctx.createRadialGradient(w * 0.72, h * 0.45, 30, w * 0.72, h * 0.45, w * 0.55);
      rad.addColorStop(0, 'rgba(255, 229, 143, 0.32)');
      rad.addColorStop(1, 'rgba(255, 229, 143, 0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      // Decorative corner dot pattern
      ctx.fillStyle = isDarkBg ? 'rgba(255,255,255,0.12)' : 'rgba(23,23,23,0.08)';
      for (let gx = 40; gx < w; gx += 48) {
        for (let gy = 40; gy < h; gy += 48) {
          ctx.beginPath();
          ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      if (styleId === 'split' && !isQuote) {
        ctx.save();
        ctx.fillStyle = '#FFE58F';
        ctx.beginPath();
        ctx.moveTo(w * 0.58, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, h);
        ctx.lineTo(w * 0.46, h);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
        ctx.restore();
      }

      if (uploadedImg && !isQuote && !isThumb) {
        ctx.save();
        ctx.globalAlpha = 0.25;
        const scale = Math.max(w / uploadedImg.width, h / uploadedImg.height);
        const dw = uploadedImg.width * scale;
        const dh = uploadedImg.height * scale;
        ctx.drawImage(uploadedImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
        ctx.restore();
      }

      if (isQuote) {
        const cardPad = Math.round(w * 0.09);
        const cardW = w - cardPad * 2;
        const cardH = h - cardPad * 2;

        drawRoundedRectPath(ctx, cardPad + 12, cardPad + 12, cardW, cardH, 32);
        ctx.fillStyle = '#242424';
        ctx.fill();

        drawRoundedRectPath(ctx, cardPad, cardPad, cardW, cardH, 32);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#242424';
        ctx.stroke();

        if (badgeText.trim()) {
          ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
          const bw = ctx.measureText(badgeText).width + 36;
          drawRoundedRectPath(ctx, cardPad + 54, cardPad + 54, bw, 44, 22);
          ctx.fillStyle = '#FFE58F';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#242424';
          ctx.stroke();
          ctx.fillStyle = '#171717';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeText, cardPad + 72, cardPad + 76);
        }

        ctx.fillStyle = '#171717';
        ctx.font = `800 ${fontSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textBaseline = 'top';
        const lines = wrapCanvasText(ctx, headline, cardW - 108);
        let y = cardPad + 140;
        for (const line of lines) {
          ctx.fillText(line, cardPad + 54, y);
          y += fontSize * 1.24;
        }

        const authorY = cardPad + cardH - 96;
        if (uploadedImg) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cardPad + 78, authorY + 18, 28, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(uploadedImg, cardPad + 50, authorY - 10, 56, 56);
          ctx.restore();
        }
        ctx.fillStyle = '#626262';
        ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(subtext, uploadedImg ? cardPad + 120 : cardPad + 54, authorY + 6);
      } else {
        const padX = Math.round(w * 0.065);
        const maxTextW = isThumb ? w * 0.54 : w - padX * 2;

        // Right-side tilted hero card for YouTube Thumbnails (even before photo upload!)
        if (isThumb) {
          const imgBoxW = w * 0.35;
          const imgBoxH = h * 0.72;
          const ix = w - padX - imgBoxW;
          const iy = (h - imgBoxH) / 2;

          ctx.save();
          ctx.translate(ix + imgBoxW / 2, iy + imgBoxH / 2);
          ctx.rotate(0.045);

          drawRoundedRectPath(ctx, -imgBoxW / 2 + 12, -imgBoxH / 2 + 12, imgBoxW, imgBoxH, 28);
          ctx.fillStyle = '#242424';
          ctx.fill();

          ctx.save();
          drawRoundedRectPath(ctx, -imgBoxW / 2, -imgBoxH / 2, imgBoxW, imgBoxH, 28);
          ctx.clip();
          if (uploadedImg) {
            const s = Math.max(imgBoxW / uploadedImg.width, imgBoxH / uploadedImg.height);
            ctx.drawImage(
              uploadedImg,
              (-uploadedImg.width * s) / 2,
              (-uploadedImg.height * s) / 2,
              uploadedImg.width * s,
              uploadedImg.height * s
            );
          } else {
            ctx.fillStyle = '#E8DAFA';
            ctx.fillRect(-imgBoxW / 2, -imgBoxH / 2, imgBoxW, imgBoxH);
            ctx.font = '140px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(stickerEmoji || '🚀', 0, 10);
          }
          ctx.restore();

          drawRoundedRectPath(ctx, -imgBoxW / 2, -imgBoxH / 2, imgBoxW, imgBoxH, 28);
          ctx.lineWidth = 6;
          ctx.strokeStyle = '#242424';
          ctx.stroke();
          ctx.restore();

          if (showArrow) {
            drawArrow(ctx, w * 0.48, h * 0.72, w * 0.61, h * 0.58, '#FFE58F', 8);
          }
        }

        // Tilted Sticker Badge
        let cursorY = Math.round(h * 0.19);
        if (badgeText.trim()) {
          ctx.save();
          ctx.font = '900 24px "Plus Jakarta Sans", sans-serif';
          const bw = ctx.measureText(badgeText).width + 44;
          ctx.translate(padX + bw / 2, cursorY + 26);
          ctx.rotate(-0.04);
          drawRoundedRectPath(ctx, -bw / 2 + 4, -26 + 4, bw, 52, 16);
          ctx.fillStyle = '#242424';
          ctx.fill();
          drawRoundedRectPath(ctx, -bw / 2, -26, bw, 52, 16);
          ctx.fillStyle = '#FFE58F';
          ctx.fill();
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = '#242424';
          ctx.stroke();
          ctx.fillStyle = '#171717';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeText, 0, 1);
          ctx.restore();
          cursorY += 86;
        }

        // High-CTR Bold Headline with crisp stroke & hard shadow
        ctx.font = `900 ${fontSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const lines = wrapCanvasText(ctx, headline, maxTextW);
        for (const line of lines) {
          if (styleId === 'creator-bold' || styleId === 'cyber') {
            ctx.fillStyle = '#242424';
            ctx.fillText(line, padX + 5, cursorY + 6);
            ctx.lineWidth = 10;
            ctx.strokeStyle = '#242424';
            ctx.lineJoin = 'round';
            ctx.strokeText(line, padX, cursorY);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(line, padX, cursorY);
          } else {
            ctx.fillStyle = isDarkBg ? '#F7F4ED' : '#171717';
            ctx.fillText(line, padX, cursorY);
          }
          cursorY += fontSize * 1.1;
        }

        // Subtext pill
        if (subtext.trim()) {
          ctx.fillStyle = isDarkBg ? 'rgba(247, 244, 237, 0.85)' : 'rgba(23, 23, 23, 0.82)';
          ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(subtext, padX, cursorY + 18, maxTextW);
        }
      }

      if (includeGuides && showSafeZone) {
        ctx.save();
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        const mx = w * 0.08;
        const my = h * 0.14;
        ctx.strokeRect(mx, my, w - mx * 2, h - my * 2);
        ctx.restore();
      }
    },
    [
      getDimensions,
      backdropId,
      styleId,
      uploadedImg,
      isQuote,
      isThumb,
      badgeText,
      headline,
      subtext,
      stickerEmoji,
      showArrow,
      fontSize,
      showSafeZone,
    ]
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
      setStatusMessage(
        `Exported ${res.filename} (${off.width}×${off.height}, ${formatFileSize(res.sizeBytes)})`
      );
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <TemplatePresetsBar
        templates={[
          {
            label: 'High-CTR Launch',
            apply: () => {
              setStyleId('creator-bold');
              setBackdropId('sunset-pro');
              setBadgeText('🔥 NO SIGNUP');
              setHeadline('I Replaced 5 Paid Apps With 1 Free Site');
              setSubtext('100% browser · zero watermarks');
              setStickerEmoji('🚀');
              setShowArrow(true);
            },
          },
          {
            label: 'Dark Tech Review',
            apply: () => {
              setStyleId('cyber');
              setBackdropId('midnight');
              setBadgeText('⚡ HONEST REVIEW');
              setHeadline('Is Local AI Finally Fast Enough?');
              setSubtext('Tested on M3 MacBook Air');
              setStickerEmoji('🤯');
              setShowArrow(true);
            },
          },
          {
            label: 'Founder Quote',
            apply: () => {
              setStyleId('brutalist');
              setBackdropId('lavender-dream');
              setBadgeText('✦ FOUNDER NOTE');
              setHeadline('“Ship fast, keep it free, and let your product speak.”');
              setSubtext('@heyysufiyan · makebun.site');
              setShowArrow(false);
            },
          },
          {
            label: 'Minimal Editorial',
            apply: () => {
              setStyleId('editorial');
              setBackdropId('warm-cream');
              setBadgeText('NEW GUIDE');
              setHeadline('Design Systems in 10 Minutes');
              setSubtext('Typography · Grids · Color');
              setShowArrow(false);
            },
          },
        ]}
      />
      <button
        type="button"
        onClick={() => {
          const kit = loadBrandKit();
          setBadgeText(kit.brandName.toUpperCase());
          setSubtext(`${kit.brandName} · ${kit.handle}`);
          setStatusMessage(`Applied Brand Kit (${kit.brandName})`);
        }}
        className="w-full py-2 px-3 rounded-none text-xs font-extrabold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-yellow)] text-[#171717] hover:opacity-90 transition-opacity"
      >
        ✦ Apply Brand Kit
      </button>

      <ControlSection title="Creative Style">
        <div className="grid grid-cols-2 gap-1.5">
          {CREATIVE_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setStyleId(s.id);
                setBackdropId(s.backdrop);
              }}
              className={`py-1.5 px-2 rounded-none text-[11px] font-bold border-[1.5px] ${
                styleId === s.id
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </ControlSection>

      <ControlSection title="Backdrop">
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
      </ControlSection>

      <ControlSection title="Copy & Callouts">
        <div className="space-y-2">
          <input
            type="text"
            value={badgeText}
            onChange={(e) => setBadgeText(e.target.value)}
            placeholder="Sticker badge..."
            className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
          />
          <textarea
            rows={3}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Main headline..."
            className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium"
          />
          <input
            type="text"
            value={subtext}
            onChange={(e) => setSubtext(e.target.value)}
            placeholder="Subtext / Author..."
            className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium"
          />
          {isThumb && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1">
                {['🚀', '🔥', '⚡', '🤯', '✨'].map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setStickerEmoji(em)}
                    className={`w-7 h-7 rounded-none border text-sm ${
                      stickerEmoji === em ? 'bg-[#FF4F00] border-[var(--bun-border)]' : 'border-transparent'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArrow}
                  onChange={(e) => setShowArrow(e.target.checked)}
                  className="accent-[#FF4F00]"
                />
                Arrow
              </label>
            </div>
          )}
          <RangeControl
            label="Headline Size"
            value={fontSize}
            min={28}
            max={120}
            unit="px"
            onChange={setFontSize}
          />
        </div>
      </ControlSection>

      <ControlSection title="Canvas Size">
        <div className="grid grid-cols-4 gap-1.5">
          {(['16:9', '1:1', '4:5', '9:16'] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAspect(a)}
              className={`py-1.5 rounded-none text-[11px] font-bold border-[1.5px] ${
                aspect === a
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {a}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold pt-1 cursor-pointer">
          <input
            type="checkbox"
            checked={showSafeZone}
            onChange={(e) => setShowSafeZone(e.target.checked)}
            className="accent-[#FF4F00]"
          />
          Show safe-zone guides
        </label>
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
      uploadLabel={isQuote ? 'Upload Avatar' : 'Add Photo'}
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
