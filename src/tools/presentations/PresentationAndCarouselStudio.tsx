import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Plus, Trash2, X } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import {
  BackdropPicker,
  ControlSection,
  CustomGradientControls,
  FontAndAlignControls,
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
} from '@/engines/export-engine/imageExport';
import { exportCanvasesToPdf } from '@/engines/export-engine/pdfExport';
import {
  exportAnimatedGif,
  exportAnimatedWebM,
} from '@/engines/animation-engine/videoExport';
import { loadBrandKit } from '@/engines/storage/brandKit';

interface SlideItem {
  id: string;
  title: string;
  body: string;
  backdropId: string;
  image?: HTMLImageElement;
}

const DEFAULT_SLIDES = (isCarousel: boolean): SlideItem[] => [
  {
    id: 's1',
    title: isCarousel ? '5 Free Browser Tools You Need' : 'Makebun Pitch Deck',
    body: isCarousel
      ? 'Swipe through to see how creators ship faster without subscriptions.'
      : 'One creative studio. A world of tools. Completely free.',
    backdropId: 'lavender-dream',
  },
  {
    id: 's2',
    title: '01 · 100% Local Processing',
    body: 'Your screenshots, videos, and slides never leave your device.',
    backdropId: 'peach-sunrise',
  },
  {
    id: 's3',
    title: '02 · Instant Export',
    body: 'Export crisp PNGs, GIFs, WebM videos, and multi-page PDFs with zero watermarks.',
    backdropId: 'mint-breeze',
  },
];

export const PresentationAndCarouselStudio: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isCarousel = tool.id === 'instagram-carousel-maker';
  const isSlideshow = tool.id === 'animated-slideshow';
  const isPdfOnly = tool.id === 'presentation-to-pdf';

  const [slides, setSlides] = useState<SlideItem[]>(() => DEFAULT_SLIDES(isCarousel));
  const [activeIndex, setActiveIndex] = useState(0);
  const [presentMode, setPresentMode] = useState(false);
  const [secPerSlide, setSecPerSlide] = useState(2);
  const [fontFamily, setFontFamily] = useState<FontFamilyChoice>('display');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');
  const [textColor, setTextColor] = useState('#171717');
  const [titleSize, setTitleSize] = useState(isCarousel ? 72 : 68);
  const [customGrad, setCustomGrad] = useState({ enabled: false, color1: '#C9A7F5', color2: '#FFC5A8', angle: 135 });
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const activeSlide = slides[activeIndex] ?? slides[0];
  const dim = isCarousel ? { w: 1080, h: 1350 } : { w: 1280, h: 720 };

  const updateActiveSlide = (patch: Partial<SlideItem>) => {
    setSlides((prev) =>
      prev.map((s, idx) => (idx === activeIndex ? { ...s, ...patch } : s))
    );
  };

  const handleUploadImage = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      updateActiveSlide({ image: img });
      setStatusMessage(`Added ${file.name} to Slide ${activeIndex + 1}`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load image');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleUploadImage(initialFile);
    }
  }, [initialFile]);

  const renderSlideToCanvas = useCallback(
    (canvas: HTMLCanvasElement, slide: SlideItem, index: number, total: number) => {
      canvas.width = dim.w;
      canvas.height = dim.h;
      const ctx = canvas.getContext('2d')!;
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === slide.backdropId) ?? BACKDROP_PRESETS[0];

      paintCustomOrPresetBackdrop(ctx, dim.w, dim.h, backdrop, customGrad);
      const isDark = slide.backdropId === 'midnight' || slide.backdropId === 'ocean-deep';
      const fg = isDark ? '#F7F4ED' : textColor;

      if (slide.image) {
        ctx.save();
        ctx.globalAlpha = isSlideshow ? 1 : 0.25;
        const s = Math.max(dim.w / slide.image.width, dim.h / slide.image.height);
        const dw = slide.image.width * s;
        const dh = slide.image.height * s;
        ctx.drawImage(slide.image, (dim.w - dw) / 2, (dim.h - dh) / 2, dw, dh);
        ctx.restore();
        if (isSlideshow) return;
      }

      const pad = Math.round(dim.w * 0.08);
      // Slide counter pill
      drawRoundedRectPath(ctx, pad, pad, 110, 42, 21);
      ctx.fillStyle = '#FFE58F';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#242424';
      ctx.stroke();
      ctx.fillStyle = '#171717';
      ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${index + 1} / ${total}`, pad + 55, pad + 21);

      // Title
      ctx.fillStyle = fg;
      ctx.font = `900 ${titleSize}px ${FONT_FAMILY_CSS[fontFamily]}`;
      ctx.textAlign = textAlign;
      ctx.textBaseline = 'top';
      const tx =
        textAlign === 'center'
          ? dim.w / 2
          : textAlign === 'right'
            ? dim.w - pad
            : pad;
      const titleLines = wrapCanvasText(ctx, slide.title, dim.w - pad * 2);
      let y = Math.round(dim.h * 0.28);
      for (const line of titleLines) {
        ctx.fillText(line, tx, y);
        y += titleSize * 1.15;
      }

      // Body
      ctx.fillStyle = isDark ? 'rgba(247,244,237,0.85)' : 'rgba(23,23,23,0.8)';
      ctx.font = `600 ${isCarousel ? 36 : 32}px "Plus Jakarta Sans", sans-serif`;
      const bodyLines = wrapCanvasText(ctx, slide.body, dim.w - pad * 2);
      y += 22;
      for (const line of bodyLines) {
        ctx.fillText(line, tx, y);
        y += 46;
      }
    },
    [dim.w, dim.h, isCarousel, isSlideshow, customGrad, fontFamily, textAlign, textColor, titleSize]
  );

  useEffect(() => {
    if (canvasRef.current && activeSlide) {
      renderSlideToCanvas(canvasRef.current, activeSlide, activeIndex, slides.length);
    }
  }, [activeSlide, activeIndex, slides.length, renderSlideToCanvas]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      if (isCarousel) {
        // Export each slide as PNG
        for (let i = 0; i < slides.length; i++) {
          const off = document.createElement('canvas');
          renderSlideToCanvas(off, slides[i], i, slides.length);
          await exportCanvasImage(off, `${tool.slug}-slide-${i + 1}`, 'png');
        }
        setStatusMessage(`Exported ${slides.length} carousel PNG slides!`);
      } else if (isSlideshow) {
        const slideCanvases = slides.map((s, i) => {
          const c = document.createElement('canvas');
          renderSlideToCanvas(c, s, i, slides.length);
          return c;
        });
        const totalMs = slides.length * secPerSlide * 1000;
        const res = await exportAnimatedWebM(
          {
            width: 960,
            height: 540,
            fps: 30,
            durationMs: totalMs,
            renderFrame: (ctx, progress) => {
              const idx = Math.min(
                slideCanvases.length - 1,
                Math.floor(progress * slideCanvases.length)
              );
              ctx.drawImage(slideCanvases[idx], 0, 0, 960, 540);
            },
            onProgress: (p) => setStatusMessage(`Rendering slideshow... ${p}%`),
          },
          tool.slug
        );
        setStatusMessage(`Exported ${tool.slug}.webm (${formatFileSize(res.sizeBytes)})`);
      } else {
        // Multi-page PDF export
        const canvases = slides.map((s, i) => {
          const c = document.createElement('canvas');
          renderSlideToCanvas(c, s, i, slides.length);
          return c;
        });
        const res = await exportCanvasesToPdf(canvases, tool.slug);
        setStatusMessage(
          `Exported ${slides.length}-page PDF (${formatFileSize(res.sizeBytes)})`
        );
      }
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportGif = async () => {
    setIsExporting(true);
    try {
      const slideCanvases = slides.map((s, i) => {
        const c = document.createElement('canvas');
        renderSlideToCanvas(c, s, i, slides.length);
        return c;
      });
      const res = await exportAnimatedGif(
        {
          width: 640,
          height: 360,
          fps: 10,
          durationMs: slides.length * secPerSlide * 1000,
          renderFrame: (ctx, progress) => {
            const idx = Math.min(
              slideCanvases.length - 1,
              Math.floor(progress * slideCanvases.length)
            );
            ctx.drawImage(slideCanvases[idx], 0, 0, 640, 360);
          },
          onProgress: (p) => setStatusMessage(`Encoding GIF... ${p}%`),
        },
        tool.slug
      );
      setStatusMessage(`Exported ${tool.slug}.gif (${formatFileSize(res.sizeBytes)})`);
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <TemplatePresetsBar
        templates={[
          {
            label: 'Startup Pitch Deck',
            apply: () => {
              setSlides([
                { id: 'p1', title: 'The Problem', body: 'Creative tools cost $30–$60/mo and lock exports behind paywalls.', backdropId: 'peach-sunrise' },
                { id: 'p2', title: 'Our Solution', body: 'Makebun: 119 browser-local creative tools with zero signup.', backdropId: 'lavender-dream' },
                { id: 'p3', title: 'Traction & Privacy', body: '0 server uploads · 100% client-side WebGPU, Canvas & WebCodecs.', backdropId: 'mint-breeze' },
              ]);
              setActiveIndex(0);
            },
          },
          {
            label: '5-Slide IG Carousel',
            apply: () => {
              setSlides([
                { id: 'c1', title: '5 Free Tools Creators Love', body: 'Save this post for your next launch →', backdropId: 'berry-pop' },
                { id: 'c2', title: '01 · Screenshot Beautifier', body: 'Wrap UI captures in frames, gradients, and 3D tilt.', backdropId: 'lavender-dream' },
                { id: 'c3', title: '02 · Local AI Bg Remover', body: 'Remove backgrounds in-browser without uploading photos.', backdropId: 'mint-breeze' },
                { id: 'c4', title: '03 · Product Launch Reel', body: 'Export 4-scene launch videos as GIF or WebM.', backdropId: 'peach-sunrise' },
              ]);
              setActiveIndex(0);
            },
          },
          {
            label: 'Class Project Deck',
            apply: () => {
              setSlides([
                { id: 's1', title: 'Local-First Software', body: 'A deep dive into browser-native creative computing.', backdropId: 'mint-breeze' },
                { id: 's2', title: 'Key Architecture', body: 'IndexedDB persistence + Canvas 2D + WebAssembly.', backdropId: 'warm-cream' },
              ]);
              setActiveIndex(0);
            },
          },
        ]}
      />

      <ControlSection title={`Slides (${slides.length})`}>
        <div className="flex flex-wrap gap-1.5">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`px-2.5 py-1 rounded-none text-xs font-bold border-[1.5px] ${
                idx === activeIndex
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              #{idx + 1}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              const next: SlideItem = {
                id: `s_${Date.now()}`,
                title: `Slide ${slides.length + 1}`,
                body: 'Add your key point here.',
                backdropId: 'lavender-dream',
              };
              setSlides((p) => [...p, next]);
              setActiveIndex(slides.length);
            }}
            className="px-2.5 py-1 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-muted)] text-[var(--bun-text)] inline-flex items-center gap-1"
          >
            <Plus className="w-3 h-3" /> Add
          </button>
          {slides.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setSlides((p) => p.filter((_, i) => i !== activeIndex));
                setActiveIndex(Math.max(0, activeIndex - 1));
              }}
              className="px-2 py-1 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-muted)] text-[var(--bun-text)]"
              aria-label="Delete slide"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </ControlSection>

      <ControlSection title="Slide Content">
        <input
          type="text"
          value={activeSlide.title}
          onChange={(e) => updateActiveSlide({ title: e.target.value })}
          className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold mb-2"
        />
        <textarea
          rows={3}
          value={activeSlide.body}
          onChange={(e) => updateActiveSlide({ body: e.target.value })}
          className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium"
        />
      </ControlSection>

      <ControlSection title="Slide Backdrop & Typography">
        <BackdropPicker
          value={activeSlide.backdropId}
          onChange={(backdropId) => {
            setCustomGrad((g) => ({ ...g, enabled: false }));
            updateActiveSlide({ backdropId });
          }}
        />
        <CustomGradientControls
          enabled={customGrad.enabled}
          color1={customGrad.color1}
          color2={customGrad.color2}
          angle={customGrad.angle}
          onChange={(p) => setCustomGrad((g) => ({ ...g, ...p }))}
        />
        <div className="pt-2 space-y-2">
          <FontAndAlignControls
            font={fontFamily}
            align={textAlign}
            textColor={textColor}
            onFontChange={setFontFamily}
            onAlignChange={setTextAlign}
            onTextColorChange={setTextColor}
          />
          <RangeControl label="Title Size" value={titleSize} min={36} max={110} unit="px" onChange={setTitleSize} />
          <button
            type="button"
            onClick={() => {
              const kit = loadBrandKit();
              setCustomGrad({
                enabled: true,
                color1: kit.primaryColor,
                color2: kit.accentColor,
                angle: 135,
              });
              setTextColor('#FFFFFF');
              setStatusMessage(`Applied Brand Kit (${kit.brandName})`);
            }}
            className="mt-2 w-full py-2 px-3 rounded-none text-xs font-extrabold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-yellow)] text-[#171717] hover:opacity-90 transition-opacity"
          >
            ✦ Apply Brand Kit
          </button>
        </div>
      </ControlSection>

      {isSlideshow ? (
        <ControlSection title="Slideshow Timing & GIF">
          <RangeControl
            label="Seconds per Slide"
            value={secPerSlide}
            min={1}
            max={5}
            unit="s"
            onChange={setSecPerSlide}
          />
          <button
            type="button"
            onClick={() => void handleExportGif()}
            disabled={isExporting}
            className="w-full py-2 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[#FF4F00] text-white"
          >
            Export as Animated GIF
          </button>
        </ControlSection>
      ) : (
        !isCarousel &&
        !isPdfOnly && (
          <ControlSection title="Present">
            <button
              type="button"
              onClick={() => setPresentMode(true)}
              className="w-full py-2 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[#FF4F00] text-white inline-flex items-center justify-center gap-1.5"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Present Fullscreen
            </button>
          </ControlSection>
        )
      )}
    </>
  );

  return (
    <>
      <EditorShell
        tool={tool}
        onBack={onBack}
        onUploadFile={(f) => void handleUploadImage(f)}
        uploadLabel="Add Slide Photo"
        exportLabel={
          isCarousel
            ? `Export ${slides.length} PNGs`
            : isSlideshow
              ? 'Export WebM'
              : 'Export PDF'
        }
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

      {presentMode && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setPresentMode(false)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white text-[#171717]"
            aria-label="Exit presentation mode"
          >
            <X className="w-5 h-5" />
          </button>
          <canvas
            ref={(el) => {
              if (el && activeSlide) {
                renderSlideToCanvas(el, activeSlide, activeIndex, slides.length);
              }
            }}
            className="max-w-full max-h-[85vh] rounded-none object-contain"
          />
          <div className="flex items-center gap-4 mt-4 text-white text-sm font-bold">
            <button
              type="button"
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              disabled={activeIndex === 0}
              className="p-2 rounded-full bg-white/15 disabled:opacity-30"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span>
              {activeIndex + 1} / {slides.length}
            </span>
            <button
              type="button"
              onClick={() => setActiveIndex((i) => Math.min(slides.length - 1, i + 1))}
              disabled={activeIndex === slides.length - 1}
              className="p-2 rounded-full bg-white/15 disabled:opacity-30"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
