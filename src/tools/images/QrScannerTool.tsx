import React, { useEffect, useState } from 'react';
import jsQR from 'jsqr';
import { Check, Copy, ExternalLink, QrCode, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

interface QrAnalysis {
  raw: string;
  kind: 'URL' | 'Wi-Fi' | 'Email' | 'Phone' | 'Text';
  warnings: string[];
  parsedUrl?: { protocol: string; host: string; path: string };
}

function analyzePayload(raw: string): QrAnalysis {
  const trimmed = raw.trim();
  const warnings: string[] = [];

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      if (u.protocol === 'http:') warnings.push('Unencrypted HTTP link (not HTTPS)');
      if (/^(bit\.ly|tinyurl\.com|t\.co|rb\.gy|is\.gd|goo\.gl)$/i.test(u.hostname)) {
        warnings.push('Shortened URL — destination is masked');
      }
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(u.hostname)) {
        warnings.push('Raw IP address host instead of domain name');
      }
      if (u.username || u.password) {
        warnings.push('Embedded credentials / @ spoof trick detected in URL');
      }
      return {
        raw: trimmed,
        kind: 'URL',
        warnings,
        parsedUrl: { protocol: u.protocol, host: u.hostname, path: u.pathname + u.search },
      };
    } catch {
      warnings.push('Malformed URL syntax');
    }
  }

  if (/^WIFI:/i.test(trimmed)) return { raw: trimmed, kind: 'Wi-Fi', warnings };
  if (/^mailto:/i.test(trimmed)) return { raw: trimmed, kind: 'Email', warnings };
  if (/^tel:/i.test(trimmed)) return { raw: trimmed, kind: 'Phone', warnings };
  if (/^javascript:/i.test(trimmed) || /^data:/i.test(trimmed)) {
    warnings.push('Potentially unsafe executable URI scheme');
  }

  return { raw: trimmed, kind: 'Text', warnings };
}

export const QrScannerTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<QrAnalysis | null>(null);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop or ⌘V a QR code screenshot to decode & inspect its payload safely before opening.'
  );

  const scanFile = async (file: File) => {
    if (imgSrc) URL.revokeObjectURL(imgSrc);
    const url = URL.createObjectURL(file);
    setImgSrc(url);
    setAnalysis(null);
    setStatusMessage('Decoding QR code locally...');

    try {
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error('Invalid image'));
        img.src = url;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

      const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'attemptBoth',
      });

      if (!decoded) {
        setStatusMessage('No QR code found in this image. Try cropping closer to the QR code.');
        return;
      }

      const info = analyzePayload(decoded.data);
      setAnalysis(info);
      setStatusMessage(
        info.warnings.length > 0
          ? `Decoded ${info.kind} with ${info.warnings.length} safety warning(s).`
          : `Decoded ${info.kind} cleanly — no suspicious URL patterns detected.`
      );
    } catch {
      setStatusMessage('Could not decode image.');
    }
  };

  useEffect(() => {
    if (initialFile) void scanFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const handleCopy = async () => {
    if (!analysis) return;
    await navigator.clipboard.writeText(analysis.raw);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void scanFile(f)}
      acceptFiles="image/*"
      uploadLabel="Upload QR Image"
      exportLabel="Export Payload (.txt)"
      onExport={
        analysis
          ? () =>
              downloadBlob(
                new Blob([analysis.raw], { type: 'text/plain;charset=utf-8' }),
                'qr-payload.txt'
              )
          : undefined
      }
      onReset={
        imgSrc
          ? () => {
              if (imgSrc) URL.revokeObjectURL(imgSrc);
              setImgSrc(null);
              setAnalysis(null);
              setStatusMessage('Drop or ⌘V a QR code screenshot to decode & inspect safely.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Safety Inspector">
            {!analysis ? (
              <p className="text-xs text-[var(--bun-text-secondary)]">
                Upload or paste any QR code image to inspect its destination before clicking.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="p-2.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs flex items-center justify-between">
                  <span>Payload Type</span>
                  <span className="font-bold text-[#059669]">{analysis.kind}</span>
                </div>

                {analysis.warnings.length > 0 ? (
                  <div className="p-3 border-[1.5px] border-amber-500 bg-amber-500/10 space-y-1.5">
                    <div className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" />
                      Safety Warnings
                    </div>
                    <ul className="list-disc pl-4 text-xs space-y-1">
                      {analysis.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="p-3 border-[1.5px] border-[#059669] bg-[#059669]/10 font-mono text-xs font-bold text-[#059669] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" />
                    No suspicious URL flags
                  </div>
                )}

                {analysis.parsedUrl && (
                  <div className="p-2.5 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-solid)] font-mono text-[11px] space-y-1">
                    <div>
                      <span className="text-[var(--bun-text-secondary)]">Host: </span>
                      <span className="font-bold">{analysis.parsedUrl.host}</span>
                    </div>
                    <div className="break-all">
                      <span className="text-[var(--bun-text-secondary)]">Path: </span>
                      <span>{analysis.parsedUrl.path}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </ControlSection>
        </div>
      }
    >
      {!imgSrc ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop or ⌘V a QR Code Image"
            subtitle="Decode QR payloads and inspect URLs for phishing, shorteners, or HTTP links 100% locally."
            accept="image/*"
            onFileSelect={(f) => void scanFile(f)}
          />
        </div>
      ) : (
        <div className="p-6 max-w-3xl mx-auto space-y-4">
          <div className="border-[1.5px] border-[var(--bun-border)] bg-white p-4 flex justify-center">
            <img src={imgSrc} alt="Uploaded QR" className="max-h-64 object-contain" />
          </div>

          {analysis && (
            <div className="p-4 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase flex items-center gap-1.5 text-[#059669]">
                  <QrCode className="w-4 h-4" /> Decoded Payload
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="px-2.5 py-1 border border-[var(--bun-border)] hover:border-[#059669] font-mono text-[11px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  {analysis.kind === 'URL' && (
                    <a
                      href={analysis.raw}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 bg-[#059669] text-white font-mono text-[11px] font-bold uppercase inline-flex items-center gap-1"
                    >
                      Open Link <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
              <div className="p-3 bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/20 font-mono text-xs break-all select-all">
                {analysis.raw}
              </div>
            </div>
          )}
        </div>
      )}
    </EditorShell>
  );
};
