export type ImageExportFormat = 'png' | 'jpeg' | 'webp';

const MIME_MAP: Record<ImageExportFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ImageExportFormat,
  quality = 0.92
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const mime = MIME_MAP[format];
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Browser failed to encode ${format.toUpperCase()} image.`));
          return;
        }
        resolve(blob);
      },
      mime,
      format === 'png' ? undefined : quality
    );
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportCanvasImage(
  canvas: HTMLCanvasElement,
  baseFilename: string,
  format: ImageExportFormat,
  quality = 0.92
): Promise<{ sizeBytes: number; filename: string }> {
  const blob = await canvasToBlob(canvas, format, quality);
  const cleanName = baseFilename.replace(/\.[a-z0-9]+$/i, '') || 'makebun-export';
  const filename = `${cleanName}.${format}`;
  downloadBlob(blob, filename);
  return { sizeBytes: blob.size, filename };
}

export function downloadSvgString(svgContent: string, filename: string): void {
  const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, filename.endsWith('.svg') ? filename : `${filename}.svg`);
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode image file. Please try PNG, JPEG, WebP, or SVG.'));
    };
    img.src = url;
  });
}

export function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image data.'));
    img.src = dataUrl;
  });
}

export async function copyCanvasToClipboard(canvas: HTMLCanvasElement): Promise<void> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    throw new Error('Clipboard image copy is not supported in this browser.');
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png')
  );
  if (!blob) throw new Error('Failed to render PNG for clipboard.');
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}
