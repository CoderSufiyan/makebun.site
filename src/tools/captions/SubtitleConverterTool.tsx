import React, { useEffect, useMemo, useState } from 'react';
import { Captions, Check, Copy, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

interface SubCue {
  start: number;
  end: number;
  text: string;
}

function parseTs(ts: string): number {
  const parts = ts.trim().replace(',', '.').split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function formatTs(sec: number, sep: ',' | '.'): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const whole = Math.floor(rem);
  const ms = Math.round((rem - whole) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}${sep}${String(ms).padStart(3, '0')}`;
}

function parseCues(raw: string): SubCue[] {
  const blocks = raw.replace(/\r\n/g, '\n').split(/\n\s*\n/);
  const out: SubCue[] = [];
  for (const b of blocks) {
    const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
    const tIdx = lines.findIndex((l) => l.includes('-->'));
    if (tIdx === -1) continue;
    const [a, c] = lines[tIdx].split('-->');
    const text = lines.slice(tIdx + 1).join('\n');
    if (a && c && text) out.push({ start: parseTs(a), end: parseTs(c.split(' ')[0]), text });
  }
  return out;
}

const SAMPLE_CAPTIONS = `1
00:00:01,000 --> 00:00:04,200
Welcome to Makebun — 100% browser-local tools.

2
00:00:04,500 --> 00:00:08,100
Convert SRT to VTT or shift out-of-sync timestamps.`;

export const SubtitleConverterTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [rawInput, setRawInput] = useState(SAMPLE_CAPTIONS);
  const [targetFormat, setTargetFormat] = useState<'srt' | 'vtt' | 'txt'>('vtt');
  const [shiftSec, setShiftSec] = useState(0);
  const [stripTags, setStripTags] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialFile) {
      void initialFile.text().then(setRawInput);
    }
  }, [initialFile]);

  const cues = useMemo(() => parseCues(rawInput), [rawInput]);

  const converted = useMemo(() => {
    const shifted = cues.map((c) => ({
      start: Math.max(0, c.start + shiftSec),
      end: Math.max(0.1, c.end + shiftSec),
      text: stripTags ? c.text.replace(/<[^>]+>/g, '') : c.text,
    }));

    if (targetFormat === 'txt') {
      return shifted.map((c) => c.text).join('\n');
    }
    if (targetFormat === 'vtt') {
      return (
        'WEBVTT\n\n' +
        shifted
          .map((c) => `${formatTs(c.start, '.')} --> ${formatTs(c.end, '.')}\n${c.text}`)
          .join('\n\n')
      );
    }
    return shifted
      .map((c, idx) => `${idx + 1}\n${formatTs(c.start, ',')} --> ${formatTs(c.end, ',')}\n${c.text}`)
      .join('\n\n');
  }, [cues, targetFormat, shiftSec, stripTags]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(converted);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={async (f) => setRawInput(await f.text())}
      acceptFiles=".srt,.vtt,.txt"
      uploadLabel="Upload .SRT / .VTT"
      exportLabel={`Download .${targetFormat.toUpperCase()}`}
      onExport={
        converted
          ? () =>
              downloadBlob(
                new Blob([converted], { type: 'text/plain;charset=utf-8' }),
                `subtitles.${targetFormat}`
              )
          : undefined
      }
      statusMessage={`Parsed ${cues.length} subtitle cue(s). Shift timestamps or convert format locally.`}
      controls={
        <div className="space-y-4">
          <ControlSection title="Target Format">
            <div className="grid grid-cols-3 gap-1.5">
              {(['srt', 'vtt', 'txt'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setTargetFormat(fmt)}
                  className={`py-2 border-[1.5px] font-mono text-xs font-bold uppercase cursor-pointer ${
                    targetFormat === fmt
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                  }`}
                >
                  .{fmt}
                </button>
              ))}
            </div>
          </ControlSection>

          <ControlSection title="Sync Adjustment">
            <RangeControl
              label="Time Shift"
              value={shiftSec}
              min={-30}
              max={30}
              step={0.5}
              unit="s"
              onChange={setShiftSec}
            />
            <label className="flex items-center justify-between text-xs font-semibold pt-1 cursor-pointer">
              <span>Strip HTML Tags (&lt;i&gt;, &lt;b&gt;)</span>
              <input
                type="checkbox"
                checked={stripTags}
                onChange={(e) => setStripTags(e.target.checked)}
                className="accent-[#059669] w-4 h-4"
              />
            </label>
          </ControlSection>
        </div>
      }
    >
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-bold uppercase flex items-center gap-1.5 text-[#059669]">
            <Captions className="w-4 h-4" /> Subtitle Converter &amp; Time-Shifter
          </span>
          <label className="px-3 py-1.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] font-mono text-[11px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Load File
            <input
              type="file"
              accept=".srt,.vtt,.txt"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setRawInput(await f.text());
              }}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <textarea
            rows={16}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder="Paste .srt or .vtt content here..."
            className="w-full p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs focus:outline-none focus:border-[#059669]"
          />
          <div className="space-y-1.5">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="px-2.5 py-1 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] font-mono text-[10px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-[#059669]" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy Output'}
              </button>
            </div>
            <textarea
              readOnly
              rows={15}
              value={converted}
              className="w-full p-3 border-[1.5px] border-[#059669]/50 bg-[var(--bun-surface-muted)] font-mono text-xs focus:outline-none"
            />
          </div>
        </div>
      </div>
    </EditorShell>
  );
};
