import React, { useEffect, useState } from 'react';
import { Camera, MapPin, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';

interface ExifEntry {
  tag: string;
  value: string;
}

function parseJpegExifTags(buf: ArrayBuffer): { entries: ExifEntry[]; hasGps: boolean } {
  const view = new DataView(buf);
  const entries: ExifEntry[] = [];
  let hasGps = false;

  if (view.byteLength < 12 || view.getUint16(0) !== 0xffd8) {
    return { entries, hasGps };
  }

  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset);
    offset += 2;
    if (marker === 0xffda || marker === 0xffd9) break;
    const len = view.getUint16(offset);
    if (marker === 0xffe1 && offset + 8 < view.byteLength) {
      // Check Exif\0\0
      const hdr =
        String.fromCharCode(
          view.getUint8(offset + 2),
          view.getUint8(offset + 3),
          view.getUint8(offset + 4),
          view.getUint8(offset + 5)
        );
      if (hdr === 'Exif') {
        const tiffStart = offset + 8;
        const little = view.getUint16(tiffStart) === 0x4949;
        const get16 = (o: number) => view.getUint16(o, little);
        const get32 = (o: number) => view.getUint32(o, little);

        const firstIfd = tiffStart + get32(tiffStart + 4);
        const TAG_NAMES: Record<number, string> = {
          0x010f: 'Camera Make',
          0x0110: 'Camera Model',
          0x0112: 'Orientation',
          0x0131: 'Software',
          0x0132: 'DateTime',
          0x013b: 'Artist / Author',
          0x8298: 'Copyright',
          0x8769: 'Exif IFD Pointer',
          0x8825: 'GPS IFD Pointer',
        };

        const readAscii = (valOffset: number, count: number) => {
          let s = '';
          for (let i = 0; i < Math.min(count - 1, 64); i++) {
            if (valOffset + i < view.byteLength) {
              const ch = view.getUint8(valOffset + i);
              if (ch === 0) break;
              s += String.fromCharCode(ch);
            }
          }
          return s.trim();
        };

        if (firstIfd + 2 < view.byteLength) {
          const count = get16(firstIfd);
          for (let i = 0; i < Math.min(count, 64); i++) {
            const entryOff = firstIfd + 2 + i * 12;
            if (entryOff + 12 > view.byteLength) break;
            const tag = get16(entryOff);
            const type = get16(entryOff + 2);
            const num = get32(entryOff + 4);
            if (tag === 0x8825) {
              hasGps = true;
              entries.push({ tag: 'GPS Location Block', value: 'Present (Coordinates embedded)' });
              continue;
            }
            const name = TAG_NAMES[tag];
            if (!name) continue;
            if (type === 2) {
              const ptr = num <= 4 ? entryOff + 8 : tiffStart + get32(entryOff + 8);
              const val = readAscii(ptr, num);
              if (val) entries.push({ tag: name, value: val });
            } else {
              entries.push({ tag: name, value: String(get16(entryOff + 8)) });
            }
          }
        }
      }
    }
    offset += len;
  }

  return { entries, hasGps };
}

export const ExifInspectorTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [entries, setEntries] = useState<ExifEntry[]>([]);
  const [hasGps, setHasGps] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a photo to inspect hidden EXIF camera, software & GPS tags — and strip them in 1 click.'
  );

  const inspectFile = async (f: File) => {
    if (imgSrc) URL.revokeObjectURL(imgSrc);
    setFile(f);
    const url = URL.createObjectURL(f);
    setImgSrc(url);

    const img = new Image();
    img.onload = () => setDims({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = url;

    const slice = await f.slice(0, 256 * 1024).arrayBuffer();
    const parsed = parseJpegExifTags(slice);
    setEntries(parsed.entries);
    setHasGps(parsed.hasGps);

    if (parsed.hasGps) {
      setStatusMessage(`WARNING: GPS location block & ${parsed.entries.length} EXIF tags found in ${f.name}.`);
    } else if (parsed.entries.length > 0) {
      setStatusMessage(`Found ${parsed.entries.length} EXIF metadata tag(s) in ${f.name}.`);
    } else {
      setStatusMessage(`${f.name} has no EXIF metadata tags (clean).`);
    }
  };

  useEffect(() => {
    if (initialFile) void inspectFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const handleStripAndDownload = async () => {
    if (!imgSrc || !file) return;
    const img = new Image();
    await new Promise<void>((res) => {
      img.onload = () => res();
      img.src = imgSrc;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d')?.drawImage(img, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, file.name.replace(/\.[^.]+$/, '') + '-clean.png');
        setStatusMessage('Exported clean PNG with all EXIF & GPS metadata stripped!');
      }
    }, 'image/png');
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void inspectFile(f)}
      acceptFiles="image/*"
      uploadLabel="Upload Photo"
      exportLabel="Strip & Download Clean PNG"
      onExport={file ? () => void handleStripAndDownload() : undefined}
      onReset={
        file
          ? () => {
              if (imgSrc) URL.revokeObjectURL(imgSrc);
              setFile(null);
              setImgSrc(null);
              setEntries([]);
              setHasGps(false);
              setStatusMessage('Drop a photo to inspect hidden EXIF & GPS metadata.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Privacy Verdict">
            {!file ? (
              <p className="text-xs text-[var(--bun-text-secondary)]">
                Upload a JPEG, PNG, or WebP photo to inspect embedded metadata.
              </p>
            ) : hasGps ? (
              <div className="p-3 border-[1.5px] border-rose-500 bg-rose-500/10 font-mono text-xs font-bold text-rose-600 flex items-center gap-2">
                <MapPin className="w-4 h-4 shrink-0" />
                <span>GPS DATA DETECTED</span>
              </div>
            ) : entries.length > 0 ? (
              <div className="p-3 border-[1.5px] border-amber-500 bg-amber-500/10 font-mono text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{entries.length} EXIF TAG(S) FOUND</span>
              </div>
            ) : (
              <div className="p-3 border-[1.5px] border-[#059669] bg-[#059669]/10 font-mono text-xs font-bold text-[#059669] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>NO EXIF TAGS DETECTED</span>
              </div>
            )}
          </ControlSection>
        </div>
      }
    >
      {!file ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop a Photo to Inspect EXIF & GPS Leaks"
            subtitle="See hidden camera model, software, timestamps & GPS flags locally before stripping."
            accept="image/*"
            onFileSelect={(f) => void inspectFile(f)}
          />
        </div>
      ) : (
        <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-4">
          <div className="flex flex-col sm:flex-row gap-4 p-4 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)]">
            {imgSrc && <img src={imgSrc} alt={file.name} className="w-32 h-32 object-cover border border-[var(--bun-border)]" />}
            <div className="space-y-1 font-mono text-xs">
              <div className="font-bold flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#059669]" /> {file.name}
              </div>
              <div className="text-[var(--bun-text-secondary)]">
                {formatFileSize(file.size)} · {dims.w}×{dims.h} px · {file.type || 'image'}
              </div>
            </div>
          </div>

          <div className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)]">
            <div className="px-4 py-2.5 border-b border-[var(--bun-border)] font-mono text-xs font-bold uppercase">
              Extracted Metadata ({entries.length})
            </div>
            {entries.length === 0 ? (
              <div className="p-4 text-xs text-[var(--bun-text-secondary)]">
                No EXIF headers found in this image.
              </div>
            ) : (
              <div className="divide-y divide-[var(--bun-border)]/20">
                {entries.map((e, i) => (
                  <div key={i} className="flex items-center justify-between px-4 py-2.5 font-mono text-xs">
                    <span className="font-bold text-[var(--bun-text-secondary)]">{e.tag}</span>
                    <span className="text-right break-all">{e.value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </EditorShell>
  );
};
