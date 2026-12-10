import React, { useEffect, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { CheckCircle2, KeyRound, Lock, Unlock } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface UnlockedPage {
  pageNum: number;
  dataUrl: string;
  width: number;
  height: number;
}

export const PdfUnlockTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [needsPassword, setNeedsPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [pages, setPages] = useState<UnlockedPage[]>([]);
  const [renderScale, setRenderScale] = useState(2);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a password-protected or print/copy-restricted PDF to unlock it 100% locally.'
  );

  const handleReset = () => {
    setPdfFile(null);
    setPassword('');
    setNeedsPassword(false);
    setPasswordError(null);
    setPages([]);
    setStatusMessage(
      'Drop a password-protected or print/copy-restricted PDF to unlock it 100% locally.'
    );
  };

  const unlockAndRender = async (file: File, pwd?: string, scale = renderScale) => {
    setPdfFile(file);
    setIsProcessing(true);
    setPasswordError(null);
    setStatusMessage(`Inspecting ${file.name}...`);

    try {
      const buf = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(buf),
        password: pwd || undefined,
      });

      const doc = await loadingTask.promise;
      setNeedsPassword(false);

      const rendered: UnlockedPage[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        setStatusMessage(`Unlocking & rendering page ${i} / ${doc.numPages}...`);
        const pg = await doc.getPage(i);
        const vp = pg.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await pg.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        }
        rendered.push({
          pageNum: i,
          dataUrl: canvas.toDataURL('image/png'),
          width: vp.width,
          height: vp.height,
        });
      }

      setPages(rendered);
      setStatusMessage(
        `Unlocked ${rendered.length} page(s). All password & copy/print restrictions removed — ready to download.`
      );
    } catch (err: unknown) {
      const e = err as { name?: string; code?: number; message?: string };
      if (e?.name === 'PasswordException' || e?.code === 1 || e?.code === 2) {
        setNeedsPassword(true);
        setPages([]);
        if (e?.code === 2) {
          setPasswordError('Incorrect password. Please try again.');
          setStatusMessage('Incorrect PDF password.');
        } else {
          setPasswordError(null);
          setStatusMessage('This PDF requires an open password to decrypt locally.');
        }
      } else {
        setStatusMessage(e?.message || 'Failed to read PDF.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    if (initialFile) {
      void unlockAndRender(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const handleExport = async () => {
    if (!pdfFile || pages.length === 0) return;
    setIsExporting(true);
    try {
      const outDoc = await PDFDocument.create();
      for (const pg of pages) {
        const pngBytes = await fetch(pg.dataUrl).then((r) => r.arrayBuffer());
        const embedded = await outDoc.embedPng(pngBytes);
        const page = outDoc.addPage([pg.width, pg.height]);
        page.drawImage(embedded, { x: 0, y: 0, width: pg.width, height: pg.height });
      }
      const bytes = await outDoc.save();
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
        pdfFile.name.replace(/\.pdf$/i, '') + '-unlocked.pdf'
      );
      setStatusMessage('Exported clean, unlocked PDF with zero password or copy restrictions.');
    } catch {
      setStatusMessage('Failed to export unlocked PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles=".pdf,application/pdf"
      uploadLabel="Upload PDF"
      onUploadFile={(file) => {
        setPassword('');
        void unlockAndRender(file, undefined);
      }}
      exportLabel="Download Unlocked PDF"
      isExporting={isExporting}
      onExport={pages.length > 0 && !isProcessing ? handleExport : undefined}
      onReset={pdfFile ? handleReset : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Output Quality">
            <RangeControl
              label="Render Scale"
              value={renderScale}
              min={1}
              max={3}
              step={0.5}
              unit="×"
              onChange={(v) => {
                setRenderScale(v);
                if (pdfFile && pages.length > 0) {
                  void unlockAndRender(pdfFile, password || undefined, v);
                }
              }}
            />
            <p className="mt-1.5 text-[11px] text-[var(--bun-text-secondary)]">
              Higher scale produces sharper text when rebuilding restriction-free pages.
            </p>
          </ControlSection>

          <ControlSection title="Privacy Guarantee">
            <div className="p-3 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-muted)] text-[11px] space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-[#059669]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                100% Client-Side Decryption
              </div>
              <p className="text-[var(--bun-text-secondary)] leading-relaxed">
                Your PDF and password never leave your browser. Owner-locked PDFs (disabled print/copy) unlock automatically.
              </p>
            </div>
          </ControlSection>
        </div>
      }
    >
      {!pdfFile ? (
        <ToolDropzoneCard
          accept=".pdf,application/pdf"
          title="Drop a locked PDF to remove password & restrictions"
          subtitle="Automatically removes print/copy locks, or enter the open password to save a permanently unlocked copy."
          onFileSelect={(file) => {
            setPassword('');
            void unlockAndRender(file, undefined);
          }}
        />
      ) : needsPassword ? (
        <div className="w-full max-w-md border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#059669] text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-lg">Password Required</h2>
              <p className="text-xs text-[var(--bun-text-secondary)] truncate max-w-[260px]">
                {pdfFile.name}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)]">
              Enter PDF Password
            </label>
            <div className="flex items-center gap-2 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] px-3 py-2">
              <KeyRound className="w-4 h-4 text-[var(--bun-text-secondary)] shrink-0" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && password) {
                    void unlockAndRender(pdfFile, password);
                  }
                }}
                placeholder="PDF open password..."
                autoFocus
                className="w-full bg-transparent text-sm font-medium outline-none"
              />
            </div>
            {passwordError && (
              <p className="text-xs font-bold text-red-600">{passwordError}</p>
            )}
          </div>

          <button
            type="button"
            disabled={!password || isProcessing}
            onClick={() => void unlockAndRender(pdfFile, password)}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#059669] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <Unlock className="w-4 h-4" />
            {isProcessing ? 'Unlocking...' : 'Unlock PDF Locally'}
          </button>
        </div>
      ) : (
        <div className="w-full max-w-4xl space-y-4">
          <div className="flex items-center justify-between border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] px-4 py-3">
            <div className="flex items-center gap-2">
              <Unlock className="w-4 h-4 text-[#059669]" />
              <span className="text-xs sm:text-sm font-extrabold">
                {pdfFile.name} — Unlocked ({pages.length} page{pages.length === 1 ? '' : 's'})
              </span>
            </div>
            <span className="font-mono text-[10px] font-bold uppercase text-[#059669]">
              RESTRICTIONS REMOVED
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {pages.map((pg) => (
              <div
                key={pg.pageNum}
                className="border-[1.5px] border-[var(--bun-border)] bg-white p-2 space-y-1.5"
              >
                <img
                  src={pg.dataUrl}
                  alt={`Page ${pg.pageNum}`}
                  className="w-full h-auto block border border-black/10"
                />
                <div className="font-mono text-[10px] font-bold text-center text-[#525252]">
                  PAGE {pg.pageNum}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </EditorShell>
  );
};
