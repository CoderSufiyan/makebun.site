import React, { useEffect, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Check, Copy, FileText } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface ExtractedPage {
  pageNum: number;
  text: string;
}

export const PdfToTextTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pages, setPages] = useState<ExtractedPage[]>([]);
  const [activePage, setActivePage] = useState<'all' | number>('all');
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop any PDF to extract clean text across all pages instantaneously.'
  );

  const handleReset = () => {
    setPdfFile(null);
    setPages([]);
    setActivePage('all');
    setCopied(false);
    setStatusMessage('Drop any PDF to extract clean text across all pages instantaneously.');
  };

  const loadPdf = async (file: File) => {
    setPdfFile(file);
    setActivePage('all');
    setStatusMessage(`Extracting text from ${file.name}...`);
    try {
      const buf = await file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      const out: ExtractedPage[] = [];

      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        let lastY: number | null = null;
        let pageText = '';
        for (const item of content.items) {
          if (!('str' in item)) continue;
          const y = item.transform[5];
          if (lastY !== null && Math.abs(y - lastY) > 4) {
            pageText += '\n';
          } else if (pageText && !pageText.endsWith(' ') && !pageText.endsWith('\n')) {
            pageText += ' ';
          }
          pageText += item.str;
          lastY = y;
        }
        out.push({ pageNum: i, text: pageText.trim() });
      }

      setPages(out);
      const totalChars = out.reduce((sum, p) => sum + p.text.length, 0);
      setStatusMessage(
        totalChars > 0
          ? `Extracted ${totalChars.toLocaleString()} characters from ${out.length} page(s).`
          : 'No selectable text found (this may be a scanned PDF — try Local OCR instead).'
      );
    } catch {
      setStatusMessage('Failed to extract text from PDF.');
    }
  };

  useEffect(() => {
    if (initialFile) void loadPdf(initialFile);
  }, [initialFile]);

  const fullText = pages
    .map((p) => (pages.length > 1 ? `--- Page ${p.pageNum} ---\n${p.text}` : p.text))
    .join('\n\n');

  const visibleText =
    activePage === 'all' ? fullText : pages[activePage]?.text ?? '';

  const wordCount = visibleText.trim() ? visibleText.trim().split(/\s+/).length : 0;

  const handleCopy = async () => {
    if (!visibleText.trim()) return;
    await navigator.clipboard.writeText(visibleText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = (ext: 'txt' | 'md') => {
    if (!pdfFile || !fullText.trim()) return;
    const base = pdfFile.name.replace(/\.pdf$/i, '');
    const content =
      ext === 'md'
        ? pages.map((p) => `## Page ${p.pageNum}\n\n${p.text}`).join('\n\n')
        : fullText;
    downloadBlob(
      new Blob([content], { type: 'text/plain;charset=utf-8' }),
      `${base}.${ext}`
    );
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles=".pdf,application/pdf"
      uploadLabel="Upload PDF"
      onUploadFile={(f) => void loadPdf(f)}
      exportLabel="Download .TXT"
      onExport={pages.length > 0 && fullText.trim() ? () => handleDownload('txt') : undefined}
      onReset={pdfFile ? handleReset : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="View Scope">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActivePage('all')}
                className={`px-2.5 py-1 text-xs font-bold border-[1.5px] cursor-pointer ${
                  activePage === 'all'
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                All Pages
              </button>
              {pages.map((p, idx) => (
                <button
                  key={p.pageNum}
                  type="button"
                  onClick={() => setActivePage(idx)}
                  className={`px-2.5 py-1 text-xs font-bold border-[1.5px] cursor-pointer ${
                    activePage === idx
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                  }`}
                >
                  P{p.pageNum}
                </button>
              ))}
            </div>
          </ControlSection>

          {pages.length > 0 && (
            <ControlSection title="Export & Copy">
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  disabled={!visibleText.trim()}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 bg-[#059669] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy Text'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload('md')}
                  disabled={!fullText.trim()}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Download Markdown (.MD)
                </button>
              </div>
              <div className="mt-2 font-mono text-[10px] text-[var(--bun-text-secondary)]">
                {wordCount.toLocaleString()} WORDS · {visibleText.length.toLocaleString()} CHARS
              </div>
            </ControlSection>
          )}
        </div>
      }
    >
      {!pdfFile ? (
        <ToolDropzoneCard
          accept=".pdf,application/pdf"
          title="Drop a PDF to extract all text"
          subtitle="Extracts clean text across every page instantaneously in your browser — copy or download .TXT / .MD."
          onFileSelect={(f) => void loadPdf(f)}
        />
      ) : (
        <div className="w-full max-w-4xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] flex flex-col">
          <div className="px-4 py-2.5 border-b border-[var(--bun-border)]/20 bg-[var(--bun-surface-muted)] flex items-center justify-between font-mono text-[11px] font-bold">
            <span>{pdfFile.name}</span>
            <span>{wordCount.toLocaleString()} WORDS</span>
          </div>
          <textarea
            readOnly
            value={visibleText}
            placeholder="No selectable text found in this PDF."
            className="w-full min-h-[460px] p-4 bg-transparent font-mono text-xs leading-relaxed outline-none resize-y"
          />
        </div>
      )}
    </EditorShell>
  );
};
