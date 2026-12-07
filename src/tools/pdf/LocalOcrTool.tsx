import React, { useEffect, useState } from 'react';
import { createWorker } from 'tesseract.js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Check, Copy, FileText, ScanText } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface OcrWord {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface OcrPage {
  pageNum: number;
  dataUrl: string;
  width: number;
  height: number;
  text: string;
  words: OcrWord[];
}

const LANGUAGES = [
  { code: 'eng', label: 'English' },
  { code: 'spa', label: 'Spanish' },
  { code: 'fra', label: 'French' },
  { code: 'deu', label: 'German' },
  { code: 'ita', label: 'Italian' },
  { code: 'por', label: 'Portuguese' },
  { code: 'hin', label: 'Hindi' },
  { code: 'ara', label: 'Arabic' },
  { code: 'jpn', label: 'Japanese' },
  { code: 'chi_sim', label: 'Chinese (Simplified)' },
];

export const LocalOcrTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [lang, setLang] = useState<string>('eng');
  const [pages, setPages] = useState<OcrPage[]>([]);
  const [activePage, setActivePage] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a scanned PDF or image — OCR runs 100% locally in your browser.'
  );

  const handleReset = () => {
    setSourceFile(null);
    setPages([]);
    setActivePage(0);
    setProgress(0);
    setIsRunning(false);
    setCopied(false);
    setStatusMessage('Drop a scanned PDF or image — OCR runs 100% locally in your browser.');
  };

  const renderFileToImages = async (
    file: File
  ): Promise<Array<{ dataUrl: string; width: number; height: number }>> => {
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (isPdf) {
      const buf = await file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      const out: Array<{ dataUrl: string; width: number; height: number }> = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const pg = await doc.getPage(i);
        const vp = pg.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await pg.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        }
        out.push({ dataUrl: canvas.toDataURL('image/png'), width: vp.width, height: vp.height });
      }
      return out;
    }

    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error('Could not decode image'));
        img.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 1200;
      canvas.height = img.naturalHeight || 900;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0);
      return [{ dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height }];
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const runOcr = async (file: File, selectedLang: string) => {
    setSourceFile(file);
    setIsRunning(true);
    setProgress(0);
    setPages([]);
    setActivePage(0);
    setStatusMessage(`Preparing ${file.name} for local OCR...`);

    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
    try {
      const rendered = await renderFileToImages(file);
      let currentPageIdx = 0;
      worker = await createWorker(selectedLang, 1, {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            const overall = Math.round(((currentPageIdx + m.progress) / rendered.length) * 100);
            setProgress(overall);
            setStatusMessage(
              `Recognizing text locally — Page ${currentPageIdx + 1}/${rendered.length} (${Math.round(
                m.progress * 100
              )}%)`
            );
          } else if (m.status) {
            setStatusMessage(`OCR engine: ${m.status}...`);
          }
        },
      });

      const results: OcrPage[] = [];
      for (let i = 0; i < rendered.length; i++) {
        currentPageIdx = i;
        const item = rendered[i];
        const res = await worker.recognize(item.dataUrl, {}, { text: true, blocks: true });
        const words: OcrWord[] = [];
        const blocks = res.data.blocks ?? [];
        for (const block of blocks) {
          for (const para of block.paragraphs ?? []) {
            for (const line of para.lines ?? []) {
              for (const w of line.words ?? []) {
                if (w.text?.trim()) {
                  words.push({
                    text: w.text,
                    x0: w.bbox.x0,
                    y0: w.bbox.y0,
                    x1: w.bbox.x1,
                    y1: w.bbox.y1,
                  });
                }
              }
            }
          }
        }
        results.push({
          pageNum: i + 1,
          dataUrl: item.dataUrl,
          width: item.width,
          height: item.height,
          text: (res.data.text || '').trim(),
          words,
        });
      }

      setPages(results);
      setProgress(100);
      const totalChars = results.reduce((sum, p) => sum + p.text.length, 0);
      setStatusMessage(
        `OCR complete: extracted ${totalChars.toLocaleString()} characters across ${results.length} page(s).`
      );
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? `OCR failed: ${err.message}` : 'Failed to run local OCR.'
      );
    } finally {
      if (worker) {
        await worker.terminate().catch(() => {});
      }
      setIsRunning(false);
    }
  };

  useEffect(() => {
    if (initialFile) {
      void runOcr(initialFile, lang);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const combinedText = pages
    .map((p) => (pages.length > 1 ? `--- Page ${p.pageNum} ---\n${p.text}` : p.text))
    .join('\n\n');

  const handleCopyText = async () => {
    if (!combinedText.trim()) return;
    await navigator.clipboard.writeText(combinedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadTxt = () => {
    if (!sourceFile || !combinedText.trim()) return;
    const base = sourceFile.name.replace(/\.[^.]+$/, '');
    downloadBlob(new Blob([combinedText], { type: 'text/plain;charset=utf-8' }), `${base}-ocr.txt`);
  };

  const handleExportSearchablePdf = async () => {
    if (!sourceFile || pages.length === 0) return;
    setIsExporting(true);
    try {
      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

      for (const pg of pages) {
        const pngBytes = await fetch(pg.dataUrl).then((r) => r.arrayBuffer());
        const embedded = await pdfDoc.embedPng(pngBytes);
        const page = pdfDoc.addPage([pg.width, pg.height]);
        page.drawImage(embedded, { x: 0, y: 0, width: pg.width, height: pg.height });

        // Overlay invisible selectable OCR text aligned to detected word boxes
        for (const w of pg.words) {
          const boxH = Math.max(6, w.y1 - w.y0);
          const fontSize = Math.max(6, Math.min(72, boxH * 0.85));
          // PDF origin is bottom-left; Tesseract y is top-left
          const pdfY = Math.max(0, pg.height - w.y1);
          const safeText = w.text.replace(/[^\x20-\x7E]/g, ' ');
          if (!safeText.trim()) continue;
          page.drawText(safeText, {
            x: w.x0,
            y: pdfY,
            size: fontSize,
            font,
            color: rgb(0, 0, 0),
            opacity: 0,
          });
        }
      }

      const bytes = await pdfDoc.save();
      const base = sourceFile.name.replace(/\.[^.]+$/, '');
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
        `${base}-searchable.pdf`
      );
      setStatusMessage('Exported searchable PDF with invisible selectable OCR text layer.');
    } catch {
      setStatusMessage('Failed to export searchable PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const currentPage = pages[activePage];

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles=".pdf,application/pdf,image/*"
      uploadLabel="Upload PDF / Image"
      onUploadFile={(file) => void runOcr(file, lang)}
      exportLabel="Download Searchable PDF"
      isExporting={isExporting}
      onExport={pages.length > 0 && !isRunning ? handleExportSearchablePdf : undefined}
      onReset={sourceFile ? handleReset : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="OCR Language">
            <select
              value={lang}
              disabled={isRunning}
              onChange={(e) => {
                const nextLang = e.target.value;
                setLang(nextLang);
                if (sourceFile) void runOcr(sourceFile, nextLang);
              }}
              className="w-full rounded-none border border-[var(--bun-border)] bg-white px-3 py-2 text-xs font-bold text-[#171717]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.code})
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] text-[#52525B]">
              Runs 100% locally in WebAssembly via Tesseract.js. First run caches the language model in your browser.
            </p>
          </ControlSection>

          {pages.length > 1 && (
            <ControlSection title="Pages">
              <div className="flex items-center justify-between text-xs font-bold text-[#111111]">
                <button
                  type="button"
                  disabled={activePage === 0}
                  onClick={() => setActivePage((p) => Math.max(0, p - 1))}
                  className="rounded-none border border-[var(--bun-border)] bg-white px-2.5 py-1 disabled:opacity-40"
                >
                  Prev
                </button>
                <span>
                  Page {activePage + 1} / {pages.length}
                </span>
                <button
                  type="button"
                  disabled={activePage >= pages.length - 1}
                  onClick={() => setActivePage((p) => Math.min(pages.length - 1, p + 1))}
                  className="rounded-none border border-[var(--bun-border)] bg-white px-2.5 py-1 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </ControlSection>
          )}

          {pages.length > 0 && (
            <ControlSection title="Quick Text Actions">
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  disabled={!combinedText.trim()}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[#FF4F00] px-3 py-2 text-xs font-extrabold text-[#171717] disabled:opacity-40"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied All Text!' : 'Copy Extracted Text'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  disabled={!combinedText.trim()}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-white px-3 py-2 text-xs font-extrabold text-[#171717] hover:bg-[#F4F4F5] disabled:opacity-40"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Download .TXT
                </button>
              </div>
            </ControlSection>
          )}
        </div>
      }
    >
      {!sourceFile ? (
        <ToolDropzoneCard
          accept=".pdf,application/pdf,image/*"
          title="Drop a scanned PDF or photo to extract text"
          subtitle="Runs 100% browser-local OCR. Copy text, export .TXT, or download a searchable PDF."
          onFileSelect={(file) => void runOcr(file, lang)}
        />
      ) : isRunning ? (
        <div className="mx-auto max-w-lg rounded-none border-2 border-[var(--bun-border)] bg-white p-6 text-center  space-y-4">
          <div className="mx-auto w-12 h-12 rounded-none bg-[#FF4F00] border-2 border-[var(--bun-border)] flex items-center justify-center">
            <ScanText className="w-6 h-6 text-[#171717] animate-pulse" />
          </div>
          <div className="space-y-1">
            <h3 className="font-display font-extrabold text-base text-[#171717]">
              Running Local OCR...
            </h3>
            <p className="text-xs font-medium text-[#52525B]">{statusMessage}</p>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full border border-[var(--bun-border)] bg-[#F4F4F5]">
            <div
              className="h-full bg-[#A7F3D0] transition-all duration-200"
              style={{ width: `${Math.max(6, progress)}%` }}
            />
          </div>
          <p className="text-[11px] font-bold text-[#71717A]">{progress}% complete</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          {currentPage && (
            <div className="rounded-none border-2 border-[var(--bun-border)] bg-white overflow-hidden ">
              <div className="px-3 py-2 border-b border-[#E4E4E7] bg-[#FAFAFA] flex items-center justify-between text-xs font-bold text-[#171717]">
                <span>Source Page {currentPage.pageNum}</span>
                <span className="text-[#71717A]">{currentPage.words.length} words detected</span>
              </div>
              <img
                src={currentPage.dataUrl}
                alt={`Page ${currentPage.pageNum}`}
                className="block w-full max-h-[65vh] object-contain bg-[#F4F4F5]"
              />
            </div>
          )}

          <div className="rounded-none border-2 border-[var(--bun-border)] bg-white overflow-hidden  flex flex-col">
            <div className="px-3 py-2 border-b border-[#E4E4E7] bg-[#FAFAFA] flex items-center justify-between text-xs font-bold text-[#171717]">
              <span>Extracted Text ({pages.length > 1 ? `Page ${activePage + 1}` : 'Full Document'})</span>
              <button
                type="button"
                onClick={() => void handleCopyText()}
                className="inline-flex items-center gap-1 rounded-none border border-[var(--bun-border)] bg-[#FF4F00] px-2 py-0.5 text-[11px] font-extrabold"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy All'}
              </button>
            </div>
            <textarea
              value={currentPage?.text ?? ''}
              onChange={(e) => {
                const next = e.target.value;
                setPages((prev) =>
                  prev.map((p, idx) => (idx === activePage ? { ...p, text: next } : p))
                );
              }}
              placeholder="No text detected on this page."
              className="w-full min-h-[420px] p-4 font-mono text-xs leading-relaxed text-[#171717] outline-none resize-y"
            />
          </div>
        </div>
      )}
    </EditorShell>
  );
};
