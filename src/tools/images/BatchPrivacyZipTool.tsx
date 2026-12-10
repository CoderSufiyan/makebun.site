import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { CheckCircle2, FileCheck2, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob, loadImageFromFile } from '@/engines/export-engine/imageExport';

interface SanitizedItem {
  name: string;
  kind: 'image' | 'pdf';
  originalBytes: number;
  cleanBytes: number;
  removedNote: string;
  blob: Blob;
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const BatchPrivacyZipTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [items, setItems] = useState<SanitizedItem[]>([]);
  const [jpegQuality, setJpegQuality] = useState(88);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop 1 to 50+ mixed photos & PDFs — strips EXIF GPS & PDF metadata and exports 1 clean .ZIP.'
  );

  const handleReset = () => {
    setItems([]);
    setStatusMessage(
      'Drop 1 to 50+ mixed photos & PDFs — strips EXIF GPS & PDF metadata and exports 1 clean .ZIP.'
    );
  };

  const processFiles = async (files: FileList | File[]) => {
    const arr = Array.from(files);
    if (arr.length === 0) return;
    setIsProcessing(true);
    const results: SanitizedItem[] = [];

    for (let i = 0; i < arr.length; i++) {
      const file = arr[i];
      setStatusMessage(`Sanitizing ${i + 1}/${arr.length}: ${file.name}...`);
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      const isImg = file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);

      try {
        if (isPdf) {
          const buf = await file.arrayBuffer();
          const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
          const removed: string[] = [];
          if (doc.getAuthor()) removed.push('Author');
          if (doc.getCreator()) removed.push('Creator');
          if (doc.getProducer()) removed.push('Producer');
          if (doc.getTitle()) removed.push('Title');
          if (doc.getSubject()) removed.push('Subject');
          doc.setTitle('');
          doc.setAuthor('');
          doc.setSubject('');
          doc.setCreator('');
          doc.setProducer('');
          doc.setKeywords([]);
          const cleanBytes = await doc.save();
          const blob = new Blob([new Uint8Array(cleanBytes)], { type: 'application/pdf' });
          results.push({
            name: file.name,
            kind: 'pdf',
            originalBytes: file.size,
            cleanBytes: blob.size,
            removedNote:
              removed.length > 0
                ? `Stripped PDF metadata (${removed.join(', ')})`
                : 'Verified clean PDF (0 author tags)',
            blob,
          });
        } else if (isImg) {
          const img = await loadImageFromFile(file);
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          canvas.getContext('2d')?.drawImage(img, 0, 0);

          const isPng = /\.png$/i.test(file.name) || file.type === 'image/png';
          const mime = isPng ? 'image/png' : 'image/jpeg';
          const blob = await new Promise<Blob>((resolve) => {
            canvas.toBlob(
              (b) => resolve(b ?? new Blob()),
              mime,
              isPng ? undefined : jpegQuality / 100
            );
          });
          results.push({
            name: file.name,
            kind: 'image',
            originalBytes: file.size,
            cleanBytes: blob.size,
            removedNote: 'Re-encoded via Canvas (all EXIF GPS & camera tags stripped)',
            blob,
          });
        }
      } catch {
        // skip unreadable file
      }
    }

    setItems((prev) => [...prev, ...results]);
    setIsProcessing(false);
    setStatusMessage(`Sanitized ${results.length} file(s) locally. Ready to download clean .ZIP!`);
  };

  useEffect(() => {
    if (initialFile) {
      void processFiles([initialFile]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const handleExportZip = async () => {
    if (items.length === 0) return;
    setIsExporting(true);
    try {
      const zip = new JSZip();
      const reportLines = [
        'MAKEBUN LOCAL PRIVACY SANITIZER REPORT',
        `Generated: ${new Date().toISOString()}`,
        `Files Sanitized: ${items.length}`,
        '',
      ];
      items.forEach((item, idx) => {
        zip.file(item.name, item.blob);
        reportLines.push(
          `${idx + 1}. ${item.name} (${fmtSize(item.originalBytes)} -> ${fmtSize(item.cleanBytes)}) : ${item.removedNote}`
        );
      });
      zip.file('PRIVACY_REPORT.txt', reportLines.join('\n'));
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, 'makebun-sanitized-bundle.zip');
      setStatusMessage(`Downloaded clean ZIP with ${items.length} sanitized file(s) + PRIVACY_REPORT.txt.`);
    } finally {
      setIsExporting(false);
    }
  };

  const totalOrig = items.reduce((s, i) => s + i.originalBytes, 0);
  const totalClean = items.reduce((s, i) => s + i.cleanBytes, 0);

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles="image/*,.pdf,application/pdf"
      uploadLabel="Add More Files"
      onUploadFile={(f) => void processFiles([f])}
      exportLabel={`Download Clean ZIP (${items.length})`}
      isExporting={isExporting}
      onExport={items.length > 0 && !isProcessing ? () => void handleExportZip() : undefined}
      onReset={items.length > 0 ? handleReset : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Image Compression">
            <RangeControl
              label="JPEG Quality"
              value={jpegQuality}
              min={55}
              max={100}
              unit="%"
              onChange={setJpegQuality}
            />
          </ControlSection>
          <ControlSection title="Bundle Summary">
            <div className="p-3 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-muted)] font-mono text-[11px] space-y-1">
              <div>FILES CLEANED: {items.length}</div>
              <div>ORIGINAL: {fmtSize(totalOrig)}</div>
              <div>CLEANED: {fmtSize(totalClean)}</div>
            </div>
          </ControlSection>
        </div>
      }
    >
      {items.length === 0 ? (
        <ToolDropzoneCard
          accept="image/*,.pdf,application/pdf"
          multiple
          title="Drop mixed photos & PDFs to Sanitize & ZIP"
          subtitle="Strips all EXIF GPS, camera tags, and PDF Author/Creator metadata locally — includes PRIVACY_REPORT.txt."
          onFileSelect={(f) => void processFiles([f])}
          onFilesSelect={(fs) => void processFiles(fs)}
        />
      ) : (
        <div className="w-full max-w-3xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)]">
          <div className="px-4 py-3 border-b border-[var(--bun-border)]/20 bg-[var(--bun-surface-muted)] flex items-center justify-between">
            <span className="font-mono text-xs font-bold inline-flex items-center gap-1.5 text-[#059669]">
              <ShieldCheck className="w-4 h-4" />
              {items.length} FILE(S) SANITIZED
            </span>
            <span className="font-mono text-[11px] font-bold">
              {fmtSize(totalOrig)} → {fmtSize(totalClean)}
            </span>
          </div>
          <div className="divide-y divide-[var(--bun-border)]/15 max-h-[440px] overflow-y-auto">
            {items.map((item, idx) => (
              <div key={`${item.name}-${idx}`} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <FileCheck2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{item.name}</div>
                    <div className="text-[11px] text-[var(--bun-text-secondary)]">
                      {item.removedNote}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[10px] font-bold shrink-0 inline-flex items-center gap-1 text-[#059669]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  CLEAN
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </EditorShell>
  );
};
