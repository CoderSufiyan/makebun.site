import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Mic, Square, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import {
  BackdropPicker,
  ControlSection,
  RangeControl,
} from '@/components/editor/SharedControls';
import {
  BACKDROP_PRESETS,
  paintBackdrop,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  exportCanvasImage,
  formatFileSize,
} from '@/engines/export-engine/imageExport';
import { exportAudioBufferAsWav } from '@/engines/audio-engine/wavExport';

export const AudioStudioTools: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Trim / EQ / Waveform controls
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(5);
  const [bassGain, setBassGain] = useState(0);
  const [trebleGain, setTrebleGain] = useState(0);
  const [normalize, setNormalize] = useState(true);
  const [backdropId, setBackdropId] = useState('lavender-dream');
  const [barColor, setBarColor] = useState('#171717');
  const [statusMessage, setStatusMessage] = useState<string | null>(
    tool.id === 'audio-recorder'
      ? 'Click Record to capture microphone audio as WAV.'
      : 'Upload an MP3, WAV, or OGG file to process locally.'
  );

  useEffect(() => {
    if (!isRecording) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const decodeAudioBlob = async (blob: Blob, label: string) => {
    try {
      const ctx = new AudioContext();
      const arr = await blob.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      setAudioBuffer(decoded);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(URL.createObjectURL(blob));
      setTrimStart(0);
      setTrimEnd(Number(decoded.duration.toFixed(1)));
      setStatusMessage(
        `Loaded ${label} (${decoded.duration.toFixed(1)}s, ${decoded.sampleRate}Hz)`
      );
      await ctx.close();
    } catch {
      setStatusMessage('Could not decode audio file. Try WAV, MP3, or WebM.');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('audio/')) {
      void decodeAudioBlob(initialFile, initialFile.name);
    }
  }, [initialFile]);

  const startMicRecord = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach((t) => t.stop());
        setIsRecording(false);
        void decodeAudioBlob(blob, 'mic-recording.wav');
      };
      mediaRecRef.current = recorder;
      setElapsedSec(0);
      recorder.start(200);
      setIsRecording(true);
      setStatusMessage('Recording microphone...');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Microphone denied');
    }
  };

  const stopMicRecord = () => {
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop();
    }
  };

  const drawWaveform = useCallback(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const w = 960;
    const h = 340;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const backdrop =
      BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];
    paintBackdrop(ctx, w, h, backdrop);

    const bars = 80;
    const padX = 48;
    const barW = (w - padX * 2) / bars;
    const data = audioBuffer ? audioBuffer.getChannelData(0) : null;
    const step = data ? Math.max(1, Math.floor(data.length / bars)) : 1;

    for (let i = 0; i < bars; i++) {
      let amp = 0.25 + Math.abs(Math.sin(i * 0.35)) * 0.55;
      if (data) {
        let peak = 0;
        for (let j = 0; j < step; j++) {
          const val = Math.abs(data[i * step + j] ?? 0);
          if (val > peak) peak = val;
        }
        amp = Math.max(0.08, peak);
      }
      const bh = amp * (h - 90);
      const bx = padX + i * barW + barW * 0.18;
      const by = (h - bh) / 2;
      ctx.fillStyle = barColor;
      ctx.beginPath();
      ctx.roundRect(bx, by, Math.max(3, barW * 0.64), bh, 4);
      ctx.fill();
    }
  }, [audioBuffer, backdropId, barColor]);

  useEffect(() => {
    drawWaveform();
  }, [drawWaveform]);

  const handleExport = async () => {
    if (tool.id === 'waveform-generator') {
      if (!waveCanvasRef.current) return;
      const res = await exportCanvasImage(waveCanvasRef.current, tool.slug, 'png');
      setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
      return;
    }

    if (!audioBuffer) return;
    const sr = audioBuffer.sampleRate;
    const startSample = Math.max(0, Math.floor(trimStart * sr));
    const endSample = Math.min(audioBuffer.length, Math.floor(trimEnd * sr));
    const length = Math.max(1, endSample - startSample);

    const offline = new OfflineAudioContext(
      audioBuffer.numberOfChannels,
      length,
      sr
    );
    const trimmed = offline.createBuffer(
      audioBuffer.numberOfChannels,
      length,
      sr
    );
    for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
      trimmed.copyToChannel(
        audioBuffer.getChannelData(c).subarray(startSample, endSample),
        c
      );
    }

    const src = offline.createBufferSource();
    src.buffer = trimmed;

    const bass = offline.createBiquadFilter();
    bass.type = 'lowshelf';
    bass.frequency.value = 180;
    bass.gain.value = bassGain;

    const treble = offline.createBiquadFilter();
    treble.type = 'highshelf';
    treble.frequency.value = 3200;
    treble.gain.value = trebleGain;

    src.connect(bass);
    bass.connect(treble);
    treble.connect(offline.destination);
    src.start(0);

    const rendered = await offline.startRendering();
    if (normalize) {
      let maxAbs = 0;
      for (let c = 0; c < rendered.numberOfChannels; c++) {
        const ch = rendered.getChannelData(c);
        for (let i = 0; i < ch.length; i++) {
          const a = Math.abs(ch[i]);
          if (a > maxAbs) maxAbs = a;
        }
      }
      if (maxAbs > 0.01 && maxAbs < 0.98) {
        const gain = 0.95 / maxAbs;
        for (let c = 0; c < rendered.numberOfChannels; c++) {
          const ch = rendered.getChannelData(c);
          for (let i = 0; i < ch.length; i++) ch[i] *= gain;
        }
      }
    }

    const res = exportAudioBufferAsWav(rendered, tool.slug);
    setStatusMessage(`Exported ${tool.slug}.wav (${formatFileSize(res.sizeBytes)})`);
  };

  const controls = (
    <>
      {tool.id === 'audio-recorder' && (
        <ControlSection title="Microphone">
          {!isRecording ? (
            <button
              type="button"
              onClick={() => void startMicRecord()}
              className="w-full py-2.5 rounded-none bg-[#059669] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
            >
              <Mic className="w-4 h-4" /> Start Recording
            </button>
          ) : (
            <button
              type="button"
              onClick={stopMicRecord}
              className="w-full py-2.5 rounded-none bg-[#EF4444] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-white" /> Stop ({elapsedSec}s)
            </button>
          )}
        </ControlSection>
      )}

      {audioBuffer && tool.id !== 'waveform-generator' && (
        <ControlSection title="Trim Range">
          <RangeControl
            label="Start"
            value={trimStart}
            min={0}
            max={Math.max(0, trimEnd - 0.2)}
            step={0.1}
            unit="s"
            onChange={setTrimStart}
          />
          <RangeControl
            label="End"
            value={trimEnd}
            min={trimStart + 0.2}
            max={Number(audioBuffer.duration.toFixed(1))}
            step={0.1}
            unit="s"
            onChange={setTrimEnd}
          />
        </ControlSection>
      )}

      {tool.id === 'voice-enhancement' && (
        <ControlSection title="Equalizer & Normalize">
          <RangeControl label="Bass (180Hz)" value={bassGain} min={-12} max={12} unit="dB" onChange={setBassGain} />
          <RangeControl label="Treble (3.2kHz)" value={trebleGain} min={-12} max={12} unit="dB" onChange={setTrebleGain} />
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={normalize}
              onChange={(e) => setNormalize(e.target.checked)}
              className="accent-[#059669]"
            />
            Normalize peak volume
          </label>
        </ControlSection>
      )}

      <ControlSection title="Waveform Style">
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
        <div className="flex gap-2 pt-2">
          {['#171717', '#FFFFFF', '#7C3AED', '#EF4444'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setBarColor(c)}
              style={{ backgroundColor: c }}
              className={`w-6 h-6 rounded-full border-[1.5px] ${
                barColor === c ? 'border-[var(--bun-border)] ring-2 ring-[#059669]' : 'border-[var(--bun-border)]'
              }`}
              aria-label={c}
            />
          ))}
        </div>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void decodeAudioBlob(f, f.name)}
      acceptFiles="audio/*"
      uploadLabel="Upload Audio"
      exportLabel={
        tool.id === 'waveform-generator'
          ? 'Export Waveform PNG'
          : audioBuffer
            ? 'Export WAV'
            : undefined
      }
      onExport={
        tool.id === 'waveform-generator' || audioBuffer
          ? () => void handleExport()
          : undefined
      }
      statusMessage={statusMessage}
      controls={controls}
    >
      <div className="w-full max-w-3xl space-y-4">
        <canvas
          ref={waveCanvasRef}
          className="w-full rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md"
        />
        {audioUrl ? (
          <audio src={audioUrl} controls className="w-full" />
        ) : (
          <label className="bun-card rounded-none p-4 flex items-center justify-between cursor-pointer hover:bg-[var(--bun-surface-muted)]">
            <span className="text-xs font-bold inline-flex items-center gap-2">
              <Upload className="w-4 h-4" />
              {tool.id === 'audio-recorder'
                ? 'Or upload an existing audio file'
                : 'Choose MP3, WAV, or OGG file'}
            </span>
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void decodeAudioBlob(f, f.name);
              }}
            />
          </label>
        )}
      </div>
    </EditorShell>
  );
};
