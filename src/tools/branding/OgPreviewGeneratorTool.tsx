import React, { useState } from 'react';
import { Check, Copy, Globe } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection } from '@/components/editor/SharedControls';
import { copyCanvasToClipboard, downloadBlob } from '@/engines/export-engine/imageExport';

export const OgPreviewGeneratorTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const [title, setTitle] = useState('One Studio. 171 Tools. Zero Servers.');
  const [description, setDescription] = useState(
    'Merge & redact PDFs, strip EXIF GPS, scrub PII & edit media 100% locally in your browser.'
  );
  const [domain, setDomain] = useState('makebun.site');
  const [badge, setBadge] = useState('OPEN SOURCE · MIT');
  const [accentColor, setAccentColor] = useState('#059669');
  const [copiedMeta, setCopiedMeta] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);

  const renderOgCanvas = (): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 630;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#0B0F0E';
    ctx.fillRect(0, 0, 1200, 630);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 1200; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 630);
      ctx.stroke();
    }
    for (let y = 0; y <= 630; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1200, y);
      ctx.stroke();
    }

    // Accent bar
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 1200, 14);

    // Badge
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 22px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(badge.toUpperCase(), 80, 130);

    // Title wrapped
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 64px Inter, system-ui, sans-serif';
    const words = title.split(' ');
    let line = '';
    let y = 225;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 1040) {
        ctx.fillText(line, 80, y);
        line = w;
        y += 78;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 80, y);

    // Description
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '30px Inter, system-ui, sans-serif';
    const dWords = description.split(' ');
    let dLine = '';
    let dy = Math.max(y + 70, 390);
    for (const w of dWords) {
      const test = dLine ? `${dLine} ${w}` : w;
      if (ctx.measureText(test).width > 1020) {
        ctx.fillText(dLine, 80, dy);
        dLine = w;
        dy += 42;
      } else {
        dLine = test;
      }
    }
    if (dLine) ctx.fillText(dLine, 80, dy);

    // Footer domain
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 26px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(domain, 80, 560);

    return c;
  };

  const metaHtml = `<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta property="og:image" content="https://${domain}/og-image.png" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${title}" />
<meta name="twitter:description" content="${description}" />`;

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel="Download OG PNG (1200×630)"
      onExport={() => {
        const c = renderOgCanvas();
        c.toBlob((blob) => {
          if (blob) downloadBlob(blob, 'og-image-1200x630.png');
        }, 'image/png');
      }}
      onCopyImage={async () => {
        await copyCanvasToClipboard(renderOgCanvas());
        setCopiedImage(true);
        setTimeout(() => setCopiedImage(false), 1600);
      }}
      copiedImage={copiedImage}
      statusMessage="Preview how your link looks on X & LinkedIn, and export a crisp 1200×630 OG card locally."
      controls={
        <div className="space-y-4">
          <ControlSection title="Card Content">
            <input
              type="text"
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              placeholder="Badge"
              className="w-full px-2.5 py-1.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs"
            />
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="OG Title"
              className="w-full px-2.5 py-1.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs"
            />
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="OG Description"
              className="w-full px-2.5 py-1.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs"
            />
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="yourdomain.com"
              className="w-full px-2.5 py-1.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs"
            />
          </ControlSection>
          <ControlSection title="Accent Color">
            <div className="flex gap-2">
              {['#059669', '#2563EB', '#E11D48', '#F59E0B', '#7C3AED'].map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setAccentColor(col)}
                  style={{ backgroundColor: col }}
                  className={`w-7 h-7 border-2 cursor-pointer ${
                    accentColor === col ? 'border-white ring-2 ring-black' : 'border-transparent'
                  }`}
                />
              ))}
            </div>
          </ControlSection>
        </div>
      }
    >
      <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5">
        {/* Live X / LinkedIn Card Preview */}
        <div className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] overflow-hidden max-w-xl mx-auto">
          <div
            className="p-6 text-white space-y-3"
            style={{ backgroundColor: '#0B0F0E', borderTop: `6px solid ${accentColor}` }}
          >
            <div className="font-mono text-[11px] font-bold uppercase" style={{ color: accentColor }}>
              {badge}
            </div>
            <div className="font-display font-extrabold text-xl sm:text-2xl leading-tight">
              {title}
            </div>
            <div className="text-xs text-zinc-400 leading-relaxed">{description}</div>
            <div className="font-mono text-[11px] font-bold pt-2" style={{ color: accentColor }}>
              {domain}
            </div>
          </div>
          <div className="px-4 py-2.5 border-t border-[var(--bun-border)] flex items-center gap-2 text-xs text-[var(--bun-text-secondary)]">
            <Globe className="w-3.5 h-3.5" />
            <span className="font-mono">{domain}</span>
          </div>
        </div>

        {/* Meta Tags */}
        <div className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold uppercase text-[#059669]">
              Generated Open Graph HTML Tags
            </span>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(metaHtml);
                setCopiedMeta(true);
                setTimeout(() => setCopiedMeta(false), 1600);
              }}
              className="px-2.5 py-1 border border-[var(--bun-border)] hover:border-[#059669] font-mono text-[10px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedMeta ? <Check className="w-3 h-3 text-[#059669]" /> : <Copy className="w-3 h-3" />}
              {copiedMeta ? 'Copied' : 'Copy HTML'}
            </button>
          </div>
          <pre className="p-3 bg-[var(--bun-surface-muted)] font-mono text-[11px] overflow-x-auto">
            {metaHtml}
          </pre>
        </div>
      </div>
    </EditorShell>
  );
};
