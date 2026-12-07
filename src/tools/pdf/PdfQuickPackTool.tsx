import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import {
  ArrowDown,
  ArrowUp,
  FileText,
  Layers,
  PenTool,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';

type PdfMode = 'merge' | 'split' | 'compress' | 'sign';

interface LoadedPdf {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  bytes: Uint8Array;
}

function parsePageRanges(input: string, maxPage: number): number[] {
  const result = new Set<number>();
  const parts = input.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-');
      const a = Math.max(1, parseInt(aStr, 10) || 1);
      const b = Math.min(maxPage, parseInt(bStr, 10) || maxPage);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
        result.add(i - 1);
      }
    } else {
      const n = parseInt(part, 10);
      if (n >= 1 && n <= maxPage) result.add(n - 1);
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

function getInitialMode(toolId: string): PdfMode {
  if (toolId === 'split-pdf') return 'split';
  if (toolId === 'compress-pdf') return 'compress';
  if (toolId === 'sign-pdf') return 'sign';
  return 'merge';
}

export const PdfQuickPackTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [mode, setMode] = useState<PdfMode>(() => getInitialMode(tool.id));
  const [pdfs, setPdfs] = useState<LoadedPdf[]>([]);
  const [pageRangeInput, setPageRangeInput] = useState('1-2');
  const [stripMetadata, setStripMetadata] = useState(true);
  const [signPage, setSignPage] = useState(1);
  const [signPosition, setSignPosition] = useState<'bottom-right' | 'bottom-left' | 'center'>('bottom-right');
  const [signScale, setSignScale] = useState(26);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop one or more PDFs — everything runs 100% locally in your browser.'
  );

  // Signature pad
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [typedSig, setTypedSig] = useState('');

  const addPdfFiles = async (files: FileList | File[]) => {
    const arr = Array.from(files).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (arr.length === 0) {
      setStatusMessage('Please select valid .pdf files.');
      return;
    }
    const loaded: LoadedPdf[] = [];
    for (const file of arr) {
      try {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        loaded.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          size: file.size,
          pageCount: doc.getPageCount(),
          bytes,
        });
      } catch (err) {
        setStatusMessage(
          `Could not read ${file.name}: ${err instanceof Error ? err.message : 'invalid PDF'}`
        );
      }
    }
    if (loaded.length > 0) {
      setPdfs((prev) => (mode === 'merge' ? [...prev, ...loaded] : [loaded[0]]));
      setPageRangeInput(`1-${Math.min(2, loaded[0].pageCount)}`);
      setSignPage(loaded[0].pageCount);
      setStatusMessage(
        `Loaded ${loaded.map((l) => `${l.name} (${l.pageCount}p)`).join(', ')}`
      );
    }
  };

  useEffect(() => {
    if (initialFile && (initialFile.type === 'application/pdf' || initialFile.name.toLowerCase().endsWith('.pdf'))) {
      void addPdfFiles([initialFile]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const movePdf = (index: number, dir: -1 | 1) => {
    setPdfs((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const clearSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
    setTypedSig('');
  };

  const renderTypedSignature = (text: string) => {
    setTypedSig(text);
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!text.trim()) {
      setHasSignature(false);
      return;
    }
    ctx.fillStyle = '#171717';
    ctx.font = 'italic 44px Georgia, serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 20, canvas.height / 2);
    setHasSignature(true);
  };

  const handleSigPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    isDrawingRef.current = true;
    ctx.strokeStyle = '#171717';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(
      ((e.clientX - rect.left) / rect.width) * canvas.width,
      ((e.clientY - rect.top) / rect.height) * canvas.height
    );
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineTo(
      ((e.clientX - rect.left) / rect.width) * canvas.width,
      ((e.clientY - rect.top) / rect.height) * canvas.height
    );
    ctx.stroke();
    setHasSignature(true);
  };

  const handleSigPointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleExport = async () => {
    if (pdfs.length === 0) {
      setStatusMessage('Upload a PDF first to export.');
      return;
    }
    setIsProcessing(true);
    try {
      if (mode === 'merge') {
        const merged = await PDFDocument.create();
        for (const item of pdfs) {
          const src = await PDFDocument.load(item.bytes, { ignoreEncryption: true });
          const copied = await merged.copyPages(src, src.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
        const outBytes = await merged.save({ useObjectStreams: true });
        const blob = new Blob([outBytes], { type: 'application/pdf' });
        downloadBlob(blob, 'makebun-merged.pdf');
        setStatusMessage(`Merged ${pdfs.length} PDFs (${merged.getPageCount()} pages, ${formatFileSize(blob.size)})`);
      } else if (mode === 'split') {
        const first = pdfs[0];
        const src = await PDFDocument.load(first.bytes, { ignoreEncryption: true });
        const indices = parsePageRanges(pageRangeInput, first.pageCount);
        if (indices.length === 0) {
          setStatusMessage(`Enter valid page numbers between 1 and ${first.pageCount}.`);
          return;
        }
        const out = await PDFDocument.create();
        const copied = await out.copyPages(src, indices);
        copied.forEach((p) => out.addPage(p));
        const outBytes = await out.save({ useObjectStreams: true });
        const blob = new Blob([outBytes], { type: 'application/pdf' });
        downloadBlob(blob, `${first.name.replace(/\.pdf$/i, '')}-pages.pdf`);
        setStatusMessage(`Extracted ${indices.length} pages (${formatFileSize(blob.size)})`);
      } else if (mode === 'compress') {
        const first = pdfs[0];
        const src = await PDFDocument.load(first.bytes, { ignoreEncryption: true });
        if (stripMetadata) {
          src.setTitle('');
          src.setAuthor('');
          src.setSubject('');
          src.setKeywords([]);
          src.setProducer('Makebun Local PDF');
          src.setCreator('Makebun');
        }
        const outBytes = await src.save({ useObjectStreams: true, addDefaultPage: false });
        const blob = new Blob([outBytes], { type: 'application/pdf' });
        downloadBlob(blob, `${first.name.replace(/\.pdf$/i, '')}-optimized.pdf`);
        const saved = first.size > 0 ? Math.round(((first.size - blob.size) / first.size) * 100) : 0;
        setStatusMessage(
          `Optimized PDF: ${formatFileSize(first.size)} → ${formatFileSize(blob.size)} (${saved >= 0 ? `-${saved}%` : 'cleaned'})`
        );
      } else if (mode === 'sign') {
        const first = pdfs[0];
        const sigCanvas = sigCanvasRef.current;
        if (!sigCanvas || !hasSignature) {
          setStatusMessage('Draw or type your signature first.');
          return;
        }
        const src = await PDFDocument.load(first.bytes, { ignoreEncryption: true });
        const pngUrl = sigCanvas.toDataURL('image/png');
        const pngBytes = await fetch(pngUrl).then((r) => r.arrayBuffer());
        const sigImg = await src.embedPng(pngBytes);
        const targetIdx = Math.max(0, Math.min(src.getPageCount() - 1, signPage - 1));
        const page = src.getPage(targetIdx);
        const { width, height } = page.getSize();
        const sigW = width * (signScale / 100);
        const sigH = sigW * (sigCanvas.height / sigCanvas.width);
        const margin = 36;
        const x =
          signPosition === 'bottom-left'
            ? margin
            : signPosition === 'center'
            ? (width - sigW) / 2
            : width - sigW - margin;
        const y = signPosition === 'center' ? (height - sigH) / 2 : margin;

        page.drawImage(sigImg, { x, y, width: sigW, height: sigH });
        const outBytes = await src.save({ useObjectStreams: true });
        const blob = new Blob([outBytes], { type: 'application/pdf' });
        downloadBlob(blob, `${first.name.replace(/\.pdf$/i, '')}-signed.pdf`);
        setStatusMessage(`Signed page ${targetIdx + 1} and downloaded (${formatFileSize(blob.size)})`);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSplitAllToZip = async () => {
    if (pdfs.length === 0) return;
    setIsProcessing(true);
    try {
      const first = pdfs[0];
      const src = await PDFDocument.load(first.bytes, { ignoreEncryption: true });
      const zip = new JSZip();
      for (let i = 0; i < first.pageCount; i++) {
        const single = await PDFDocument.create();
        const [page] = await single.copyPages(src, [i]);
        single.addPage(page);
        const bytes = await single.save({ useObjectStreams: true });
        zip.file(`${first.name.replace(/\.pdf$/i, '')}-page-${i + 1}.pdf`, bytes);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, `${first.name.replace(/\.pdf$/i, '')}-all-pages.zip`);
      setStatusMessage(`Exported ${first.pageCount} separate PDFs as .zip`);
    } finally {
      setIsProcessing(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="PDF Mode">
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'merge', label: 'Merge', icon: Layers },
              { id: 'split', label: 'Split', icon: Scissors },
              { id: 'compress', label: 'Optimize', icon: Sparkles },
              { id: 'sign', label: 'Sign PDF', icon: PenTool },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-none text-xs font-bold border-[1.5px] ${
                  mode === item.id
                    ? 'bg-[var(--bun-yellow)] border-[var(--bun-border)]'
                    : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30 text-[var(--bun-text-secondary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </ControlSection>

      {mode === 'split' && pdfs[0] && (
        <ControlSection title="Pages to Extract">
          <input
            type="text"
            value={pageRangeInput}
            onChange={(e) => setPageRangeInput(e.target.value)}
            placeholder="e.g. 1-3, 5"
            className="w-full px-3 py-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] text-xs font-semibold"
          />
          <p className="text-[11px] text-[var(--bun-text-secondary)] mt-1">
            Total pages: {pdfs[0].pageCount}. Or burst every page into a ZIP:
          </p>
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => void handleSplitAllToZip()}
            className="mt-2 w-full py-2 rounded-none bg-[var(--bun-surface-muted)] border-[1.5px] border-[var(--bun-border)] text-xs font-bold hover:bg-[var(--bun-mint)] transition-colors"
          >
            Extract All {pdfs[0].pageCount} Pages (.zip)
          </button>
        </ControlSection>
      )}

      {mode === 'compress' && (
        <ControlSection title="Optimization Options">
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={stripMetadata}
              onChange={(e) => setStripMetadata(e.target.checked)}
              className="rounded"
            />
            Strip author, title &amp; document metadata
          </label>
          <p className="text-[11px] text-[var(--bun-text-secondary)] mt-1.5">
            Re-packs PDF object streams cleanly with zero quality loss.
          </p>
        </ControlSection>
      )}

      {mode === 'sign' && (
        <>
          <ControlSection title="Signature Placement">
            {pdfs[0] && (
              <RangeControl
                label="Page"
                value={signPage}
                min={1}
                max={pdfs[0].pageCount}
                onChange={setSignPage}
              />
            )}
            <RangeControl
              label="Signature Width"
              value={signScale}
              min={12}
              max={45}
              unit="%"
              onChange={setSignScale}
            />
            <div className="grid grid-cols-3 gap-1.5 mt-2">
              {(['bottom-left', 'center', 'bottom-right'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setSignPosition(pos)}
                  className={`py-1.5 rounded-none text-[10px] font-bold capitalize border-[1.5px] ${
                    signPosition === pos
                      ? 'bg-[var(--bun-mint)] border-[var(--bun-border)]'
                      : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
                  }`}
                >
                  {pos.replace('-', ' ')}
                </button>
              ))}
            </div>
          </ControlSection>
        </>
      )}
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void addPdfFiles([f])}
      acceptFiles="application/pdf,.pdf"
      exportLabel={
        mode === 'merge'
          ? 'Merge & Download PDF'
          : mode === 'split'
          ? 'Extract Selected PDF'
          : mode === 'compress'
          ? 'Optimize & Download PDF'
          : 'Sign & Download PDF'
      }
      isExporting={isProcessing}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      <div className="w-full max-w-2xl bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] rounded-none p-6 bun-shadow-md space-y-5">
        <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-none border-2 border-dashed border-[var(--bun-border)]/40 bg-[var(--bun-surface-muted)] cursor-pointer hover:border-[var(--bun-border)] transition-colors text-center">
          <Upload className="w-7 h-7 text-[var(--bun-text)]" />
          <p className="font-display font-bold text-sm">
            {mode === 'merge' ? 'Drop multiple PDFs to merge' : 'Drop a PDF file here'}
          </p>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            100% local in your browser — files never leave your device
          </p>
          <input
            type="file"
            accept="application/pdf,.pdf"
            multiple={mode === 'merge'}
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void addPdfFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </label>

        {pdfs.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--bun-text-secondary)]">
              Loaded PDFs ({pdfs.length})
            </p>
            {pdfs.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/30"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 shrink-0 text-[var(--bun-text)]" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{item.name}</p>
                    <p className="text-[11px] text-[var(--bun-text-secondary)]">
                      {item.pageCount} pages · {formatFileSize(item.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {mode === 'merge' && (
                    <>
                      <button
                        type="button"
                        onClick={() => movePdf(idx, -1)}
                        className="p-1.5 rounded-none hover:bg-[var(--bun-surface)]"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePdf(idx, 1)}
                        className="p-1.5 rounded-none hover:bg-[var(--bun-surface)]"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setPdfs((prev) => prev.filter((p) => p.id !== item.id))}
                    className="p-1.5 rounded-none hover:bg-red-100 text-red-600"
                    title="Remove"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {mode === 'sign' && (
          <div className="space-y-2.5 pt-2 border-t border-[var(--bun-border)]/20">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--bun-text-secondary)]">
                Draw or Type Signature
              </p>
              <button
                type="button"
                onClick={clearSignature}
                className="text-xs font-bold text-[var(--bun-text-secondary)] hover:text-[var(--bun-text)]"
              >
                Clear
              </button>
            </div>
            <canvas
              ref={sigCanvasRef}
              width={520}
              height={140}
              onPointerDown={handleSigPointerDown}
              onPointerMove={handleSigPointerMove}
              onPointerUp={handleSigPointerUp}
              onPointerLeave={handleSigPointerUp}
              className="w-full h-32 rounded-none border-[1.5px] border-[var(--bun-border)] bg-white cursor-crosshair touch-none"
            />
            <input
              type="text"
              value={typedSig}
              onChange={(e) => renderTypedSignature(e.target.value)}
              placeholder="Or type your name for an instant cursive signature..."
              className="w-full px-3 py-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] text-xs font-semibold"
            />
          </div>
        )}
      </div>
    </EditorShell>
  );
};
