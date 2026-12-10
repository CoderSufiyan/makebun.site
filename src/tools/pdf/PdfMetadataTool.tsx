import React, { useEffect, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { AlertTriangle, CheckCircle2, Trash2 } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

interface PdfMetaFields {
  title: string;
  author: string;
  subject: string;
  creator: string;
  producer: string;
  keywords: string;
}

const EMPTY_META: PdfMetaFields = {
  title: '',
  author: '',
  subject: '',
  creator: '',
  producer: '',
  keywords: '',
};

export const PdfMetadataTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [meta, setMeta] = useState<PdfMetaFields>(EMPTY_META);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a PDF to inspect, edit, or strip hidden author/creator metadata locally.'
  );

  const handleReset = () => {
    setPdfFile(null);
    setPageCount(0);
    setMeta(EMPTY_META);
    setStatusMessage('Drop a PDF to inspect, edit, or strip hidden author/creator metadata locally.');
  };

  const loadPdf = async (file: File) => {
    setPdfFile(file);
    try {
      const buf = await file.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      setPageCount(doc.getPageCount());
      const loaded: PdfMetaFields = {
        title: doc.getTitle() ?? '',
        author: doc.getAuthor() ?? '',
        subject: doc.getSubject() ?? '',
        creator: doc.getCreator() ?? '',
        producer: doc.getProducer() ?? '',
        keywords: doc.getKeywords() ?? '',
      };
      setMeta(loaded);
      const populatedCount = Object.values(loaded).filter((v) => v.trim().length > 0).length;
      setStatusMessage(
        populatedCount > 0
          ? `Found ${populatedCount} metadata field(s) in ${file.name}.`
          : `${file.name} has clean metadata (no author/creator fields).`
      );
    } catch {
      setStatusMessage('Failed to read PDF metadata.');
    }
  };

  useEffect(() => {
    if (initialFile) void loadPdf(initialFile);
  }, [initialFile]);

  const handleStripAll = () => {
    setMeta(EMPTY_META);
    setStatusMessage('Cleared all metadata fields — click Download Clean PDF to save.');
  };

  const handleExport = async () => {
    if (!pdfFile) return;
    setIsExporting(true);
    try {
      const buf = await pdfFile.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      doc.setTitle(meta.title);
      doc.setAuthor(meta.author);
      doc.setSubject(meta.subject);
      doc.setCreator(meta.creator);
      doc.setProducer(meta.producer);
      doc.setKeywords(
        meta.keywords
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      );

      const bytes = await doc.save();
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
        pdfFile.name.replace(/\.pdf$/i, '') + '-clean-meta.pdf'
      );
      setStatusMessage('Exported PDF with updated/stripped metadata.');
    } catch {
      setStatusMessage('Failed to save PDF metadata.');
    } finally {
      setIsExporting(false);
    }
  };

  const populatedCount = Object.values(meta).filter((v) => v.trim().length > 0).length;

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles=".pdf,application/pdf"
      uploadLabel="Upload PDF"
      onUploadFile={(f) => void loadPdf(f)}
      exportLabel="Download Clean PDF"
      isExporting={isExporting}
      onExport={pdfFile ? handleExport : undefined}
      onReset={pdfFile ? handleReset : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Privacy Actions">
            <button
              type="button"
              disabled={!pdfFile || populatedCount === 0}
              onClick={handleStripAll}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 bg-[#059669] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Strip All Metadata ({populatedCount})
            </button>
            <p className="mt-2 text-[11px] text-[var(--bun-text-secondary)]">
              Removes author name, software creator (Word/Figma/Acrobat), and keywords while keeping all vector pages untouched.
            </p>
          </ControlSection>
        </div>
      }
    >
      {!pdfFile ? (
        <ToolDropzoneCard
          accept=".pdf,application/pdf"
          title="Drop a PDF to inspect or strip hidden metadata"
          subtitle="Check if your PDF leaks Author, Creator, or software info — strip everything in 1 click locally."
          onFileSelect={(f) => void loadPdf(f)}
        />
      ) : (
        <div className="w-full max-w-2xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--bun-border)]/20 pb-3">
            <div>
              <h2 className="font-display font-extrabold text-base">{pdfFile.name}</h2>
              <p className="font-mono text-[11px] text-[var(--bun-text-secondary)]">
                {pageCount} PAGE{pageCount === 1 ? '' : 'S'}
              </p>
            </div>
            {populatedCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-mono text-[10px] font-bold uppercase">
                <AlertTriangle className="w-3.5 h-3.5" />
                {populatedCount} METADATA FIELD{populatedCount === 1 ? '' : 'S'} PRESENT
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#059669] text-white font-mono text-[10px] font-bold uppercase">
                <CheckCircle2 className="w-3.5 h-3.5" />
                CLEAN METADATA
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                { key: 'title', label: 'Title' },
                { key: 'author', label: 'Author (Privacy Risk)' },
                { key: 'subject', label: 'Subject' },
                { key: 'creator', label: 'Creator App' },
                { key: 'producer', label: 'PDF Producer' },
                { key: 'keywords', label: 'Keywords (comma-separated)' },
              ] as const
            ).map((field) => (
              <label key={field.key} className="space-y-1 block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)]">
                  {field.label}
                </span>
                <input
                  type="text"
                  value={meta[field.key]}
                  onChange={(e) => setMeta((m) => ({ ...m, [field.key]: e.target.value }))}
                  placeholder="(empty)"
                  className="w-full border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] px-3 py-2 text-xs font-medium outline-none focus:border-[#059669]"
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </EditorShell>
  );
};
