import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, EyeOff, FileSpreadsheet, ShieldCheck, Sparkles } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

type ScrubMode = 'mask' | 'placeholder' | 'hash' | 'synthetic';

interface PiiRule {
  id: 'email' | 'phone' | 'ssn' | 'card' | 'ip' | 'secret';
  label: string;
  enabled: boolean;
  regex: RegExp;
  placeholder: string;
}

const DEFAULT_RULES: PiiRule[] = [
  {
    id: 'email',
    label: 'Email Addresses',
    enabled: true,
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    placeholder: '[EMAIL]',
  },
  {
    id: 'phone',
    label: 'Phone Numbers',
    enabled: true,
    regex: /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/g,
    placeholder: '[PHONE]',
  },
  {
    id: 'ssn',
    label: 'SSN / Tax IDs',
    enabled: true,
    regex: /\b\d{3}-\d{2}-\d{4}\b/g,
    placeholder: '[SSN]',
  },
  {
    id: 'card',
    label: 'Credit Cards',
    enabled: true,
    regex: /\b(?:\d[ -]*?){13,16}\b/g,
    placeholder: '[CARD]',
  },
  {
    id: 'ip',
    label: 'IPv4 Addresses',
    enabled: true,
    regex: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g,
    placeholder: '[IP]',
  },
  {
    id: 'secret',
    label: 'API Keys & Tokens',
    enabled: true,
    regex: /\b(?:sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g,
    placeholder: '[SECRET]',
  },
];

const SAMPLE_CSV = `id,full_name,email,phone,ssn,ip_address,notes
101,Alice Mercer,alice.mercer@acme.io,(415) 890-2341,123-45-6789,192.168.1.44,"Asked about sk-live-98a7bc65de4321f098a7"
102,Marcus Vance,marcus.v@globex.com,+1-212-555-0198,987-65-4321,10.0.4.18,"Billing update for 4111-1111-1111-1111"
103,Priya Nair,priya@startup.dev,650-555-0142,456-78-9012,172.16.0.9,"Verified account"`;

async function sha256Short(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .slice(0, 6)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function maskValue(val: string, ruleId: PiiRule['id']): string {
  if (ruleId === 'email') {
    const [u, d] = val.split('@');
    return `${u.slice(0, 2)}***@${d ?? '***'}`;
  }
  if (ruleId === 'phone' || ruleId === 'card' || ruleId === 'ssn') {
    const digits = val.replace(/\D/g, '');
    return `***-${digits.slice(-4) || '****'}`;
  }
  if (ruleId === 'ip') {
    const parts = val.split('.');
    return `${parts[0]}.${parts[1]}.*.*`;
  }
  return `${val.slice(0, 4)}••••••••`;
}

function syntheticValue(ruleId: PiiRule['id'], index: number): string {
  switch (ruleId) {
    case 'email':
      return `user${index + 1}@example.invalid`;
    case 'phone':
      return `555-01${String((index % 89) + 10)}`;
    case 'ssn':
      return `000-00-${String(1000 + (index % 8999))}`;
    case 'card':
      return `4000-0000-0000-${String(1000 + (index % 8999))}`;
    case 'ip':
      return `198.51.100.${(index % 250) + 1}`;
    case 'secret':
      return `redacted_token_${index + 1}`;
  }
}

export const DataPiiScrubberTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string>('dataset.csv');
  const [mode, setMode] = useState<ScrubMode>('mask');
  const [rules, setRules] = useState<PiiRule[]>(DEFAULT_RULES);
  const [customColumnNames, setCustomColumnNames] = useState('full_name, name, address');
  const [scrubbedText, setScrubbedText] = useState('');
  const [matchCounts, setMatchCounts] = useState<Record<string, number>>({});
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a .csv, .tsv, or .json file (or paste data) to scrub PII 100% locally.'
  );

  const loadFile = async (file: File) => {
    setFileName(file.name);
    const text = await file.text();
    setRawText(text);
    setStatusMessage(`Loaded ${file.name} (${text.length.toLocaleString()} chars).`);
  };

  useEffect(() => {
    if (initialFile) void loadFile(initialFile);
  }, [initialFile]);

  const totalMatches = useMemo(
    () => Object.values(matchCounts).reduce((a, b) => a + b, 0),
    [matchCounts]
  );

  useEffect(() => {
    let cancelled = false;
    const runScrub = async () => {
      if (!rawText.trim()) {
        setScrubbedText('');
        setMatchCounts({});
        return;
      }

      const counts: Record<string, number> = {};
      let output = rawText;

      // Optional JSON / CSV column-level scrubbing for named columns
      const targetCols = customColumnNames
        .split(',')
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);

      if (targetCols.length > 0 && rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(rawText);
          let colCount = 0;
          const walk = (node: unknown): unknown => {
            if (Array.isArray(node)) return node.map(walk);
            if (node && typeof node === 'object') {
              const obj = node as Record<string, unknown>;
              const next: Record<string, unknown> = {};
              for (const [k, v] of Object.entries(obj)) {
                if (targetCols.includes(k.toLowerCase()) && typeof v === 'string' && v.trim()) {
                  colCount++;
                  next[k] = mode === 'placeholder' ? '[REDACTED]' : `User_${colCount}`;
                } else {
                  next[k] = walk(v);
                }
              }
              return next;
            }
            return node;
          };
          output = JSON.stringify(walk(parsed), null, 2);
          if (colCount > 0) counts['named_columns'] = colCount;
        } catch {
          // fall back to regex pass
        }
      }

      // Regex PII pass
      for (const rule of rules) {
        if (!rule.enabled) continue;
        const matches: string[] = [];
        const re = new RegExp(rule.regex.source, rule.regex.flags);
        output = output.replace(re, (m) => {
          matches.push(m);
          return `__MB_PII_${rule.id}_${matches.length - 1}__`;
        });
        if (matches.length > 0) {
          counts[rule.label] = matches.length;
          for (let i = 0; i < matches.length; i++) {
            const token = `__MB_PII_${rule.id}_${i}__`;
            let replacement = rule.placeholder;
            if (mode === 'mask') replacement = maskValue(matches[i], rule.id);
            else if (mode === 'synthetic') replacement = syntheticValue(rule.id, i);
            else if (mode === 'hash') replacement = `sha256:${await sha256Short(matches[i])}`;
            output = output.replace(token, replacement);
          }
        }
      }

      if (!cancelled) {
        setScrubbedText(output);
        setMatchCounts(counts);
      }
    };

    void runScrub();
    return () => {
      cancelled = true;
    };
  }, [rawText, mode, rules, customColumnNames]);

  const handleDownload = () => {
    if (!scrubbedText) return;
    const isJson = fileName.toLowerCase().endsWith('.json') || scrubbedText.trim().startsWith('{') || scrubbedText.trim().startsWith('[');
    const outName = fileName.replace(/\.(csv|tsv|json|txt)$/i, '') + `-scrubbed.${isJson ? 'json' : 'csv'}`;
    downloadBlob(new Blob([scrubbedText], { type: 'text/plain;charset=utf-8' }), outName);
    setStatusMessage(`Exported ${outName} with ${totalMatches} PII item(s) scrubbed.`);
  };

  const handleCopy = async () => {
    if (!scrubbedText) return;
    await navigator.clipboard.writeText(scrubbedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      onReset={() => {
        setRawText('');
        setScrubbedText('');
        setMatchCounts({});
        setStatusMessage('Cleared. Drop a CSV/JSON file or paste text to scrub PII.');
      }}
      exportLabel="Export Clean File"
      onExport={scrubbedText ? handleDownload : undefined}
      controls={
        <div className="space-y-5">
          <ControlSection title="Scrubbing Mode">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'mask', label: 'Partial Mask' },
                  { id: 'placeholder', label: '[TAG] Replace' },
                  { id: 'hash', label: 'SHA-256 Hash' },
                  { id: 'synthetic', label: 'Fake Data' },
                ] as { id: ScrubMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`px-2.5 py-2 border-[1.5px] font-mono text-[11px] font-bold uppercase cursor-pointer transition-colors ${
                    mode === m.id
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)] hover:border-[#059669]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </ControlSection>

          <ControlSection title="PII Detectors">
            <div className="space-y-1.5">
              {rules.map((rule) => (
                <label
                  key={rule.id}
                  className="flex items-center justify-between px-2.5 py-1.5 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-solid)] cursor-pointer text-xs font-medium"
                >
                  <span>{rule.label}</span>
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={(e) =>
                      setRules((prev) =>
                        prev.map((r) => (r.id === rule.id ? { ...r, enabled: e.target.checked } : r))
                      )
                    }
                    className="accent-[#059669] w-4 h-4"
                  />
                </label>
              ))}
            </div>
          </ControlSection>

          <ControlSection title="JSON Key Names (Optional)">
            <input
              type="text"
              value={customColumnNames}
              onChange={(e) => setCustomColumnNames(e.target.value)}
              placeholder="full_name, address,dob"
              className="w-full px-2.5 py-1.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs focus:outline-none focus:border-[#059669]"
            />
          </ControlSection>

          <ControlSection title="Detection Summary">
            <div className="p-3 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-solid)] space-y-1.5">
              <div className="flex items-center justify-between font-mono text-xs font-bold">
                <span className="flex items-center gap-1.5 text-[#059669]">
                  <ShieldCheck className="w-4 h-4" /> Total Scrubbed
                </span>
                <span>{totalMatches}</span>
              </div>
              {Object.entries(matchCounts).map(([label, count]) => (
                <div key={label} className="flex justify-between text-[11px] text-[var(--bun-text-secondary)]">
                  <span>{label}</span>
                  <span className="font-mono font-bold">{count}</span>
                </div>
              ))}
            </div>
          </ControlSection>
        </div>
      }
    >
      <div className="w-full max-w-5xl mx-auto p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--bun-border)]/20">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
            <span className="font-mono text-xs font-bold uppercase tracking-wider">
              CSV / JSON / Log Input
            </span>
          </div>
          <div className="flex items-center gap-2">
            <label className="px-3 py-1.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] font-mono text-[11px] font-bold uppercase cursor-pointer">
              Upload CSV / JSON
              <input
                type="file"
                accept=".csv,.tsv,.json,.txt,.log"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void loadFile(f);
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setFileName('customers-sample.csv');
                setRawText(SAMPLE_CSV);
                setStatusMessage('Loaded sample CSV with emails, phones, SSNs, IPs & API keys.');
              }}
              className="px-3 py-1.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] font-mono text-[11px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#059669]" />
              Try Sample CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="font-mono text-[10px] font-bold uppercase text-[var(--bun-text-secondary)]">
              Original Data (Never Leaves Browser)
            </div>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste CSV, JSON, or logs here — or upload a file above..."
              rows={16}
              className="w-full p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs leading-relaxed focus:outline-none focus:border-[#059669] resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="font-mono text-[10px] font-bold uppercase text-[#059669] flex items-center gap-1.5">
                <EyeOff className="w-3.5 h-3.5" />
                Scrubbed Output ({totalMatches} PII items masked)
              </div>
              {scrubbedText && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-2 py-0.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] font-mono text-[10px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-[#059669]" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              )}
            </div>
            <textarea
              readOnly
              value={scrubbedText}
              placeholder="Clean, AI-safe output will appear here automatically..."
              rows={16}
              className="w-full p-3 border-[1.5px] border-[#059669]/50 bg-[var(--bun-surface-muted)] font-mono text-xs leading-relaxed focus:outline-none resize-y"
            />
          </div>
        </div>
      </div>
    </EditorShell>
  );
};
