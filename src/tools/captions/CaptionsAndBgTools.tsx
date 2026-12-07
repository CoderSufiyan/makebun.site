import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Mic, MicOff, Plus, Trash2, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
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
  paintBackdrop,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  downloadBlob,
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
  type ImageExportFormat,
} from '@/engines/export-engine/imageExport';

/**
 * 1 & 2. Background Remover / Background Replacer (instant client-side color-key + edge feather)
 */
export const BackgroundTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isReplacer = tool.id === 'background-replacer';

  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [tolerance, setTolerance] = useState(32);
  const [feather, setFeather] = useState(12);
  const [edgeConnected, setEdgeConnected] = useState(true);
  const [targetColor, setTargetColor] = useState<[number, number, number]>([255, 255, 255]);
  const [backdropId, setBackdropId] = useState(
    isReplacer ? 'lavender-dream' : 'transparent'
  );
  const [format, setFormat] = useState<ImageExportFormat>('png');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Click any background pixel on the image to sample & remove it.'
  );

  const sampleCorner = (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const p = ctx.getImageData(2, 2, 1, 1).data;
    setTargetColor([p[0], p[1], p[2]]);
  };

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSource(off);
      sampleCorner(off);
      setStatusMessage(`Loaded ${file.name}. Click background to refine key color.`);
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
    (target: HTMLCanvasElement) => {
      if (!source) return;
      target.width = source.width;
      target.height = source.height;
      const ctx = target.getContext('2d')!;

      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];
      paintBackdrop(ctx, target.width, target.height, backdrop);

      const cutCanvas = document.createElement('canvas');
      cutCanvas.width = source.width;
      cutCanvas.height = source.height;
      const cctx = cutCanvas.getContext('2d')!;
      cctx.drawImage(source, 0, 0);

      const imgData = cctx.getImageData(0, 0, cutCanvas.width, cutCanvas.height);
      const data = imgData.data;
      const w = cutCanvas.width;
      const h = cutCanvas.height;
      const [tr, tg, tb] = targetColor;
      const maxDist = tolerance * 2.55;
      const featherSpan = Math.max(1, feather * 2.55);

      const colorDist = (idx: number) => {
        const dr = data[idx] - tr;
        const dg = data[idx + 1] - tg;
        const db = data[idx + 2] - tb;
        return Math.sqrt(0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db) * 1.45;
      };

      if (edgeConnected) {
        const total = w * h;
        const visited = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const tryPush = (x: number, y: number) => {
          const p = y * w + x;
          if (visited[p]) return;
          visited[p] = 1;
          if (colorDist(p * 4) < maxDist + featherSpan) {
            queue[tail++] = p;
          }
        };

        for (let x = 0; x < w; x++) {
          tryPush(x, 0);
          tryPush(x, h - 1);
        }
        for (let y = 1; y < h - 1; y++) {
          tryPush(0, y);
          tryPush(w - 1, y);
        }

        while (head < tail) {
          const p = queue[head++];
          const d = colorDist(p * 4);
          if (d < maxDist) {
            data[p * 4 + 3] = 0;
          } else {
            const alphaRatio = (d - maxDist) / featherSpan;
            data[p * 4 + 3] = Math.round(data[p * 4 + 3] * alphaRatio);
          }
          const px = p % w;
          const py = (p - px) / w;
          if (px > 0) tryPush(px - 1, py);
          if (px < w - 1) tryPush(px + 1, py);
          if (py > 0) tryPush(px, py - 1);
          if (py < h - 1) tryPush(px, py + 1);
        }
      } else {
        for (let i = 0; i < data.length; i += 4) {
          const dist = colorDist(i);
          if (dist < maxDist) {
            data[i + 3] = 0;
          } else if (dist < maxDist + featherSpan) {
            const alphaRatio = (dist - maxDist) / featherSpan;
            data[i + 3] = Math.round(data[i + 3] * alphaRatio);
          }
        }
      }
      cctx.putImageData(imgData, 0, 0);
      ctx.drawImage(cutCanvas, 0, 0);
    },
    [source, targetColor, tolerance, feather, edgeConnected, backdropId]
  );

  useEffect(() => {
    if (canvasRef.current) renderCanvas(canvasRef.current);
  }, [renderCanvas]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * source.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * source.height);
    const p = source.getContext('2d')?.getImageData(x, y, 1, 1).data;
    if (p) {
      setTargetColor([p[0], p[1], p[2]]);
      setStatusMessage(`Sampled rgb(${p[0]}, ${p[1]}, ${p[2]}) as background`);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const off = document.createElement('canvas');
      renderCanvas(off);
      const res = await exportCanvasImage(off, tool.slug, format, 0.92);
      setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Key Color & Sensitivity">
        <div className="flex items-center gap-2 text-xs font-semibold mb-2">
          <span
            className="w-6 h-6 rounded-md border border-[var(--bun-border)] shrink-0"
            style={{ backgroundColor: `rgb(${targetColor.join(',')})` }}
          />
          <span className="flex-1">Click image to sample</span>
          <button
            type="button"
            onClick={() => {
              if (!source) return;
              sampleCorner(source);
              setStatusMessage('Auto-sampled outer corner color.');
            }}
            className="px-2 py-1 rounded-none bg-[var(--bun-yellow)] text-[#171717] border border-[var(--bun-border)] text-[10px] font-bold"
          >
            Auto
          </button>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold mb-2 cursor-pointer">
          <input
            type="checkbox"
            checked={edgeConnected}
            onChange={(e) => setEdgeConnected(e.target.checked)}
            className="rounded"
          />
          Smart edge flood-fill (protects inner details)
        </label>
        <RangeControl label="Tolerance" value={tolerance} min={5} max={100} unit="%" onChange={setTolerance} />
        <RangeControl label="Edge Feather" value={feather} min={0} max={40} unit="px" onChange={setFeather} />
      </ControlSection>

      <ControlSection title="Replacement Backdrop">
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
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
      exportLabel={`Export ${format.toUpperCase()}`}
      isExporting={isExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      {!source ? (
        <ToolDropzoneCard
          title={isReplacer ? 'Drop an image to replace its background' : 'Drop an image to remove its background'}
          subtitle="Click any background color on your image to make it transparent or swap in a gradient."
          accept="image/*"
          onFileSelect={(f) => void handleUpload(f)}
          onUseSample={() => setSource(createSampleScreenshotCanvas())}
        />
      ) : (
        <div
          className="rounded-none p-1 border-[1.5px] border-[var(--bun-border)] bun-shadow-md"
          style={{
            background:
              'repeating-conic-gradient(#e5e5e5 0% 25%, #ffffff 0% 50%) 50% / 16px 16px',
          }}
        >
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="max-w-full max-h-[70vh] rounded-none cursor-crosshair object-contain"
          />
        </div>
      )}
    </EditorShell>
  );
};

interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
}

function formatSrtTime(sec: number): string {
  const h = String(Math.floor(sec / 3600)).padStart(2, '0');
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
  const s = String(Math.floor(sec % 60)).padStart(2, '0');
  const ms = String(Math.round((sec % 1) * 1000)).padStart(3, '0');
  return `${h}:${m}:${s},${ms}`;
}

function cuesToSrt(cues: SubtitleCue[]): string {
  return cues
    .map(
      (c, i) =>
        `${i + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text}\n`
    )
    .join('\n');
}

function cuesToVtt(cues: SubtitleCue[]): string {
  return (
    'WEBVTT\n\n' +
    cues
      .map(
        (c) =>
          `${formatSrtTime(c.start).replace(',', '.')} --> ${formatSrtTime(c.end).replace(',', '.')}\n${c.text}\n`
      )
      .join('\n')
  );
}

/**
 * 3, 4 & 5. Automatic Transcription, Subtitle Editor & Animated Captions
 */
export const CaptionStudioTools: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const [cues, setCues] = useState<SubtitleCue[]>([
    { id: 'c1', start: 0, end: 2.5, text: 'Welcome to Makebun Studio.' },
    { id: 'c2', start: 2.5, end: 5.0, text: 'All captions are processed locally.' },
  ]);
  const [isListening, setIsListening] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [captionColor, setCaptionColor] = useState('#FFE58F');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleUploadVideo = (file: File) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(file));
    setStatusMessage(`Loaded ${file.name}`);
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('video/')) {
      handleUploadVideo(initialFile);
    }
  }, [initialFile]);

  const toggleDictation = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ??
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRec) {
      setStatusMessage(
        'Web Speech API is not supported in this browser. You can still edit cues manually!'
      );
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    const startWall = performance.now();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      const last = event.results[event.results.length - 1];
      if (last?.isFinal) {
        const transcript = String(last[0].transcript).trim();
        const elapsed = (performance.now() - startWall) / 1000;
        setCues((prev) => [
          ...prev,
          {
            id: `c_${Date.now()}`,
            start: Math.max(0, Number((elapsed - 2.2).toFixed(1))),
            end: Number(elapsed.toFixed(1)),
            text: transcript,
          },
        ]);
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    rec.start();
    recognitionRef.current = rec;
    setIsListening(true);
    setStatusMessage('Listening via microphone...');
  };

  const handleExportSrt = () => {
    const blob = new Blob([cuesToSrt(cues)], { type: 'text/plain;charset=utf-8' });
    downloadBlob(blob, `${tool.slug}.srt`);
    setStatusMessage(`Exported ${tool.slug}.srt`);
  };

  const handleExportVtt = () => {
    const blob = new Blob([cuesToVtt(cues)], { type: 'text/vtt;charset=utf-8' });
    downloadBlob(blob, `${tool.slug}.vtt`);
    setStatusMessage(`Exported ${tool.slug}.vtt`);
  };

  const handleBurnCaptionsVideo = async () => {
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

      const w = Math.min(player.videoWidth || 960, 1280);
      const h = Math.round((w / (player.videoWidth || 960)) * (player.videoHeight || 540));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;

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
          ctx.drawImage(player, 0, 0, w, h);
          const cur = player.currentTime;
          const activeCue = cues.find((c) => cur >= c.start && cur <= c.end);
          if (activeCue) {
            ctx.font = '800 32px "Bricolage Grotesque", sans-serif';
            const tw = Math.min(w - 80, ctx.measureText(activeCue.text).width + 44);
            const bx = (w - tw) / 2;
            const by = h - 96;
            drawRoundedRectPath(ctx, bx, by, tw, 54, 16);
            ctx.fillStyle = captionColor;
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#242424';
            ctx.stroke();

            ctx.fillStyle = '#171717';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(activeCue.text, w / 2, by + 27, tw - 20);
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

      recorder.stop();
      const blob = await done;
      downloadBlob(blob, `${tool.slug}.webm`);
      setStatusMessage(`Exported captioned video (${formatFileSize(blob.size)})`);
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Live Voice Transcription">
        <button
          type="button"
          onClick={toggleDictation}
          className={`w-full py-2 rounded-none border-[1.5px] border-[var(--bun-border)] text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5 ${
            isListening ? 'bg-[#EF4444] text-white' : 'bg-[#059669] text-white'
          }`}
        >
          {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {isListening ? 'Stop Listening' : 'Start Mic Transcription'}
        </button>
      </ControlSection>

      <ControlSection title="Caption Pill Color">
        <div className="flex gap-2">
          {['#FFE58F', '#C9A7F5', '#FFC5A8', '#D5EFD8', '#FFFFFF'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCaptionColor(c)}
              style={{ backgroundColor: c }}
              className={`w-7 h-7 rounded-full border-[1.5px] ${
                captionColor === c ? 'border-[var(--bun-border)] ring-2 ring-[#059669]' : 'border-[var(--bun-border)]'
              }`}
              aria-label={c}
            />
          ))}
        </div>
      </ControlSection>

      <ControlSection title="Export Subtitles">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportSrt}
            className="py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)]"
          >
            Download .SRT
          </button>
          <button
            type="button"
            onClick={handleExportVtt}
            className="py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)]"
          >
            Download .VTT
          </button>
        </div>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={handleUploadVideo}
      acceptFiles="video/*"
      uploadLabel="Upload Video"
      exportLabel={videoUrl ? 'Burn Captions WebM' : 'Export SRT'}
      isExporting={isExporting}
      onExport={videoUrl ? () => void handleBurnCaptionsVideo() : handleExportSrt}
      statusMessage={statusMessage}
      controls={controls}
    >
      <div className="w-full max-w-3xl space-y-4">
        {videoUrl ? (
          <video
            ref={videoRef}
            src={videoUrl}
            controls
            className="w-full max-h-[42vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-black"
          />
        ) : (
          <label className="bun-card rounded-none p-5 flex items-center justify-between gap-4 cursor-pointer hover:bg-[var(--bun-surface-muted)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-none bg-[#059669] border border-[var(--bun-border)] flex items-center justify-center text-[#171717]">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-bold text-sm">Optional: Upload Video</div>
                <div className="text-xs text-[var(--bun-text-secondary)]">
                  Preview and burn animated captions directly into MP4/WebM.
                </div>
              </div>
            </div>
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadVideo(f);
              }}
            />
          </label>
        )}

        {/* Cue List Editor */}
        <div className="bun-card rounded-none p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-sm">
              Subtitle Cues ({cues.length})
            </span>
            <button
              type="button"
              onClick={() => {
                const lastEnd = cues[cues.length - 1]?.end ?? 0;
                setCues((p) => [
                  ...p,
                  {
                    id: `c_${Date.now()}`,
                    start: lastEnd,
                    end: Number((lastEnd + 2.5).toFixed(1)),
                    text: 'New caption line',
                  },
                ]);
              }}
              className="px-2.5 py-1 rounded-none bg-[var(--bun-surface-muted)] text-[var(--bun-text)] border border-[var(--bun-border)] text-xs font-bold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Cue
            </button>
          </div>

          <div className="space-y-2 max-h-[34vh] overflow-y-auto pr-1">
            {cues.map((cue, idx) => (
              <div
                key={cue.id}
                className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center p-2 rounded-none bg-[var(--bun-bg)] border border-[var(--bun-border)]/30"
              >
                <div className="flex items-center gap-1 text-[11px] font-bold shrink-0">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={cue.start}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setCues((p) =>
                        p.map((c, i) => (i === idx ? { ...c, start: v } : c))
                      );
                    }}
                    className="w-14 px-1.5 py-1 rounded border border-[var(--bun-border)] bg-[var(--bun-surface)]"
                  />
                  <span>→</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={cue.end}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setCues((p) =>
                        p.map((c, i) => (i === idx ? { ...c, end: v } : c))
                      );
                    }}
                    className="w-14 px-1.5 py-1 rounded border border-[var(--bun-border)] bg-[var(--bun-surface)]"
                  />
                </div>
                <input
                  type="text"
                  value={cue.text}
                  onChange={(e) => {
                    const v = e.target.value;
                    setCues((p) =>
                      p.map((c, i) => (i === idx ? { ...c, text: v } : c))
                    );
                  }}
                  className="flex-1 px-2.5 py-1 rounded border border-[var(--bun-border)] bg-[var(--bun-surface)] text-xs font-medium"
                />
                <button
                  type="button"
                  onClick={() => setCues((p) => p.filter((_, i) => i !== idx))}
                  className="p-1.5 rounded hover:bg-[var(--bun-surface-muted)] text-[var(--bun-text)] self-end sm:self-auto"
                  aria-label="Delete cue"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </EditorShell>
  );
};
