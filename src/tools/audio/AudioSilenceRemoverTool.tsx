import React, { useEffect, useState } from 'react';
import { Scissors, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

function encodeWavFromChannels(channels: Float32Array[], sampleRate: number): Blob {
  const numChannels = channels.length;
  const frameCount = channels[0].length;
  const dataBytes = frameCount * numChannels * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);

  const str = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  str(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  str(36, 'data');
  view.setUint32(40, dataBytes, true);

  let off = 44;
  for (let i = 0; i < frameCount; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const s = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      off += 2;
    }
  }
  return new Blob([buf], { type: 'audio/wav' });
}

export const AudioSilenceRemoverTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [decoded, setDecoded] = useState<AudioBuffer | null>(null);
  const [thresholdDb, setThresholdDb] = useState(-38);
  const [minSilenceMs, setMinSilenceMs] = useState(350);
  const [paddingMs, setPaddingMs] = useState(80);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [stats, setStats] = useState<{ before: number; after: number } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a podcast, voiceover, or interview audio file to strip silent pauses locally.'
  );

  const loadAudio = async (f: File) => {
    setAudioFile(f);
    setOutBlob(null);
    if (outUrl) URL.revokeObjectURL(outUrl);
    setOutUrl(null);
    setStats(null);
    try {
      const arr = await f.arrayBuffer();
      const ctx = new AudioContext();
      const buf = await ctx.decodeAudioData(arr);
      await ctx.close();
      setDecoded(buf);
      setStatusMessage(`Loaded ${f.name} (${buf.duration.toFixed(1)}s). Adjust threshold and trim silence.`);
    } catch {
      setStatusMessage('Could not decode audio file.');
    }
  };

  useEffect(() => {
    if (initialFile) void loadAudio(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const trimSilence = () => {
    if (!decoded) return;
    setIsProcessing(true);
    try {
      const sr = decoded.sampleRate;
      const ampThreshold = Math.pow(10, thresholdDb / 20);
      const minSilenceFrames = Math.round((minSilenceMs / 1000) * sr);
      const padFrames = Math.round((paddingMs / 1000) * sr);
      const len = decoded.length;
      const ch0 = decoded.getChannelData(0);

      // Mark active (non-silent) samples
      const keep = new Uint8Array(len);
      let silentRun = 0;
      let i = 0;
      while (i < len) {
        if (Math.abs(ch0[i]) < ampThreshold) {
          silentRun++;
        } else {
          if (silentRun < minSilenceFrames) {
            for (let j = Math.max(0, i - silentRun); j <= i; j++) keep[j] = 1;
          } else {
            // Keep brief padding around speech boundaries
            const startPad = Math.max(0, i - padFrames);
            for (let j = startPad; j <= i; j++) keep[j] = 1;
          }
          silentRun = 0;
          keep[i] = 1;
        }
        i++;
      }

      let totalKept = 0;
      for (let k = 0; k < len; k++) if (keep[k]) totalKept++;

      if (totalKept === 0) {
        setStatusMessage('Threshold is too high — entire clip detected as silence. Lower dB threshold.');
        setIsProcessing(false);
        return;
      }

      const outChannels: Float32Array[] = [];
      for (let c = 0; c < decoded.numberOfChannels; c++) {
        const src = decoded.getChannelData(c);
        const dst = new Float32Array(totalKept);
        let ptr = 0;
        for (let k = 0; k < len; k++) {
          if (keep[k]) dst[ptr++] = src[k];
        }
        outChannels.push(dst);
      }

      const wav = encodeWavFromChannels(outChannels, sr);
      if (outUrl) URL.revokeObjectURL(outUrl);
      const url = URL.createObjectURL(wav);
      setOutBlob(wav);
      setOutUrl(url);
      const afterSec = totalKept / sr;
      setStats({ before: decoded.duration, after: afterSec });
      setStatusMessage(
        `Trimmed ${(decoded.duration - afterSec).toFixed(1)}s of dead air (${decoded.duration.toFixed(1)}s -> ${afterSec.toFixed(1)}s)!`
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void loadAudio(f)}
      acceptFiles="audio/*"
      uploadLabel="Upload Audio"
      exportLabel={outBlob ? 'Download Clean WAV' : 'Trim Silence'}
      isExporting={isProcessing}
      onExport={
        outBlob && audioFile
          ? () => downloadBlob(outBlob, audioFile.name.replace(/\.[^.]+$/, '') + '-trimmed.wav')
          : decoded
          ? trimSilence
          : undefined
      }
      onReset={
        audioFile
          ? () => {
              if (outUrl) URL.revokeObjectURL(outUrl);
              setAudioFile(null);
              setDecoded(null);
              setOutBlob(null);
              setOutUrl(null);
              setStats(null);
              setStatusMessage('Drop an audio file to strip silent pauses locally.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Silence Detection">
            <RangeControl
              label="Silence Threshold"
              value={thresholdDb}
              min={-60}
              max={-15}
              unit=" dB"
              onChange={setThresholdDb}
            />
            <RangeControl
              label="Min Pause Length"
              value={minSilenceMs}
              min={100}
              max={1500}
              step={50}
              unit=" ms"
              onChange={setMinSilenceMs}
            />
            <RangeControl
              label="Speech Padding"
              value={paddingMs}
              min={0}
              max={250}
              step={10}
              unit=" ms"
              onChange={setPaddingMs}
            />
          </ControlSection>
        </div>
      }
    >
      {!audioFile ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop Audio to Remove Dead Air"
            subtitle="Automatically detect and cut silent pauses from podcasts & voiceovers 100% locally."
            accept="audio/*"
            onFileSelect={(f) => void loadAudio(f)}
          />
        </div>
      ) : (
        <div className="p-6 max-w-2xl mx-auto space-y-4">
          <div className="p-4 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] space-y-3">
            <div className="flex items-center justify-between font-mono text-xs font-bold">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#059669]" />
                {audioFile.name}
              </span>
              {decoded && <span>{decoded.duration.toFixed(1)}s</span>}
            </div>

            <button
              type="button"
              onClick={trimSilence}
              disabled={!decoded || isProcessing}
              className="px-4 py-2 bg-[#059669] text-white font-mono text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Scissors className="w-3.5 h-3.5" />
              {outBlob ? 'Re-Trim Silence' : 'Trim Silence'}
            </button>

            {stats && (
              <div className="p-3 bg-[#059669]/10 border border-[#059669] font-mono text-xs">
                Before: <strong>{stats.before.toFixed(1)}s</strong> → After:{' '}
                <strong className="text-[#059669]">{stats.after.toFixed(1)}s</strong> (Saved{' '}
                {(stats.before - stats.after).toFixed(1)}s)
              </div>
            )}

            {outUrl && <audio src={outUrl} controls className="w-full" />}
          </div>
        </div>
      )}
    </EditorShell>
  );
};
