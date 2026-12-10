import React, { useEffect, useRef, useState } from 'react';
import { Captions, Download, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

interface Cue {
  start: number;
  end: number;
  text: string;
}

function parseTimestamp(ts: string): number {
  const clean = ts.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function parseSubtitles(raw: string): Cue[] {
  const blocks = raw.replace(/\r\n/g, '\n').split(/\n\s*\n/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx === -1) continue;
    const [a, b] = lines[timeIdx].split('-->');
    const text = lines.slice(timeIdx + 1).join('\n').replace(/<[^>]+>/g, '');
    if (a && b && text) {
      cues.push({ start: parseTimestamp(a), end: parseTimestamp(b.split(' ')[0]), text });
    }
  }
  return cues;
}

const SAMPLE_SRT = `1
00:00:00,500 --> 00:00:03,500
Burned-in captions keep viewers engaged

2
00:00:03,700 --> 00:00:07,000
100% browser-local — zero server uploads`;

export const VideoSubtitleBurnerTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [srtText, setSrtText] = useState(SAMPLE_SRT);
  const [fontSize, setFontSize] = useState(34);
  const [yPosPct, setYPosPct] = useState(86);
  const [bgOpacity, setBgOpacity] = useState(75);
  const [isBurning, setIsBurning] = useState(false);
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a video & paste/upload .srt or .vtt subtitles to hardcode captions locally.'
  );

  const loadVideo = (f: File) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoFile(f);
    setVideoUrl(URL.createObjectURL(f));
    setOutputBlob(null);
    setStatusMessage(`Loaded ${f.name}. Paste or upload .srt/.vtt captions, then click Burn Subtitles.`);
  };

  useEffect(() => {
    if (initialFile) loadVideo(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const cues = parseSubtitles(srtText);

  const handleBurn = async () => {
    const video = videoRef.current;
    if (!video || !videoUrl || cues.length === 0) return;

    setIsBurning(true);
    setOutputBlob(null);
    setStatusMessage('Burning subtitles onto video in real time...');

    try {
      video.currentTime = 0;
      await new Promise<void>((res) => {
        if (video.readyState >= 2) res();
        else video.onloadeddata = () => res();
      });

      const w = video.videoWidth || 1280;
      const h = video.videoHeight || 720;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;

      const stream = canvas.captureStream(30);
      // Try to include audio track if supported
      const vStream = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
      if (vStream) {
        vStream.getAudioTracks().forEach((t) => stream.addTrack(t));
      }

      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm',
      });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });

      recorder.start();
      await video.play();

      const drawFrame = () => {
        if (video.paused || video.ended) return;
        ctx.drawImage(video, 0, 0, w, h);
        const t = video.currentTime;
        const active = cues.find((c) => t >= c.start && t <= c.end);
        if (active) {
          const lines = active.text.split('\n');
          const scaledFont = Math.round((fontSize / 720) * h);
          ctx.font = `bold ${scaledFont}px Inter, system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const lineH = scaledFont * 1.3;
          const totalH = lines.length * lineH + 16;
          const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 36;
          const cy = (yPosPct / 100) * h;

          ctx.fillStyle = `rgba(15, 23, 42, ${bgOpacity / 100})`;
          ctx.fillRect(w / 2 - maxW / 2, cy - totalH / 2, maxW, totalH);

          ctx.fillStyle = '#ffffff';
          lines.forEach((line, idx) => {
            const ly = cy - ((lines.length - 1) * lineH) / 2 + idx * lineH;
            ctx.fillText(line, w / 2, ly);
          });
        }
        requestAnimationFrame(drawFrame);
      };
      drawFrame();

      await new Promise<void>((res) => {
        video.onended = () => res();
      });

      recorder.stop();
      const finalBlob = await done;
      setOutputBlob(finalBlob);
      setStatusMessage('Subtitles burned! Click Download Captioned WebM.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Subtitle burn failed.');
    } finally {
      setIsBurning(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={loadVideo}
      acceptFiles="video/*"
      uploadLabel="Upload Video"
      exportLabel={outputBlob ? 'Download Captioned WebM' : 'Burn Subtitles'}
      isExporting={isBurning}
      onExport={
        outputBlob && videoFile
          ? () => downloadBlob(outputBlob, videoFile.name.replace(/\.[^.]+$/, '') + '-captioned.webm')
          : videoFile && cues.length > 0
          ? () => void handleBurn()
          : undefined
      }
      onReset={
        videoFile
          ? () => {
              if (videoUrl) URL.revokeObjectURL(videoUrl);
              setVideoFile(null);
              setVideoUrl(null);
              setOutputBlob(null);
              setStatusMessage('Drop a video & paste/upload .srt or .vtt subtitles.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Caption Style">
            <RangeControl label="Font Size" value={fontSize} min={18} max={64} unit="px" onChange={setFontSize} />
            <RangeControl label="Vertical Position" value={yPosPct} min={15} max={94} unit="%" onChange={setYPosPct} />
            <RangeControl label="Box Opacity" value={bgOpacity} min={0} max={100} unit="%" onChange={setBgOpacity} />
          </ControlSection>
          <ControlSection title="Parsed Cues">
            <div className="p-2.5 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-solid)] font-mono text-xs flex justify-between">
              <span>Detected Subtitles</span>
              <span className="font-bold text-[#059669]">{cues.length} cues</span>
            </div>
          </ControlSection>
        </div>
      }
    >
      {!videoUrl ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop a Video to Burn Subtitles"
            subtitle="Hardcode .srt or .vtt captions directly onto your video 100% locally."
            accept="video/*"
            onFileSelect={loadVideo}
          />
        </div>
      ) : (
        <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-4">
          <video ref={videoRef} src={videoUrl} controls className="w-full max-h-80 bg-black border-[1.5px] border-[var(--bun-border)]" />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase flex items-center gap-1.5 text-[#059669]">
                <Captions className="w-4 h-4" /> SRT / VTT Subtitles ({cues.length} cues)
              </span>
              <label className="px-2.5 py-1 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] font-mono text-[11px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer">
                <Upload className="w-3 h-3" /> Load .SRT / .VTT
                <input
                  type="file"
                  accept=".srt,.vtt,.txt"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setSrtText(await f.text());
                  }}
                />
              </label>
            </div>
            <textarea
              rows={7}
              value={srtText}
              onChange={(e) => {
                setSrtText(e.target.value);
                setOutputBlob(null);
              }}
              className="w-full p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs focus:outline-none focus:border-[#059669]"
            />
          </div>

          {outputBlob && (
            <button
              type="button"
              onClick={() => downloadBlob(outputBlob, videoFile!.name.replace(/\.[^.]+$/, '') + '-captioned.webm')}
              className="px-4 py-2 bg-[#059669] text-white font-mono text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download Captioned WebM
            </button>
          )}
        </div>
      )}
    </EditorShell>
  );
};
