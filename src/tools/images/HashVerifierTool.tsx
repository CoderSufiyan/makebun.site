import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, FileCheck2, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';

type Algo = 'SHA-256' | 'SHA-384' | 'SHA-512' | 'SHA-1';
const ALGOS: Algo[] = ['SHA-256', 'SHA-384', 'SHA-512', 'SHA-1'];

async function digestBuffer(algo: Algo, buf: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest(algo, buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const HashVerifierTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number } | null>(null);
  const [textInput, setTextInput] = useState('');
  const [hashes, setHashes] = useState<Record<Algo, string> | null>(null);
  const [expectedHash, setExpectedHash] = useState('');
  const [copiedAlgo, setCopiedAlgo] = useState<string | null>(null);
  const [isHashing, setIsHashing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop any file (or paste text) to compute SHA-256 / SHA-384 / SHA-512 / SHA-1 checksums locally.'
  );

  const hashBytes = async (buf: ArrayBuffer, label: string) => {
    setIsHashing(true);
    setStatusMessage(`Computing cryptographic hashes for ${label}...`);
    try {
      const results = await Promise.all(ALGOS.map((a) => digestBuffer(a, buf)));
      const map = {} as Record<Algo, string>;
      ALGOS.forEach((a, idx) => {
        map[a] = results[idx];
      });
      setHashes(map);
      setStatusMessage(`Computed 4 cryptographic checksums for ${label} locally.`);
    } catch {
      setStatusMessage('Failed to compute file hash.');
    } finally {
      setIsHashing(false);
    }
  };

  const loadFile = async (file: File) => {
    setFileInfo({ name: file.name, size: file.size });
    setTextInput('');
    const buf = await file.arrayBuffer();
    await hashBytes(buf, file.name);
  };

  useEffect(() => {
    if (initialFile) void loadFile(initialFile);
  }, [initialFile]);

  const handleHashText = async (val: string) => {
    setTextInput(val);
    setFileInfo(null);
    if (!val) {
      setHashes(null);
      return;
    }
    const buf = new TextEncoder().encode(val).buffer;
    await hashBytes(buf, 'text input');
  };

  const normalizedExpected = expectedHash.trim().toLowerCase();
  const matchedAlgo =
    normalizedExpected && hashes
      ? ALGOS.find((a) => hashes[a].toLowerCase() === normalizedExpected) ?? null
      : null;

  const handleCopy = async (algo: Algo, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedAlgo(algo);
    setTimeout(() => setCopiedAlgo(null), 1500);
  };

  const handleExportReport = () => {
    if (!hashes) return;
    const lines = [
      `Makebun Local Checksum Report`,
      `Target: ${fileInfo ? `${fileInfo.name} (${formatFileSize(fileInfo.size)})` : 'Text Input'}`,
      ``,
      ...ALGOS.map((a) => `${a}: ${hashes[a]}`),
      ...(normalizedExpected
        ? [`Expected: ${normalizedExpected}`, `Result: ${matchedAlgo ? `MATCH (${matchedAlgo})` : 'MISMATCH'}`]
        : []),
    ];
    downloadBlob(
      new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }),
      `${fileInfo?.name ?? 'checksum'}.sha256.txt`
    );
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void loadFile(f)}
      acceptFiles="*/*"
      uploadLabel="Upload Any File"
      exportLabel="Export Checksums (.txt)"
      isExporting={isHashing}
      onExport={hashes ? handleExportReport : undefined}
      onReset={
        hashes || expectedHash
          ? () => {
              setFileInfo(null);
              setTextInput('');
              setHashes(null);
              setExpectedHash('');
              setStatusMessage('Drop any file to compute cryptographic checksums locally.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Verify Expected Hash">
            <p className="text-[11px] text-[var(--bun-text-secondary)]">
              Paste a publisher&apos;s SHA-256, SHA-384, SHA-512, or SHA-1 checksum to verify integrity.
            </p>
            <textarea
              rows={3}
              value={expectedHash}
              onChange={(e) => setExpectedHash(e.target.value)}
              placeholder="Paste expected hex hash here..."
              className="w-full p-2 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-[11px] focus:outline-none focus:border-[#059669]"
            />
            {normalizedExpected && hashes && (
              <div
                className={`p-2.5 border-[1.5px] font-mono text-xs font-bold flex items-center gap-2 ${
                  matchedAlgo
                    ? 'border-[#059669] bg-[#059669]/10 text-[#059669]'
                    : 'border-rose-500 bg-rose-500/10 text-rose-600'
                }`}
              >
                {matchedAlgo ? (
                  <>
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>VERIFIED MATCH ({matchedAlgo})</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>MISMATCH — DO NOT TRUST</span>
                  </>
                )}
              </div>
            )}
          </ControlSection>
        </div>
      }
    >
      <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5">
        {!fileInfo && !hashes && (
          <ToolDropzoneCard
            title="Drop any file to compute SHA-256 / SHA-512 checksums"
            subtitle="Verify downloaded installers, ZIPs, PDFs, or .mbenc vaults 100% locally via Web Crypto."
            accept="*/*"
            onFileSelect={(f) => void loadFile(f)}
          />
        )}

        {fileInfo && (
          <div className="flex items-center justify-between p-3.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)]">
            <div className="flex items-center gap-2 font-mono text-xs font-bold">
              <FileCheck2 className="w-4 h-4 text-[#059669]" />
              <span>{fileInfo.name}</span>
            </div>
            <span className="font-mono text-xs text-[var(--bun-text-secondary)]">
              {formatFileSize(fileInfo.size)}
            </span>
          </div>
        )}

        {hashes && (
          <div className="space-y-2.5">
            {ALGOS.map((algo) => {
              const isMatch = matchedAlgo === algo;
              return (
                <div
                  key={algo}
                  className={`p-3 border-[1.5px] bg-[var(--bun-surface-solid)] space-y-1.5 ${
                    isMatch ? 'border-[#059669]' : 'border-[var(--bun-border)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold uppercase text-[#059669] flex items-center gap-1.5">
                      {isMatch && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {algo}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy(algo, hashes[algo])}
                      className="px-2 py-0.5 border border-[var(--bun-border)] hover:border-[#059669] font-mono text-[10px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedAlgo === algo ? <Check className="w-3 h-3 text-[#059669]" /> : <Copy className="w-3 h-3" />}
                      {copiedAlgo === algo ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="font-mono text-xs break-all select-all text-[var(--bun-text)]">
                    {hashes[algo]}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-1.5">
          <div className="font-mono text-[10px] font-bold uppercase text-[var(--bun-text-secondary)]">
            Or Hash Raw Text
          </div>
          <textarea
            rows={4}
            value={textInput}
            onChange={(e) => void handleHashText(e.target.value)}
            placeholder="Type or paste any text to hash instantly..."
            className="w-full p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs focus:outline-none focus:border-[#059669]"
          />
        </div>
      </div>
    </EditorShell>
  );
};
