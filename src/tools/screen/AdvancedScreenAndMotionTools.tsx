import React, { useEffect, useRef, useState, useCallback } from 'react';
import { CircleDot, Square, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import {
  BackdropPicker,
  ControlSection,
  RangeControl,
} from '@/components/editor/SharedControls';
import {
  BACKDROP_PRESETS,
  drawRoundedRectPath,
  paintBackdrop,
} from '@/engines/canvas-engine/canvasHelpers';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';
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
              className={`py-1.5 rounded-lg text-xs font-bold border-[1.5px] ${
                pipCorner === id
                  ? 'bg-[#FFE58F] text-[#171717] border-[#242424]'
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
            className="w-full py-2.5 rounded-xl bg-[#FFC5A8] text-[#171717] text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
          >
            <CircleDot className="w-4 h-4 text-[#DC2626]" /> Start Screen + Cam
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="w-full py-2.5 rounded-xl bg-[#EF4444] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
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
          className="max-w-full max-h-[70vh] rounded-2xl border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-black"
        />
      ) : (
        <canvas
          ref={previewCanvasRef}
          width={1280}
          height={720}
          className={`max-w-full max-h-[70vh] rounded-2xl border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-[#17161B] ${
            isRecording ? 'block' : 'hidden'
          }`}
        />
      )}
      {!isRecording && !recordedUrl && (
        <div className="bun-card rounded-2xl p-8 text-center max-w-md space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFC5A8] border-[1.5px] border-[#242424] flex items-center justify-center">
            <CircleDot className="w-7 h-7 text-[#171717]" />
          </div>
          <h2 className="font-display font-extrabold text-xl">Screen & Webcam Recorder</h2>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            Captures your screen with a floating webcam circle composited in real time on your device.
          </p>
          <button
            type="button"
            onClick={() => void startRecording()}
            className="px-5 py-2.5 rounded-xl bg-[#FFE58F] text-[#171717] text-xs font-extrabold bun-btn"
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
          className="p-6 rounded-2xl border-[1.5px] border-[var(--bun-border)] bun-shadow-md max-w-3xl w-full"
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
        <label className="bun-card rounded-2xl p-8 text-center max-w-md space-y-4 cursor-pointer">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFC5A8] border-[1.5px] border-[#242424] flex items-center justify-center">
            <Upload className="w-7 h-7 text-[#171717]" />
          </div>
          <h2 className="font-display font-extrabold text-xl">Recording Beautifier</h2>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            Wrap any screen recording in a smooth backdrop, rounded corners, shadow, and manual zoom curve.
          </p>
          <span className="inline-block px-5 py-2.5 rounded-xl bg-[#FFE58F] text-[#171717] text-xs font-extrabold bun-btn">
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
 * 3. Product Launch Video Maker (3-scene automated launch reel -> GIF/WebM)
 */
export const ProductLaunchVideoMakerTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [productName, setProductName] = useState('Makebun 1.0');
  const [tagline, setTagline] = useState('One creative studio. A world of tools.');
  const [ctaText, setCtaText] = useState('Try free at makebun.site');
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

      const scene = progress < 0.35 ? 0 : progress < 0.72 ? 1 : 2;
      const localT =
        scene === 0
          ? progress / 0.35
          : scene === 1
            ? (progress - 0.35) / 0.37
            : (progress - 0.72) / 0.28;

      const pop = Math.min(1, localT * 2.2);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(0.9 + pop * 0.1, 0.9 + pop * 0.1);
      ctx.globalAlpha = pop;

      ctx.fillStyle = '#171717';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (scene === 0) {
        drawRoundedRectPath(ctx, -120, -110, 240, 42, 21);
        ctx.fillStyle = '#FFE58F';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
        ctx.fillStyle = '#171717';
        ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('INTRODUCING', 0, -89);

        ctx.font = '900 84px "Bricolage Grotesque", sans-serif';
        ctx.fillText(productName, 0, 10, w - 80);
      } else if (scene === 1) {
        ctx.font = '900 54px "Bricolage Grotesque", sans-serif';
        ctx.fillText(tagline, 0, -20, w - 100);
        ctx.fillStyle = '#626262';
        ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('No signup · No watermarks · 100% browser', 0, 46);
      } else {
        drawRoundedRectPath(ctx, -260, -45, 520, 90, 22);
        ctx.fillStyle = '#FFC5A8';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
        ctx.fillStyle = '#171717';
        ctx.font = '900 32px "Bricolage Grotesque", sans-serif';
        ctx.fillText(ctaText, 0, 2, 480);
      }
      ctx.restore();
    },
    [backdropId, productName, tagline, ctaText]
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
      renderFrame(ctx, ((now - start) % 4500) / 4500);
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
        durationMs: 4500,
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
      <ControlSection title="Launch Copy">
        <input
          type="text"
          value={productName}
          onChange={(e) => setProductName(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold mb-1.5"
        />
        <input
          type="text"
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium mb-1.5"
        />
        <input
          type="text"
          value={ctaText}
          onChange={(e) => setCtaText(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium"
        />
      </ControlSection>
      <ControlSection title="Backdrop">
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
      </ControlSection>
      <ControlSection title="Export Format">
        <div className="grid grid-cols-2 gap-2">
          {(['gif', 'webm'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setExportFmt(fmt)}
              className={`py-1.5 rounded-lg text-xs font-bold uppercase border-[1.5px] ${
                exportFmt === fmt
                  ? 'bg-[#FFE58F] text-[#171717] border-[#242424]'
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
      exportLabel={`Export ${exportFmt.toUpperCase()}`}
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
