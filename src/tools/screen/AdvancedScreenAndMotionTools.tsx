import React, { useEffect, useRef, useState, useCallback } from 'react';
import { CircleDot, Pause, Play, Square, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import {
  BackdropPicker,
  ControlSection,
  RangeControl,
} from '@/components/editor/SharedControls';
import {
  BACKDROP_PRESETS,
  createSampleScreenshotCanvas,
  drawRoundedRectPath,
  drawWindowChrome,
  paintBackdrop,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  downloadBlob,
  formatFileSize,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';
import {
  exportAnimatedGif,
  exportAnimatedWebM,
} from '@/engines/animation-engine/videoExport';

/**
 * 1. Screen & Webcam PiP Recorder
 */
export const ScreenAndWebcamRecorderTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamsRef = useRef<MediaStream[]>([]);
  const chunksRef = useRef<BlobPart[]>([]);
  const rafRef = useRef<number>(0);

  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [pipCorner, setPipCorner] = useState<'br' | 'bl' | 'tr' | 'tl'>('br');
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Record screen + floating webcam bubble composited locally.'
  );

  useEffect(() => {
    if (!isRecording) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const startRecording = async () => {
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      });
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 480, height: 480 },
        audio: true,
      });
      streamsRef.current = [screenStream, camStream];

      const screenVid = document.createElement('video');
      screenVid.srcObject = screenStream;
      screenVid.muted = true;
      await screenVid.play();

      const camVid = document.createElement('video');
      camVid.srcObject = camStream;
      camVid.muted = true;
      await camVid.play();

      const canvas = previewCanvasRef.current ?? document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d')!;

      const draw = () => {
        ctx.drawImage(screenVid, 0, 0, canvas.width, canvas.height);
        const size = 160;
        const pad = 28;
        const x = pipCorner.includes('r') ? canvas.width - size - pad : pad;
        const y = pipCorner.includes('b') ? canvas.height - size - pad : pad;

        ctx.save();
        ctx.beginPath();
        ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(camVid, x, y, size, size);
        ctx.restore();

        ctx.beginPath();
        ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#FFE58F';
        ctx.stroke();

        rafRef.current = requestAnimationFrame(draw);
      };
      rafRef.current = requestAnimationFrame(draw);

      const canvasStream = canvas.captureStream(30);
      const tracks = [
        ...canvasStream.getVideoTracks(),
        ...camStream.getAudioTracks(),
      ];
      const combined = new MediaStream(tracks);

      chunksRef.current = [];
      const recorder = new MediaRecorder(combined, {
        mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm',
      });
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        cancelAnimationFrame(rafRef.current);
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        setRecordedBlob(blob);
        setRecordedUrl(URL.createObjectURL(blob));
        setIsRecording(false);
        streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
        setStatusMessage(`Recording ready (${formatFileSize(blob.size)})`);
      };

      screenStream.getVideoTracks()[0].onended = () => {
        if (recorder.state !== 'inactive') recorder.stop();
      };

      recorderRef.current = recorder;
      setRecordedBlob(null);
      setRecordedUrl(null);
      setElapsedSec(0);
      recorder.start(250);
      setIsRecording(true);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Recording cancelled');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const controls = (
    <>
      <ControlSection title="Webcam Bubble Position">
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['tl', 'Top Left'],
              ['tr', 'Top Right'],
              ['bl', 'Bottom Left'],
              ['br', 'Bottom Right'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPipCorner(id)}
              className={`py-1.5 rounded-none text-xs font-bold border-[1.5px] ${
                pipCorner === id
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </ControlSection>
      <ControlSection title="Capture">
        {!isRecording ? (
          <button
            type="button"
            onClick={() => void startRecording()}
            className="w-full py-2.5 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
          >
            <CircleDot className="w-4 h-4 text-[#DC2626]" /> Start Screen + Cam
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="w-full py-2.5 rounded-none bg-[#EF4444] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
          >
            <Square className="w-3.5 h-3.5 fill-white" /> Stop ({elapsedSec}s)
          </button>
        )}
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel={recordedBlob ? 'Download WebM' : undefined}
      onExport={
        recordedBlob
          ? () => downloadBlob(recordedBlob, `makebun-screen-cam-${Date.now()}.webm`)
          : undefined
      }
      statusMessage={statusMessage}
      controls={controls}
    >
      {recordedUrl ? (
        <video
          src={recordedUrl}
          controls
          className="max-w-full max-h-[70vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-black"
        />
      ) : (
        <canvas
          ref={previewCanvasRef}
          width={1280}
          height={720}
          className={`max-w-full max-h-[70vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-[#17161B] ${
            isRecording ? 'block' : 'hidden'
          }`}
        />
      )}
      {!isRecording && !recordedUrl && (
        <div className="bun-card rounded-none p-8 text-center max-w-md space-y-4">
          <div className="w-14 h-14 mx-auto rounded-none bg-[#FF4F00] border-[1.5px] border-[var(--bun-border)] flex items-center justify-center">
            <CircleDot className="w-7 h-7 text-[#171717]" />
          </div>
          <h2 className="font-display font-extrabold text-xl">Screen & Webcam Recorder</h2>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            Captures your screen with a floating webcam circle composited in real time on your device.
          </p>
          <button
            type="button"
            onClick={() => void startRecording()}
            className="px-5 py-2.5 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn"
          >
            Start Recording
          </button>
        </div>
      )}
    </EditorShell>
  );
};

/**
 * 2. Recording Beautifier (backdrop + rounded corners + manual zoom curve -> WebM)
 */
export const RecordingBeautifierTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [backdropId, setBackdropId] = useState('lavender-dream');
  const [padding, setPadding] = useState(56);
  const [radius, setRadius] = useState(18);
  const [zoomScale, setZoomScale] = useState(1.25);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Upload a screen recording (WebM/MP4) to wrap in a backdrop & zoom curve.'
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

  const handleExport = async () => {
    if (!videoUrl) return;
    setIsExporting(true);
    try {
      const player = document.createElement('video');
      player.src = videoUrl;
      player.muted = true;
      player.playsInline = true;
      await new Promise<void>((res) => {
        player.onloadedmetadata = () => res();
      });

      const w = 1280;
      const h = 720;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];

      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      const done = new Promise<Blob>((res) => {
        recorder.onstop = () => res(new Blob(chunks, { type: 'video/webm' }));
      });

      recorder.start(100);
      await player.play();

      await new Promise<void>((res) => {
        const tick = () => {
          if (player.paused || player.ended) {
            res();
            return;
          }
          const progress = player.currentTime / Math.max(0.1, player.duration);
          const dynamicZoom =
            1 + Math.sin(progress * Math.PI) * (zoomScale - 1);

          paintBackdrop(ctx, w, h, backdrop);
          const boxW = w - padding * 2;
          const boxH = h - padding * 2;

          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.28)';
          ctx.shadowBlur = 32;
          ctx.shadowOffsetY = 14;
          drawRoundedRectPath(ctx, padding, padding, boxW, boxH, radius);
          ctx.fillStyle = '#000';
          ctx.fill();
          ctx.restore();

          ctx.save();
          drawRoundedRectPath(ctx, padding, padding, boxW, boxH, radius);
          ctx.clip();
          const zw = boxW * dynamicZoom;
          const zh = boxH * dynamicZoom;
          ctx.drawImage(player, padding - (zw - boxW) / 2, padding - (zh - boxH) / 2, zw, zh);
          ctx.restore();

          setStatusMessage(`Beautifying... ${Math.round(progress * 100)}%`);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      recorder.stop();
      const blob = await done;
      downloadBlob(blob, `${tool.slug}.webm`);
      setStatusMessage(`Exported ${tool.slug}.webm (${formatFileSize(blob.size)})`);
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Backdrop">
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
      </ControlSection>
      <ControlSection title="Frame & Zoom">
        <RangeControl label="Padding" value={padding} min={16} max={100} unit="px" onChange={setPadding} />
        <RangeControl label="Corner Radius" value={radius} min={0} max={36} unit="px" onChange={setRadius} />
        <RangeControl label="Mid-clip Zoom" value={zoomScale} min={1} max={1.6} step={0.05} unit="×" onChange={setZoomScale} />
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={handleUpload}
      acceptFiles="video/*"
      uploadLabel="Upload Recording"
      exportLabel={videoUrl ? 'Export Beautified WebM' : undefined}
      isExporting={isExporting}
      onExport={videoUrl ? () => void handleExport() : undefined}
      statusMessage={statusMessage}
      controls={controls}
    >
      {videoUrl ? (
        <div
          className="p-6 rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md max-w-3xl w-full"
          style={{
            background:
              BACKDROP_PRESETS.find((b) => b.id === backdropId)?.previewCss ??
              '#E8DAFA',
          }}
        >
          <video
            src={videoUrl}
            controls
            style={{ borderRadius: `${radius}px` }}
            className="w-full max-h-[60vh] shadow-2xl bg-black"
          />
        </div>
      ) : (
        <label className="bun-card rounded-none p-8 text-center max-w-md space-y-4 cursor-pointer">
          <div className="w-14 h-14 mx-auto rounded-none bg-[#FF4F00] border-[1.5px] border-[var(--bun-border)] flex items-center justify-center">
            <Upload className="w-7 h-7 text-[#171717]" />
          </div>
          <h2 className="font-display font-extrabold text-xl">Recording Beautifier</h2>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            Wrap any screen recording in a smooth backdrop, rounded corners, shadow, and manual zoom curve.
          </p>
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
 * 3. Product Launch Video Maker (4-scene pro launch studio -> GIF/WebM)
 */
type LaunchTheme = 'brutalist' | 'keynote' | 'midnight' | 'bento' | 'arcade';
type LaunchFx = 'orbs' | 'grid' | 'confetti' | 'none';

export const ProductLaunchVideoMakerTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [theme, setTheme] = useState<LaunchTheme>('brutalist');
  const [fx, setFx] = useState<LaunchFx>('orbs');
  const [aspect, setAspect] = useState<'16:9' | '1:1' | '9:16'>('16:9');
  const [backdropId, setBackdropId] = useState('lavender-dream');
  const [accentColor, setAccentColor] = useState('#FFE58F');

  const [badgeText, setBadgeText] = useState('✦ INTRODUCING');
  const [productName, setProductName] = useState('Makebun 1.0');
  const [tagline, setTagline] = useState('One creative studio. A world of tools.');
  const [stat1, setStat1] = useState('65+ Tools');
  const [stat2, setStat2] = useState('0 Watermarks');
  const [stat3, setStat3] = useState('100% Free');
  const [ctaText, setCtaText] = useState('Try free at makebun.site');

  const [productShot, setProductShot] = useState<HTMLCanvasElement>(() =>
    createSampleScreenshotCanvas()
  );
  const [durationSec, setDurationSec] = useState(7);
  const [isPlaying, setIsPlaying] = useState(true);
  const [manualScene, setManualScene] = useState<number>(0);
  const [exportFmt, setExportFmt] = useState<'gif' | 'webm'>('gif');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const getDims = useCallback(() => {
    if (aspect === '1:1') return { w: 720, h: 720 };
    if (aspect === '9:16') return { w: 540, h: 960 };
    return { w: 960, h: 540 };
  }, [aspect]);

  const handleUploadShot = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setProductShot(off);
      setStatusMessage(`Loaded product screenshot: ${file.name}`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load screenshot');
    }
  };

  const renderFrame = useCallback(
    (ctx: CanvasRenderingContext2D, progress: number) => {
      const { w, h } = getDims();
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];
      paintBackdrop(ctx, w, h, backdrop);

      const isDark = theme === 'midnight' || theme === 'arcade' || backdropId === 'midnight' || backdropId === 'ocean-deep';
      if (theme === 'midnight') {
        ctx.fillStyle = '#131218';
        ctx.fillRect(0, 0, w, h);
      }
      const fg = isDark ? '#F7F4ED' : '#171717';

      // Animated Background FX
      if (fx === 'orbs') {
        const a = progress * Math.PI * 2;
        const orbs = [
          { x: w * 0.2 + Math.cos(a) * 60, y: h * 0.25 + Math.sin(a) * 40, r: 150, c: 'rgba(201,167,245,0.35)' },
          { x: w * 0.8 + Math.sin(a) * 50, y: h * 0.75 + Math.cos(a) * 50, r: 170, c: 'rgba(255,197,168,0.35)' },
        ];
        for (const o of orbs) {
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
          ctx.fillStyle = o.c;
          ctx.fill();
        }
      } else if (fx === 'grid') {
        ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(23,23,23,0.08)';
        ctx.lineWidth = 1.5;
        const shift = (progress * 120) % 48;
        for (let x = -48 + shift; x < w; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 0; y < h; y += 48) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      } else if (fx === 'confetti') {
        const confColors = ['#FFE58F', '#C9A7F5', '#FFC5A8', '#D5EFD8', '#F8D5E1'];
        for (let i = 0; i < 24; i++) {
          const cx = ((i * 137) % w);
          const cy = ((i * 89 + progress * h * 1.4) % (h + 40)) - 20;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(progress * 6 + i);
          ctx.fillStyle = confColors[i % confColors.length];
          ctx.fillRect(-6, -4, 12, 8);
          ctx.restore();
        }
      }

      // 4 Scenes: 0 (Intro), 1 (Product Mockup), 2 (3 Feature Cards), 3 (CTA Outro)
      const scene =
        progress < 0.25 ? 0 : progress < 0.55 ? 1 : progress < 0.8 ? 2 : 3;
      const localT =
        scene === 0
          ? progress / 0.25
          : scene === 1
            ? (progress - 0.25) / 0.3
            : scene === 2
              ? (progress - 0.55) / 0.25
              : (progress - 0.8) / 0.2;

      const ease = 1 - Math.pow(1 - Math.min(1, localT * 1.8), 3);

      ctx.save();
      ctx.translate(w / 2, h / 2);

      if (scene === 0) {
        ctx.globalAlpha = ease;
        ctx.scale(0.88 + ease * 0.12, 0.88 + ease * 0.12);

        // Badge
        ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
        const bw = ctx.measureText(badgeText).width + 44;
        drawRoundedRectPath(ctx, -bw / 2, -120, bw, 42, 21);
        ctx.fillStyle = accentColor;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
        ctx.fillStyle = '#171717';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, 0, -99);

        ctx.fillStyle = fg;
        ctx.font = `900 ${aspect === '9:16' ? 56 : 76}px "Bricolage Grotesque", sans-serif`;
        ctx.fillText(productName, 0, -10, w - 70);

        ctx.fillStyle = isDark ? 'rgba(247,244,237,0.78)' : 'rgba(23,23,23,0.75)';
        ctx.font = `600 ${aspect === '9:16' ? 22 : 26}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(tagline, 0, 58, w - 80);
      } else if (scene === 1) {
        // Floating Product Window Showcase
        const frameW = Math.min(w * 0.78, 660);
        const frameH = Math.min(h * 0.68, 390);
        const floatY = Math.sin(localT * Math.PI * 2) * 8;
        const tilt = (1 - ease) * 0.08;
        ctx.rotate(-tilt);
        ctx.translate(0, floatY);
        ctx.scale(0.92 + ease * 0.08, 0.92 + ease * 0.08);

        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.28)';
        ctx.shadowBlur = 32;
        ctx.shadowOffsetY = 16;
        drawRoundedRectPath(ctx, -frameW / 2, -frameH / 2, frameW, frameH, 20);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.restore();

        ctx.save();
        drawRoundedRectPath(ctx, -frameW / 2, -frameH / 2, frameW, frameH, 20);
        ctx.clip();
        drawWindowChrome(ctx, -frameW / 2, -frameH / 2, frameW, 34, 20, 'browser-light', 'makebun.site');
        ctx.drawImage(productShot, -frameW / 2, -frameH / 2 + 34, frameW, frameH - 34);
        ctx.restore();

        drawRoundedRectPath(ctx, -frameW / 2, -frameH / 2, frameW, frameH, 20);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
      } else if (scene === 2) {
        // 3 Animated Bento Feature Cards
        const stats = [
          { label: stat1, bg: '#FFE58F' },
          { label: stat2, bg: '#D5EFD8' },
          { label: stat3, bg: '#FFC5A8' },
        ];
        const isVertical = aspect === '9:16';
        const cardW = isVertical ? w * 0.76 : (w - 140) / 3;
        const cardH = isVertical ? 110 : 180;

        stats.forEach((st, idx) => {
          const itemEase = Math.max(0, Math.min(1, (localT - idx * 0.14) * 2.4));
          const cx = isVertical ? 0 : (idx - 1) * (cardW + 20);
          const cy = isVertical ? (idx - 1) * (cardH + 22) : 0;

          ctx.save();
          ctx.translate(cx, cy + (1 - itemEase) * 35);
          ctx.globalAlpha = itemEase;

          drawRoundedRectPath(ctx, -cardW / 2 + 6, -cardH / 2 + 6, cardW, cardH, 22);
          ctx.fillStyle = '#242424';
          ctx.fill();

          drawRoundedRectPath(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 22);
          ctx.fillStyle = st.bg;
          ctx.fill();
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = '#242424';
          ctx.stroke();

          ctx.fillStyle = '#171717';
          ctx.font = `900 ${isVertical ? 28 : 30}px "Bricolage Grotesque", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(st.label, 0, 0, cardW - 24);
          ctx.restore();
        });
      } else {
        // CTA Outro
        ctx.scale(0.88 + ease * 0.12, 0.88 + ease * 0.12);
        const btnW = Math.min(w - 80, 540);
        const btnH = 92;

        drawRoundedRectPath(ctx, -btnW / 2 + 8, -btnH / 2 + 8, btnW, btnH, 24);
        ctx.fillStyle = '#242424';
        ctx.fill();

        drawRoundedRectPath(ctx, -btnW / 2, -btnH / 2, btnW, btnH, 24);
        ctx.fillStyle = accentColor;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#242424';
        ctx.stroke();

        ctx.fillStyle = '#171717';
        ctx.font = `900 ${aspect === '9:16' ? 26 : 32}px "Bricolage Grotesque", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ctaText, 0, 2, btnW - 40);
      }

      ctx.restore();
    },
    [
      getDims,
      backdropId,
      theme,
      fx,
      accentColor,
      badgeText,
      productName,
      tagline,
      stat1,
      stat2,
      stat3,
      ctaText,
      productShot,
      aspect,
    ]
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const { w, h } = getDims();
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;

    if (!isPlaying) {
      const sceneProgress = [0.15, 0.42, 0.72, 0.94][manualScene] ?? 0.15;
      renderFrame(ctx, sceneProgress);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const durationMs = durationSec * 1000;
    const loop = (now: number) => {
      renderFrame(ctx, ((now - start) % durationMs) / durationMs);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [renderFrame, getDims, isPlaying, manualScene, durationSec]);

  const handleExport = async () => {
    setIsExporting(true);
    const { w, h } = getDims();
    try {
      const opts = {
        width: w,
        height: h,
        fps: exportFmt === 'gif' ? 20 : 30,
        durationMs: durationSec * 1000,
        renderFrame: (ctx: CanvasRenderingContext2D, p: number) => renderFrame(ctx, p),
        onProgress: (pct: number) =>
          setStatusMessage(`Encoding ${exportFmt.toUpperCase()}... ${pct}%`),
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

  const controls = (
    <>
      <ControlSection title="Scenes & Playback">
        <div className="grid grid-cols-4 gap-1 mb-2">
          {['Intro', 'App', 'Stats', 'CTA'].map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setManualScene(idx);
              }}
              className={`py-1.5 rounded-none text-[11px] font-bold border-[1.5px] ${
                !isPlaying && manualScene === idx
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          className="w-full py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[#FF4F00] text-white inline-flex items-center justify-center gap-1.5"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {isPlaying ? 'Pause Timeline' : 'Play Full Reel'}
        </button>
      </ControlSection>

      <ControlSection title="Theme & Background FX">
        <div className="grid grid-cols-3 gap-1.5 mb-2">
          {(['brutalist', 'keynote', 'midnight', 'bento', 'arcade'] as LaunchTheme[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTheme(t)}
              className={`py-1 rounded-none text-[11px] font-bold capitalize border-[1.5px] ${
                theme === t
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1 mb-2">
          {(['orbs', 'grid', 'confetti', 'none'] as LaunchFx[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFx(f)}
              className={`py-1 rounded-none text-[10px] font-bold capitalize border-[1.5px] ${
                fx === f
                  ? 'bg-[var(--bun-surface-muted)] text-[var(--bun-text)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
      </ControlSection>

      <ControlSection title="Copy & Feature Cards">
        <div className="space-y-1.5">
          <input
            type="text"
            value={badgeText}
            onChange={(e) => setBadgeText(e.target.value)}
            placeholder="Intro badge"
            className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
          />
          <input
            type="text"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            placeholder="Product name"
            className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
          />
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Tagline"
            className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs"
          />
          <div className="grid grid-cols-3 gap-1">
            <input
              type="text"
              value={stat1}
              onChange={(e) => setStat1(e.target.value)}
              className="px-2 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-[11px] font-bold"
            />
            <input
              type="text"
              value={stat2}
              onChange={(e) => setStat2(e.target.value)}
              className="px-2 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-[11px] font-bold"
            />
            <input
              type="text"
              value={stat3}
              onChange={(e) => setStat3(e.target.value)}
              className="px-2 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-[11px] font-bold"
            />
          </div>
          <input
            type="text"
            value={ctaText}
            onChange={(e) => setCtaText(e.target.value)}
            placeholder="CTA text"
            className="w-full px-2.5 py-1 rounded-none border border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
          />
        </div>
      </ControlSection>

      <ControlSection title="Aspect, Accent & Export">
        <div className="grid grid-cols-3 gap-1.5 mb-2">
          {(['16:9', '1:1', '9:16'] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAspect(a)}
              className={`py-1 rounded-none text-[11px] font-bold border-[1.5px] ${
                aspect === a
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {a}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-bold">Accent</span>
          <div className="flex gap-1.5">
            {['#FFE58F', '#FFC5A8', '#C9A7F5', '#D5EFD8'].map((c) => (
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
        <RangeControl label="Total Duration" value={durationSec} min={4} max={12} unit="s" onChange={setDurationSec} />
        <div className="grid grid-cols-2 gap-2 mt-2">
          {(['gif', 'webm'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setExportFmt(fmt)}
              className={`py-1.5 rounded-none text-xs font-bold uppercase border-[1.5px] ${
                exportFmt === fmt
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUploadShot(f)}
      uploadLabel="Product Screenshot"
      exportLabel={`Export ${exportFmt.toUpperCase()}`}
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
  );
};
