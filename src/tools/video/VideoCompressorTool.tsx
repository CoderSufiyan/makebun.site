import React, { useEffect, useRef, useState } from 'react';
import { Film, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';

interface VideoMeta {
  url: string;
  name: string;
  size: number;
  duration: number;
  width: number;
  height: number;
}

export const VideoCompressorTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoMeta, setVideoMeta] = useState<VideoMeta | null>(null);
  const [targetMb, setTargetMb] = useState<number>(10);
  const [maxHeight, setMaxHeight] = useState<number>(720);
  const [muteAudio, setMuteAudio] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputExt, setOutputExt] = useState<'mp4' | 'webm'>('webm');
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a video and pick Discord (10MB), Email (25MB), or X (50MB).'
  );

  const loadVideoFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      setVideoMeta((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return {
          url,
          name: file.name,
          size: file.size,
          duration: probe.duration || 10,
          width: probe.videoWidth || 1280,
          height: probe.videoHeight || 720,
        };
      });
      setOutputBlob(null);
      setProgress(0);
      setStatusMessage(
        `Loaded ${file.name} (${formatFileSize(file.size)}, ${Math.round(probe.duration)}s)`
      );
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      setStatusMessage('Could not decode video file. Try MP4, WebM, or MOV.');
    };
    probe.src = url;
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('video/')) {
      loadVideoFile(initialFile);
    }
    return () => {
      if (videoMeta?.url) URL.revokeObjectURL(videoMeta.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const handleCompress = async () => {
    if (!videoMeta) {
      setStatusMessage('Upload a video first.');
      return;
    }
    setIsCompressing(true);
    setProgress(0);
    setOutputBlob(null);

    try {
      const video = document.createElement('video');
      video.src = videoMeta.url;
      video.muted = true;
      video.playsInline = true;
      await new Promise<void>((res, rej) => {
        video.onloadeddata = () => res();
        video.onerror = () => rej(new Error('Failed to load video for compression.'));
      });

      const scale = Math.min(1, maxHeight / (video.videoHeight || 720));
      const w = Math.max(2, Math.round((video.videoWidth * scale) / 2) * 2);
      const h = Math.max(2, Math.round((video.videoHeight * scale) / 2) * 2);

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      const stream = canvas.captureStream(30);
      if (!muteAudio) {
        const cap = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
        if (cap) {
          cap.getAudioTracks().forEach((track) => stream.addTrack(track));
        }
      }

      const duration = Math.max(1, video.duration || 10);
      const totalBits = targetMb * 8 * 1024 * 1024 * 0.9;
      const videoBps = Math.max(180_000, Math.min(10_000_000, Math.round(totalBits / duration) - 96_000));

      const mimeCandidates = [
        'video/mp4;codecs=avc1',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';
      const ext: 'mp4' | 'webm' = mimeType.includes('mp4') ? 'mp4' : 'webm';
      setOutputExt(ext);

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: videoBps,
        audioBitsPerSecond: 96_000,
      });

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      recorder.start(250);
      video.currentTime = 0;
      await video.play();

      let rafId = 0;
      const drawLoop = () => {
        if (video.ended || video.paused) return;
        ctx.drawImage(video, 0, 0, w, h);
        setProgress(Math.min(99, Math.round((video.currentTime / duration) * 100)));
        rafId = requestAnimationFrame(drawLoop);
      };
      rafId = requestAnimationFrame(drawLoop);

      await new Promise<void>((resolve) => {
        video.onended = () => resolve();
      });
      cancelAnimationFrame(rafId);
      recorder.stop();

      const blob = await done;
      setOutputBlob(blob);
      setProgress(100);
      const outName = `${videoMeta.name.replace(/\.[a-z0-9]+$/i, '')}-${targetMb}mb.${ext}`;
      downloadBlob(blob, outName);
      setStatusMessage(
        `Compressed ${formatFileSize(videoMeta.size)} → ${formatFileSize(blob.size)} and downloaded ${outName}`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Video compression failed.');
    } finally {
      setIsCompressing(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Target Size Presets">
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { label: 'Discord', mb: 10 },
            { label: 'Email', mb: 25 },
            { label: 'X / Post', mb: 50 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setTargetMb(preset.mb)}
              className={`py-2 px-1 rounded-none text-[11px] font-bold border-[1.5px] flex flex-col items-center ${
                targetMb === preset.mb
                  ? 'bg-[var(--bun-yellow)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30 text-[var(--bun-text-secondary)]'
              }`}
            >
              <span>{preset.label}</span>
              <span className="text-[10px] opacity-80">&lt;{preset.mb}MB</span>
            </button>
          ))}
        </div>
        <div className="mt-2">
          <RangeControl
            label="Custom Target"
            value={targetMb}
            min={2}
            max={100}
            unit="MB"
            onChange={setTargetMb}
          />
        </div>
      </ControlSection>

      <ControlSection title="Resolution & Audio">
        <div className="grid grid-cols-4 gap-1.5 mb-2">
          {[1080, 720, 480, 360].map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setMaxHeight(h)}
              className={`py-1.5 rounded-none text-[11px] font-bold border-[1.5px] ${
                maxHeight === h
                  ? 'bg-[var(--bun-mint)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {h}p
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={muteAudio}
            onChange={(e) => setMuteAudio(e.target.checked)}
            className="rounded"
          />
          Remove audio track (smaller file)
        </label>
      </ControlSection>

      {videoMeta && (
        <ControlSection title="File Summary">
          <div className="p-3 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/30 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-[var(--bun-text-secondary)]">Original</span>
              <span className="font-bold">{formatFileSize(videoMeta.size)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--bun-text-secondary)]">Dimensions</span>
              <span className="font-bold">
                {videoMeta.width}×{videoMeta.height}
              </span>
            </div>
            {outputBlob && (
              <div className="flex justify-between pt-1 border-t border-[var(--bun-border)]/20">
                <span className="font-bold">Compressed</span>
                <span className="font-extrabold text-[#16A34A]">
                  {formatFileSize(outputBlob.size)} (.{outputExt})
                </span>
              </div>
            )}
          </div>
        </ControlSection>
      )}
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={loadVideoFile}
      acceptFiles="video/*"
      exportLabel={isCompressing ? `Compressing ${progress}%...` : `Compress to <${targetMb}MB`}
      isExporting={isCompressing}
      onExport={() => void handleCompress()}
      statusMessage={statusMessage}
      controls={controls}
    >
      <div className="w-full max-w-2xl bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] rounded-none p-6 bun-shadow-md space-y-4">
        {!videoMeta ? (
          <label className="flex flex-col items-center justify-center gap-2 p-10 rounded-none border-2 border-dashed border-[var(--bun-border)]/40 bg-[var(--bun-surface-muted)] cursor-pointer hover:border-[var(--bun-border)] transition-colors text-center">
            <Upload className="w-8 h-8" />
            <p className="font-display font-bold text-base">Drop a video to compress</p>
            <p className="text-xs text-[var(--bun-text-secondary)]">
              MP4, WebM, MOV — 100% browser-local encoding
            </p>
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) loadVideoFile(f);
              }}
            />
          </label>
        ) : (
          <div className="space-y-3">
            <video
              ref={videoRef}
              src={videoMeta.url}
              controls
              className="w-full max-h-[55vh] rounded-none border-[1.5px] border-[var(--bun-border)] bg-black"
            />
            <div className="flex items-center justify-between text-xs text-[var(--bun-text-secondary)]">
              <span className="flex items-center gap-1.5 font-semibold truncate">
                <Film className="w-4 h-4 shrink-0" />
                {videoMeta.name}
              </span>
              {isCompressing && (
                <span className="font-bold text-[var(--bun-text)]">Encoding {progress}%</span>
              )}
            </div>
          </div>
        )}
      </div>
    </EditorShell>
  );
};
