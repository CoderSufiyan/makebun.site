import React, { useEffect, useRef, useState } from 'react';
import { Cpu, Download, Sparkles, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { createSampleScreenshotCanvas } from '@/engines/canvas-engine/canvasHelpers';
import {
  downloadBlob,
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';

interface ProgressInfo {
  status?: string;
  file?: string;
  progress?: number;
}

export const LocalAiStudioTools: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isWhisper = tool.id === 'ai-whisper-transcribe';
  const isBgRemove = tool.id === 'ai-background-removal';
  const isDetect = tool.id === 'ai-object-detection';
  const isClassify = tool.id === 'ai-image-classifier';

  const [hasWebGpu] = useState<boolean>(() =>
    typeof navigator !== 'undefined' && 'gpu' in navigator
  );
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [progressLabel, setProgressLabel] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string | null>(
    isWhisper
      ? 'Upload an audio/video file, then click "Run Whisper Locally" (downloads ~40MB once & caches).'
      : 'Upload an image, then click "Run Local AI" to download the ONNX model on demand.'
  );

  // Results state
  const [transcript, setTranscript] = useState<string>('');
  const [classifications, setClassifications] = useState<
    { label: string; score: number }[]
  >([]);
  const [detections, setDetections] = useState<
    { label: string; score: number; box: { xmin: number; ymin: number; xmax: number; ymax: number } }[]
  >([]);
  const [blurDetected, setBlurDetected] = useState(false);

  const handleUpload = async (file: File) => {
    if (isWhisper) {
      setAudioFile(file);
      setStatusMessage(`Loaded ${file.name} (${formatFileSize(file.size)})`);
      return;
    }
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSourceCanvas(off);
      setDetections([]);
      setClassifications([]);
      setStatusMessage(`Loaded ${file.name} (${off.width}×${off.height})`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load image');
    }
  };

  useEffect(() => {
    if (initialFile) {
      void handleUpload(initialFile);
    }
  }, [initialFile]);

  // Draw image + optional detections/blur
  useEffect(() => {
    if (isWhisper || !canvasRef.current || !sourceCanvas) return;
    const c = canvasRef.current;
    c.width = sourceCanvas.width;
    c.height = sourceCanvas.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(sourceCanvas, 0, 0);

    if (isDetect && detections.length > 0) {
      detections.forEach((d) => {
        const w = d.box.xmax - d.box.xmin;
        const h = d.box.ymax - d.box.ymin;
        if (blurDetected) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(d.box.xmin, d.box.ymin, w, h);
          ctx.clip();
          ctx.filter = 'blur(18px)';
          ctx.drawImage(sourceCanvas, 0, 0);
          ctx.restore();
        } else {
          ctx.strokeStyle = '#FFE58F';
          ctx.lineWidth = 4;
          ctx.strokeRect(d.box.xmin, d.box.ymin, w, h);
          ctx.fillStyle = '#242424';
          ctx.fillRect(d.box.xmin, Math.max(0, d.box.ymin - 26), 170, 26);
          ctx.fillStyle = '#FFE58F';
          ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(
            `${d.label} ${Math.round(d.score * 100)}%`,
            d.box.xmin + 6,
            Math.max(18, d.box.ymin - 8)
          );
        }
      });
    }
  }, [isWhisper, sourceCanvas, isDetect, detections, blurDetected]);

  const runLocalAi = async () => {
    if (!sourceCanvas) {
      setStatusMessage('Upload an image first before running Local AI.');
      return;
    }
    setIsRunning(true);
    setProgressPct(5);
    setProgressLabel('Initializing Transformers.js...');

    try {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.allowLocalModels = false;
      if (env.backends?.onnx?.wasm) {
        env.backends.onnx.wasm.wasmPaths =
          'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/';
      }

      const onProgress = (info: ProgressInfo) => {
        if (typeof info.progress === 'number') {
          setProgressPct(Math.round(info.progress));
        }
        if (info.file) {
          setProgressLabel(`${info.status ?? 'Loading'} ${info.file}`);
        }
      };

      if (isWhisper) {
        if (!audioFile) {
          setStatusMessage('Please upload an audio or video file first.');
          setIsRunning(false);
          return;
        }
        const transcriber = await pipeline(
          'automatic-speech-recognition',
          'Xenova/whisper-tiny.en',
          { progress_callback: onProgress }
        );
        setProgressLabel('Decoding audio to 16kHz...');
        const audioCtx = new AudioContext({ sampleRate: 16000 });
        const decoded = await audioCtx.decodeAudioData(await audioFile.arrayBuffer());
        const pcm = decoded.getChannelData(0);
        await audioCtx.close();

        setProgressLabel('Running Whisper inference...');
        const result = (await transcriber(pcm, {
          chunk_length_s: 30,
          stride_length_s: 5,
        })) as { text?: string };
        setTranscript(result.text?.trim() || '(No speech detected)');
        setStatusMessage('Local Whisper transcription complete!');
        return;
      }

      const dataUrl = sourceCanvas.toDataURL('image/png');

      if (isBgRemove) {
        const segmenter = await pipeline('image-segmentation', 'Xenova/modnet', {
          progress_callback: onProgress,
        });
        setProgressLabel('Segmenting subject...');
        const output = (await segmenter(dataUrl)) as Array<{
          mask: { data: Uint8Array; width: number; height: number };
        }>;
        const mask = output?.[0]?.mask;
        if (mask && canvasRef.current) {
          const out = document.createElement('canvas');
          out.width = sourceCanvas.width;
          out.height = sourceCanvas.height;
          const octx = out.getContext('2d')!;
          octx.drawImage(sourceCanvas, 0, 0);
          const imgData = octx.getImageData(0, 0, out.width, out.height);
          for (let i = 0; i < imgData.data.length / 4; i++) {
            const mx = Math.floor(((i % out.width) / out.width) * mask.width);
            const my = Math.floor((Math.floor(i / out.width) / out.height) * mask.height);
            const mVal = mask.data[my * mask.width + mx] ?? 255;
            imgData.data[i * 4 + 3] = mVal;
          }
          octx.putImageData(imgData, 0, 0);
          setSourceCanvas(out);
          setStatusMessage('Neural background removal complete!');
        }
        return;
      }

      if (isDetect) {
        const detector = await pipeline('object-detection', 'Xenova/detr-resnet-50', {
          progress_callback: onProgress,
        });
        setProgressLabel('Detecting objects...');
        const res = (await detector(dataUrl, { threshold: 0.6 })) as typeof detections;
        setDetections(res);
        setStatusMessage(`Detected ${res.length} object(s) locally.`);
        return;
      }

      if (isClassify) {
        const classifier = await pipeline(
          'image-classification',
          'Xenova/vit-base-patch16-224',
          { progress_callback: onProgress }
        );
        setProgressLabel('Classifying image...');
        const res = (await classifier(dataUrl, { top_k: 5 })) as typeof classifications;
        setClassifications(res);
        setStatusMessage('Classification complete!');
      }
    } catch (err) {
      setStatusMessage(
        err instanceof Error
          ? `Local AI error: ${err.message}`
          : 'Failed to run local AI model.'
      );
    } finally {
      setIsRunning(false);
      setProgressPct(0);
    }
  };

  const handleExport = async () => {
    if (isWhisper) {
      downloadBlob(
        new Blob([transcript], { type: 'text/plain;charset=utf-8' }),
        'makebun-whisper-transcript.txt'
      );
      setStatusMessage('Downloaded makebun-whisper-transcript.txt');
      return;
    }
    if (!canvasRef.current) return;
    const res = await exportCanvasImage(canvasRef.current, tool.slug, 'png');
    setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
  };

  const controls = (
    <>
      <ControlSection title="On-Device Runtime">
        <div className="p-2.5 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/30 text-xs space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            {hasWebGpu ? 'WebGPU + WASM Ready' : 'WASM CPU Mode'}
          </div>
          <p className="text-[11px] text-[var(--bun-text-secondary)]">
            Models download once into browser cache and run 100% locally.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void runLocalAi()}
          disabled={isRunning}
          className="mt-2 w-full py-2.5 px-4 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" />
          {isRunning ? `Running (${progressPct}%)` : isWhisper ? 'Run Whisper Locally' : 'Run Local AI'}
        </button>

        {isRunning && (
          <div className="mt-2 space-y-1">
            <div className="h-2 rounded-full bg-[var(--bun-surface-muted)] overflow-hidden border border-[var(--bun-border)]">
              <div
                className="h-full bg-[#FF4F00] transition-all"
                style={{ width: `${Math.max(5, progressPct)}%` }}
              />
            </div>
            <div className="text-[10px] font-semibold text-[var(--bun-text-secondary)] truncate">
              {progressLabel}
            </div>
          </div>
        )}
      </ControlSection>

      {isDetect && detections.length > 0 && (
        <ControlSection title={`Detected (${detections.length})`}>
          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer mb-2">
            <input
              type="checkbox"
              checked={blurDetected}
              onChange={(e) => setBlurDetected(e.target.checked)}
              className="accent-[#FF4F00]"
            />
            Blur detected objects/people
          </label>
          <div className="flex flex-wrap gap-1">
            {detections.map((d, i) => (
              <span
                key={i}
                className="px-2 py-0.5 rounded-full bg-[#FF4F00] text-white border border-[var(--bun-border)] text-[10px] font-bold"
              >
                {d.label} ({Math.round(d.score * 100)}%)
              </span>
            ))}
          </div>
        </ControlSection>
      )}

      {isClassify && classifications.length > 0 && (
        <ControlSection title="Top Predictions">
          <div className="space-y-1.5">
            {classifications.map((c, i) => (
              <div key={i} className="text-xs">
                <div className="flex justify-between font-bold">
                  <span className="truncate">{c.label}</span>
                  <span>{Math.round(c.score * 100)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--bun-surface-muted)] overflow-hidden mt-0.5">
                  <div
                    className="h-full bg-[#FF4F00]"
                    style={{ width: `${Math.round(c.score * 100)}%` }}
                  />
                </div>
              </div>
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
      onUploadFile={(f) => void handleUpload(f)}
      acceptFiles={isWhisper ? 'audio/*,video/*' : 'image/*'}
      uploadLabel={isWhisper ? 'Upload Audio/Video' : 'Upload Image'}
      exportLabel={
        isWhisper ? (transcript ? 'Download .TXT' : undefined) : 'Export PNG'
      }
      onExport={
        isWhisper ? (transcript ? () => void handleExport() : undefined) : () => void handleExport()
      }
      statusMessage={statusMessage}
      controls={controls}
    >
      {isWhisper ? (
        <div className="bun-card rounded-none p-6 max-w-2xl w-full space-y-4">
          <label className="flex items-center justify-between p-4 rounded-none border-[1.5px] border-dashed border-[var(--bun-border)] bg-[var(--bun-bg)] cursor-pointer">
            <span className="text-xs font-bold inline-flex items-center gap-2">
              <Upload className="w-4 h-4" />
              {audioFile ? audioFile.name : 'Choose MP3, WAV, or MP4 file'}
            </span>
            <input
              type="file"
              accept="audio/*,video/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleUpload(f);
              }}
            />
          </label>
          <textarea
            rows={8}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Your local Whisper transcript will appear here..."
            className="w-full p-3 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-sm font-medium"
          />
          {transcript && (
            <button
              type="button"
              onClick={() => void handleExport()}
              className="px-4 py-2 rounded-none bg-[var(--bun-surface-muted)] text-[var(--bun-text)] text-xs font-extrabold bun-btn inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Download Transcript (.TXT)
            </button>
          )}
        </div>
      ) : !sourceCanvas ? (
        <ToolDropzoneCard
          title="Drop an image for Local AI"
          subtitle="Run ONNX neural models directly in your browser via WebGPU/WASM — zero cloud uploads."
          accept="image/*"
          onFileSelect={(f) => void handleUpload(f)}
          onUseSample={() => setSourceCanvas(createSampleScreenshotCanvas())}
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
            className="max-w-full max-h-[70vh] rounded-none object-contain"
          />
        </div>
      )}
    </EditorShell>
  );
};
