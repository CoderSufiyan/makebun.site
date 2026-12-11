import React, { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Check, Copy, FileText, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

interface ParsedDocBlock {
  kind: 'h1' | 'h2' | 'h3' | 'bullet' | 'paragraph' | 'table-row';
  text: string;
  cells?: string[];
}

function parseDocxXml(xmlText: string, relsMap: Record<string, string>): ParsedDocBlock[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const body = doc.getElementsByTagName('w:body')[0];
  if (!body) return [];

  const blocks: ParsedDocBlock[] = [];

  const readParagraphText = (pEl: Element): string => {
    let out = '';
    const children = Array.from(pEl.childNodes);
    for (const child of children) {
      if (child.nodeName === 'w:hyperlink') {
        const rId = (child as Element).getAttribute('r:id') ?? '';
        const href = relsMap[rId];
        const linkText = Array.from((child as Element).getElementsByTagName('w:t'))
          .map((t) => t.textContent ?? '')
          .join('');
        out += href ? `[${linkText}](${href})` : linkText;
      } else if (child.nodeName === 'w:r') {
        const rPr = (child as Element).getElementsByTagName('w:rPr')[0];
        const isBold = Boolean(rPr?.getElementsByTagName('w:b')[0]);
        const isItalic = Boolean(rPr?.getElementsByTagName('w:i')[0]);
        const txt = Array.from((child as Element).getElementsByTagName('w:t'))
          .map((t) => t.textContent ?? '')
          .join('');
        if (!txt) continue;
        if (isBold && txt.trim()) out += `**${txt}**`;
        else if (isItalic && txt.trim()) out += `*${txt}*`;
        else out += txt;
      }
    }
    return out.trim();
  };

  for (const node of Array.from(body.children)) {
    if (node.nodeName === 'w:p') {
      const text = readParagraphText(node);
      if (!text) continue;
      const pStyle = node.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') ?? '';
      const hasNumPr = Boolean(node.getElementsByTagName('w:numPr')[0]);

      if (/Heading1|Title/i.test(pStyle)) blocks.push({ kind: 'h1', text: text.replace(/\*\*/g, '') });
      else if (/Heading2|Subtitle/i.test(pStyle)) blocks.push({ kind: 'h2', text: text.replace(/\*\*/g, '') });
      else if (/Heading3/i.test(pStyle)) blocks.push({ kind: 'h3', text: text.replace(/\*\*/g, '') });
      else if (hasNumPr) blocks.push({ kind: 'bullet', text });
      else blocks.push({ kind: 'paragraph', text });
    } else if (node.nodeName === 'w:tbl') {
      const trs = Array.from(node.getElementsByTagName('w:tr'));
      for (const tr of trs) {
        const cells = Array.from(tr.getElementsByTagName('w:tc')).map((tc) =>
          Array.from(tc.getElementsByTagName('w:p'))
            .map(readParagraphText)
            .filter(Boolean)
            .join(' ')
        );
        if (cells.some(Boolean)) {
          blocks.push({ kind: 'table-row', text: cells.join(' | '), cells });
        }
      }
    }
  }

  return blocks;
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars) {
      if (cur) lines.push(cur);
      cur = w;
    } else {
      cur = cur ? `${cur} ${w}` : w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export const DocxConverterTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [docxFile, setDocxFile] = useState<File | null>(null);
  const [blocks, setBlocks] = useState<ParsedDocBlock[]>([]);
  const [view, setView] = useState<'preview' | 'markdown'>('preview');
  const [copied, setCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a Word (.docx) resume, contract, or report to convert to clean PDF or Markdown locally.'
  );

  const loadDocx = async (file: File) => {
    setDocxFile(file);
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const docXml = await zip.file('word/document.xml')?.async('string');
      if (!docXml) {
        setStatusMessage('Invalid .docx file (missing word/document.xml).');
        return;
      }

      const relsMap: Record<string, string> = {};
      const relsXml = await zip.file('word/_rels/document.xml.rels')?.async('string');
      if (relsXml) {
        const rDoc = new DOMParser().parseFromString(relsXml, 'application/xml');
        for (const rel of Array.from(rDoc.getElementsByTagName('Relationship'))) {
          const id = rel.getAttribute('Id');
          const target = rel.getAttribute('Target');
          if (id && target) relsMap[id] = target;
        }
      }

      const parsed = parseDocxXml(docXml, relsMap);
      setBlocks(parsed);
      setStatusMessage(`Parsed ${file.name} (${parsed.length} blocks) 100% locally.`);
    } catch {
      setStatusMessage('Could not read .docx file. Make sure it is a valid Word (.docx) document.');
    }
  };

  useEffect(() => {
    if (initialFile) void loadDocx(initialFile);
  }, [initialFile]);

  const markdownText = useMemo(
    () =>
      blocks
        .map((b) => {
          if (b.kind === 'h1') return `# ${b.text}`;
          if (b.kind === 'h2') return `## ${b.text}`;
          if (b.kind === 'h3') return `### ${b.text}`;
          if (b.kind === 'bullet') return `- ${b.text}`;
          if (b.kind === 'table-row') return `| ${b.cells?.join(' | ') ?? b.text} |`;
          return b.text;
        })
        .join('\n\n'),
    [blocks]
  );

  const wordCount = useMemo(
    () => markdownText.split(/\s+/).filter(Boolean).length,
    [markdownText]
  );

  const handleExportPdf = async () => {
    if (blocks.length === 0 || !docxFile) return;
    setIsExporting(true);
    try {
      const pdfDoc = await PDFDocument.create();
      const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const pageW = 612;
      const pageH = 792;
      const margin = 52;
      let page = pdfDoc.addPage([pageW, pageH]);
      let y = pageH - margin;

      const ensure = (h: number) => {
        if (y - h < margin) {
          page = pdfDoc.addPage([pageW, pageH]);
          y = pageH - margin;
        }
      };

      for (const b of blocks) {
        const plain = b.text.replace(/\*\*/g, '').replace(/\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
        if (b.kind === 'h1') {
          ensure(28);
          y -= 6;
          page.drawText(plain, { x: margin, y, size: 18, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
          y -= 24;
        } else if (b.kind === 'h2') {
          ensure(22);
          y -= 4;
          page.drawText(plain, { x: margin, y, size: 14, font: fontBold, color: rgb(0.02, 0.59, 0.41) });
          y -= 18;
        } else if (b.kind === 'h3') {
          ensure(18);
          page.drawText(plain, { x: margin, y, size: 11.5, font: fontBold, color: rgb(0.15, 0.2, 0.28) });
          y -= 16;
        } else {
          const prefix = b.kind === 'bullet' ? '• ' : '';
          const lines = wrapLines(prefix + plain, 84);
          for (const line of lines) {
            ensure(14);
            page.drawText(line, {
              x: b.kind === 'bullet' ? margin + 12 : margin,
              y,
              size: 10.5,
              font: fontReg,
              color: rgb(0.12, 0.16, 0.23),
            });
            y -= 14;
          }
          y -= 4;
        }
      }

      const bytes = await pdfDoc.save();
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
        docxFile.name.replace(/\.docx$/i, '') + '.pdf'
      );
      setStatusMessage('Exported selectable-text PDF locally!');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void loadDocx(f)}
      acceptFiles=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      uploadLabel="Upload .DOCX"
      exportLabel="Download PDF"
      isExporting={isExporting}
      onExport={blocks.length > 0 ? () => void handleExportPdf() : undefined}
      onReset={
        docxFile
          ? () => {
              setDocxFile(null);
              setBlocks([]);
              setStatusMessage('Drop a Word (.docx) file to convert locally.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="View Mode">
            <div className="grid grid-cols-2 gap-1.5">
              {(['preview', 'markdown'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`py-2 border text-xs font-semibold capitalize cursor-pointer ${
                    view === v
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </ControlSection>

          {blocks.length > 0 && (
            <>
              <ControlSection title="Document Stats">
                <div className="p-2.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[var(--bun-text-secondary)]">Words</span>
                    <span className="font-bold">{wordCount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--bun-text-secondary)]">Blocks</span>
                    <span className="font-bold">{blocks.length}</span>
                  </div>
                </div>
              </ControlSection>

              <ControlSection title="Other Exports">
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      new Blob([markdownText], { type: 'text/markdown;charset=utf-8' }),
                      docxFile!.name.replace(/\.docx$/i, '') + '.md'
                    )
                  }
                  className="w-full py-2 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] text-xs font-semibold cursor-pointer"
                >
                  Download Markdown (.md)
                </button>
              </ControlSection>
            </>
          )}
        </div>
      }
    >
      {!docxFile ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop a Word (.docx) Document"
            subtitle="Convert resumes, contracts, and reports to clean PDF or Markdown 100% locally — zero uploads."
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onFileSelect={(f) => void loadDocx(f)}
          />
        </div>
      ) : (
        <div className="p-4 sm:p-6 max-w-4xl mx-auto w-full space-y-4">
          <div className="flex items-center justify-between p-3 border border-[var(--bun-border)] rounded-xl bg-[var(--bun-surface-solid)]">
            <div className="flex items-center gap-2 text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-[#059669]" />
              <span>{docxFile.name}</span>
            </div>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(markdownText);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="px-3 py-1 border border-[var(--bun-border)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied Markdown' : 'Copy Markdown'}
            </button>
          </div>

          {view === 'preview' ? (
            <div className="border border-[var(--bun-border)] rounded-xl bg-white text-slate-900 p-6 sm:p-10 space-y-3 shadow-sm max-h-[600px] overflow-y-auto">
              {blocks.map((b, i) => {
                const plain = b.text.replace(/\*\*/g, '').replace(/\*/g, '');
                if (b.kind === 'h1') return <h1 key={i} className="text-2xl font-extrabold">{plain}</h1>;
                if (b.kind === 'h2') return <h2 key={i} className="text-lg font-bold text-[#059669] pt-2">{plain}</h2>;
                if (b.kind === 'h3') return <h3 key={i} className="text-sm font-bold pt-1">{plain}</h3>;
                if (b.kind === 'bullet') return <div key={i} className="flex gap-2 pl-3 text-sm"><span>•</span><span>{plain}</span></div>;
                if (b.kind === 'table-row') {
                  return (
                    <div key={i} className="grid grid-flow-col auto-cols-fr gap-2 p-2 bg-slate-50 border border-slate-200 text-xs">
                      {(b.cells ?? [plain]).map((c, ci) => <span key={ci}>{c}</span>)}
                    </div>
                  );
                }
                return <p key={i} className="text-sm leading-relaxed text-slate-700">{plain}</p>;
              })}
              {blocks.length === 0 && (
                <div className="text-center text-xs text-slate-500 py-8">
                  <FileText className="w-6 h-6 mx-auto mb-2" />
                  No readable paragraphs found in this .docx file.
                </div>
              )}
            </div>
          ) : (
            <textarea
              readOnly
              rows={20}
              value={markdownText}
              className="w-full p-4 border border-[var(--bun-border)] rounded-xl bg-[var(--bun-surface-solid)] font-mono text-xs focus:outline-none"
            />
          )}
        </div>
      )}
    </EditorShell>
  );
};
