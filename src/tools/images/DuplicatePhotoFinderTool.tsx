import React, { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import { CheckCircle2, Image as ImageIcon, Sparkles, Trash2 } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';

interface PhotoEntry {
  id: string;
  file: File;
  url: string;
  width: number;
  height: number;
  dHash: bigint;
  keep: boolean;
}

async function computeDHash(url: string): Promise<{ dHash: bigint; width: number; height: number }> {
  const img = new Image();
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej();
    img.src = url;
  });

  const c = document.createElement('canvas');
  c.width = 9;
  c.height = 8;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, 9, 8);
  const px = ctx.getImageData(0, 0, 9, 8).data;

  const gray = (x: number, y: number) => {
    const idx = (y * 9 + x) * 4;
    return 0.299 * px[idx] + 0.587 * px[idx + 1] + 0.114 * px[idx + 2];
  };

  let hash = 0n;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      hash <<= 1n;
      if (gray(x, y) > gray(x + 1, y)) hash |= 1n;
    }
  }
  return { dHash: hash, width: img.naturalWidth, height: img.naturalHeight };
}

function hammingDistance(a: bigint, b: bigint): number {
  let x = a ^ b;
  let count = 0;
  while (x > 0n) {
    count += Number(x & 1n);
    x >>= 1n;
  }
  return count;
}

export const DuplicatePhotoFinderTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [photos, setPhotos] = useState<PhotoEntry[]>([]);
  const [maxDistance, setMaxDistance] = useState(5);
  const [isScanning, setIsScanning] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop 5–200 photos to detect exact & near-duplicate shots locally using perceptual dHash.'
  );

  const scanFiles = async (incoming: File[]) => {
    const imageFiles = incoming.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    setIsScanning(true);
    setStatusMessage(`Computing perceptual hashes for ${imageFiles.length} photo(s) locally...`);
    try {
      const entries: PhotoEntry[] = [];
      for (let i = 0; i < imageFiles.length; i++) {
        const f = imageFiles[i];
        const url = URL.createObjectURL(f);
        try {
          const { dHash, width, height } = await computeDHash(url);
          entries.push({
            id: `${f.name}-${i}-${Date.now()}`,
            file: f,
            url,
            width,
            height,
            dHash,
            keep: true,
          });
        } catch {
          URL.revokeObjectURL(url);
        }
      }

      setPhotos((prev) => [...prev, ...entries]);
      setStatusMessage(`Scanned ${entries.length} photo(s). Auto-marked best resolution in each duplicate group.`);
    } finally {
      setIsScanning(false);
    }
  };

  useEffect(() => {
    if (initialFile) void scanFiles([initialFile]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  // Group duplicates by Hamming distance
  const groups = useMemo(() => {
    const visited = new Set<string>();
    const result: PhotoEntry[][] = [];
    for (let i = 0; i < photos.length; i++) {
      if (visited.has(photos[i].id)) continue;
      const grp = [photos[i]];
      visited.add(photos[i].id);
      for (let j = i + 1; j < photos.length; j++) {
        if (visited.has(photos[j].id)) continue;
        if (hammingDistance(photos[i].dHash, photos[j].dHash) <= maxDistance) {
          grp.push(photos[j]);
          visited.add(photos[j].id);
        }
      }
      result.push(grp);
    }
    return result;
  }, [photos, maxDistance]);

  const autoSelectBest = () => {
    const bestIds = new Set<string>();
    for (const grp of groups) {
      const sorted = [...grp].sort(
        (a, b) => b.width * b.height - a.width * a.height || b.file.size - a.file.size
      );
      if (sorted[0]) bestIds.add(sorted[0].id);
    }
    setPhotos((prev) => prev.map((p) => ({ ...p, keep: bestIds.has(p.id) })));
  };

  useEffect(() => {
    if (photos.length > 1) autoSelectBest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photos.length, maxDistance]);

  const dupGroups = groups.filter((g) => g.length > 1);
  const keptCount = photos.filter((p) => p.keep).length;
  const savedBytes = photos.filter((p) => !p.keep).reduce((s, p) => s + p.file.size, 0);

  const handleExportCleanZip = async () => {
    const kept = photos.filter((p) => p.keep);
    if (kept.length === 0) return;
    setIsZipping(true);
    try {
      const zip = new JSZip();
      kept.forEach((p) => zip.file(p.file.name, p.file));
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, 'clean-unique-photos.zip');
      setStatusMessage(`Exported ${kept.length} unique photo(s) into clean-unique-photos.zip!`);
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void scanFiles([f])}
      acceptFiles="image/*"
      uploadLabel="Add Photos"
      exportLabel={`Download Clean ZIP (${keptCount})`}
      isExporting={isZipping || isScanning}
      onExport={keptCount > 0 ? () => void handleExportCleanZip() : undefined}
      onReset={
        photos.length > 0
          ? () => {
              photos.forEach((p) => URL.revokeObjectURL(p.url));
              setPhotos([]);
              setStatusMessage('Drop photos to detect exact & near-duplicates locally.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Similarity Threshold">
            <RangeControl
              label="Max Hash Distance"
              value={maxDistance}
              min={0}
              max={14}
              unit=" bits"
              onChange={setMaxDistance}
            />
            <p className="text-[11px] text-[var(--bun-text-secondary)]">
              0 = exact visual match · 5 = burst shots · 10+ = similar framing
            </p>
            {photos.length > 1 && (
              <button
                type="button"
                onClick={autoSelectBest}
                className="w-full py-2 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#059669]" /> Auto-Keep Highest Res
              </button>
            )}
          </ControlSection>

          {photos.length > 0 && (
            <ControlSection title="Cleanup Summary">
              <div className="p-3 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[var(--bun-text-secondary)]">Total Scanned</span>
                  <span className="font-bold">{photos.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--bun-text-secondary)]">Duplicate Groups</span>
                  <span className="font-bold text-amber-600">{dupGroups.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--bun-text-secondary)]">Space Reclaimed</span>
                  <span className="font-bold text-[#059669]">{formatFileSize(savedBytes)}</span>
                </div>
              </div>
            </ControlSection>
          )}
        </div>
      }
    >
      {photos.length === 0 ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop Photos to Find Duplicates"
            subtitle="Groups exact & near-duplicate burst shots using perceptual dHash 100% locally — zero uploads."
            accept="image/*"
            multiple
            onFileSelect={(f) => void scanFiles([f])}
            onFilesSelect={(fs) => void scanFiles(fs)}
          />
        </div>
      ) : (
        <div className="p-4 sm:p-6 max-w-5xl mx-auto w-full space-y-6">
          {dupGroups.length === 0 ? (
            <div className="p-6 border border-[var(--bun-border)] rounded-xl bg-[var(--bun-surface-solid)] text-center space-y-2">
              <ImageIcon className="w-6 h-6 mx-auto text-[#059669]" />
              <div className="text-sm font-bold">All {photos.length} photos look unique!</div>
              <p className="text-xs text-[var(--bun-text-secondary)]">
                Try increasing Max Hash Distance if you want looser similarity matching.
              </p>
            </div>
          ) : (
            dupGroups.map((grp, gIdx) => (
              <div
                key={gIdx}
                className="border border-[var(--bun-border)] rounded-xl bg-[var(--bun-surface-solid)] p-4 space-y-3"
              >
                <div className="text-xs font-bold text-[#059669]">
                  Duplicate Group #{gIdx + 1} ({grp.length} similar photos)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {grp.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setPhotos((prev) =>
                          prev.map((x) => (x.id === p.id ? { ...x, keep: !x.keep } : x))
                        )
                      }
                      className={`text-left border rounded-xl p-2 space-y-1.5 transition-all cursor-pointer ${
                        p.keep
                          ? 'border-[#059669] bg-[#059669]/5 ring-1 ring-[#059669]'
                          : 'border-rose-400/60 bg-rose-500/5 opacity-70'
                      }`}
                    >
                      <img src={p.url} alt={p.file.name} className="w-full h-28 object-cover rounded-lg" />
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className={p.keep ? 'text-[#059669] flex items-center gap-1' : 'text-rose-600 flex items-center gap-1'}>
                          {p.keep ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                          {p.keep ? 'Keep' : 'Skip'}
                        </span>
                        <span className="text-[var(--bun-text-secondary)] font-normal">
                          {p.width}×{p.height}
                        </span>
                      </div>
                      <div className="text-[10px] truncate text-[var(--bun-text-secondary)]">
                        {p.file.name} · {formatFileSize(p.file.size)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </EditorShell>
  );
};
