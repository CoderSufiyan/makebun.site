import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';

interface VideoClip {
  id: string;
  name: string;
  url: string;
  duration: number;
  width: number;
  height: number;
}

export const VideoStudioTools: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [clips, setClips] = useState<VideoClip[]>([]);
  const [activeClipIndex, setActiveClipIndex] = useState(0);

  // Trim / Speed / Crop / Resize controls
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(5);
  const [speed, setSpeed] = useState(tool.id === 'video-speed-changer' ? 1.5 : 1);
  const [cropAspect, setCropAspect] = useState<'original' | '16:9' | '9:16' | '1:1' | '4:5'>(
    tool.id === 'video-cropper' ? '9:16' : 'original'
  );
  const [targetWidth, setTargetWidth] = useState(1280);

  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Upload an MP4 or WebM video to edit locally.'
  );

  const activeClip = clips[activeClipIndex] ?? null;

  const addVideoFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = url;
    probe.onloadedmetadata = () => {
      const clip: VideoClip = {
        id: `v_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        url,
        duration: probe.duration || 5,
        width: probe.videoWidth || 1280,
        height: probe.videoHeight || 720,
      };
      setClips((prev) =>
        tool.id === 'video-merger' ? [...prev, clip] : [clip]
      );
      setStartSec(0);
      setEndSec(Math.min(probe.duration || 5, 30));
      setTargetWidth(probe.videoWidth || 1280);
      setStatusMessage(
        `Loaded ${file.name} (${clip.width}×${clip.height}, ${clip.duration.toFixed(1)}s)`
      );
    };
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('video/')) {
      addVideoFile(initialFile);
    }
  }, [initialFile]);

  useEffect(() => {
    return () => {
      clips.forEach((c) => URL.revokeObjectURL(c.url));
    };
  }, [clips]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  }, [speed, activeClip]);

  const computeOutputDimensions = (srcW: number, srcH: number) => {
    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;

    if (cropAspect !== 'original') {
      const [aw, ah] = cropAspect.split(':').map(Number);
      const targetRatio = aw / ah;
      const srcRatio = srcW / srcH;
      if (srcRatio > targetRatio) {
        sw = Math.round(srcH * targetRatio);
        sx = Math.round((srcW - sw) / 2);
      } else {
        sh = Math.round(srcW / targetRatio);
        sy = Math.round((srcH - sh) / 2);
      }
    }

    const outW =
      tool.id === 'video-resizer'
        ? targetWidth
        : Math.min(sw, 1280);
    const outH = Math.max(16, Math.round((outW / sw) * sh));
    return { sx, sy, sw, sh, outW, outH };
  };

  const handleExportWebM = async () => {
    if (clips.length === 0) return;
    setIsExporting(true);
    setStatusMessage('Preparing local WebM export...');

    try {
      const first = clips[0];
      const { outW, outH } = computeOutputDimensions(first.width, first.height);
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d')!;

      if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
        throw new Error('WebM MediaRecorder export is not supported in this browser.');
      }

      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 4_000_000,
      });

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });

      recorder.start(100);

      const clipsToRender = tool.id === 'video-merger' ? clips : [first];

      for (let idx = 0; idx < clipsToRender.length; idx++) {
        const clip = clipsToRender[idx];
        const player = document.createElement('video');
        player.src = clip.url;
        player.muted = true;
        player.playbackRate = speed;
        player.playsInline = true;

        await new Promise<void>((res) => {
          player.onloadedmetadata = () => res();
        });

        const clipStart = tool.id === 'video-merger' ? 0 : startSec;
        const clipEnd =
          tool.id === 'video-merger' ? clip.duration : Math.min(clip.duration, endSec);

        player.currentTime = clipStart;
        await new Promise<void>((res) => {
          player.onseeked = () => res();
        });

        const { sx, sy, sw, sh } = computeOutputDimensions(clip.width, clip.height);
        await player.play();

        await new Promise<void>((res) => {
          const drawLoop = () => {
            if (player.paused || player.ended || player.currentTime >= clipEnd) {
              player.pause();
              res();
              return;
            }
            ctx.drawImage(player, sx, sy, sw, sh, 0, 0, outW, outH);
            const pct = Math.min(
              100,
              Math.round(
                ((player.currentTime - clipStart) / Math.max(0.1, clipEnd - clipStart)) *
                  100
              )
            );
            setStatusMessage(
              `Rendering clip ${idx + 1}/${clipsToRender.length}... ${pct}%`
            );
            requestAnimationFrame(drawLoop);
          };
          requestAnimationFrame(drawLoop);
        });
      }

      recorder.stop();
      const blob = await done;
      downloadBlob(blob, `${tool.slug}.webm`);
      setStatusMessage(
        `Exported ${tool.slug}.webm (${outW}×${outH}, ${formatFileSize(blob.size)})`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      {tool.id === 'video-merger' && (
        <ControlSection title={`Clips (${clips.length})`}>
          <div className="space-y-1.5">
            {clips.map((c, idx) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-none border border-[var(--bun-border)]/40 bg-[var(--bun-bg)] text-xs"
              >
                <button
                  type="button"
                  onClick={() => setActiveClipIndex(idx)}
                  className="font-bold truncate text-left flex-1"
                >
                  {idx + 1}. {c.name}
                </button>
                <button
                  type="button"
                  onClick={() => setClips((p) => p.filter((_, i) => i !== idx))}
                  className="p-1 rounded hover:bg-[var(--bun-surface-muted)]"
                  aria-label="Remove clip"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <label className="w-full py-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-muted)] text-[var(--bun-text)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add Another Clip
              <input
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) addVideoFile(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </ControlSection>
      )}

      {activeClip && tool.id !== 'video-merger' && (
        <ControlSection title="Trim Range">
          <RangeControl
            label="Start"
            value={startSec}
            min={0}
            max={Math.max(0, endSec - 0.5)}
            step={0.5}
            unit="s"
            onChange={setStartSec}
          />
          <RangeControl
            label="End"
            value={endSec}
            min={startSec + 0.5}
            max={Math.max(1, activeClip.duration)}
            step={0.5}
            unit="s"
            onChange={setEndSec}
          />
        </ControlSection>
      )}

      <ControlSection title="Crop Aspect">
        <div className="grid grid-cols-3 gap-1.5">
          {(['original', '16:9', '9:16', '1:1', '4:5'] as const).map((ar) => (
            <button
              key={ar}
              type="button"
              onClick={() => setCropAspect(ar)}
              className={`py-1.5 rounded-none text-[11px] font-bold border-[1.5px] ${
                cropAspect === ar
                  ? 'bg-[#059669] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {ar}
            </button>
          ))}
        </div>
      </ControlSection>

      <ControlSection title="Playback Speed">
        <div className="grid grid-cols-5 gap-1">
          {[0.5, 1, 1.5, 2, 3].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={`py-1.5 rounded-none text-[11px] font-bold border-[1.5px] ${
                speed === s
                  ? 'bg-[#059669] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
      </ControlSection>

      {tool.id === 'video-resizer' && (
        <ControlSection title="Output Resolution">
          <div className="grid grid-cols-3 gap-1.5">
            {[
              [854, '480p'],
              [1280, '720p'],
              [1920, '1080p'],
            ].map(([w, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setTargetWidth(Number(w))}
                className={`py-1.5 rounded-none text-xs font-bold border-[1.5px] ${
                  targetWidth === Number(w)
                    ? 'bg-[var(--bun-surface-muted)] text-[var(--bun-text)] border-[var(--bun-border)]'
                    : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </ControlSection>
      )}
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={addVideoFile}
      acceptFiles="video/*"
      uploadLabel={tool.id === 'video-merger' ? 'Add Clip' : 'Upload Video'}
      exportLabel={activeClip ? 'Export WebM' : undefined}
      isExporting={isExporting}
      onExport={activeClip ? () => void handleExportWebM() : undefined}
      statusMessage={statusMessage}
      controls={controls}
    >
      {activeClip ? (
        <video
          ref={videoRef}
          src={activeClip.url}
          controls
          className="max-w-full max-h-[70vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-black"
        />
      ) : (
        <label className="bun-card rounded-none p-8 text-center max-w-md space-y-4 cursor-pointer hover:bg-[var(--bun-surface-muted)]">
          <div className="w-14 h-14 mx-auto rounded-none bg-[var(--bun-surface-muted)] border-[1.5px] border-[var(--bun-border)] flex items-center justify-center">
            <Upload className="w-7 h-7 text-[#171717]" />
          </div>
          <h2 className="font-display font-extrabold text-xl">{tool.name}</h2>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            Upload an MP4 or WebM clip. All trimming, cropping, speed, and merging runs locally in your browser.
          </p>
          <span className="inline-block px-5 py-2.5 rounded-none bg-[#059669] text-white text-xs font-extrabold bun-btn">
            Choose Video File
          </span>
          <input
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) addVideoFile(f);
            }}
          />
        </label>
      )}
    </EditorShell>
  );
};
