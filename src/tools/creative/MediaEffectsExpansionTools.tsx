import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import {
  BackdropPicker,
  ControlSection,
  RangeControl,
} from '@/components/editor/SharedControls';
import {
  BACKDROP_PRESETS,
  createSampleScreenshotCanvas,
  paintBackdrop,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';
import {
  exportAnimatedGif,
  exportAnimatedWebM,
} from '@/engines/animation-engine/videoExport';
import { exportAudioBufferAsWav } from '@/engines/audio-engine/wavExport';

/**
 * 1. Animated Counter Maker
 */
export const AnimatedCounterTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [targetNum, setTargetNum] = useState(10000);
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('+ users');
  const [backdropId, setBackdropId] = useState('lavender-dream');
  const [exportFmt, setExportFmt] = useState<'gif' | 'webm'>('gif');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const renderFrame = useCallback(
    (ctx: CanvasRenderingContext2D, progress: number) => {
      const w = 960;
      const h = 540;
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];
      paintBackdrop(ctx, w, h, backdrop);

      const eased = 1 - Math.pow(1 - Math.min(1, progress * 1.3), 3);
      const val = Math.round(targetNum * eased).toLocaleString();
      ctx.fillStyle = backdropId === 'midnight' ? '#F7F4ED' : '#171717';
      ctx.font = '900 108px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${prefix}${val}${suffix}`, w / 2, h / 2, w - 80);
    },
    [targetNum, prefix, suffix, backdropId]
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = 960;
    c.height = 540;
    const ctx = c.getContext('2d')!;
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      renderFrame(ctx, ((now - start) % 3000) / 3000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [renderFrame]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const opts = {
        width: 960,
        height: 540,
        fps: exportFmt === 'gif' ? 20 : 30,
        durationMs: 3000,
        renderFrame,
        onProgress: (p: number) => setStatusMessage(`Encoding... ${p}%`),
      };
      if (exportFmt === 'gif') {
        const res = await exportAnimatedGif(opts, tool.slug);
        setStatusMessage(`Exported ${tool.slug}.gif (${formatFileSize(res.sizeBytes)})`);
      } else {
        const res = await exportAnimatedWebM(opts, tool.slug);
        setStatusMessage(`Exported ${tool.slug}.webm (${formatFileSize(res.sizeBytes)})`);
      }
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel={`Export ${exportFmt.toUpperCase()}`}
      isExporting={isExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={
        <>
          <ControlSection title="Counter Target">
            <input
              type="number"
              value={targetNum}
              onChange={(e) => setTargetNum(Number(e.target.value) || 0)}
              className="w-full px-2.5 py-1.5 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold mb-1.5"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                placeholder="Prefix ($)"
                className="px-2 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs"
              />
              <input
                type="text"
                value={suffix}
                onChange={(e) => setSuffix(e.target.value)}
                placeholder="Suffix (+)"
                className="px-2 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs"
              />
            </div>
          </ControlSection>
          <ControlSection title="Backdrop">
            <BackdropPicker value={backdropId} onChange={setBackdropId} />
          </ControlSection>
          <ControlSection title="Format">
            <div className="grid grid-cols-2 gap-2">
              {(['gif', 'webm'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setExportFmt(fmt)}
                  className={`py-1.5 rounded-none text-xs font-bold uppercase border-[1.5px] ${
                    exportFmt === fmt ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]' : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </ControlSection>
        </>
      }
    >
      <canvas ref={canvasRef} className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain" />
    </EditorShell>
  );
};

/**
 * 2 & 3. Video Frame Extractor & GIF Loop/Reverse Studio
 */
export const VideoFrameAndLoopTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [reverse, setReverse] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Upload an MP4 or WebM clip to extract frames or create a boomerang/reverse loop.'
  );

  const handleUpload = (file: File) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(file));
    setStatusMessage(`Loaded ${file.name}`);
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('video/')) {
      handleUpload(initialFile);
    }
  }, [initialFile]);

  const handleAction = async () => {
    const v = videoRef.current;
    if (!v || !videoUrl) return;

    if (tool.id === 'video-frame-extractor') {
      const c = document.createElement('canvas');
      c.width = v.videoWidth || 1280;
      c.height = v.videoHeight || 720;
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
      const res = await exportCanvasImage(c, `frame-${v.currentTime.toFixed(1)}s`, 'png');
      setStatusMessage(`Captured ${res.filename} (${c.width}×${c.height})`);
      return;
    }

    setIsExporting(true);
    try {
      const dur = Math.min(4, v.duration || 3);
      const fps = 12;
      const frames = Math.max(4, Math.round(dur * fps));
      const w = 540;
      const h = Math.max(16, Math.round((w / (v.videoWidth || 16)) * (v.videoHeight || 9)));

      const captured: HTMLCanvasElement[] = [];
      for (let i = 0; i < frames; i++) {
        const t = (i / frames) * dur;
        await new Promise<void>((res) => {
          const onSeek = () => {
            v.removeEventListener('seeked', onSeek);
            res();
          };
          v.addEventListener('seeked', onSeek);
          v.currentTime = t;
        });
        const frameC = document.createElement('canvas');
        frameC.width = w;
        frameC.height = h;
        frameC.getContext('2d')!.drawImage(v, 0, 0, w, h);
        captured.push(frameC);
      }

      const sequence = reverse ? [...captured].reverse() : [...captured, ...[...captured].reverse()];
      const res = await exportAnimatedGif(
        {
          width: w,
          height: h,
          fps,
          durationMs: (sequence.length / fps) * 1000,
          renderFrame: (ctx, p) => {
            const idx = Math.min(sequence.length - 1, Math.floor(p * sequence.length));
            ctx.drawImage(sequence[idx], 0, 0);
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

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={handleUpload}
      acceptFiles="video/*"
      uploadLabel="Upload Video"
      exportLabel={
        videoUrl
          ? tool.id === 'video-frame-extractor'
            ? 'Capture PNG Frame'
            : 'Export Loop GIF'
          : undefined
      }
      isExporting={isExporting}
      onExport={videoUrl ? () => void handleAction() : undefined}
      statusMessage={statusMessage}
      controls={
        tool.id === 'gif-speed-and-reverse' ? (
          <ControlSection title="Loop Mode">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setReverse(true)}
                className={`py-1.5 rounded-none text-xs font-bold border-[1.5px] ${
                  reverse ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]' : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                Reverse
              </button>
              <button
                type="button"
                onClick={() => setReverse(false)}
                className={`py-1.5 rounded-none text-xs font-bold border-[1.5px] ${
                  !reverse ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]' : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                Boomerang
              </button>
            </div>
          </ControlSection>
        ) : (
          <ControlSection title="Instructions">
            <p className="text-xs text-[var(--bun-text-secondary)]">
              Scrub the video timeline to any exact frame and click Capture PNG Frame.
            </p>
          </ControlSection>
        )
      }
    >
      {videoUrl ? (
        <video
          ref={videoRef}
          src={videoUrl}
          controls
          className="max-w-full max-h-[70vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-black"
        />
      ) : (
        <label className="bun-card rounded-none p-8 text-center max-w-md space-y-4 cursor-pointer">
          <div className="w-14 h-14 mx-auto rounded-none bg-[var(--bun-surface-muted)] border-[1.5px] border-[var(--bun-border)] flex items-center justify-center">
            <Upload className="w-7 h-7 text-[#171717]" />
          </div>
          <h2 className="font-display font-extrabold text-xl">{tool.name}</h2>
          <span className="inline-block px-5 py-2.5 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn">
            Choose Video File
          </span>
          <input
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUpload(f);
            }}
          />
        </label>
      )}
    </EditorShell>
  );
};

/**
 * 4 & 5. Halftone Dot Effect & Image Blur/Retouch Studio
 */
export const PhotoRetouchAndHalftoneTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isHalftone = tool.id === 'halftone-effect';
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [dotSize, setDotSize] = useState(10);
  const [blurPx, setBlurPx] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleUpload = async (file: File) => {
    const img = await loadImageFromFile(file);
    const off = document.createElement('canvas');
    off.width = img.naturalWidth || img.width;
    off.height = img.naturalHeight || img.height;
    off.getContext('2d')?.drawImage(img, 0, 0);
    setSource(off);
    setStatusMessage(`Loaded ${file.name}`);
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleUpload(initialFile);
    }
  }, [initialFile]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !source) return;
    c.width = source.width;
    c.height = source.height;
    const ctx = c.getContext('2d')!;

    if (isHalftone) {
      ctx.fillStyle = '#FAF7F2';
      ctx.fillRect(0, 0, c.width, c.height);
      const sctx = source.getContext('2d')!;
      const data = sctx.getImageData(0, 0, source.width, source.height).data;
      ctx.fillStyle = '#171717';
      for (let y = 0; y < source.height; y += dotSize) {
        for (let x = 0; x < source.width; x += dotSize) {
          const idx = (y * source.width + x) * 4;
          const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
          const r = ((1 - lum) * dotSize) / 2;
          if (r > 0.5) {
            ctx.beginPath();
            ctx.arc(x + dotSize / 2, y + dotSize / 2, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      return;
    }

    ctx.filter = `blur(${blurPx}px) brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
    ctx.drawImage(source, 0, 0);
  }, [source, isHalftone, dotSize, blurPx, brightness, contrast, saturation]);

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      exportLabel="Export PNG"
      onExport={async () => {
        if (!canvasRef.current) return;
        const res = await exportCanvasImage(canvasRef.current, tool.slug, 'png');
        setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
      }}
      statusMessage={statusMessage}
      controls={
        isHalftone ? (
          <ControlSection title="Halftone Grid">
            <RangeControl label="Dot Spacing" value={dotSize} min={5} max={24} unit="px" onChange={setDotSize} />
          </ControlSection>
        ) : (
          <ControlSection title="Retouch Adjustments">
            <RangeControl label="Blur" value={blurPx} min={0} max={24} unit="px" onChange={setBlurPx} />
            <RangeControl label="Brightness" value={brightness} min={40} max={180} unit="%" onChange={setBrightness} />
            <RangeControl label="Contrast" value={contrast} min={40} max={200} unit="%" onChange={setContrast} />
            <RangeControl label="Saturation" value={saturation} min={0} max={200} unit="%" onChange={setSaturation} />
          </ControlSection>
        )
      }
    >
      {!source ? (
        <ToolDropzoneCard
          title={isHalftone ? 'Drop an image for halftone dots' : 'Drop an image to retouch'}
          subtitle="Adjust blur, brightness, contrast, saturation, or halftone dot grids 100% locally."
          accept="image/*"
          onFileSelect={(f) => void handleUpload(f)}
          onUseSample={() => setSource(createSampleScreenshotCanvas())}
        />
      ) : (
        <canvas ref={canvasRef} className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain" />
      )}
    </EditorShell>
  );
};

/**
 * 6 & 7. Audio Fade/Speed Studio & Podcast Audiogram Maker
 */
export const AudioExpansionStudio: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const isAudiogram = tool.id === 'podcast-audiogram-maker';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [audioBuf, setAudioBuf] = useState<AudioBuffer | null>(null);
  const [title, setTitle] = useState('Episode 12: Building Local-First');
  const [speed, setSpeed] = useState(1);
  const [fadeSec, setFadeSec] = useState(1);
  const [backdropId, setBackdropId] = useState('lavender-dream');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Upload an MP3 or WAV file to get started.'
  );

  const loadAudio = async (file: File) => {
    const ctx = new AudioContext();
    const dec = await ctx.decodeAudioData(await file.arrayBuffer());
    setAudioBuf(dec);
    setStatusMessage(`Loaded ${file.name} (${dec.duration.toFixed(1)}s)`);
    await ctx.close();
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('audio/')) {
      void loadAudio(initialFile);
    }
  }, [initialFile]);

  const drawAudiogram = useCallback(
    (ctx: CanvasRenderingContext2D, progress: number) => {
      const w = 960;
      const h = 540;
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];
      paintBackdrop(ctx, w, h, backdrop);

      ctx.fillStyle = '#171717';
      ctx.font = '900 38px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, w / 2, 130, w - 100);

      for (let i = 0; i < 42; i++) {
        const amp = 24 + Math.abs(Math.sin(progress * Math.PI * 6 + i * 0.45)) * 120;
        const x = 140 + i * 16.5;
        ctx.fillStyle = '#242424';
        ctx.beginPath();
        ctx.roundRect(x, 310 - amp / 2, 10, amp, 5);
        ctx.fill();
      }
    },
    [backdropId, title]
  );

  useEffect(() => {
    if (!isAudiogram || !canvasRef.current) return;
    canvasRef.current.width = 960;
    canvasRef.current.height = 540;
    const ctx = canvasRef.current.getContext('2d')!;
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      drawAudiogram(ctx, ((now - start) % 3000) / 3000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isAudiogram, drawAudiogram]);

  const handleExport = async () => {
    if (isAudiogram) {
      setIsExporting(true);
      try {
        const res = await exportAnimatedWebM(
          {
            width: 960,
            height: 540,
            fps: 30,
            durationMs: 3000,
            renderFrame: drawAudiogram,
            onProgress: (p) => setStatusMessage(`Rendering audiogram... ${p}%`),
          },
          tool.slug
        );
        setStatusMessage(`Exported ${tool.slug}.webm (${formatFileSize(res.sizeBytes)})`);
      } finally {
        setIsExporting(false);
      }
      return;
    }

    if (!audioBuf) return;
    const outLen = Math.max(1, Math.round(audioBuf.length / speed));
    const offline = new OfflineAudioContext(
      audioBuf.numberOfChannels,
      outLen,
      audioBuf.sampleRate
    );
    const src = offline.createBufferSource();
    src.buffer = audioBuf;
    src.playbackRate.value = speed;

    const gain = offline.createGain();
    const dur = outLen / audioBuf.sampleRate;
    const f = Math.min(fadeSec, dur / 2);
    gain.gain.setValueAtTime(0.001, 0);
    gain.gain.linearRampToValueAtTime(1, f);
    gain.gain.setValueAtTime(1, Math.max(f, dur - f));
    gain.gain.linearRampToValueAtTime(0.001, dur);

    src.connect(gain);
    gain.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    const res = exportAudioBufferAsWav(rendered, tool.slug);
    setStatusMessage(`Exported ${tool.slug}.wav (${formatFileSize(res.sizeBytes)})`);
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void loadAudio(f)}
      acceptFiles="audio/*"
      uploadLabel="Upload Audio"
      exportLabel={isAudiogram ? 'Export WebM' : audioBuf ? 'Export WAV' : undefined}
      isExporting={isExporting}
      onExport={isAudiogram || audioBuf ? () => void handleExport() : undefined}
      statusMessage={statusMessage}
      controls={
        isAudiogram ? (
          <>
            <ControlSection title="Episode Title">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
              />
            </ControlSection>
            <ControlSection title="Backdrop">
              <BackdropPicker value={backdropId} onChange={setBackdropId} />
            </ControlSection>
          </>
        ) : (
          <ControlSection title="Speed & Fades">
            <RangeControl label="Playback Speed" value={speed} min={0.5} max={2} step={0.1} unit="×" onChange={setSpeed} />
            <RangeControl label="Fade In / Out" value={fadeSec} min={0} max={5} step={0.5} unit="s" onChange={setFadeSec} />
          </ControlSection>
        )
      }
    >
      {isAudiogram ? (
        <canvas ref={canvasRef} className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain" />
      ) : (
        <div className="bun-card rounded-none p-8 text-center max-w-md space-y-3">
          <h2 className="font-display font-extrabold text-xl">{tool.name}</h2>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            {audioBuf
              ? `Ready: ${audioBuf.duration.toFixed(1)}s at ${speed}× with ${fadeSec}s fades.`
              : 'Upload an audio file above to adjust speed and fade curves.'}
          </p>
        </div>
      )}
    </EditorShell>
  );
};
