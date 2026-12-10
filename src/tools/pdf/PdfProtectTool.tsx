import React, { useEffect, useState } from 'react';
import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import { PDFDocument } from 'pdf-lib';
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

export const PdfProtectTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [userPassword, setUserPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [allowPrinting, setAllowPrinting] = useState(false);
  const [allowCopying, setAllowCopying] = useState(false);
  const [allowModifying, setAllowModifying] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop any PDF, set an open password & permission locks, and download an encrypted PDF.'
  );

  const handleReset = () => {
    setPdfFile(null);
    setPageCount(0);
    setUserPassword('');
    setOwnerPassword('');
    setStatusMessage(
      'Drop any PDF, set an open password & permission locks, and download an encrypted PDF.'
    );
  };

  const loadPdf = async (file: File) => {
    setPdfFile(file);
    try {
      const buf = await file.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      setPageCount(doc.getPageCount());
      setStatusMessage(
        `Loaded ${file.name} (${doc.getPageCount()} page(s)). Enter a password to encrypt locally.`
      );
    } catch {
      setPageCount(0);
      setStatusMessage(`Loaded ${file.name}. Ready to encrypt locally.`);
    }
  };

  useEffect(() => {
    if (initialFile) void loadPdf(initialFile);
  }, [initialFile]);

  const handleExport = async () => {
    if (!pdfFile) return;
    if (!userPassword.trim() && !ownerPassword.trim()) {
      setStatusMessage('Please enter a user password or owner password first.');
      return;
    }
    setIsExporting(true);
    try {
      const rawBytes = new Uint8Array(await pdfFile.arrayBuffer());
      const encrypted = await encryptPDF(rawBytes, userPassword, {
        ownerPassword: ownerPassword.trim() || userPassword,
        allowPrinting,
        allowCopying,
        allowModifying,
        allowAnnotating: allowModifying,
        allowExtraction: allowCopying,
        allowHighQualityPrint: allowPrinting,
      });
      downloadBlob(
        new Blob([new Uint8Array(encrypted)], { type: 'application/pdf' }),
        pdfFile.name.replace(/\.pdf$/i, '') + '-protected.pdf'
      );
      setStatusMessage('Encrypted PDF downloaded! Password & permission locks applied locally.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to encrypt PDF.');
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
      onUploadFile={(f) => void loadPdf(f)}
      exportLabel="Download Protected PDF"
      isExporting={isExporting}
      onExport={pdfFile ? () => void handleExport() : undefined}
      onReset={pdfFile ? handleReset : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Permission Locks">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowPrinting}
                  onChange={(e) => setAllowPrinting(e.target.checked)}
                  className="accent-[#059669]"
                />
                Allow Printing
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowCopying}
                  onChange={(e) => setAllowCopying(e.target.checked)}
                  className="accent-[#059669]"
                />
                Allow Copying Text &amp; Images
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowModifying}
                  onChange={(e) => setAllowModifying(e.target.checked)}
                  className="accent-[#059669]"
                />
                Allow Editing &amp; Annotations
              </label>
            </div>
          </ControlSection>

          <ControlSection title="Encryption Info">
            <div className="p-3 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-muted)] text-[11px] space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-[#059669]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                RC4 128-Bit Standard PDF Lock
              </div>
              <p className="text-[var(--bun-text-secondary)] leading-relaxed">
                Password is applied 100% inside your browser. Compatible with Preview, Chrome, and Adobe Acrobat.
              </p>
            </div>
          </ControlSection>
        </div>
      }
    >
      {!pdfFile ? (
        <ToolDropzoneCard
          accept=".pdf,application/pdf"
          title="Drop a PDF to password-protect & lock"
          subtitle="Set an open password and block printing or copying — 100% browser-local."
          onFileSelect={(f) => void loadPdf(f)}
        />
      ) : (
        <div className="w-full max-w-lg border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3 border-b border-[var(--bun-border)]/20 pb-4">
            <div className="w-10 h-10 bg-[#059669] text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-base truncate">{pdfFile.name}</h2>
              <p className="font-mono text-[11px] text-[var(--bun-text-secondary)]">
                {pageCount > 0 ? `${pageCount} PAGE(S)` : 'PDF DOCUMENT'} · READY TO LOCK
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)]">
                Open Password (required to view PDF)
              </span>
              <div className="flex items-center gap-2 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] px-3 py-2 focus-within:border-[#059669]">
                <KeyRound className="w-4 h-4 text-[var(--bun-text-secondary)] shrink-0" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={userPassword}
                  onChange={(e) => setUserPassword(e.target.value)}
                  placeholder="Enter strong password..."
                  className="w-full bg-transparent text-sm font-medium outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="text-[var(--bun-text-secondary)] hover:text-[#059669] cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <label className="block space-y-1">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)]">
                Owner Password (optional, for changing permissions)
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                placeholder="Defaults to open password if empty"
                className="w-full border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] px-3 py-2 text-sm font-medium outline-none focus:border-[#059669]"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={isExporting || (!userPassword.trim() && !ownerPassword.trim())}
            onClick={() => void handleExport()}
            className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#059669] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {isExporting ? 'Encrypting...' : 'Encrypt & Download Protected PDF'}
          </button>
        </div>
      )}
    </EditorShell>
  );
};
