import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Film,
  Music,
  Pause,
  Play,
  Plus,
  Scissors,
  Trash2,
  Type,
} from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';

type AspectRatio = '16:9' | '9:16' | '1:1';
type FilterMode = 'none' | 'vivid' | 'warm' | 'cool' | 'bw';

interface TimelineClip {
  id: string;
  name: string;
  kind: 'video' | 'image';
  url: string;
  rawDuration: number;
  trimStart: number;
  trimEnd: number;
  speed: number;
  muted: boolean;
  filter: FilterMode;
  imgEl?: HTMLImageElement;
}

interface TextOverlay {
  id: string;
  text: string;
  startSec: number;
  endSec: number;
  yPct: number;
  fontSize: number;
  color: string;
  bgPill: boolean;
}

const FILTER_CSS: Record<FilterMode, string> = {
  none: 'none',
  vivid: 'contrast(1.12) saturate(1.28)',
  warm: 'sepia(0.22) saturate(1.18) brightness(1.03)',
  cool: 'hue-rotate(12deg) saturate(1.08) contrast(1.06)',
  bw: 'grayscale(1) contrast(1.15)',
};

function clipDuration(c: TimelineClip): number {
  return Math.max(0.2, (c.trimEnd - c.trimStart) / c.speed);
}

function getCanvasDims(aspect: AspectRatio) {
  if (aspect === '9:16') return { w: 540, h: 960 };
  if (aspect === '1:1') return { w: 720, h: 720 };
  return { w: 960, h: 540 };
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ds = Math.floor((sec % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${ds}`;
}

export const VideoEditorStudio: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoCacheRef = useRef<Record<string, HTMLVideoElement>>({});

  const [clips, setClips] = useState<TimelineClip[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [overlays, setOverlays] = useState<TextOverlay[]>([
    {
      id: 'ov-1',
      text: 'Made with Makebun',
      startSec: 0,
      endSec: 3,
      yPct: 82,
      fontSize: 34,
      color: '#FFFFFF',
      bgPill: true,
    },
  ]);
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>('ov-1');
  const [aspect, setAspect] = useState<AspectRatio>('16:9');
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('contain');
  const [bgAudioUrl, setBgAudioUrl] = useState<string | null>(null);
  const [bgAudioName, setBgAudioName] = useState<string | null>(null);

  const [playhead, setPlayhead] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop video clips or images to start editing on the timeline.'
  );

  const totalDuration = useMemo(
    () => clips.reduce((acc, c) => acc + clipDuration(c), 0),
    [clips]
  );

  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? clips[0] ?? null;
  const selectedOverlay = overlays.find((o) => o.id === selectedOverlayId) ?? null;

  const getOrCreateVideo = (clip: TimelineClip): HTMLVideoElement => {
    let vid = videoCacheRef.current[clip.id];
    if (!vid) {
      vid = document.createElement('video');
      vid.src = clip.url;
      vid.playsInline = true;
      vid.preload = 'auto';
      videoCacheRef.current[clip.id] = vid;
    }
    return vid;
  };

  const addMediaFiles = async (files: File[]) => {
    const added: TimelineClip[] = [];
    for (const file of files) {
      const id = `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      if (file.type.startsWith('video/')) {
        const url = URL.createObjectURL(file);
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        const dur = await new Promise<number>((resolve) => {
          probe.onloadedmetadata = () => resolve(probe.duration || 5);
          probe.onerror = () => resolve(5);
          probe.src = url;
        });
        added.push({
          id,
          name: file.name,
          kind: 'video',
          url,
          rawDuration: dur,
          trimStart: 0,
          trimEnd: dur,
          speed: 1,
          muted: false,
          filter: 'none',
        });
      } else if (file.type.startsWith('image/')) {
        const url = URL.createObjectURL(file);
        const img = new Image();
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = url;
        });
        added.push({
          id,
          name: file.name,
          kind: 'image',
          url,
          rawDuration: 3,
          trimStart: 0,
          trimEnd: 3,
          speed: 1,
          muted: true,
          filter: 'none',
          imgEl: img,
        });
      }
    }
    if (added.length > 0) {
      setClips((prev) => [...prev, ...added]);
      setSelectedClipId((prev) => prev ?? added[0].id);
      setStatusMessage(`Added ${added.length} clip(s) to timeline.`);
    }
  };

  useEffect(() => {
    if (initialFile && (initialFile.type.startsWith('video/') || initialFile.type.startsWith('image/'))) {
      void addMediaFiles([initialFile]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  // Find active clip & local time at timeline timestamp t
  const resolveAtTime = useCallback(
    (t: number): { clip: TimelineClip; localTime: number; index: number } | null => {
      if (clips.length === 0) return null;
      let cursor = 0;
      for (let i = 0; i < clips.length; i++) {
        const c = clips[i];
        const dur = clipDuration(c);
        if (t <= cursor + dur || i === clips.length - 1) {
          const offset = Math.max(0, Math.min(dur, t - cursor));
          const localTime = Math.min(c.trimEnd, c.trimStart + offset * c.speed);
          return { clip: c, localTime, index: i };
        }
        cursor += dur;
      }
      return null;
    },
    [clips]
  );

  // Render a single frame at timeline time t
  const drawFrameAt = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, w, h);

      const resolved = resolveAtTime(t);
      if (resolved) {
        const { clip, localTime } = resolved;
        ctx.save();
        ctx.filter = FILTER_CSS[clip.filter];

        const drawMedia = (el: HTMLVideoElement | HTMLImageElement, mw: number, mh: number) => {
          if (!mw || !mh) return;
          const scale =
            fitMode === 'cover' ? Math.max(w / mw, h / mh) : Math.min(w / mw, h / mh);
          const dw = mw * scale;
          const dh = mh * scale;
          ctx.drawImage(el, (w - dw) / 2, (h - dh) / 2, dw, dh);
        };

        if (clip.kind === 'image' && clip.imgEl) {
          drawMedia(clip.imgEl, clip.imgEl.naturalWidth || 960, clip.imgEl.naturalHeight || 540);
        } else if (clip.kind === 'video') {
          const vid = getOrCreateVideo(clip);
          if (Math.abs(vid.currentTime - localTime) > 0.12 && !isPlaying) {
            vid.currentTime = localTime;
          }
          if (vid.readyState >= 2) {
            drawMedia(vid, vid.videoWidth || 960, vid.videoHeight || 540);
          }
        }
        ctx.restore();
      }

      // Render active text overlays
      for (const ov of overlays) {
        if (t >= ov.startSec && t <= ov.endSec && ov.text.trim()) {
          ctx.save();
          ctx.font = `800 ${ov.fontSize}px "Bricolage Grotesque", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const y = (ov.yPct / 100) * h;
          const tw = ctx.measureText(ov.text).width;
          if (ov.bgPill) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
            ctx.beginPath();
            ctx.roundRect(w / 2 - tw / 2 - 20, y - ov.fontSize * 0.65, tw + 40, ov.fontSize * 1.3, 14);
            ctx.fill();
          }
          ctx.fillStyle = ov.color;
          ctx.fillText(ov.text, w / 2, y);
          ctx.restore();
        }
      }
    },
    [resolveAtTime, fitMode, overlays, isPlaying]
  );

  // Live preview render & playback loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = getCanvasDims(aspect);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    if (!isPlaying) {
      drawFrameAt(ctx, w, h, playhead);
      return;
    }

    let raf = 0;
    let lastNow = performance.now();
    let currentT = playhead >= totalDuration ? 0 : playhead;

    const tick = (now: number) => {
      const dt = (now - lastNow) / 1000;
      lastNow = now;
      currentT += dt;
      if (currentT >= totalDuration) {
        setPlayhead(0);
        setIsPlaying(false);
        return;
      }
      const res = resolveAtTime(currentT);
      if (res && res.clip.kind === 'video') {
        const vid = getOrCreateVideo(res.clip);
        vid.muted = res.clip.muted;
        vid.playbackRate = res.clip.speed;
        if (vid.paused) void vid.play().catch(() => {});
      }
      drawFrameAt(ctx, w, h, currentT);
      setPlayhead(currentT);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      Object.values(videoCacheRef.current).forEach((v) => v.pause());
    };
  }, [isPlaying, playhead, totalDuration, aspect, drawFrameAt, resolveAtTime]);

  const updateSelectedClip = (patch: Partial<TimelineClip>) => {
    if (!selectedClip) return;
    setClips((prev) => prev.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c)));
  };

  const handleSplitAtPlayhead = () => {
    const resolved = resolveAtTime(playhead);
    if (!resolved) return;
    const { clip, localTime, index } = resolved;
    if (localTime - clip.trimStart < 0.25 || clip.trimEnd - localTime < 0.25) {
      setStatusMessage('Move playhead at least 0.25s inside a clip to split.');
      return;
    }
    const left: TimelineClip = { ...clip, trimEnd: localTime };
    const right: TimelineClip = {
      ...clip,
      id: `clip-${Date.now()}-split`,
      name: `${clip.name} (2)`,
      trimStart: localTime,
    };
    setClips((prev) => [...prev.slice(0, index), left, right, ...prev.slice(index + 1)]);
    setSelectedClipId(right.id);
    setStatusMessage(`Split "${clip.name}" at ${formatTime(playhead)}.`);
  };

  const moveClip = (idx: number, dir: -1 | 1) => {
    setClips((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleExportVideo = async () => {
    if (clips.length === 0 || totalDuration <= 0) {
      setStatusMessage('Add at least one clip to export.');
      return;
    }
    setIsPlaying(false);
    setIsExporting(true);
    setExportPct(0);

    try {
      const { w, h } = getCanvasDims(aspect);
      const outCanvas = document.createElement('canvas');
      outCanvas.width = w;
      outCanvas.height = h;
      const ctx = outCanvas.getContext('2d')!;
      const stream = outCanvas.captureStream(30);

      let bgAudioEl: HTMLAudioElement | null = null;
      if (bgAudioUrl) {
        bgAudioEl = new Audio(bgAudioUrl);
        bgAudioEl.loop = true;
        const cap = (bgAudioEl as HTMLAudioElement & { captureStream?: () => MediaStream }).captureStream?.();
        cap?.getAudioTracks().forEach((tr) => stream.addTrack(tr));
        void bgAudioEl.play().catch(() => {});
      }

      const mimeCandidates = [
        'video/mp4;codecs=avc1',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 4_500_000,
      });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      recorder.start(200);
      const startTime = performance.now();

      await new Promise<void>((resolve) => {
        const step = async (now: number) => {
          const t = (now - startTime) / 1000;
          if (t >= totalDuration) {
            resolve();
            return;
          }
          const res = resolveAtTime(t);
          if (res && res.clip.kind === 'video') {
            const vid = getOrCreateVideo(res.clip);
            if (Math.abs(vid.currentTime - res.localTime) > 0.18) {
              vid.currentTime = res.localTime;
            }
          }
          drawFrameAt(ctx, w, h, t);
          setExportPct(Math.min(99, Math.round((t / totalDuration) * 100)));
          requestAnimationFrame((n) => void step(n));
        };
        requestAnimationFrame((n) => void step(n));
      });

      recorder.stop();
      bgAudioEl?.pause();
      const blob = await done;
      downloadBlob(blob, `makebun-edit.${ext}`);
      setExportPct(100);
      setStatusMessage(`Exported makebun-edit.${ext} (${formatFileSize(blob.size)})`);
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Aspect & Framing">
        <div className="grid grid-cols-3 gap-1.5 mb-2">
          {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((a) => (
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
        <div className="grid grid-cols-2 gap-1.5">
          {(['contain', 'cover'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setFitMode(m)}
              className={`py-1 rounded-none text-[11px] font-bold capitalize border-[1.5px] ${
                fitMode === m
                  ? 'bg-[var(--bun-mint)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {m === 'contain' ? 'Fit Frame' : 'Fill Crop'}
            </button>
          ))}
        </div>
      </ControlSection>

      {selectedClip && (
        <ControlSection title={`Clip: ${selectedClip.name.slice(0, 18)}`}>
          <RangeControl
            label="Trim Start"
            value={Number(selectedClip.trimStart.toFixed(1))}
            min={0}
            max={Math.max(0.2, Number((selectedClip.trimEnd - 0.2).toFixed(1)))}
            step={0.1}
            unit="s"
            onChange={(v) => updateSelectedClip({ trimStart: v })}
          />
          <RangeControl
            label="Trim End"
            value={Number(selectedClip.trimEnd.toFixed(1))}
            min={Number((selectedClip.trimStart + 0.2).toFixed(1))}
            max={Number(selectedClip.rawDuration.toFixed(1))}
            step={0.1}
            unit="s"
            onChange={(v) => updateSelectedClip({ trimEnd: v })}
          />
          <RangeControl
            label="Speed"
            value={selectedClip.speed}
            min={0.5}
            max={2}
            step={0.25}
            unit="×"
            onChange={(v) => updateSelectedClip({ speed: v })}
          />
          <div className="grid grid-cols-5 gap-1 mt-2">
            {(['none', 'vivid', 'warm', 'cool', 'bw'] as FilterMode[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => updateSelectedClip({ filter: f })}
                className={`py-1 rounded-md text-[10px] font-bold capitalize border ${
                  selectedClip.filter === f
                    ? 'bg-[var(--bun-lavender)] border-[var(--bun-border)]'
                    : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          {selectedClip.kind === 'video' && (
            <label className="flex items-center gap-2 text-xs font-semibold mt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedClip.muted}
                onChange={(e) => updateSelectedClip({ muted: e.target.checked })}
                className="rounded"
              />
              Mute clip audio
            </label>
          )}
        </ControlSection>
      )}

      <ControlSection title="Text Overlay">
        {selectedOverlay && (
          <div className="space-y-2">
            <input
              type="text"
              value={selectedOverlay.text}
              onChange={(e) =>
                setOverlays((prev) =>
                  prev.map((o) =>
                    o.id === selectedOverlay.id ? { ...o, text: e.target.value } : o
                  )
                )
              }
              placeholder="Title or caption..."
              className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
            />
            <RangeControl
              label="Start"
              value={selectedOverlay.startSec}
              min={0}
              max={Math.max(1, Math.floor(totalDuration))}
              step={0.5}
              unit="s"
              onChange={(v) =>
                setOverlays((prev) =>
                  prev.map((o) =>
                    o.id === selectedOverlay.id ? { ...o, startSec: v } : o
                  )
                )
              }
            />
            <RangeControl
              label="End"
              value={selectedOverlay.endSec}
              min={0.5}
              max={Math.max(2, Math.ceil(totalDuration) + 2)}
              step={0.5}
              unit="s"
              onChange={(v) =>
                setOverlays((prev) =>
                  prev.map((o) =>
                    o.id === selectedOverlay.id ? { ...o, endSec: v } : o
                  )
                )
              }
            />
            <RangeControl
              label="Y Position"
              value={selectedOverlay.yPct}
              min={10}
              max={92}
              unit="%"
              onChange={(v) =>
                setOverlays((prev) =>
                  prev.map((o) =>
                    o.id === selectedOverlay.id ? { ...o, yPct: v } : o
                  )
                )
              }
            />
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            const ov: TextOverlay = {
              id: `ov-${Date.now()}`,
              text: 'New Caption',
              startSec: Number(playhead.toFixed(1)),
              endSec: Number((playhead + 2.5).toFixed(1)),
              yPct: 80,
              fontSize: 32,
              color: '#FFFFFF',
              bgPill: true,
            };
            setOverlays((prev) => [...prev, ov]);
            setSelectedOverlayId(ov.id);
          }}
          className="mt-2 w-full py-1.5 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)] text-xs font-bold inline-flex items-center justify-center gap-1"
        >
          <Type className="w-3.5 h-3.5" /> Add Text Overlay
        </button>
      </ControlSection>

      <ControlSection title="Background Music">
        <label className="w-full py-2 px-3 rounded-none border border-dashed border-[var(--bun-border)]/50 bg-[var(--bun-surface-muted)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
          <Music className="w-3.5 h-3.5" />
          <span className="truncate">{bgAudioName ?? 'Add Audio Track (MP3/WAV)'}</span>
          <input
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (bgAudioUrl) URL.revokeObjectURL(bgAudioUrl);
              setBgAudioUrl(URL.createObjectURL(f));
              setBgAudioName(f.name);
              setStatusMessage(`Added music track: ${f.name}`);
            }}
          />
        </label>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void addMediaFiles([f])}
      acceptFiles="video/*,image/*"
      uploadLabel="Add Clip"
      exportLabel={isExporting ? `Exporting ${exportPct}%` : 'Export Video'}
      isExporting={isExporting}
      onExport={clips.length > 0 ? () => void handleExportVideo() : undefined}
      statusMessage={statusMessage}
      controls={controls}
    >
      {clips.length === 0 ? (
        <ToolDropzoneCard
          title="Drop video clips or images to edit"
          subtitle="Multi-clip timeline, split at playhead, trim, speed, text overlays, filters & zero-watermark export."
          accept="video/*,image/*"
          multiple
          onFileSelect={(f) => void addMediaFiles([f])}
          onFilesSelect={(files) => void addMediaFiles(files)}
        />
      ) : (
        <div className="w-full max-w-4xl space-y-4">
          {/* Preview Canvas */}
          <div className="flex justify-center">
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-[48vh] rounded-none border-[1.5px] border-[var(--bun-border)] bg-black bun-shadow-md object-contain"
            />
          </div>

          {/* Transport + Timeline Toolbar */}
          <div className="bun-card rounded-none p-3 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="px-3 py-1.5 rounded-none bg-[var(--bun-yellow)] text-[#171717] border-[1.5px] border-[var(--bun-border)] text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <span className="text-xs font-mono font-bold">
                  {formatTime(playhead)} / {formatTime(totalDuration)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSplitAtPlayhead}
                  className="px-2.5 py-1.5 rounded-none bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] text-xs font-bold inline-flex items-center gap-1 hover:bg-[var(--bun-mint)]"
                >
                  <Scissors className="w-3.5 h-3.5" /> Split
                </button>
                <label className="px-2.5 py-1.5 rounded-none bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bun-lavender)]">
                  <Plus className="w-3.5 h-3.5" /> Add Clip
                  <input
                    type="file"
                    accept="video/*,image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) void addMediaFiles(Array.from(e.target.files));
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Scrub Bar */}
            <input
              type="range"
              min={0}
              max={Math.max(0.1, totalDuration)}
              step={0.05}
              value={playhead}
              onChange={(e) => {
                setIsPlaying(false);
                setPlayhead(parseFloat(e.target.value));
              }}
              className="w-full accent-[#7C3AED]"
            />

            {/* Multi-Clip Track */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {clips.map((clip, idx) => {
                const dur = clipDuration(clip);
                const isSel = selectedClip?.id === clip.id;
                return (
                  <div
                    key={clip.id}
                    onClick={() => setSelectedClipId(clip.id)}
                    style={{ minWidth: `${Math.max(120, Math.round(dur * 38))}px` }}
                    className={`p-2 rounded-none border-[1.5px] cursor-pointer flex flex-col justify-between gap-1.5 transition-all ${
                      isSel
                        ? 'bg-[#EDE9FE] border-[#7C3AED] text-[#171717]'
                        : 'bg-[var(--bun-surface-muted)] border-[var(--bun-border)]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold truncate inline-flex items-center gap-1">
                        <Film className="w-3 h-3 shrink-0" />
                        {clip.name}
                      </span>
                      <span className="text-[10px] font-mono font-bold opacity-70">
                        {dur.toFixed(1)}s
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveClip(idx, -1);
                        }}
                        className="p-1 rounded hover:bg-black/10"
                        title="Move Left"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveClip(idx, 1);
                        }}
                        className="p-1 rounded hover:bg-black/10"
                        title="Move Right"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setClips((prev) => prev.filter((x) => x.id !== clip.id));
                        }}
                        className="p-1 rounded hover:bg-red-100 text-red-600"
                        title="Delete Clip"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </EditorShell>
  );
};
