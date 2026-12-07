import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';
import { loadBrandKit, type BrandKit } from '@/engines/storage/brandKit';

type SlideAspect = '1:1' | '4:5' | '16:9';

function createSamplePanorama(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 3240;
  c.height = 1080;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
  grad.addColorStop(0, '#E8DEFA');
  grad.addColorStop(0.5, '#FCD5CE');
  grad.addColorStop(1, '#CCFBF1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = '#171717';
  ctx.font = '800 92px "Bricolage Grotesque", sans-serif';
  ctx.fillText('Slide 1: Hook', 120, 480);
  ctx.fillText('Slide 2: Problem', 1200, 480);
  ctx.fillText('Slide 3: Solution', 2280, 480);

  ctx.font = '600 42px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#525252';
  ctx.fillText('Swipe seamlessly across connected panels →', 120, 560);
  ctx.fillText('Drop any wide image to auto-slice into slides →', 1200, 560);
  ctx.fillText('Export all PNGs in one .zip with zero watermarks', 2280, 560);
  return c;
}

export const CarouselSplitterTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [fileName, setFileName] = useState('carousel');
  const [slideCount, setSlideCount] = useState(3);
  const [aspect, setAspect] = useState<SlideAspect>('1:1');
  const [showNumbers, setShowNumbers] = useState(true);
  const [appliedBrand, setAppliedBrand] = useState<BrandKit | null>(null);
  const [slides, setSlides] = useState<string[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Upload a wide image to slice into seamless Instagram/X/LinkedIn carousel slides.'
  );

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSource(off);
      setFileName(file.name.replace(/\.[a-z0-9]+$/i, '') || 'carousel');
      const suggested = Math.max(2, Math.min(10, Math.round(off.width / off.height)));
      setSlideCount(suggested);
      setStatusMessage(`Loaded ${file.name} (${off.width}×${off.height}) — suggested ${suggested} slides.`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load image.');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleUpload(initialFile);
    }
  }, [initialFile]);

  const getSlideDims = (a: SlideAspect) => {
    if (a === '4:5') return { w: 1080, h: 1350 };
    if (a === '16:9') return { w: 1920, h: 1080 };
    return { w: 1080, h: 1080 };
  };

  const renderSlideCanvas = (index: number): HTMLCanvasElement => {
    const { w, h } = getSlideDims(aspect);
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    if (!source) return out;

    const sliceW = source.width / slideCount;
    const sx = index * sliceW;
    ctx.drawImage(source, sx, 0, sliceW, source.height, 0, 0, w, h);

    if (showNumbers) {
      const label = `${index + 1}/${slideCount}`;
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = appliedBrand ? appliedBrand.primaryColor : 'rgba(23,23,23,0.78)';
      ctx.beginPath();
      ctx.roundRect(w - tw - 56, 28, tw + 32, 44, 22);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(label, w - tw - 40, 59);
    }
    if (appliedBrand) {
      const badge = `${appliedBrand.brandName} · ${appliedBrand.handle}`;
      ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
      const bw = ctx.measureText(badge).width;
      ctx.fillStyle = appliedBrand.accentColor;
      ctx.beginPath();
      ctx.roundRect(28, h - 72, bw + 32, 44, 22);
      ctx.fill();
      ctx.fillStyle = appliedBrand.primaryColor;
      ctx.fillText(badge, 44, h - 42);
    }
    return out;
  };

  useEffect(() => {
    const previews: string[] = [];
    for (let i = 0; i < slideCount; i++) {
      previews.push(renderSlideCanvas(i).toDataURL('image/png'));
    }
    setSlides(previews);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, slideCount, aspect, showNumbers, appliedBrand]);

  const handleDownloadSingle = async (idx: number) => {
    const c = renderSlideCanvas(idx);
    const blob = await canvasToBlob(c, 'png', 1);
    downloadBlob(blob, `${fileName}-slide-${idx + 1}.png`);
  };

  const handleExportZip = async () => {
    setIsExporting(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < slideCount; i++) {
        const c = renderSlideCanvas(i);
        const blob = await canvasToBlob(c, 'png', 1);
        zip.file(`${fileName}-slide-${i + 1}.png`, blob);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, `${fileName}-carousel-${slideCount}-slides.zip`);
      setStatusMessage(`Exported ${slideCount} slides as .zip`);
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Carousel Layout">
        <RangeControl
          label="Number of Slides"
          value={slideCount}
          min={2}
          max={10}
          onChange={setSlideCount}
        />
        <div className="grid grid-cols-3 gap-1.5 mt-2">
          {(['1:1', '4:5', '16:9'] as SlideAspect[]).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAspect(a)}
              className={`py-1.5 rounded-none text-xs font-bold border-[1.5px] ${
                aspect === a
                  ? 'bg-[var(--bun-yellow)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {a}
            </button>
          ))}
        </div>
      </ControlSection>
      <ControlSection title="Badges & Brand Kit">
        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={showNumbers}
            onChange={(e) => setShowNumbers(e.target.checked)}
            className="rounded"
          />
          Show slide counter (1/{slideCount})
        </label>
        <button
          type="button"
          onClick={() => {
            const kit = loadBrandKit();
            setAppliedBrand(kit);
            setStatusMessage(`Applied Brand Kit (${kit.brandName})`);
          }}
          className="mt-2 w-full py-2 px-3 rounded-none text-[11px] font-extrabold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-yellow)] text-[#171717] hover:opacity-90 transition-opacity"
        >
          ✦ Apply Brand Kit
        </button>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      exportLabel={`Download All ${slideCount} Slides (.zip)`}
      isExporting={isExporting}
      onExport={source ? () => void handleExportZip() : undefined}
      onReset={source ? () => { setSource(null); setSlides([]); } : undefined}
      statusMessage={statusMessage}
      controls={controls}
    >
      {!source ? (
        <ToolDropzoneCard
          accept="image/*"
          title="Drop a wide photo or panorama to split into slides"
          subtitle="Slices any wide image into seamless 1:1, 4:5, or 16:9 carousel slides and exports as ZIP."
          onFileSelect={(f) => void handleUpload(f)}
          onUseSample={() => setSource(createSamplePanorama())}
          sampleLabel="Or try with sample panorama"
        />
      ) : (
        <div className="w-full max-w-4xl grid grid-cols-2 sm:grid-cols-3 gap-3">
          {slides.map((src, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => void handleDownloadSingle(idx)}
              title={`Click to download Slide ${idx + 1}`}
              className="group relative rounded-none overflow-hidden border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] bun-shadow-sm hover:-translate-y-0.5 transition-transform"
            >
              <img src={src} alt={`Slide ${idx + 1}`} className="w-full h-auto block" />
              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--bun-surface)] border border-[var(--bun-border)] opacity-0 group-hover:opacity-100 transition-opacity">
                Save #{idx + 1}
              </span>
            </button>
          ))}
        </div>
      )}
    </EditorShell>
  );
};
