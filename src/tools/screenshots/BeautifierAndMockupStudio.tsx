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
  createSampleScreenshotCanvas,
  drawRoundedRectPath,
  drawWindowChrome,
  paintBackdrop,
  type AspectRatioPreset,
  type FrameStyle,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
  type ImageExportFormat,
} from '@/engines/export-engine/imageExport';
import { createProjectId } from '@/engines/project-schema/types';
import { saveProject } from '@/engines/storage/db';

interface StudioProps {
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}

interface StudioState {
  backdropId: string;
  padding: number;
  radius: number;
  shadow: number;
  frameStyle: FrameStyle;
  browserUrl: string;
  aspectRatio: AspectRatioPreset;
  deviceColor: 'dark' | 'light';
}

const DEFAULT_STATE = (toolId: string): StudioState => ({
  backdropId:
    toolId === 'phone-mockup'
      ? 'peach-sunrise'
      : toolId === 'laptop-mockup'
        ? 'mint-breeze'
        : 'lavender-dream',
  padding: toolId === 'phone-mockup' ? 64 : 72,
  radius: 18,
  shadow: 32,
  frameStyle: toolId === 'browser-mockup' ? 'browser-light' : 'macos-light',
  browserUrl: 'https://makebun.site',
  aspectRatio: 'auto',
  deviceColor: 'dark',
});

export const BeautifierAndMockupStudio: React.FC<StudioProps> = ({
  tool,
  initialFile,
  onBack,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const projectIdRef = useRef<string>(createProjectId());

  const [state, setState] = useState<StudioState>(() => DEFAULT_STATE(tool.id));
  const [history, setHistory] = useState<StudioState[]>([]);
  const [future, setFuture] = useState<StudioState[]>([]);

  const [sourceImages, setSourceImages] = useState<HTMLCanvasElement[]>(() => [
    createSampleScreenshotCanvas(),
  ]);
  const [exportFormat, setExportFormat] = useState<ImageExportFormat>('png');
  const [exportScale, setExportScale] = useState<number>(2);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [savedIndicator, setSavedIndicator] = useState<string | null>(null);

  const updateState = useCallback((patch: Partial<StudioState>) => {
    setState((prev) => {
      setHistory((h) => [...h.slice(-19), prev]);
      setFuture([]);
      return { ...prev, ...patch };
    });
  }, []);

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setFuture((f) => [state, ...f]);
    setHistory((h) => h.slice(0, -1));
    setState(previous);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setHistory((h) => [...h, state]);
    setFuture((f) => f.slice(1));
    setState(next);
  };

  const handleFileUpload = async (file: File, slotIndex?: number) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      const octx = off.getContext('2d');
      octx?.drawImage(img, 0, 0);

      if (tool.id === 'screenshot-collage' && typeof slotIndex === 'number') {
        setSourceImages((prev) => {
          const copy = [...prev];
          copy[slotIndex] = off;
          return copy;
        });
      } else if (tool.id === 'screenshot-collage') {
        setSourceImages((prev) => [...prev.slice(0, 3), off]);
      } else {
        setSourceImages([off]);
      }
      setStatusMessage(`Loaded ${file.name} (${off.width}×${off.height})`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to load image');
    }
  };

  // Load initial file from Universal Drop if provided
  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleFileUpload(initialFile);
    }
  }, [initialFile]);

  // Auto-save project metadata to IndexedDB
  useEffect(() => {
    const timer = setTimeout(() => {
      void saveProject({
        id: projectIdRef.current,
        schemaVersion: 1,
        toolId: tool.id,
        toolSlug: tool.slug,
        name: `${tool.name} Project`,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        state,
      })
        .then(() => setSavedIndicator('Saved locally'))
        .catch(() => {});
    }, 600);
    return () => clearTimeout(timer);
  }, [state, tool.id, tool.slug, tool.name]);

  const renderToCanvas = useCallback(
    (targetCanvas: HTMLCanvasElement, scaleMultiplier = 1) => {
      const primary = sourceImages[0] ?? createSampleScreenshotCanvas();
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === state.backdropId) ?? BACKDROP_PRESETS[0];

      const pad = state.padding * scaleMultiplier;
      const chromeH =
        tool.id === 'screenshot-beautifier' || tool.id === 'browser-mockup'
          ? state.frameStyle !== 'none'
            ? 38 * scaleMultiplier
            : 0
          : 0;

      // Base content box dimensions
      let contentW = Math.min(primary.width, 1200) * scaleMultiplier;
      let contentH = (contentW / primary.width) * primary.height;

      if (tool.id === 'phone-mockup') {
        contentW = 360 * scaleMultiplier;
        contentH = 740 * scaleMultiplier;
      } else if (tool.id === 'laptop-mockup') {
        contentW = 860 * scaleMultiplier;
        contentH = 540 * scaleMultiplier;
      } else if (tool.id === 'screenshot-collage') {
        contentW = 960 * scaleMultiplier;
        contentH = 640 * scaleMultiplier;
      }

      let canvasW = contentW + pad * 2;
      let canvasH = contentH + chromeH + pad * 2;

      if (tool.id === 'laptop-mockup') {
        canvasH += 44 * scaleMultiplier;
      }

      if (state.aspectRatio !== 'auto') {
        const [aw, ah] = state.aspectRatio.split(':').map(Number);
        const targetRatio = aw / ah;
        const currentRatio = canvasW / canvasH;
        if (currentRatio > targetRatio) {
          canvasH = canvasW / targetRatio;
        } else {
          canvasW = canvasH * targetRatio;
        }
      }

      targetCanvas.width = Math.round(canvasW);
      targetCanvas.height = Math.round(canvasH);

      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;

      paintBackdrop(ctx, targetCanvas.width, targetCanvas.height, backdrop);

      const drawX = (targetCanvas.width - contentW) / 2;
      const drawY =
        (targetCanvas.height - (contentH + chromeH + (tool.id === 'laptop-mockup' ? 28 * scaleMultiplier : 0))) /
        2;

      if (tool.id === 'phone-mockup') {
        const bezel = 16 * scaleMultiplier;
        const outerR = 46 * scaleMultiplier;
        const innerR = 34 * scaleMultiplier;
        const isDark = state.deviceColor === 'dark';

        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.38)';
        ctx.shadowBlur = state.shadow * 1.4 * scaleMultiplier;
        ctx.shadowOffsetY = 18 * scaleMultiplier;
        drawRoundedRectPath(
          ctx,
          drawX - bezel,
          drawY - bezel,
          contentW + bezel * 2,
          contentH + bezel * 2,
          outerR
        );
        ctx.fillStyle = isDark ? '#1A191F' : '#F3F1EC';
        ctx.fill();
        ctx.restore();

        // Outer metallic stroke
        drawRoundedRectPath(
          ctx,
          drawX - bezel,
          drawY - bezel,
          contentW + bezel * 2,
          contentH + bezel * 2,
          outerR
        );
        ctx.lineWidth = 3 * scaleMultiplier;
        ctx.strokeStyle = isDark ? '#3D3A48' : '#D0CCC2';
        ctx.stroke();

        // Screen clip
        ctx.save();
        drawRoundedRectPath(ctx, drawX, drawY, contentW, contentH, innerR);
        ctx.clip();
        ctx.fillStyle = '#000';
        ctx.fillRect(drawX, drawY, contentW, contentH);
        const imgScale = Math.max(contentW / primary.width, contentH / primary.height);
        const iw = primary.width * imgScale;
        const ih = primary.height * imgScale;
        ctx.drawImage(
          primary,
          drawX + (contentW - iw) / 2,
          drawY + (contentH - ih) / 2,
          iw,
          ih
        );
        ctx.restore();

        // Dynamic Island
        const islandW = 96 * scaleMultiplier;
        const islandH = 26 * scaleMultiplier;
        drawRoundedRectPath(
          ctx,
          drawX + (contentW - islandW) / 2,
          drawY + 12 * scaleMultiplier,
          islandW,
          islandH,
          islandH / 2
        );
        ctx.fillStyle = '#111115';
        ctx.fill();
        return;
      }

      if (tool.id === 'laptop-mockup') {
        const bezel = 20 * scaleMultiplier;
        const isDark = state.deviceColor === 'dark';

        // Screen lid
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.32)';
        ctx.shadowBlur = state.shadow * 1.3 * scaleMultiplier;
        ctx.shadowOffsetY = 18 * scaleMultiplier;
        drawRoundedRectPath(
          ctx,
          drawX - bezel,
          drawY - bezel,
          contentW + bezel * 2,
          contentH + bezel * 2,
          22 * scaleMultiplier
        );
        ctx.fillStyle = isDark ? '#1B1A20' : '#E5E2DC';
        ctx.fill();
        ctx.restore();

        // Screen content
        ctx.save();
        drawRoundedRectPath(ctx, drawX, drawY, contentW, contentH, 8 * scaleMultiplier);
        ctx.clip();
        ctx.drawImage(primary, drawX, drawY, contentW, contentH);
        ctx.restore();

        // Webcam dot
        ctx.beginPath();
        ctx.arc(
          drawX + contentW / 2,
          drawY - bezel / 2,
          3.5 * scaleMultiplier,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = '#3B3945';
        ctx.fill();

        // Laptop base
        const baseW = contentW + bezel * 2 + 90 * scaleMultiplier;
        const baseH = 22 * scaleMultiplier;
        const baseX = drawX + contentW / 2 - baseW / 2;
        const baseY = drawY + contentH + bezel;
        drawRoundedRectPath(ctx, baseX, baseY, baseW, baseH, 10 * scaleMultiplier);
        ctx.fillStyle = isDark ? '#2D2B35' : '#D5D2CA';
        ctx.fill();

        // Thumb notch
        const notchW = 110 * scaleMultiplier;
        drawRoundedRectPath(
          ctx,
          baseX + (baseW - notchW) / 2,
          baseY,
          notchW,
          7 * scaleMultiplier,
          4 * scaleMultiplier
        );
        ctx.fillStyle = isDark ? '#17161B' : '#B5B1A8';
        ctx.fill();
        return;
      }

      if (tool.id === 'screenshot-collage') {
        const count = Math.max(2, sourceImages.length);
        const gap = 18 * scaleMultiplier;
        const cols = count <= 2 ? 2 : 2;
        const rows = count <= 2 ? 1 : 2;
        const cellW = (contentW - gap * (cols - 1)) / cols;
        const cellH = (contentH - gap * (rows - 1)) / rows;

        for (let idx = 0; idx < cols * rows; idx++) {
          const img = sourceImages[idx % sourceImages.length];
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const cx = drawX + col * (cellW + gap);
          const cy = drawY + row * (cellH + gap);

          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.22)';
          ctx.shadowBlur = state.shadow * scaleMultiplier;
          ctx.shadowOffsetY = 10 * scaleMultiplier;
          drawRoundedRectPath(ctx, cx, cy, cellW, cellH, state.radius * scaleMultiplier);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.restore();

          ctx.save();
          drawRoundedRectPath(ctx, cx, cy, cellW, cellH, state.radius * scaleMultiplier);
          ctx.clip();
          const s = Math.max(cellW / img.width, cellH / img.height);
          const dw = img.width * s;
          const dh = img.height * s;
          ctx.drawImage(img, cx + (cellW - dw) / 2, cy + (cellH - dh) / 2, dw, dh);
          ctx.restore();
        }
        return;
      }

      // Default: Screenshot Beautifier & Browser Mockup
      const totalBoxH = contentH + chromeH;
      const r = state.radius * scaleMultiplier;

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
      ctx.shadowBlur = state.shadow * 1.2 * scaleMultiplier;
      ctx.shadowOffsetY = (state.shadow * 0.45) * scaleMultiplier;
      drawRoundedRectPath(ctx, drawX, drawY, contentW, totalBoxH, r);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawRoundedRectPath(ctx, drawX, drawY, contentW, totalBoxH, r);
      ctx.clip();

      if (state.frameStyle !== 'none' && chromeH > 0) {
        drawWindowChrome(
          ctx,
          drawX,
          drawY,
          contentW,
          chromeH,
          r,
          state.frameStyle,
          state.browserUrl
        );
      }

      ctx.drawImage(primary, drawX, drawY + chromeH, contentW, contentH);
      ctx.restore();
    },
    [sourceImages, state, tool.id]
  );

  useEffect(() => {
    if (canvasRef.current) {
      renderToCanvas(canvasRef.current, 1);
    }
  }, [renderToCanvas]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const offscreen = document.createElement('canvas');
      renderToCanvas(offscreen, exportScale);
      const res = await exportCanvasImage(offscreen, tool.slug, exportFormat, 0.92);
      setStatusMessage(
        `Exported ${res.filename} (${offscreen.width}×${offscreen.height}, ${formatFileSize(res.sizeBytes)})`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Backdrop">
        <BackdropPicker
          value={state.backdropId}
          onChange={(backdropId) => updateState({ backdropId })}
        />
      </ControlSection>

      {tool.id === 'screenshot-collage' && (
        <ControlSection title={`Images (${sourceImages.length}/4)`}>
          <div className="grid grid-cols-2 gap-2">
            {[0, 1, 2, 3].map((slot) => (
              <label
                key={slot}
                className="px-2.5 py-2 rounded-xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] hover:bg-[var(--bun-surface-muted)] text-[11px] font-bold text-center cursor-pointer"
              >
                {sourceImages[slot] ? `Replace #${slot + 1}` : `+ Add #${slot + 1}`}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFileUpload(f, slot);
                    e.target.value = '';
                  }}
                />
              </label>
            ))}
          </div>
        </ControlSection>
      )}

      {(tool.id === 'screenshot-beautifier' || tool.id === 'browser-mockup') && (
        <ControlSection title="Window Frame">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['none', 'No Frame'],
                ['macos-light', 'macOS Light'],
                ['macos-dark', 'macOS Dark'],
                ['browser-light', 'Browser Light'],
                ['browser-dark', 'Browser Dark'],
              ] as [FrameStyle, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => updateState({ frameStyle: id })}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border-[1.5px] ${
                  state.frameStyle === id
                    ? 'bg-[#FFE58F] text-[#171717] border-[#242424]'
                    : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {(state.frameStyle === 'browser-light' || state.frameStyle === 'browser-dark') && (
            <input
              type="text"
              value={state.browserUrl}
              onChange={(e) => updateState({ browserUrl: e.target.value })}
              placeholder="https://makebun.site"
              className="mt-2 w-full px-2.5 py-1.5 rounded-lg border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium"
            />
          )}
        </ControlSection>
      )}

      {(tool.id === 'phone-mockup' || tool.id === 'laptop-mockup') && (
        <ControlSection title="Device Finish">
          <div className="grid grid-cols-2 gap-2">
            {(['dark', 'light'] as const).map((finish) => (
              <button
                key={finish}
                type="button"
                onClick={() => updateState({ deviceColor: finish })}
                className={`py-1.5 rounded-lg text-xs font-bold capitalize border-[1.5px] ${
                  state.deviceColor === finish
                    ? 'bg-[#E8DAFA] text-[#171717] border-[#242424]'
                    : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                {finish === 'dark' ? 'Space Black' : 'Silver'}
              </button>
            ))}
          </div>
        </ControlSection>
      )}

      <ControlSection title="Geometry & Shadow">
        <RangeControl
          label="Padding"
          value={state.padding}
          min={16}
          max={140}
          unit="px"
          onChange={(padding) => updateState({ padding })}
        />
        {tool.id !== 'phone-mockup' && tool.id !== 'laptop-mockup' && (
          <RangeControl
            label="Corner Radius"
            value={state.radius}
            min={0}
            max={40}
            unit="px"
            onChange={(radius) => updateState({ radius })}
          />
        )}
        <RangeControl
          label="Drop Shadow"
          value={state.shadow}
          min={0}
          max={64}
          unit="px"
          onChange={(shadow) => updateState({ shadow })}
        />
      </ControlSection>

      <ControlSection title="Aspect Ratio">
        <div className="grid grid-cols-3 gap-1.5">
          {(['auto', '16:9', '4:3', '1:1', '4:5', '9:16'] as AspectRatioPreset[]).map(
            (ar) => (
              <button
                key={ar}
                type="button"
                onClick={() => updateState({ aspectRatio: ar })}
                className={`py-1.5 rounded-lg text-[11px] font-bold uppercase border-[1.5px] ${
                  state.aspectRatio === ar
                    ? 'bg-[#D5EFD8] text-[#171717] border-[#242424]'
                    : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                {ar}
              </button>
            )
          )}
        </div>
      </ControlSection>

      <ControlSection title="Export">
        <FormatScaleControls
          format={exportFormat}
          onFormatChange={setExportFormat}
          scale={exportScale}
          onScaleChange={setExportScale}
        />
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleFileUpload(f)}
      uploadLabel={tool.id === 'screenshot-collage' ? 'Add Image' : 'Upload Image'}
      canUndo={history.length > 0}
      canRedo={future.length > 0}
      onUndo={handleUndo}
      onRedo={handleRedo}
      exportLabel={`Export ${exportFormat.toUpperCase()}`}
      isExporting={isExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      savedIndicator={savedIndicator}
      controls={controls}
    >
      <canvas
        ref={canvasRef}
        className="max-w-full max-h-[72vh] rounded-xl border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
      />
    </EditorShell>
  );
};
