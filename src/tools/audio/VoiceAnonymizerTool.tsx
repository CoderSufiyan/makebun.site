import React, { useEffect, useRef, useState } from 'react';
import { Play, ShieldCheck, Square } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

function encodeWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2;
  const arrayBuffer = new ArrayBuffer(44 + length);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, length, true);

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export const VoiceAnonymizerTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [decodedBuffer, setDecodedBuffer] = useState<AudioBuffer | null>(null);
  const [processedBlobUrl, setProcessedBlobUrl] = useState<string | null>(null);
  const [processedBlob, setProcessedBlob] = useState<Blob | null>(null);
  const [semitones, setSemitones] = useState(-5);
  const [lowpassHz, setLowpassHz] = useState(3200);
  const [noiseMaskPct, setNoiseMaskPct] = useState(6);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop an audio clip (.mp3, .wav, .m4a, .ogg) to disguise voice pitch & strip audio metadata locally.'
  );

  const loadAudio = async (file: File) => {
    setAudioFile(file);
    setProcessedBlobUrl(null);
    setProcessedBlob(null);
    try {
      const arr = await file.arrayBuffer();
      const ctx = new AudioContext();
      const decoded = await ctx.decodeAudioData(arr);
      await ctx.close();
      setDecodedBuffer(decoded);
      setStatusMessage(
        `Loaded ${file.name} (${decoded.duration.toFixed(1)}s). Adjust disguise controls and render.`
      );
    } catch {
      setStatusMessage('Could not decode audio file. Try MP3, WAV, OGG, or M4A.');
    }
  };

  useEffect(() => {
    if (initialFile) void loadAudio(initialFile);
  }, [initialFile]);

  const processAudio = async () => {
    if (!decodedBuffer) return;
    setIsProcessing(true);
    setStatusMessage('Applying pitch shift, formant filter & stripping metadata...');
    try {
      const rate = Math.pow(2, semitones / 12);
      const outLength = Math.max(1, Math.ceil(decodedBuffer.length / rate));
      const offline = new OfflineAudioContext(
        decodedBuffer.numberOfChannels,
        outLength,
        decodedBuffer.sampleRate
      );

      const src = offline.createBufferSource();
      src.buffer = decodedBuffer;
      src.playbackRate.value = rate;

      const filter = offline.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpassHz;

      src.connect(filter);
      filter.connect(offline.destination);
      src.start(0);

      // Optional subtle room-tone masking
      if (noiseMaskPct > 0) {
        const noiseBuf = offline.createBuffer(1, outLength, offline.sampleRate);
        const ch = noiseBuf.getChannelData(0);
        const amp = (noiseMaskPct / 100) * 0.04;
        for (let i = 0; i < outLength; i++) {
          ch[i] = (Math.random() * 2 - 1) * amp;
        }
        const noiseSrc = offline.createBufferSource();
        noiseSrc.buffer = noiseBuf;
        noiseSrc.connect(offline.destination);
        noiseSrc.start(0);
      }

      const rendered = await offline.startRendering();
      const wavBlob = encodeWav(rendered);
      if (processedBlobUrl) URL.revokeObjectURL(processedBlobUrl);
      const url = URL.createObjectURL(wavBlob);
      setProcessedBlob(wavBlob);
      setProcessedBlobUrl(url);
      setStatusMessage('Voice anonymized & metadata stripped! Preview or download clean WAV.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Audio processing failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!processedBlob || !audioFile) return;
    const outName = audioFile.name.replace(/\.[^.]+$/, '') + '-anonymized.wav';
    downloadBlob(processedBlob, outName);
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      onReset={() => {
        setAudioFile(null);
        setDecodedBuffer(null);
        setProcessedBlob(null);
        if (processedBlobUrl) URL.revokeObjectURL(processedBlobUrl);
        setProcessedBlobUrl(null);
        setStatusMessage('Drop an audio clip to disguise voice pitch & strip metadata locally.');
      }}
      onUploadFile={loadAudio}
      acceptFiles="audio/*"
      uploadLabel="Upload Audio"
      exportLabel={processedBlob ? 'Download Clean WAV' : 'Anonymize Voice'}
      isExporting={isProcessing}
      onExport={
        processedBlob
          ? handleDownload
          : decodedBuffer
          ? processAudio
          : undefined
      }
      controls={
        <div className="space-y-5">
          <ControlSection title="Voice Disguise">
            <RangeControl
              label="Pitch Shift (Semitones)"
              value={semitones}
              min={-8}
              max={8}
              step={1}
              unit=" st"
              onChange={(v) => setSemitones(v)}
            />
            <RangeControl
              label="Formant Low-Pass"
              value={lowpassHz}
              min={1200}
              max={8000}
              step={100}
              unit=" Hz"
              onChange={(v) => setLowpassHz(v)}
            />
            <RangeControl
              label="Room-Tone Masking"
              value={noiseMaskPct}
              min={0}
              max={30}
              step={1}
              unit="%"
              onChange={(v) => setNoiseMaskPct(v)}
            />
          </ControlSection>

          <ControlSection title="Presets">
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: 'Deep Reporter', st: -5, lp: 2800, nm: 6 },
                { label: 'High Mask', st: 5, lp: 4200, nm: 8 },
                { label: 'Radio Filter', st: -3, lp: 2000, nm: 12 },
                { label: 'Subtle Shift', st: -2, lp: 6000, nm: 3 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setSemitones(p.st);
                    setLowpassHz(p.lp);
                    setNoiseMaskPct(p.nm);
                  }}
                  className="px-2.5 py-2 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] font-mono text-[11px] font-bold cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </ControlSection>
        </div>
      }
    >
      {!audioFile ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop Audio Clip to Anonymize"
            subtitle="Shift pitch & formants, add subtle masking, and strip all audio metadata 100% locally."
            accept="audio/*"
            onFileSelect={loadAudio}
          />
        </div>
      ) : (
        <div className="p-6 max-w-2xl mx-auto space-y-5">
          <div className="p-4 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-xs font-bold">
                <ShieldCheck className="w-4 h-4 text-[#059669]" />
                <span>{audioFile.name}</span>
              </div>
              {decodedBuffer && (
                <span className="font-mono text-xs text-[var(--bun-text-secondary)]">
                  {decodedBuffer.duration.toFixed(1)}s · {decodedBuffer.sampleRate} Hz
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={processAudio}
                disabled={!decodedBuffer || isProcessing}
                className="px-4 py-2 bg-[#059669] text-white font-mono text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? 'Rendering...' : processedBlob ? 'Re-Render Anonymized WAV' : 'Render Anonymized WAV'}
              </button>

              {processedBlobUrl && (
                <button
                  type="button"
                  onClick={() => {
                    if (!audioRef.current) return;
                    if (isPlaying) {
                      audioRef.current.pause();
                      setIsPlaying(false);
                    } else {
                      void audioRef.current.play();
                      setIsPlaying(true);
                    }
                  }}
                  className="px-4 py-2 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Stop Preview' : 'Play Anonymized'}
                </button>
              )}
            </div>

            {processedBlobUrl && (
              <audio
                ref={audioRef}
                src={processedBlobUrl}
                onEnded={() => setIsPlaying(false)}
                controls
                className="w-full mt-2"
              />
            )}
          </div>
        </div>
      )}
    </EditorShell>
  );
};
