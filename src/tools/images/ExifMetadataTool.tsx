import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import {
  canvasToBlob,
  downloadBlob,
  formatFileSize,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';

interface ExifEntry {
  tag: string;
  value: string;
}

function extractExifSummary(buffer: ArrayBuffer): ExifEntry[] {
  const view = new DataView(buffer);
  const found: ExifEntry[] = [];
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
    return found;
  }
  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xffe1) {
      const len = view.getUint16(offset, false);
      const bytes = new Uint8Array(buffer, offset + 2, Math.min(len - 2, buffer.byteLength - offset - 2));
      const ascii = new TextDecoder('latin1').decode(bytes);
      if (ascii.startsWith('Exif')) {
        found.push({ tag: 'EXIF APP1 Block', value: `${len} bytes present` });
      }
      if (ascii.includes('GPS')) {
        found.push({ tag: 'GPS Tag Marker', value: 'Potential location metadata detected' });
      }
      const strings = ascii.match(/[A-Za-z0-9][A-Za-z0-9 .:/_-]{4,40}/g) ?? [];
      for (const s of strings.slice(0, 6)) {
        if (!s.startsWith('Exif')) {
          found.push({ tag: 'Embedded ASCII', value: s.trim() });
        }
      }
      break;
    }
    if ((marker & 0xff00) !== 0xff00) break;
    if (offset + 2 > view.byteLength) break;
    const segLen = view.getUint16(offset, false);
    offset += segLen;
  }
  return found;
}

export const ExifMetadataTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [entries, setEntries] = useState<ExifEntry[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a photo to inspect embedded EXIF metadata and strip all private tags.'
  );

  const loadFile = async (f: File) => {
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    const buf = await f.arrayBuffer();
    const exif = extractExifSummary(buf);
    setEntries(exif);
    try {
      const img = await loadImageFromFile(f);
      setDims({ w: img.naturalWidth || img.width, h: img.naturalHeight || img.height });
    } catch {
      setDims(null);
    }
    setStatusMessage(
      exif.length > 0
        ? `Detected ${exif.length} metadata entry/entries in ${f.name}.`
        : `No EXIF APP1 block found in ${f.name} — re-exporting still guarantees clean pixels.`
    );
  };

  useEffect(() => {
    if (initialFile) void loadFile(initialFile);
  }, [initialFile]);

  const handleStripAndDownload = async () => {
    if (!file) return;
    setIsExporting(true);
    try {
      const img = await loadImageFromFile(file);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const outFmt = file.type === 'image/png' ? 'png' : 'jpeg';
      const blob = await canvasToBlob(canvas, outFmt, 0.94);
      const base = file.name.replace(/\.[^.]+$/, '');
      const ext = outFmt === 'png' ? 'png' : 'jpg';
      downloadBlob(blob, `${base}-clean.${ext}`);
      setStatusMessage(`Stripped all EXIF/GPS/XMP metadata (${formatFileSize(blob.size)}).`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles="image/*"
      onUploadFile={(f) => void loadFile(f)}
      exportLabel="Strip EXIF & Download Clean Image"
      isExporting={isExporting}
      onExport={file ? handleStripAndDownload : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="File Metadata Summary">
            {!file ? (
              <p className="text-xs text-[#666666]">Upload an image to inspect its metadata.</p>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#666666]">Filename</span>
                  <span className="truncate font-bold text-[#111111] max-w-[140px]">{file.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#666666]">Size</span>
                  <span className="font-mono font-bold text-[#111111]">{formatFileSize(file.size)}</span>
                </div>
                {dims && (
                  <div className="flex justify-between">
                    <span className="text-[#666666]">Dimensions</span>
                    <span className="font-mono font-bold text-[#111111]">
                      {dims.w}×{dims.h}
                    </span>
                  </div>
                )}
              </div>
            )}
          </ControlSection>
        </div>
      }
    >
      {!file ? (
        <ToolDropzoneCard
          accept="image/*"
          title="Drop a photo to inspect & strip EXIF"
          subtitle="Removes camera serial numbers, GPS coordinates, and timestamps 100% locally."
          onFileSelect={(f) => void loadFile(f)}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border-2 border-[#111111] bg-white p-3 shadow-[4px_4px_0px_0px_#111111]">
            {previewUrl && (
              <img
                src={previewUrl}
                alt={file.name}
                className="max-h-96 w-full rounded-xl object-contain bg-[#FAFAFA]"
              />
            )}
          </div>
          <div className="rounded-2xl border-2 border-[#111111] bg-white p-5 shadow-[4px_4px_0px_0px_#111111] space-y-3">
            <div className="flex items-center gap-2 font-display text-base font-extrabold text-[#111111]">
              <ShieldCheck className="h-5 w-5" />
              <span>Detected Metadata Tags</span>
            </div>
            {entries.length === 0 ? (
              <div className="rounded-xl border border-[#E4E4E2] bg-[#FAFAFA] p-4 text-xs text-[#52525B]">
                No EXIF APP1 headers detected in this file. Clicking &ldquo;Strip EXIF &amp; Download&rdquo; will still re-encode pure pixel data to guarantee zero hidden chunks.
              </div>
            ) : (
              <div className="space-y-2">
                {entries.map((e, idx) => (
                  <div
                    key={`${e.tag}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E4E4E2] bg-[#FAFAFA] px-3 py-2 text-xs"
                  >
                    <span className="font-mono font-bold text-[#111111]">{e.tag}</span>
                    <span className="truncate font-mono text-[11px] text-[#52525B]">{e.value}</span>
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
