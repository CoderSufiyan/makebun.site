import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import {
  BackdropPicker,
  ControlSection,
  FormatScaleControls,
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
  type ImageExportFormat,
} from '@/engines/export-engine/imageExport';

export const SocialGraphicStudio: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isStory = tool.id === 'instagram-story-maker';
  const isThumb = tool.id === 'youtube-thumbnail-maker';
  const isQuote = tool.id === 'quote-card-maker';

  const [backdropId, setBackdropId] = useState(
    isThumb ? 'peach-sunrise' : isStory ? 'berry-pop' : 'lavender-dream'
  );
  const [badgeText, setBadgeText] = useState(
    isThumb ? 'NEW VIDEO' : isQuote ? 'TESTIMONIAL' : 'MAKEBUN'
  );
  const [headline, setHeadline] = useState(
    isQuote
      ? '“Makebun replaced three paid subscriptions for our whole design team.”'
      : isThumb
        ? 'How I Built 20 Tools in 1 Day'
        : 'Create Cool Stuff. For Free.'
  );
  const [subtext, setSubtext] = useState(
    isQuote ? 'Sufiyan Khan · @makebun_site' : 'No signup. No watermarks. 100% browser.'
  );
  const [fontSize, setFontSize] = useState(isThumb ? 76 : isQuote ? 44 : 64);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [aspect, setAspect] = useState<'16:9' | '1:1' | '4:5' | '9:16'>(
    isThumb ? '16:9' : isStory ? '9:16' : '1:1'
  );
  const [uploadedImg, setUploadedImg] = useState<HTMLImageElement | null>(null);

  const [format, setFormat] = useState<ImageExportFormat>('png');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      setUploadedImg(img);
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

      if (uploadedImg && !isQuote) {
        ctx.save();
        ctx.globalAlpha = 0.28;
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

        // Neo-brutalist offset shadow
        drawRoundedRectPath(ctx, cardPad + 10, cardPad + 10, cardW, cardH, 32);
        ctx.fillStyle = '#242424';
        ctx.fill();

        drawRoundedRectPath(ctx, cardPad, cardPad, cardW, cardH, 32);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#242424';
        ctx.stroke();

        // Badge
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

        // Quote text
        ctx.fillStyle = '#171717';
        ctx.font = `800 ${fontSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textBaseline = 'top';
        const lines = wrapCanvasText(ctx, headline, cardW - 108);
        let y = cardPad + 140;
        for (const line of lines) {
          ctx.fillText(line, cardPad + 54, y);
          y += fontSize * 1.24;
        }

        // Author row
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
        const padX = Math.round(w * 0.08);
        const maxTextW = uploadedImg && isThumb ? w * 0.56 : w - padX * 2;

        // Thumbnail / Social side card for uploaded image
        if (uploadedImg && isThumb) {
          const imgBoxW = w * 0.34;
          const imgBoxH = h * 0.72;
          const ix = w - padX - imgBoxW;
          const iy = (h - imgBoxH) / 2;
          drawRoundedRectPath(ctx, ix + 8, iy + 8, imgBoxW, imgBoxH, 24);
          ctx.fillStyle = '#242424';
          ctx.fill();
          ctx.save();
          drawRoundedRectPath(ctx, ix, iy, imgBoxW, imgBoxH, 24);
          ctx.clip();
          const s = Math.max(imgBoxW / uploadedImg.width, imgBoxH / uploadedImg.height);
          ctx.drawImage(
            uploadedImg,
            ix + (imgBoxW - uploadedImg.width * s) / 2,
            iy + (imgBoxH - uploadedImg.height * s) / 2,
            uploadedImg.width * s,
            uploadedImg.height * s
          );
          ctx.restore();
          drawRoundedRectPath(ctx, ix, iy, imgBoxW, imgBoxH, 24);
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#242424';
          ctx.stroke();
        }

        // Badge pill
        let cursorY = Math.round(h * 0.24);
        if (badgeText.trim()) {
          ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
          const bw = ctx.measureText(badgeText).width + 44;
          drawRoundedRectPath(ctx, padX, cursorY, bw, 52, 26);
          ctx.fillStyle = '#FFE58F';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#242424';
          ctx.stroke();
          ctx.fillStyle = '#171717';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeText, padX + 22, cursorY + 26);
          cursorY += 80;
        }

        // Bold Headline
        ctx.fillStyle = '#171717';
        ctx.font = `800 ${fontSize}px "Bricolage Grotesque", sans-serif`;
        ctx.textBaseline = 'top';
        const lines = wrapCanvasText(ctx, headline, maxTextW);
        for (const line of lines) {
          ctx.fillText(line, padX, cursorY);
          cursorY += fontSize * 1.12;
        }

        // Subtext
        if (subtext.trim()) {
          ctx.fillStyle = 'rgba(23, 23, 23, 0.8)';
          ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(subtext, padX, cursorY + 20, maxTextW);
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
      uploadedImg,
      isQuote,
      isThumb,
      badgeText,
      headline,
      subtext,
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
      <ControlSection title="Backdrop">
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
      </ControlSection>

      <ControlSection title="Copy & Typography">
        <div className="space-y-2">
          <input
            type="text"
            value={badgeText}
            onChange={(e) => setBadgeText(e.target.value)}
            placeholder="Badge text..."
            className="w-full px-2.5 py-1.5 rounded-lg border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
          />
          <textarea
            rows={3}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Main headline..."
            className="w-full px-2.5 py-1.5 rounded-lg border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium"
          />
          <input
            type="text"
            value={subtext}
            onChange={(e) => setSubtext(e.target.value)}
            placeholder="Subtext / Author..."
            className="w-full px-2.5 py-1.5 rounded-lg border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium"
          />
          <RangeControl
            label="Headline Size"
            value={fontSize}
            min={28}
            max={110}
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
              className={`py-1.5 rounded-lg text-[11px] font-bold border-[1.5px] ${
                aspect === a
                  ? 'bg-[#FFE58F] text-[#171717] border-[#242424]'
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
            className="accent-[#C9A7F5]"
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
