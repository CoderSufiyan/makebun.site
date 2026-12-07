import React, { useEffect, useState } from 'react';
import { Headphones, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';

function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  const channels = Array.from({ length: numChannels }, (_, i) => buffer.getChannelData(i));
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export const VideoToAudioTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [sourceName, setSourceName] = useState<string>('');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState<number>(0);
  const [sampleRate, setSampleRate] = useState<number>(44100);
  const [isExtracting, setIsExtracting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop any MP4, MOV, WebM, or audio file to extract clean WAV audio locally.'
  );

  const extractAudio = async (file: File) => {
    setIsExtracting(true);
    setStatusMessage(`Extracting audio from ${file.name}...`);
    try {
      const buf = await file.arrayBuffer();
      const ctx = new AudioContext();
      const decoded = await ctx.decodeAudioData(buf);
      await ctx.close();

      const wav = audioBufferToWav(decoded);
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(wav);
      });
      setAudioBlob(wav);
      setSourceName(file.name.replace(/\.[a-z0-9]+$/i, '') || 'extracted-audio');
      setDurationSec(decoded.duration);
      setSampleRate(decoded.sampleRate);
      setStatusMessage(
        `Extracted ${decoded.duration.toFixed(1)}s audio (${formatFileSize(wav.size)})`
      );
    } catch (e) {
      setStatusMessage(
        e instanceof Error
          ? `Could not decode audio: ${e.message}`
          : 'No readable audio track found in this file.'
      );
    } finally {
      setIsExtracting(false);
    }
  };

  useEffect(() => {
    if (initialFile) {
      void extractAudio(initialFile);
    }
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const handleExport = () => {
    if (!audioBlob) return;
    const outName = `${sourceName}-audio.wav`;
    downloadBlob(audioBlob, outName);
    setStatusMessage(`Downloaded ${outName}`);
  };

  const controls = (
    <ControlSection title="Audio Info">
      {audioBlob ? (
        <div className="p-3 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/30 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-[var(--bun-text-secondary)]">Duration</span>
            <span className="font-bold">{durationSec.toFixed(1)}s</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--bun-text-secondary)]">Sample Rate</span>
            <span className="font-bold">{sampleRate} Hz</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--bun-text-secondary)]">Output WAV</span>
            <span className="font-bold text-[#16A34A]">{formatFileSize(audioBlob.size)}</span>
          </div>
        </div>
      ) : (
        <p className="text-xs text-[var(--bun-text-secondary)]">
          Drop a video file to inspect and download its audio track.
        </p>
      )}
    </ControlSection>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void extractAudio(f)}
      acceptFiles="video/*,audio/*"
      exportLabel="Download WAV Audio"
      isExporting={isExtracting}
      onExport={handleExport}
      statusMessage={statusMessage}
      controls={controls}
    >
      <div className="w-full max-w-xl bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] rounded-none p-6 bun-shadow-md space-y-4">
        <label className="flex flex-col items-center justify-center gap-2 p-8 rounded-none border-2 border-dashed border-[var(--bun-border)]/40 bg-[var(--bun-surface-muted)] cursor-pointer hover:border-[var(--bun-border)] transition-colors text-center">
          <Upload className="w-7 h-7" />
          <p className="font-display font-bold text-sm">Drop a video to extract audio</p>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            MP4, MOV, WebM — instant local Web Audio decoding
          </p>
          <input
            type="file"
            accept="video/*,audio/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void extractAudio(f);
            }}
          />
        </label>

        {audioUrl && (
          <div className="p-4 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/30 space-y-2">
            <p className="text-xs font-bold flex items-center gap-1.5">
              <Headphones className="w-4 h-4" />
              {sourceName}.wav
            </p>
            <audio src={audioUrl} controls className="w-full" />
          </div>
        )}
      </div>
    </EditorShell>
  );
};
