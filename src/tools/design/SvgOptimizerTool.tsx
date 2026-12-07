import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadSvgString, formatFileSize } from '@/engines/export-engine/imageExport';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
  <!-- Makebun sample icon -->
  <circle cx="60" cy="60" r="48" fill="#FDE68A" stroke="#171717" stroke-width="5" />
  <circle cx="44" cy="54" r="5" fill="#171717" />
  <circle cx="76" cy="54" r="5" fill="#171717" />
  <path d="M 46 72 Q 60 84 74 72" fill="none" stroke="#171717" stroke-width="5" stroke-linecap="round" />
</svg>`;

function optimizeSvgString(raw: string): string {
  return raw
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s+(data-name|id|xmlns:xlink|xml:space|enable-background)="[^"]*"/gi, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function svgToReactJsx(svg: string): string {
  const cleaned = optimizeSvgString(svg)
    .replace(/\bclass=/g, 'className=')
    .replace(/\bstroke-width=/g, 'strokeWidth=')
    .replace(/\bstroke-linecap=/g, 'strokeLinecap=')
    .replace(/\bstroke-linejoin=/g, 'strokeLinejoin=')
    .replace(/\bfill-rule=/g, 'fillRule=')
    .replace(/\bclip-rule=/g, 'clipRule=');
  return `export function CustomIcon(props: React.SVGProps<SVGSVGElement>) {\n  return (\n    ${cleaned.replace('<svg', '<svg {...props}')}\n  );\n}`;
}

export const SvgOptimizerTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const [rawSvg, setRawSvg] = useState(SAMPLE_SVG);
  const [copiedMode, setCopiedMode] = useState<'svg' | 'jsx' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop or paste any .svg file to minify and convert to React JSX.'
  );

  const optimized = useMemo(() => optimizeSvgString(rawSvg), [rawSvg]);
  const reactJsx = useMemo(() => svgToReactJsx(rawSvg), [rawSvg]);
  const rawBytes = new Blob([rawSvg]).size;
  const optBytes = new Blob([optimized]).size;
  const savingsPct = rawBytes > 0 ? Math.round(((rawBytes - optBytes) / rawBytes) * 100) : 0;

  const handleUpload = async (file: File) => {
    const text = await file.text();
    setRawSvg(text);
    setStatusMessage(`Loaded ${file.name} (${formatFileSize(file.size)})`);
  };

  const copyText = async (text: string, mode: 'svg' | 'jsx') => {
    await navigator.clipboard.writeText(text);
    setCopiedMode(mode);
    setStatusMessage(mode === 'jsx' ? 'Copied React JSX component!' : 'Copied optimized SVG!');
    setTimeout(() => setCopiedMode(null), 1500);
  };

  const controls = (
    <>
      <ControlSection title="Optimization">
        <div className="p-3 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/30 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-[var(--bun-text-secondary)]">Original</span>
            <span className="font-bold">{formatFileSize(rawBytes)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--bun-text-secondary)]">Minified</span>
            <span className="font-bold">{formatFileSize(optBytes)}</span>
          </div>
          <div className="flex justify-between pt-1 border-t border-[var(--bun-border)]/20">
            <span className="font-bold">Saved</span>
            <span className="font-extrabold text-[#16A34A]">-{Math.max(0, savingsPct)}%</span>
          </div>
        </div>
      </ControlSection>
      <ControlSection title="Quick Copy">
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => void copyText(optimized, 'svg')}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-none bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] text-xs font-bold hover:bg-[var(--bun-yellow)]"
          >
            {copiedMode === 'svg' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            Copy Minified SVG
          </button>
          <button
            type="button"
            onClick={() => void copyText(reactJsx, 'jsx')}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-none bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] text-xs font-bold hover:bg-[var(--bun-mint)]"
          >
            {copiedMode === 'jsx' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            Copy React TSX Component
          </button>
        </div>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      acceptFiles=".svg,image/svg+xml"
      exportLabel="Download Minified .svg"
      onExport={() => {
        downloadSvgString(optimized, 'makebun-optimized.svg');
        setStatusMessage('Downloaded makebun-optimized.svg');
      }}
      statusMessage={statusMessage}
      controls={controls}
    >
      <div className="w-full max-w-3xl grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-6 rounded-none bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] bun-shadow-md flex flex-col items-center justify-center min-h-[260px]">
          <div
            className="max-w-[200px] max-h-[200px]"
            dangerouslySetInnerHTML={{ __html: optimized }}
          />
        </div>
        <textarea
          value={rawSvg}
          onChange={(e) => setRawSvg(e.target.value)}
          className="w-full min-h-[260px] p-4 rounded-none bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] font-mono text-[11px]"
          placeholder="Paste raw SVG code here..."
        />
      </div>
    </EditorShell>
  );
};
