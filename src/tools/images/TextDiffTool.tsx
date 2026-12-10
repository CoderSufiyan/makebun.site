import React, { useMemo, useState } from 'react';
import { Columns2 } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

interface DiffRow {
  type: 'same' | 'added' | 'removed';
  text: string;
}

function computeLineDiff(aText: string, bText: string, ignoreWhitespace: boolean): DiffRow[] {
  const aLines = aText.split('\n');
  const bLines = bText.split('\n');
  const norm = (s: string) => (ignoreWhitespace ? s.trim() : s);

  const m = aLines.length;
  const n = bLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (norm(aLines[i]) === norm(bLines[j])) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (norm(aLines[i]) === norm(bLines[j])) {
      rows.push({ type: 'same', text: bLines[j] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: 'removed', text: aLines[i] });
      i++;
    } else {
      rows.push({ type: 'added', text: bLines[j] });
      j++;
    }
  }
  while (i < m) rows.push({ type: 'removed', text: aLines[i++] });
  while (j < n) rows.push({ type: 'added', text: bLines[j++] });
  return rows;
}

export const TextDiffTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const [left, setLeft] = useState('{\n  "port": 3000,\n  "auth": "cookie",\n  "debug": true\n}');
  const [right, setRight] = useState('{\n  "port": 8080,\n  "auth": "jwt",\n  "debug": true,\n  "rateLimit": 100\n}');
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);

  const rows = useMemo(
    () => computeLineDiff(left, right, ignoreWhitespace),
    [left, right, ignoreWhitespace]
  );

  const addedCount = rows.filter((r) => r.type === 'added').length;
  const removedCount = rows.filter((r) => r.type === 'removed').length;

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel="Export Unified Diff (.patch)"
      onExport={() => {
        const patch = rows
          .map((r) => `${r.type === 'added' ? '+' : r.type === 'removed' ? '-' : ' '} ${r.text}`)
          .join('\n');
        downloadBlob(new Blob([patch], { type: 'text/plain;charset=utf-8' }), 'changes.diff');
      }}
      statusMessage={`+${addedCount} added, -${removedCount} removed — 100% browser-local diffing.`}
      controls={
        <div className="space-y-4">
          <ControlSection title="Diff Options">
            <label className="flex items-center justify-between text-xs font-semibold cursor-pointer">
              <span>Ignore Leading/Trailing Spaces</span>
              <input
                type="checkbox"
                checked={ignoreWhitespace}
                onChange={(e) => setIgnoreWhitespace(e.target.checked)}
                className="accent-[#059669] w-4 h-4"
              />
            </label>
          </ControlSection>
          <ControlSection title="Stats">
            <div className="p-2.5 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-solid)] font-mono text-xs space-y-1">
              <div className="text-[#059669] font-bold">+{addedCount} line(s) added</div>
              <div className="text-rose-600 font-bold">-{removedCount} line(s) removed</div>
            </div>
          </ControlSection>
        </div>
      }
    >
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-4">
        <div className="font-mono text-xs font-bold uppercase flex items-center gap-1.5 text-[#059669]">
          <Columns2 className="w-4 h-4" /> Text, JSON &amp; Config Diff
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea
            rows={10}
            value={left}
            onChange={(e) => setLeft(e.target.value)}
            placeholder="Original text / JSON / .env..."
            className="w-full p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs focus:outline-none focus:border-[#059669]"
          />
          <textarea
            rows={10}
            value={right}
            onChange={(e) => setRight(e.target.value)}
            placeholder="Modified text / JSON / .env..."
            className="w-full p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs focus:outline-none focus:border-[#059669]"
          />
        </div>

        <div className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs divide-y divide-[var(--bun-border)]/10 max-h-80 overflow-y-auto">
          {rows.map((r, i) => (
            <div
              key={i}
              className={`px-3 py-1 whitespace-pre-wrap ${
                r.type === 'added'
                  ? 'bg-[#059669]/15 text-[#059669]'
                  : r.type === 'removed'
                  ? 'bg-rose-500/15 text-rose-600'
                  : 'text-[var(--bun-text-secondary)]'
              }`}
            >
              <span className="inline-block w-5 select-none font-bold">
                {r.type === 'added' ? '+' : r.type === 'removed' ? '-' : ' '}
              </span>
              {r.text}
            </div>
          ))}
        </div>
      </div>
    </EditorShell>
  );
};
