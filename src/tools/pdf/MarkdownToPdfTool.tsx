import React, { useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

const SAMPLE_MD = `# Product Launch Checklist

Welcome to Makebun's browser-local Markdown to PDF exporter.

## Pre-Launch Verification
- Run full unit tests and production build
- Verify OpenGraph, sitemap.xml, and llms.txt endpoints
- Test checkout webhooks and transactional emails

> Everything runs locally in your browser — zero server uploads.

## Release Notes
Paste your README, resume, or SOP guide here to generate a clean multi-page PDF instantly.`;

function wrapText(text: string, maxWidth: number, fontSize: number, font: { widthOfTextAtSize: (t: string, s: number) => number }) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(test, fontSize) <= maxWidth) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export const MarkdownToPdfTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const [markdown, setMarkdown] = useState(SAMPLE_MD);
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [baseSize, setBaseSize] = useState(11);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Paste Markdown or a resume and export a clean multi-page PDF.'
  );

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const pdfDoc = await PDFDocument.create();
      const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const [pageW, pageH] = pageSize === 'a4' ? [595.28, 841.89] : [612, 792];
      const margin = 52;
      const maxW = pageW - margin * 2;
      const ink = rgb(0.07, 0.07, 0.07);
      const muted = rgb(0.35, 0.35, 0.4);

      let page = pdfDoc.addPage([pageW, pageH]);
      let y = pageH - margin;

      const ensureSpace = (needed: number) => {
        if (y - needed < margin) {
          page = pdfDoc.addPage([pageW, pageH]);
          y = pageH - margin;
        }
      };

      for (const rawLine of markdown.split('\n')) {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          y -= baseSize * 0.8;
          continue;
        }

        let font = regular;
        let size = baseSize;
        let color = ink;
        let xOffset = 0;
        let text = line;

        if (line.startsWith('# ')) {
          font = bold;
          size = baseSize * 1.9;
          text = line.slice(2);
          y -= 6;
        } else if (line.startsWith('## ')) {
          font = bold;
          size = baseSize * 1.35;
          text = line.slice(3);
          y -= 4;
        } else if (line.startsWith('### ')) {
          font = bold;
          size = baseSize * 1.15;
          text = line.slice(4);
        } else if (line.startsWith('- ') || line.startsWith('* ')) {
          text = `•  ${line.slice(2)}`;
          xOffset = 10;
        } else if (line.startsWith('> ')) {
          text = line.slice(2);
          color = muted;
          xOffset = 14;
        }

        const wrapped = wrapText(text, maxW - xOffset, size, font);
        for (const wLine of wrapped) {
          ensureSpace(size * 1.45);
          page.drawText(wLine, { x: margin + xOffset, y, size, font, color });
          y -= size * 1.45;
        }
      }

      const bytes = await pdfDoc.save();
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
        'document.pdf'
      );
      setStatusMessage(`Exported ${pdfDoc.getPageCount()}-page PDF.`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      exportLabel="Download Styled PDF"
      isExporting={isExporting}
      onExport={markdown.trim() ? handleExport : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Page Settings">
            <div className="flex gap-2">
              {(['a4', 'letter'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPageSize(sz)}
                  className={`flex-1 rounded-none border py-1.5 text-xs font-bold uppercase ${
                    pageSize === sz
                      ? 'border-[var(--bun-border)] bg-[#111111] text-white'
                      : 'border-[#E4E4E2] bg-white text-[#111111]'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
            <div className="mt-3">
              <RangeControl
                label="Body Size"
                value={baseSize}
                min={9}
                max={15}
                onChange={setBaseSize}
                unit="pt"
              />
            </div>
          </ControlSection>
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <textarea
          rows={18}
          value={markdown}
          onChange={(e) => setMarkdown(e.target.value)}
          placeholder="# Heading..."
          className="w-full rounded-none border-2 border-[var(--bun-border)] bg-white p-4 font-mono text-xs leading-relaxed text-[#111111]"
        />
        <div className="rounded-none border-2 border-[var(--bun-border)] bg-white p-6  space-y-2.5 text-xs text-[#111111]">
          {markdown.split('\n').map((line, idx) => {
            if (!line.trim()) return <div key={idx} className="h-2" />;
            if (line.startsWith('# '))
              return (
                <h1 key={idx} className="font-display text-2xl font-extrabold">
                  {line.slice(2)}
                </h1>
              );
            if (line.startsWith('## '))
              return (
                <h2 key={idx} className="font-display text-lg font-extrabold pt-1">
                  {line.slice(3)}
                </h2>
              );
            if (line.startsWith('### '))
              return (
                <h3 key={idx} className="font-display text-sm font-extrabold">
                  {line.slice(4)}
                </h3>
              );
            if (line.startsWith('- ') || line.startsWith('* '))
              return (
                <div key={idx} className="pl-3">
                  • {line.slice(2)}
                </div>
              );
            if (line.startsWith('> '))
              return (
                <blockquote
                  key={idx}
                  className="border-l-4 border-[#FF4F00] pl-3 italic text-[#52525B]"
                >
                  {line.slice(2)}
                </blockquote>
              );
            return (
              <p key={idx} className="leading-relaxed">
                {line}
              </p>
            );
          })}
        </div>
      </div>
    </EditorShell>
  );
};
