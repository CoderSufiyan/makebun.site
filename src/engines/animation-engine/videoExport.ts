import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { downloadBlob } from '@/engines/export-engine/imageExport';

export interface AnimatedRenderOptions {
  width: number;
  height: number;
  fps: number;
  durationMs: number;
  renderFrame: (ctx: CanvasRenderingContext2D, progress: number, elapsedMs: number) => void;
  onProgress?: (pct: number) => void;
}

/**
 * Exports a deterministic frame-by-frame animated GIF using gifenc.
 */
export async function exportAnimatedGif(
  options: AnimatedRenderOptions,
  filename: string
): Promise<{ sizeBytes: number }> {
  const { width, height, fps, durationMs, renderFrame, onProgress } = options;
  const totalFrames = Math.max(2, Math.round((durationMs / 1000) * fps));
  const delayMs = Math.round(1000 / fps);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const gif = GIFEncoder();

  for (let i = 0; i < totalFrames; i++) {
    const progress = totalFrames > 1 ? i / (totalFrames - 1) : 0;
    const elapsedMs = progress * durationMs;
    renderFrame(ctx, progress, elapsedMs);

    const { data } = ctx.getImageData(0, 0, width, height);
    const palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, width, height, { palette, delay: delayMs });

    onProgress?.(Math.round(((i + 1) / totalFrames) * 100));
    // Yield to UI thread so progress updates stay responsive
    if (i % 4 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  gif.finish();
  const bytes = gif.bytes();
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/gif' });
  downloadBlob(blob, filename.endsWith('.gif') ? filename : `${filename}.gif`);
  return { sizeBytes: blob.size };
}

/**
 * Exports an animated WebM video using canvas.captureStream + MediaRecorder.
 */
export async function exportAnimatedWebM(
  options: AnimatedRenderOptions,
  filename: string
): Promise<{ sizeBytes: number }> {
  const { width, height, fps, durationMs, renderFrame, onProgress } = options;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
    throw new Error('WebM recording is not supported in this browser. Try GIF export instead.');
  }

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 4_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    recorder.onerror = () => reject(new Error('MediaRecorder failed during export.'));
  });

  recorder.start(100);
  const startTime = performance.now();

  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = performance.now() - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      renderFrame(ctx, progress, elapsed);
      onProgress?.(Math.round(progress * 100));
      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        setTimeout(() => {
          recorder.stop();
          resolve();
        }, 80);
      }
    };
    requestAnimationFrame(tick);
  });

  const blob = await donePromise;
  downloadBlob(blob, filename.endsWith('.webm') ? filename : `${filename}.webm`);
  return { sizeBytes: blob.size };
}
