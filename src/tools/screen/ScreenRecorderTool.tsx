import React, { useEffect, useRef, useState } from 'react';
import { CircleDot, Download, Mic, MicOff, Square } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';

export const ScreenRecorderTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const [isRecording, setIsRecording] = useState(false);
  const [includeMic, setIncludeMic] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Click "Start Recording" to capture any browser tab, window, or screen.'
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

  const startRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        setStatusMessage('Screen Capture API is not supported in this browser.');
        return;
      }

      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      });

      const tracks: MediaStreamTrack[] = [...displayStream.getVideoTracks()];

      if (includeMic && navigator.mediaDevices?.getUserMedia) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          tracks.push(...micStream.getAudioTracks());
        } catch {
          // Proceed without mic if user declines
        }
      } else {
        tracks.push(...displayStream.getAudioTracks());
      }

      const combined = new MediaStream(tracks);
      streamRef.current = combined;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';

      const recorder = new MediaRecorder(combined, { mimeType });
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        setRecordedBlob(blob);
        const url = URL.createObjectURL(blob);
        setRecordedUrl(url);
        setIsRecording(false);
        combined.getTracks().forEach((t) => t.stop());
        setStatusMessage(`Recording ready (${formatFileSize(blob.size)})`);
      };

      // Stop if user clicks browser's native "Stop sharing" button
      displayStream.getVideoTracks()[0].onended = () => {
        if (recorder.state !== 'inactive') recorder.stop();
      };

      recorderRef.current = recorder;
      setRecordedBlob(null);
      setRecordedUrl(null);
      setElapsedSec(0);
      recorder.start(250);
      setIsRecording(true);
      setStatusMessage('Recording in progress...');
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Screen recording was cancelled.'
      );
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleDownload = () => {
    if (!recordedBlob) return;
    downloadBlob(recordedBlob, `makebun-recording-${Date.now()}.webm`);
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const controls = (
    <>
      <ControlSection title="Capture Controls">
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setIncludeMic((m) => !m)}
            disabled={isRecording}
            className="w-full py-2 px-3 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold flex items-center justify-between disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-2">
              {includeMic ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              Microphone Audio
            </span>
            <span>{includeMic ? 'ON' : 'OFF'}</span>
          </button>

          {!isRecording ? (
            <button
              type="button"
              onClick={() => void startRecording()}
              className="w-full py-2.5 px-4 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-2"
            >
              <CircleDot className="w-4 h-4 text-[#DC2626]" />
              Start Recording
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="w-full py-2.5 px-4 rounded-none bg-[#EF4444] text-white text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-2"
            >
              <Square className="w-3.5 h-3.5 fill-white" />
              Stop ({formatTimer(elapsedSec)})
            </button>
          )}
        </div>
      </ControlSection>

      {recordedBlob && (
        <ControlSection title="Recording Ready">
          <p className="text-xs text-[var(--bun-text-secondary)]">
            Size: <strong>{formatFileSize(recordedBlob.size)}</strong> · WebM
          </p>
          <button
            type="button"
            onClick={handleDownload}
            className="w-full py-2 px-4 rounded-none bg-[var(--bun-surface-muted)] text-[var(--bun-text)] text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            Download WebM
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
          ref={videoRef}
          src={recordedUrl}
          controls
          className="max-w-full max-h-[70vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md bg-black"
        />
      ) : (
        <div className="bun-card rounded-none p-8 sm:p-12 text-center max-w-md space-y-4">
          <div className="w-14 h-14 mx-auto rounded-none bg-[#FF4F00] border-[1.5px] border-[var(--bun-border)] flex items-center justify-center">
            <CircleDot className={`w-7 h-7 text-[#171717] ${isRecording ? 'animate-pulse text-[#DC2626]' : ''}`} />
          </div>
          <h2 className="font-display font-extrabold text-xl">
            {isRecording ? `Recording ${formatTimer(elapsedSec)}` : 'Ready to Record'}
          </h2>
          <p className="text-xs text-[var(--bun-text-secondary)] leading-relaxed">
            Your screen and audio are recorded locally in your browser using the Screen Capture API. Nothing is uploaded.
          </p>
          {!isRecording ? (
            <button
              type="button"
              onClick={() => void startRecording()}
              className="px-5 py-2.5 rounded-none bg-[#FF4F00] text-white text-xs font-extrabold bun-btn"
            >
              Choose Tab / Window / Screen
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="px-5 py-2.5 rounded-none bg-[#EF4444] text-white text-xs font-extrabold bun-btn"
            >
              Stop Recording
            </button>
          )}
        </div>
      )}
    </EditorShell>
  );
};
