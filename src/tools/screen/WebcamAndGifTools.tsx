import React, { useEffect, useRef, useState } from 'react';
import { Camera, CircleDot, Download, FlipHorizontal, Square, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';

export const WebcamRecorderTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const [cameraActive, setCameraActive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [mirror, setMirror] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Enable your camera to record a clip locally.'
  );

  useEffect(() => {
    if (!isRecording) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setRecordedUrl(null);
      setRecordedBlob(null);
      setTimeout(() => {
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
        }
      }, 30);
      setStatusMessage('Camera ready. Click Start Recording when ready.');
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Camera permission denied or unavailable.'
      );
    }
  };

  const startRecording = () => {
    if (!streamRef.current) return;
    chunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(streamRef.current, { mimeType });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      setRecordedBlob(blob);
      setRecordedUrl(URL.createObjectURL(blob));
      setIsRecording(false);
      setStatusMessage(`Clip ready (${formatFileSize(blob.size)})`);
    };
    recorderRef.current = recorder;
    setElapsedSec(0);
    recorder.start(250);
    setIsRecording(true);
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleDownload = () => {
    if (!recordedBlob) return;
    downloadBlob(recordedBlob, `makebun-webcam-${Date.now()}.webm`);
  };

  const controls = (
    <>
      <ControlSection title="Webcam Controls">
        <button
          type="button"
          onClick={() => setMirror((m) => !m)}
          className="w-full py-2 px-3 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold flex items-center justify-between mb-2"
        >
          <span className="inline-flex items-center gap-1.5">
            <FlipHorizontal className="w-4 h-4" /> Mirror Preview
          </span>
          <span>{mirror ? 'ON' : 'OFF'}</span>
        </button>

        {!cameraActive ? (
          <button
            type="button"
            onClick={() => void startCamera()}
            className="w-full py-2.5 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn"
          >
            Enable Camera
          </button>
        ) : !isRecording ? (
          <button
            type="button"
            onClick={startRecording}
            className="w-full py-2.5 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
          >
            <CircleDot className="w-4 h-4 text-[#DC2626]" />
            Start Recording
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="w-full py-2.5 rounded-none bg-[#EF4444] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
          >
            <Square className="w-3.5 h-3.5 fill-white" />
            Stop ({elapsedSec}s)
          </button>
        )}
      </ControlSection>

      {recordedBlob && (
        <ControlSection title="Export">
          <button
            type="button"
            onClick={handleDownload}
            className="w-full py-2 rounded-none bg-[var(--bun-surface-muted)] text-[var(--bun-text)] text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Download WebM ({formatFileSize(recordedBlob.size)})
          </button>
        </ControlSection>
      )}
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel={recordedBlob ? 'Download WebM' : undefined}
      onExport={recordedBlob ? handleDownload : undefined}
      statusMessage={statusMessage}
      controls={controls}
    >
      {recordedUrl ? (
        <video
          src={recordedUrl}
          controls
          className="max-w-full max-h-[70vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-black"
        />
      ) : cameraActive ? (
        <video
          ref={liveVideoRef}
          autoPlay
          muted
          playsInline
          className={`max-w-full max-h-[70vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-black ${
            mirror ? '-scale-x-100' : ''
          }`}
        />
      ) : (
        <div className="bun-card rounded-none p-8 text-center max-w-md space-y-4">
          <div className="w-14 h-14 mx-auto rounded-none bg-[#FF4F00] border-[1.5px] border-[var(--bun-border)] flex items-center justify-center">
            <Camera className="w-7 h-7 text-[#171717]" />
          </div>
          <h2 className="font-display font-extrabold text-xl">Webcam Recorder</h2>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            Record directly from your camera and mic. All video stays on your device.
          </p>
          <button
            type="button"
            onClick={() => void startCamera()}
            className="px-5 py-2.5 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn"
          >
            Enable Camera
          </button>
        </div>
      )}
    </EditorShell>
  );
};

export const VideoToGifTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(4);
  const [fps, setFps] = useState(12);
  const [outWidth, setOutWidth] = useState(540);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Upload an MP4 or WebM video to convert to GIF.'
  );

  const handleUpload = (file: File) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setStatusMessage(`Loaded ${file.name}`);
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('video/')) {
      handleUpload(initialFile);
    }
  }, [initialFile]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const handleExportGif = async () => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    setIsExporting(true);
    try {
      const clipDuration = Math.max(0.5, endTime - startTime);
      const totalFrames = Math.max(2, Math.round(clipDuration * fps));
      const delayMs = Math.round(1000 / fps);

      const aspect = video.videoHeight / Math.max(1, video.videoWidth);
      const w = outWidth;
      const h = Math.max(16, Math.round(w * aspect));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      const gif = GIFEncoder();

      for (let i = 0; i < totalFrames; i++) {
        const t = startTime + (i / totalFrames) * clipDuration;
        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            resolve();
          };
          video.addEventListener('seeked', onSeeked);
          video.currentTime = Math.min(duration || t, t);
        });

        ctx.drawImage(video, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h);
        const palette = quantize(data, 256);
        const index = applyPalette(data, palette);
        gif.writeFrame(index, w, h, { palette, delay: delayMs });
        setStatusMessage(`Converting frame ${i + 1}/${totalFrames}...`);
      }

      gif.finish();
      const bytes = gif.bytes();
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/gif' });
      downloadBlob(blob, `${tool.slug}.gif`);
      setStatusMessage(`Exported ${tool.slug}.gif (${formatFileSize(blob.size)})`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'GIF conversion failed');
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Trim Range (seconds)">
        <RangeControl
          label="Start"
          value={startTime}
          min={0}
          max={Math.max(0, endTime - 0.5)}
          step={0.5}
          unit="s"
          onChange={setStartTime}
        />
        <RangeControl
          label="End"
          value={endTime}
          min={startTime + 0.5}
          max={Math.max(1, duration || 10)}
          step={0.5}
          unit="s"
          onChange={setEndTime}
        />
      </ControlSection>

      <ControlSection title="GIF Settings">
        <RangeControl label="Frame Rate" value={fps} min={6} max={24} unit=" fps" onChange={setFps} />
        <RangeControl label="Width" value={outWidth} min={240} max={800} step={40} unit="px" onChange={setOutWidth} />
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={handleUpload}
      acceptFiles="video/*"
      uploadLabel="Upload Video"
      exportLabel={videoUrl ? 'Export GIF' : undefined}
      isExporting={isExporting}
      onExport={videoUrl ? () => void handleExportGif() : undefined}
      statusMessage={statusMessage}
      controls={controls}
    >
      {videoUrl ? (
        <video
          ref={videoRef}
          src={videoUrl}
          controls
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            setDuration(d);
            setEndTime(Math.min(d, 5));
          }}
          className="max-w-full max-h-[70vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-black"
        />
      ) : (
        <label className="bun-card rounded-none p-8 text-center max-w-md space-y-4 cursor-pointer hover:bg-[var(--bun-surface-muted)]">
          <div className="w-14 h-14 mx-auto rounded-none bg-[var(--bun-surface-muted)] border-[1.5px] border-[var(--bun-border)] flex items-center justify-center">
            <Upload className="w-7 h-7 text-[#171717]" />
          </div>
          <h2 className="font-display font-extrabold text-xl">{tool.name}</h2>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            Drop or choose an MP4 or WebM clip to convert into an optimized GIF locally.
          </p>
          <span className="inline-block px-5 py-2.5 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn">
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
