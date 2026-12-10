import React, { useEffect, useRef, useState } from 'react';
import { Camera, Download, Trash2 } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { copyCanvasToClipboard, downloadBlob } from '@/engines/export-engine/imageExport';

interface CapturedFrame {
  id: string;
  timeSec: number;
  dataUrl: string;
}

export const VideoFrameExtractorTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState('');
  const [frames, setFrames] = useState<CapturedFrame[]>([]);
  const [copiedImage, setCopiedImage] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a video, scrub to any moment, and capture full-resolution PNG frames locally.'
  );

  const loadVideo = (f: File) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(f));
    setVideoName(f.name.replace(/\.[^.]+$/, ''));
    setFrames([]);
    setStatusMessage(`Loaded ${f.name}. Scrub to any timestamp and click Capture Frame.`);
  };

  useEffect(() => {
    if (initialFile) loadVideo(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const renderCurrentCanvas = (): HTMLCanvasElement | null => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return null;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext('2d')?.drawImage(v, 0, 0, canvas.width, canvas.height);
    return canvas;
  };

  const captureFrame = () => {
    const canvas = renderCurrentCanvas();
    const v = videoRef.current;
    if (!canvas || !v) return;
    const dataUrl = canvas.toDataURL('image/png');
    setFrames((prev) => [
      { id: `${Date.now()}`, timeSec: v.currentTime, dataUrl },
      ...prev,
    ]);
    setStatusMessage(`Captured ${canvas.width}×${canvas.height} frame at ${v.currentTime.toFixed(2)}s.`);
  };

  const handleCopyCurrent = async () => {
    const canvas = renderCurrentCanvas();
    if (!canvas) return;
    await copyCanvasToClipboard(canvas);
    setCopiedImage(true);
    setStatusMessage('Copied current video frame to clipboard!');
    setTimeout(() => setCopiedImage(false), 1800);
  };

  const handleDownloadCurrent = () => {
    const canvas = renderCurrentCanvas();
    const v = videoRef.current;
    if (!canvas || !v) return;
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `${videoName || 'frame'}-${v.currentTime.toFixed(2)}s.png`);
    }, 'image/png');
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={loadVideo}
      acceptFiles="video/*"
      uploadLabel="Upload Video"
      exportLabel="Download Frame PNG"
      onExport={videoUrl ? handleDownloadCurrent : undefined}
      onCopyImage={videoUrl ? () => void handleCopyCurrent() : undefined}
      copyImageLabel="Copy Frame"
      copiedImage={copiedImage}
      onReset={
        videoUrl
          ? () => {
              if (videoUrl) URL.revokeObjectURL(videoUrl);
              setVideoUrl(null);
              setFrames([]);
              setStatusMessage('Drop a video to extract full-resolution PNG frames.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Frame Capture">
            <button
              type="button"
              disabled={!videoUrl}
              onClick={captureFrame}
              className="w-full py-2.5 bg-[#059669] text-white font-mono text-xs font-bold uppercase inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Camera className="w-4 h-4" /> Capture Frame ({frames.length})
            </button>
          </ControlSection>
        </div>
      }
    >
      {!videoUrl ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop a Video to Extract Frames"
            subtitle="Scrub any MP4, WebM, or MOV and grab full-resolution PNG thumbnails 100% locally."
            accept="video/*"
            onFileSelect={loadVideo}
          />
        </div>
      ) : (
        <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5">
          <video
            ref={videoRef}
            src={videoUrl}
            controls
            className="w-full max-h-[380px] bg-black border-[1.5px] border-[var(--bun-border)]"
          />

          <div className="flex justify-center">
            <button
              type="button"
              onClick={captureFrame}
              className="px-5 py-2.5 bg-[#059669] text-white font-mono text-xs font-bold uppercase inline-flex items-center gap-2 cursor-pointer"
            >
              <Camera className="w-4 h-4" /> Capture Frame at Current Timestamp
            </button>
          </div>

          {frames.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {frames.map((fr) => (
                <div
                  key={fr.id}
                  className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] p-2 space-y-2"
                >
                  <img src={fr.dataUrl} alt={`Frame ${fr.timeSec}s`} className="w-full h-36 object-cover bg-black" />
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-bold">{fr.timeSec.toFixed(2)}s</span>
                    <div className="flex items-center gap-2">
                      <a
                        href={fr.dataUrl}
                        download={`${videoName || 'frame'}-${fr.timeSec.toFixed(2)}s.png`}
                        className="p-1 border border-[var(--bun-border)] hover:border-[#059669]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setFrames((prev) => prev.filter((x) => x.id !== fr.id))}
                        className="p-1 border border-[var(--bun-border)] text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </EditorShell>
  );
};
