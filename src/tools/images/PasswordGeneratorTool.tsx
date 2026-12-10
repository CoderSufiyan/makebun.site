import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

const WORD_LIST = [
  'amber', 'anchor', 'apricot', 'atlas', 'aurora', 'bamboo', 'beacon', 'breeze',
  'cactus', 'canyon', 'cedar', 'cipher', 'cobalt', 'comet', 'compass', 'coral',
  'crater', 'crimson', 'crystal', 'cypress', 'delta', 'dolphin', 'ember', 'emerald',
  'falcon', 'fathom', 'fjord', 'flint', 'forest', 'fossil', 'galaxy', 'glacier',
  'granite', 'harbor', 'hazel', 'horizon', 'indigo', 'island', 'jasper', 'juniper',
  'kestrel', 'lagoon', 'lantern', 'lapis', 'laurel', 'lichen', 'lotus', 'lunar',
  'magnet', 'maple', 'marble', 'meadow', 'meteor', 'mirage', 'monsoon', 'mosaic',
  'nebula', 'nectar', 'nimbus', 'nomad', 'obsidian', 'ochre', 'olive', 'onyx',
  'orchid', 'osprey', 'oxygen', 'palace', 'panther', 'pebble', 'pelican', 'pepper',
  'photon', 'pillar', 'pine', 'planet', 'plume', 'polar', 'prism', 'quartz',
  'quiver', 'radium', 'raven', 'redwood', 'reef', 'ripple', 'river', 'saffron',
  'salmon', 'sapphire', 'saturn', 'scarlet', 'sequoia', 'shadow', 'sierra', 'silver',
  'solstice', 'sparrow', 'spruce', 'summit', 'sundial', 'timber', 'topaz', 'tundra',
  'velvet', 'vermilion', 'vortex', 'walnut', 'willow', 'zenith', 'zephyr', 'zircon',
];

type GenMode = 'passphrase' | 'password' | 'secret';

function secureRandomInt(max: number): number {
  const arr = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / max) * max;
  let r = 0;
  do {
    crypto.getRandomValues(arr);
    r = arr[0];
  } while (r >= limit);
  return r % max;
}

function estimateEntropyBits(val: string): number {
  if (!val) return 0;
  let pool = 0;
  if (/[a-z]/.test(val)) pool += 26;
  if (/[A-Z]/.test(val)) pool += 26;
  if (/\d/.test(val)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(val)) pool += 32;
  return Math.round(val.length * Math.log2(Math.max(1, pool)));
}

export const PasswordGeneratorTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const [mode, setMode] = useState<GenMode>('passphrase');
  const [wordCount, setWordCount] = useState(5);
  const [separator, setSeparator] = useState('-');
  const [pwLength, setPwLength] = useState(20);
  const [includeSymbols, setIncludeSymbols] = useState(true);
  const [generated, setGenerated] = useState<string[]>([]);
  const [auditInput, setAuditInput] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const generateBatch = useCallback(() => {
    const items: string[] = [];
    for (let n = 0; n < 5; n++) {
      if (mode === 'passphrase') {
        const words: string[] = [];
        for (let i = 0; i < wordCount; i++) {
          words.push(WORD_LIST[secureRandomInt(WORD_LIST.length)]);
        }
        items.push(words.join(separator));
      } else if (mode === 'password') {
        const base = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        const syms = '!@#$%^&*-_=+?';
        const charset = includeSymbols ? base + syms : base;
        let out = '';
        for (let i = 0; i < pwLength; i++) {
          out += charset[secureRandomInt(charset.length)];
        }
        items.push(out);
      } else {
        const bytes = new Uint8Array(24);
        crypto.getRandomValues(bytes);
        const hex = Array.from(bytes)
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        items.push(n === 4 ? crypto.randomUUID() : `mb_${hex}`);
      }
    }
    setGenerated(items);
  }, [mode, wordCount, separator, pwLength, includeSymbols]);

  useEffect(() => {
    generateBatch();
  }, [generateBatch]);

  const handleCopy = async (val: string, idx: number) => {
    await navigator.clipboard.writeText(val);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  const entropy = estimateEntropyBits(auditInput || generated[0] || '');

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel="Export Batch (.txt)"
      onExport={() =>
        downloadBlob(
          new Blob([generated.join('\n')], { type: 'text/plain;charset=utf-8' }),
          'makebun-secrets.txt'
        )
      }
      statusMessage="Generated 100% locally with crypto.getRandomValues(). Nothing is stored or transmitted."
      controls={
        <div className="space-y-4">
          <ControlSection title="Generator Type">
            <div className="space-y-1.5">
              {(
                [
                  { id: 'passphrase', label: 'Diceware Passphrase' },
                  { id: 'password', label: 'Random Password' },
                  { id: 'secret', label: 'API Keys & UUIDs' },
                ] as { id: GenMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`w-full text-left px-3 py-2 border-[1.5px] font-mono text-xs font-bold cursor-pointer ${
                    mode === m.id
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </ControlSection>

          {mode === 'passphrase' && (
            <ControlSection title="Passphrase Options">
              <RangeControl
                label="Words"
                value={wordCount}
                min={3}
                max={10}
                onChange={setWordCount}
              />
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {['-', '.', '_'].map((sep) => (
                  <button
                    key={sep}
                    type="button"
                    onClick={() => setSeparator(sep)}
                    className={`py-1.5 border font-mono text-xs font-bold cursor-pointer ${
                      separator === sep
                        ? 'bg-[#059669] text-white border-[#059669]'
                        : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                    }`}
                  >
                    sep &quot;{sep}&quot;
                  </button>
                ))}
              </div>
            </ControlSection>
          )}

          {mode === 'password' && (
            <ControlSection title="Password Options">
              <RangeControl
                label="Length"
                value={pwLength}
                min={10}
                max={64}
                onChange={setPwLength}
              />
              <label className="flex items-center justify-between text-xs font-semibold pt-1 cursor-pointer">
                <span>Include Symbols</span>
                <input
                  type="checkbox"
                  checked={includeSymbols}
                  onChange={(e) => setIncludeSymbols(e.target.checked)}
                  className="accent-[#059669] w-4 h-4"
                />
              </label>
            </ControlSection>
          )}

          <ControlSection title="Entropy Meter">
            <div className="p-3 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-solid)] space-y-1">
              <div className="flex items-center justify-between font-mono text-xs font-bold">
                <span className="flex items-center gap-1.5 text-[#059669]">
                  <ShieldCheck className="w-4 h-4" /> Strength
                </span>
                <span>{entropy} bits</span>
              </div>
              <div className="text-[11px] text-[var(--bun-text-secondary)]">
                {entropy >= 80
                  ? 'Strong — resistant to offline brute-force.'
                  : entropy >= 50
                  ? 'Moderate — increase length for vaults/PDFs.'
                  : 'Weak — add more characters or words.'}
              </div>
            </div>
          </ControlSection>
        </div>
      }
    >
      <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div className="font-mono text-xs font-bold uppercase flex items-center gap-1.5 text-[#059669]">
            <KeyRound className="w-4 h-4" /> Cryptographic Output
          </div>
          <button
            type="button"
            onClick={generateBatch}
            className="px-3 py-1.5 bg-[#059669] text-white font-mono text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Regenerate
          </button>
        </div>

        <div className="space-y-2">
          {generated.map((item, idx) => (
            <div
              key={`${idx}-${item}`}
              className="flex items-center justify-between gap-3 p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)]"
            >
              <code className="font-mono text-sm font-bold break-all select-all">{item}</code>
              <button
                type="button"
                onClick={() => void handleCopy(item, idx)}
                className="shrink-0 px-2.5 py-1 border border-[var(--bun-border)] hover:border-[#059669] font-mono text-[11px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedIdx === idx ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedIdx === idx ? 'Copied' : 'Copy'}
              </button>
            </div>
          ))}
        </div>

        <div className="space-y-1.5 pt-2">
          <div className="font-mono text-[10px] font-bold uppercase text-[var(--bun-text-secondary)]">
            Offline Password Strength Auditor
          </div>
          <input
            type="text"
            value={auditInput}
            onChange={(e) => setAuditInput(e.target.value)}
            placeholder="Type or paste a password to estimate its entropy locally..."
            className="w-full p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs focus:outline-none focus:border-[#059669]"
          />
        </div>
      </div>
    </EditorShell>
  );
};
