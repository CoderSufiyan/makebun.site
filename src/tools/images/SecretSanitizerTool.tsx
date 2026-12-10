import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createWorker } from 'tesseract.js';
import { Check, Copy, EyeOff, FileText, Image as ImageIcon, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { copyCanvasToClipboard, downloadBlob } from '@/engines/export-engine/imageExport';

interface SecretRule {
  id: string;
  label: string;
  regex: RegExp;
  mask: string;
}

const SECRET_RULES: SecretRule[] = [
  {
    id: 'api-keys',
    label: 'API Keys & Tokens',
    regex: /\b(?:sk-[a-zA-Z0-9_-]{16,}|sk_live_[a-zA-Z0-9]{12,}|pk_live_[a-zA-Z0-9]{12,}|ghp_[a-zA-Z0-9]{20,}|github_pat_[a-zA-Z0-9_]{20,}|AIza[0-9A-Za-z_-]{25,}|AKIA[0-9A-Z]{16}|xox[baprs]-[0-9a-zA-Z-]{10,}|glpat-[0-9a-zA-Z_-]{16,})\b/g,
    mask: '[REDACTED_KEY]',
  },
  {
    id: 'jwt-bearer',
    label: 'JWTs & Bearer Auth',
    regex: /\b(?:Bearer\s+[A-Za-z0-9\-._~+/]+=*|eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})\b/gi,
    mask: '[REDACTED_TOKEN]',
  },
  {
    id: 'conn-strings',
    label: 'DB / URL Passwords',
    regex: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s]+:[^@\s]+@[^\s]+/gi,
    mask: '[REDACTED_URI]',
  },
  {
    id: 'env-secrets',
    label: '.env Secret Values',
    regex: /^([A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD|PASS|AUTH|CREDENTIAL|PRIVATE)[A-Z0-9_]*)\s*=\s*(.+)$/gm,
    mask: '$1=[REDACTED]',
  },
  {
    id: 'emails',
    label: 'Emails',
    regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
    mask: '[REDACTED_EMAIL]',
  },
  {
    id: 'phones',
    label: 'Phone Numbers',
    regex: /(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}\b/g,
    mask: '[REDACTED_PHONE]',
  },
  {
    id: 'ips',
    label: 'IPv4 Addresses',
    regex: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
    mask: '[REDACTED_IP]',
  },
  {
    id: 'cards-ssn',
    label: 'Cards & SSNs',
    regex: /\b(?:\d{3}-\d{2}-\d{4}|(?:\d{4}[- ]?){3}\d{4})\b/g,
    mask: '[REDACTED_ID]',
  },
];

interface BlurBox {
  id: string;
  x: number; // % 0..100
  y: number;
  w: number;
  h: number;
  label?: string;
}

export const SecretSanitizerTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [mode, setMode] = useState<'text' | 'image'>('text');
  const [enabledRules, setEnabledRules] = useState<string[]>(() =>
    SECRET_RULES.map((r) => r.id)
  );
  const [customTerms, setCustomTerms] = useState('');
  const [removeMode, setRemoveMode] = useState<'mask' | 'remove'>('mask');

  // Text mode state
  const [rawText, setRawText] = useState('');
  const [copied, setCopied] = useState(false);

  // Image mode state
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [imgDims, setImgDims] = useState({ w: 0, h: 0 });
  const [boxes, setBoxes] = useState<BlurBox[]>([]);
  const [draft, setDraft] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [blurStyle, setBlurStyle] = useState<'blur' | 'blackout'>('blur');
  const [blurRadius, setBlurRadius] = useState(18);
  const [isScanningImg, setIsScanningImg] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Paste logs/text OR drop/⌘V a screenshot to auto-detect and redact secrets 100% locally.'
  );
  const stageRef = useRef<HTMLDivElement | null>(null);

  const handleReset = () => {
    setRawText('');
    if (imgSrc) URL.revokeObjectURL(imgSrc);
    setImgSrc(null);
    setImgDims({ w: 0, h: 0 });
    setBoxes([]);
    setDraft(null);
    setCustomTerms('');
    setStatusMessage(
      'Paste logs/text OR drop/⌘V a screenshot to auto-detect and redact secrets 100% locally.'
    );
  };

  useEffect(() => {
    return () => {
      if (imgSrc) URL.revokeObjectURL(imgSrc);
    };
  }, [imgSrc]);

  const toggleRule = (id: string) => {
    setEnabledRules((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const activeRegexes = useMemo(() => {
    const list: Array<{ label: string; regex: RegExp; mask: string }> = [];
    for (const rule of SECRET_RULES) {
      if (enabledRules.includes(rule.id)) {
        list.push({
          label: rule.label,
          regex: new RegExp(rule.regex.source, rule.regex.flags),
          mask: removeMode === 'remove' ? (rule.id === 'env-secrets' ? '$1=' : '') : rule.mask,
        });
      }
    }
    const extra = customTerms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const term of extra) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      list.push({
        label: term,
        regex: new RegExp(escaped, 'gi'),
        mask: removeMode === 'remove' ? '' : '[REDACTED]',
      });
    }
    return list;
  }, [enabledRules, customTerms, removeMode]);

  const { sanitizedText, hitCount } = useMemo(() => {
    if (!rawText) return { sanitizedText: '', hitCount: 0 };
    let out = rawText;
    let count = 0;
    for (const item of activeRegexes) {
      out = out.replace(item.regex, (...args) => {
        count += 1;
        if (item.mask.includes('$1') && typeof args[1] === 'string') {
          return item.mask.replace('$1', args[1]);
        }
        return item.mask;
      });
    }
    return { sanitizedText: out, hitCount: count };
  }, [rawText, activeRegexes]);

  const scanScreenshot = async (file: File) => {
    setMode('image');
    const url = URL.createObjectURL(file);
    setImgSrc((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setBoxes([]);
    setIsScanningImg(true);
    setStatusMessage('Scanning screenshot locally with OCR for secrets & PII...');

    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
    try {
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej();
        img.src = url;
      });
      const w = img.naturalWidth || 1200;
      const h = img.naturalHeight || 800;
      setImgDims({ w, h });

      worker = await createWorker('eng', 1);
      const res = await worker.recognize(url, {}, { text: true, blocks: true });
      const detectedBoxes: BlurBox[] = [];

      const words: Array<{ text: string; x0: number; y0: number; x1: number; y1: number }> = [];
      for (const b of res.data.blocks ?? []) {
        for (const p of b.paragraphs ?? []) {
          for (const l of p.lines ?? []) {
            for (const wd of l.words ?? []) {
              if (wd.text?.trim()) {
                words.push({
                  text: wd.text,
                  x0: wd.bbox.x0,
                  y0: wd.bbox.y0,
                  x1: wd.bbox.x1,
                  y1: wd.bbox.y1,
                });
              }
            }
          }
        }
      }

      for (const wd of words) {
        const matched = activeRegexes.some((r) => {
          r.regex.lastIndex = 0;
          return r.regex.test(wd.text);
        });
        if (matched) {
          detectedBoxes.push({
            id: `auto-${detectedBoxes.length}-${Date.now()}`,
            x: Math.max(0, (wd.x0 / w) * 100 - 0.5),
            y: Math.max(0, (wd.y0 / h) * 100 - 0.5),
            w: Math.min(100, ((wd.x1 - wd.x0) / w) * 100 + 1),
            h: Math.min(100, ((wd.y1 - wd.y0) / h) * 100 + 1),
            label: wd.text,
          });
        }
      }

      setBoxes(detectedBoxes);
      setStatusMessage(
        detectedBoxes.length > 0
          ? `Auto-redacted ${detectedBoxes.length} secret(s) on screenshot! Drag to add more or click any box to remove.`
          : 'No obvious secrets detected by OCR — drag on the screenshot to blur/blackout anything manually.'
      );
    } catch {
      setStatusMessage('Screenshot loaded. Drag over any area to blur or blackout manually.');
    } finally {
      if (worker) await worker.terminate().catch(() => {});
      setIsScanningImg(false);
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void scanScreenshot(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const toPct = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - r.top) / r.height) * 100)),
    };
  };

  const [copiedImage, setCopiedImage] = useState(false);

  const renderSanitizedCanvas = async (): Promise<HTMLCanvasElement | null> => {
    if (!imgSrc || !imgDims.w) return null;
    const img = new Image();
    await new Promise<void>((res) => {
      img.onload = () => res();
      img.src = imgSrc;
    });
    const canvas = document.createElement('canvas');
    canvas.width = imgDims.w;
    canvas.height = imgDims.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);

    for (const b of boxes) {
      const bx = (b.x / 100) * imgDims.w;
      const by = (b.y / 100) * imgDims.h;
      const bw = (b.w / 100) * imgDims.w;
      const bh = (b.h / 100) * imgDims.h;
      if (blurStyle === 'blackout') {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(bx, by, bw, bh);
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.rect(bx, by, bw, bh);
        ctx.clip();
        ctx.filter = `blur(${blurRadius}px)`;
        ctx.drawImage(img, 0, 0);
        ctx.restore();
      }
    }
    return canvas;
  };

  const handleExportImage = async () => {
    const canvas = await renderSanitizedCanvas();
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, 'sanitized-screenshot.png');
        setStatusMessage('Exported sanitized PNG screenshot.');
      }
    }, 'image/png');
  };

  const handleCopyImage = async () => {
    const canvas = await renderSanitizedCanvas();
    if (!canvas) return;
    try {
      await copyCanvasToClipboard(canvas);
      setCopiedImage(true);
      setStatusMessage('Copied redacted screenshot to clipboard!');
      setTimeout(() => setCopiedImage(false), 1800);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to copy image.');
    }
  };

  const handleCopyText = async () => {
    if (!sanitizedText) return;
    await navigator.clipboard.writeText(sanitizedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles="image/*"
      uploadLabel="Upload Screenshot"
      onUploadFile={(f) => void scanScreenshot(f)}
      exportLabel={mode === 'image' ? 'Download Clean PNG' : 'Download Clean .TXT'}
      onCopyImage={mode === 'image' && imgSrc ? () => void handleCopyImage() : undefined}
      copiedImage={copiedImage}
      onExport={
        mode === 'image'
          ? imgSrc
            ? () => void handleExportImage()
            : undefined
          : sanitizedText
            ? () =>
                downloadBlob(
                  new Blob([sanitizedText], { type: 'text/plain;charset=utf-8' }),
                  'sanitized-text.txt'
                )
            : undefined
      }
      onReset={rawText || imgSrc ? handleReset : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Mode">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMode('text')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold border-[1.5px] cursor-pointer ${
                  mode === 'text'
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Text / Logs
              </button>
              <button
                type="button"
                onClick={() => setMode('image')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold border-[1.5px] cursor-pointer ${
                  mode === 'image'
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Screenshot
              </button>
            </div>
          </ControlSection>

          <ControlSection title="Secret & PII Detectors">
            <div className="space-y-1.5">
              {SECRET_RULES.map((rule) => (
                <label key={rule.id} className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enabledRules.includes(rule.id)}
                    onChange={() => toggleRule(rule.id)}
                    className="accent-[#059669]"
                  />
                  <span>{rule.label}</span>
                </label>
              ))}
            </div>
          </ControlSection>

          <ControlSection title="Custom Words / Secrets">
            <input
              type="text"
              value={customTerms}
              onChange={(e) => setCustomTerms(e.target.value)}
              placeholder="Acme Corp, John Doe, my-secret..."
              className="w-full border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] px-2.5 py-1.5 text-xs font-medium outline-none focus:border-[#059669]"
            />
            <p className="mt-1 text-[10px] text-[var(--bun-text-secondary)]">
              Comma-separated words or domains to redact.
            </p>
          </ControlSection>

          {mode === 'text' ? (
            <ControlSection title="Text Redaction Style">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setRemoveMode('mask')}
                  className={`py-1.5 text-xs font-bold border-[1.5px] cursor-pointer ${
                    removeMode === 'mask'
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                  }`}
                >
                  Mask [REDACTED]
                </button>
                <button
                  type="button"
                  onClick={() => setRemoveMode('remove')}
                  className={`py-1.5 text-xs font-bold border-[1.5px] cursor-pointer ${
                    removeMode === 'remove'
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                  }`}
                >
                  Remove Completely
                </button>
              </div>
            </ControlSection>
          ) : (
            <ControlSection title="Screenshot Redaction Style">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setBlurStyle('blur')}
                  className={`py-1.5 text-xs font-bold border-[1.5px] cursor-pointer ${
                    blurStyle === 'blur'
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                  }`}
                >
                  Blur
                </button>
                <button
                  type="button"
                  onClick={() => setBlurStyle('blackout')}
                  className={`py-1.5 text-xs font-bold border-[1.5px] cursor-pointer ${
                    blurStyle === 'blackout'
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                  }`}
                >
                  Blackout
                </button>
              </div>
              {blurStyle === 'blur' && (
                <div className="pt-2">
                  <RangeControl
                    label="Blur Strength"
                    value={blurRadius}
                    min={6}
                    max={40}
                    unit="px"
                    onChange={setBlurRadius}
                  />
                </div>
              )}
              {boxes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setBoxes([])}
                  className="mt-2 w-full py-1.5 border border-[var(--bun-border)] text-xs font-bold text-red-600 cursor-pointer"
                >
                  Clear All Boxes ({boxes.length})
                </button>
              )}
            </ControlSection>
          )}
        </div>
      }
    >
      {mode === 'text' ? (
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] flex flex-col">
            <div className="px-4 py-2.5 border-b border-[var(--bun-border)]/20 bg-[var(--bun-surface-muted)] flex items-center justify-between font-mono text-[11px] font-bold">
              <span>PASTE RAW TEXT / .ENV / LOGS</span>
              <button
                type="button"
                onClick={() =>
                  setRawText(
                    'OPENAI_API_KEY=sk-proj-abc1234567890xyz987654321\nDATABASE_URL=postgres://admin:superSecretPass@db.prod.internal:5432/app\nAuthorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature12345\nContact: founder@acme.io | +1 (415) 555-0199 | IP: 192.168.1.42'
                  )
                }
                className="text-[#059669] underline cursor-pointer"
              >
                Load sample secrets
              </button>
            </div>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste API keys, .env files, stack traces, emails, or logs here..."
              className="w-full min-h-[380px] p-4 bg-transparent font-mono text-xs leading-relaxed outline-none resize-y"
            />
          </div>

          <div className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] flex flex-col">
            <div className="px-4 py-2.5 border-b border-[var(--bun-border)]/20 bg-[var(--bun-surface-muted)] flex items-center justify-between font-mono text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5">
                {hitCount > 0 ? (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5 text-[#059669]" />
                    CLEANED ({hitCount} SECRET{hitCount === 1 ? '' : 'S'} REDACTED)
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
                    SANITIZED OUTPUT
                  </>
                )}
              </span>
              <button
                type="button"
                disabled={!sanitizedText}
                onClick={() => void handleCopyText()}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#059669] text-white text-[10px] font-bold disabled:opacity-40 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'COPIED' : 'COPY CLEAN'}
              </button>
            </div>
            <textarea
              readOnly
              value={sanitizedText}
              placeholder="Sanitized output appears here automatically..."
              className="w-full min-h-[380px] p-4 bg-transparent font-mono text-xs leading-relaxed outline-none resize-y"
            />
          </div>
        </div>
      ) : !imgSrc ? (
        <ToolDropzoneCard
          accept="image/*"
          title="Drop or ⌘V a screenshot to auto-blur secrets"
          subtitle="Scans the screenshot locally via OCR for API keys, tokens, emails, & IPs — or drag manual blur boxes."
          onFileSelect={(f) => void scanScreenshot(f)}
        />
      ) : (
        <div className="space-y-3 flex flex-col items-center">
          {isScanningImg && (
            <div className="px-4 py-2 border-[1.5px] border-[#059669] bg-[var(--bun-surface-solid)] font-mono text-xs font-bold text-[#059669] inline-flex items-center gap-2">
              <EyeOff className="w-4 h-4 animate-pulse" />
              Scanning screenshot with local OCR...
            </div>
          )}
          <div
            ref={stageRef}
            onPointerDown={(e) => {
              const pt = toPct(e.clientX, e.clientY);
              setDraft({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
            }}
            onPointerMove={(e) => {
              if (!draft) return;
              const pt = toPct(e.clientX, e.clientY);
              setDraft({ ...draft, x1: pt.x, y1: pt.y });
            }}
            onPointerUp={() => {
              if (!draft) return;
              const x = Math.min(draft.x0, draft.x1);
              const y = Math.min(draft.y0, draft.y1);
              const w = Math.abs(draft.x1 - draft.x0);
              const h = Math.abs(draft.y1 - draft.y0);
              if (w > 1.2 && h > 1) {
                setBoxes((prev) => [...prev, { id: `m-${Date.now()}`, x, y, w, h }]);
              }
              setDraft(null);
            }}
            className="relative max-w-3xl cursor-crosshair select-none border-[1.5px] border-[var(--bun-border)] bg-white overflow-hidden"
          >
            <img src={imgSrc} alt="Screenshot to sanitize" draggable={false} className="block w-full" />
            {boxes.map((b) => (
              <div
                key={b.id}
                title={b.label ? `Redacted "${b.label}" (click to remove)` : 'Click to remove'}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setBoxes((prev) => prev.filter((item) => item.id !== b.id));
                }}
                style={{
                  left: `${b.x}%`,
                  top: `${b.y}%`,
                  width: `${b.w}%`,
                  height: `${b.h}%`,
                  backdropFilter: blurStyle === 'blur' ? `blur(${Math.max(6, Math.round(blurRadius / 2))}px)` : undefined,
                }}
                className={`absolute cursor-pointer border border-[#059669] ${
                  blurStyle === 'blackout' ? 'bg-[#0F172A]' : 'bg-white/25'
                }`}
              />
            ))}
            {draft && (
              <div
                style={{
                  left: `${Math.min(draft.x0, draft.x1)}%`,
                  top: `${Math.min(draft.y0, draft.y1)}%`,
                  width: `${Math.abs(draft.x1 - draft.x0)}%`,
                  height: `${Math.abs(draft.y1 - draft.y0)}%`,
                }}
                className="absolute border-2 border-[#059669] bg-[#059669]/25"
              />
            )}
          </div>
        </div>
      )}
    </EditorShell>
  );
};
