import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface FileInspection {
  file: File;
  name: string;
  sizeLabel: string;
  kindLabel: string;
  previewUrl?: string;
  specs: string[];
  warnings: string[];
  cleanBadge?: string;
  suggestedToolIds: string[];
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function scanJpegExif(buf: ArrayBuffer): { hasExif: boolean; hasGps: boolean } {
  const bytes = new Uint8Array(buf);
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return { hasExif: false, hasGps: false };
  }

  let offset = 2;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    if (marker === 0xda || marker === 0xd9) break; // SOS / EOI
    const segLen = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (segLen < 2) break;

    if (
      marker === 0xe1 &&
      offset + 10 < bytes.length &&
      bytes[offset + 4] === 0x45 && // E
      bytes[offset + 5] === 0x78 && // x
      bytes[offset + 6] === 0x69 && // i
      bytes[offset + 7] === 0x66 // f
    ) {
      const tiffStart = offset + 10;
      if (tiffStart + 8 >= bytes.length) return { hasExif: true, hasGps: false };
      const littleEndian = bytes[tiffStart] === 0x49 && bytes[tiffStart + 1] === 0x49;
      const readU16 = (pos: number) =>
        littleEndian
          ? bytes[pos] | (bytes[pos + 1] << 8)
          : (bytes[pos] << 8) | bytes[pos + 1];
      const readU32 = (pos: number) =>
        littleEndian
          ? bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16) | (bytes[pos + 3] << 24)
          : (bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3];

      const ifd0Offset = tiffStart + readU32(tiffStart + 4);
      if (ifd0Offset + 2 < bytes.length) {
        const entries = readU16(ifd0Offset);
        for (let i = 0; i < entries; i++) {
          const entryPos = ifd0Offset + 2 + i * 12;
          if (entryPos + 12 > bytes.length) break;
          const tag = readU16(entryPos);
          if (tag === 0x8825) {
            return { hasExif: true, hasGps: true };
          }
        }
      }
      return { hasExif: true, hasGps: false };
    }

    offset += 2 + segLen;
  }

  return { hasExif: false, hasGps: false };
}

export async function inspectFileLocally(file: File): Promise<FileInspection> {
  const type = file.type.toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const sizeLabel = formatBytes(file.size);
  const specs: string[] = [sizeLabel];
  const warnings: string[] = [];
  let cleanBadge: string | undefined;
  let previewUrl: string | undefined;
  let kindLabel = 'Creative File';
  let suggestedToolIds: string[] = ['screenshot-beautifier', 'presentation-maker', 'video-trimmer'];

  if (type === 'application/pdf' || ext === 'pdf') {
    kindLabel = 'PDF Document';
    suggestedToolIds = ['pdf-redact', 'local-ocr', 'merge-pdf', 'split-pdf', 'sign-pdf'];
    try {
      const buf = await file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      specs.push(`${doc.numPages} page${doc.numPages === 1 ? '' : 's'}`);

      const meta = await doc.getMetadata().catch(() => null);
      const info = (meta?.info ?? {}) as Record<string, unknown>;
      const metaFields = ['Author', 'Creator', 'Producer'].filter(
        (k) => typeof info[k] === 'string' && String(info[k]).trim().length > 0
      );
      if (metaFields.length > 0) {
        warnings.push(`PDF metadata found (${metaFields.join(', ')})`);
        suggestedToolIds = ['pdf-metadata', 'pdf-redact', 'pdf-unlock', 'pdf-page-numbers', 'pdf-to-text'];
      }

      if (doc.numPages > 0) {
        const p1 = await doc.getPage(1);
        const text = await p1.getTextContent();
        const chars = text.items.reduce(
          (sum, item) => sum + ('str' in item ? item.str.trim().length : 0),
          0
        );
        if (chars < 15) {
          specs.push('Scanned / Image PDF');
          suggestedToolIds = ['local-ocr', 'pdf-redact', 'pdf-metadata', 'pdf-unlock', 'pdf-to-images'];
        } else {
          specs.push('Searchable text');
        }
      }
      if (warnings.length === 0) cleanBadge = 'No author metadata';
    } catch (err: unknown) {
      const e = err as { name?: string; code?: number };
      if (e?.name === 'PasswordException' || e?.code === 1 || e?.code === 2) {
        warnings.push('Password protected PDF');
        suggestedToolIds = ['pdf-unlock', 'merge-pdf', 'pdf-to-images'];
      } else {
        specs.push('PDF');
      }
    }
  } else if (type === 'image/svg+xml' || ext === 'svg') {
    kindLabel = 'SVG Vector';
    suggestedToolIds = ['svg-optimizer', 'favicon-pack-generator', 'logo-animator', 'screenshot-beautifier'];
  } else if (type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) {
    kindLabel = ext ? `${ext.toUpperCase()} Image` : 'Image';
    const objUrl = URL.createObjectURL(file);
    previewUrl = objUrl;

    try {
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej();
        img.src = objUrl;
      });
      if (img.naturalWidth && img.naturalHeight) {
        specs.push(`${img.naturalWidth} × ${img.naturalHeight} px`);
      }
    } catch {
      // ignore decode issue
    }

    if (ext === 'jpg' || ext === 'jpeg' || type === 'image/jpeg') {
      try {
        const slice = await file.slice(0, 128 * 1024).arrayBuffer();
        const exif = scanJpegExif(slice);
        if (exif.hasGps) {
          warnings.push('EXIF GPS location detected');
        } else if (exif.hasExif) {
          warnings.push('EXIF camera metadata detected');
        } else {
          cleanBadge = 'No EXIF GPS';
        }
      } catch {
        // ignore
      }
    }

    suggestedToolIds = warnings.length > 0
      ? ['exif-metadata-remover', 'secret-sanitizer', 'local-ocr', 'image-compressor', 'background-remover']
      : ['secret-sanitizer', 'local-ocr', 'background-remover', 'image-compressor', 'exif-metadata-remover'];
  } else if (type.startsWith('video/') || ['mp4', 'webm', 'mov'].includes(ext)) {
    kindLabel = ext ? `${ext.toUpperCase()} Video` : 'Video';
    suggestedToolIds = ['video-editor', 'video-compressor', 'video-trimmer', 'video-to-gif', 'automatic-transcription'];
    const url = URL.createObjectURL(file);
    try {
      const video = document.createElement('video');
      video.preload = 'metadata';
      await new Promise<void>((res, rej) => {
        video.onloadedmetadata = () => res();
        video.onerror = () => rej();
        video.src = url;
      });
      if (video.duration) specs.push(formatDuration(video.duration));
      if (video.videoWidth && video.videoHeight) {
        specs.push(`${video.videoWidth} × ${video.videoHeight}`);
      }
    } catch {
      // ignore
    } finally {
      URL.revokeObjectURL(url);
    }
  } else if (type.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg'].includes(ext)) {
    kindLabel = ext ? `${ext.toUpperCase()} Audio` : 'Audio';
    suggestedToolIds = ['automatic-transcription', 'subtitle-editor', 'audio-trimmer', 'voice-enhancer'];
    const url = URL.createObjectURL(file);
    try {
      const audio = document.createElement('audio');
      audio.preload = 'metadata';
      await new Promise<void>((res, rej) => {
        audio.onloadedmetadata = () => res();
        audio.onerror = () => rej();
        audio.src = url;
      });
      if (audio.duration) specs.push(formatDuration(audio.duration));
    } catch {
      // ignore
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return {
    file,
    name: file.name || 'Pasted asset',
    sizeLabel,
    kindLabel,
    previewUrl,
    specs,
    warnings,
    cleanBadge,
    suggestedToolIds,
  };
}
