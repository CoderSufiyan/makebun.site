import React, { useEffect, useMemo, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Check, Copy, FileSpreadsheet, Table } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface TextToken {
  str: string;
  x: number;
  y: number;
}

function escapeCsvCell(val: string): string {
  if (/[",\n\r]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export const PdfTableExtractorTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [selectedPage, setSelectedPage] = useState<'all' | number>('all');
  const [rowTolerance, setRowTolerance] = useState(5);
  const [colGapThreshold, setColGapThreshold] = useState(14);
  const [firstRowHeader, setFirstRowHeader] = useState(true);
  const [rows, setRows] = useState<string[][]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a bank statement, invoice, or report PDF to extract tables into clean CSV / JSON locally.'
  );

  const extractTables = async (file: File, pageChoice: 'all' | number, yTol: number, xGap: number) => {
    setIsExtracting(true);
    setStatusMessage(`Scanning ${file.name} text coordinates locally...`);
    try {
      const buf = await file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      setPageCount(doc.numPages);

      const pageIndices =
        pageChoice === 'all'
          ? Array.from({ length: doc.numPages }, (_, i) => i + 1)
          : [Math.min(doc.numPages, Math.max(1, pageChoice))];

      const extractedRows: string[][] = [];

      for (const pNum of pageIndices) {
        const page = await doc.getPage(pNum);
        const content = await page.getTextContent();
        const tokens: TextToken[] = [];

        for (const item of content.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const tr = item.transform as number[];
          tokens.push({ str: item.str.trim(), x: tr[4], y: tr[5] });
        }

        // Group into visual rows by Y coordinate (top-to-bottom)
        tokens.sort((a, b) => b.y - a.y || a.x - b.x);
        const rowGroups: TextToken[][] = [];
        for (const tok of tokens) {
          const lastGroup = rowGroups[rowGroups.length - 1];
          if (lastGroup && Math.abs(lastGroup[0].y - tok.y) <= yTol) {
            lastGroup.push(tok);
          } else {
            rowGroups.push([tok]);
          }
        }

        // Convert each row group into column cells by X-gap clustering
        for (const group of rowGroups) {
          group.sort((a, b) => a.x - b.x);
          const cells: string[] = [];
          let curCell = group[0].str;
          let prevEndEstimate = group[0].x + group[0].str.length * 4.5;

          for (let i = 1; i < group.length; i++) {
            const tok = group[i];
            const gap = tok.x - prevEndEstimate;
            if (gap > xGap) {
              cells.push(curCell.trim());
              curCell = tok.str;
            } else {
              curCell += ` ${tok.str}`;
            }
            prevEndEstimate = Math.max(prevEndEstimate, tok.x + tok.str.length * 4.5);
          }
          cells.push(curCell.trim());
          if (cells.length >= 2 || cells[0].length > 0) {
            extractedRows.push(cells);
          }
        }
      }

      // Normalize column count across rows
      const maxCols = extractedRows.reduce((m, r) => Math.max(m, r.length), 0);
      const normalized = extractedRows.map((r) =>
        Array.from({ length: maxCols }, (_, idx) => r[idx] ?? '')
      );

      setRows(normalized);
      setStatusMessage(
        `Extracted ${normalized.length} row(s) × ${maxCols} column(s) locally. Click any cell to edit.`
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to extract PDF tables.');
    } finally {
      setIsExtracting(false);
    }
  };

  const loadFile = (f: File) => {
    setPdfFile(f);
    setSelectedPage('all');
    void extractTables(f, 'all', rowTolerance, colGapThreshold);
  };

  useEffect(() => {
    if (initialFile) loadFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const csvString = useMemo(
    () => rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n'),
    [rows]
  );

  const handleExportJson = () => {
    if (rows.length === 0) return;
    const headers = firstRowHeader
      ? rows[0].map((h, i) => h || `col_${i + 1}`)
      : rows[0].map((_, i) => `col_${i + 1}`);
    const dataRows = firstRowHeader ? rows.slice(1) : rows;
    const json = dataRows.map((r) =>
      Object.fromEntries(headers.map((h, i) => [h, r[i] ?? '']))
    );
    downloadBlob(
      new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' }),
      (pdfFile?.name.replace(/\.pdf$/i, '') ?? 'table') + '.json'
    );
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={loadFile}
      acceptFiles=".pdf,application/pdf"
      uploadLabel="Upload PDF"
      exportLabel="Download CSV"
      isExporting={isExtracting}
      onExport={
        rows.length > 0
          ? () =>
              downloadBlob(
                new Blob([csvString], { type: 'text/csv;charset=utf-8' }),
                (pdfFile?.name.replace(/\.pdf$/i, '') ?? 'extracted') + '.csv'
              )
          : undefined
      }
      onReset={
        pdfFile
          ? () => {
              setPdfFile(null);
              setRows([]);
              setPageCount(0);
              setStatusMessage('Drop a bank statement, invoice, or report PDF to extract tables.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Table Detection Tuning">
            <RangeControl
              label="Row Y-Tolerance"
              value={rowTolerance}
              min={2}
              max={15}
              unit="px"
              onChange={(v) => {
                setRowTolerance(v);
                if (pdfFile) void extractTables(pdfFile, selectedPage, v, colGapThreshold);
              }}
            />
            <RangeControl
              label="Column Split Gap"
              value={colGapThreshold}
              min={4}
              max={45}
              unit="px"
              onChange={(v) => {
                setColGapThreshold(v);
                if (pdfFile) void extractTables(pdfFile, selectedPage, rowTolerance, v);
              }}
            />
            <label className="flex items-center justify-between text-xs font-semibold pt-1 cursor-pointer">
              <span>First Row is Header</span>
              <input
                type="checkbox"
                checked={firstRowHeader}
                onChange={(e) => setFirstRowHeader(e.target.checked)}
                className="accent-[#059669] w-4 h-4"
              />
            </label>
          </ControlSection>

          {pageCount > 1 && (
            <ControlSection title="Page Filter">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPage('all');
                    if (pdfFile) void extractTables(pdfFile, 'all', rowTolerance, colGapThreshold);
                  }}
                  className={`px-2.5 py-1 border text-xs font-semibold cursor-pointer ${
                    selectedPage === 'all'
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                  }`}
                >
                  All ({pageCount})
                </button>
                {Array.from({ length: Math.min(pageCount, 12) }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setSelectedPage(p);
                      if (pdfFile) void extractTables(pdfFile, p, rowTolerance, colGapThreshold);
                    }}
                    className={`px-2.5 py-1 border text-xs font-semibold cursor-pointer ${
                      selectedPage === p
                        ? 'bg-[#059669] text-white border-[#059669]'
                        : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                    }`}
                  >
                    P{p}
                  </button>
                ))}
              </div>
            </ControlSection>
          )}

          {rows.length > 0 && (
            <ControlSection title="Additional Exports">
              <button
                type="button"
                onClick={handleExportJson}
                className="w-full py-2 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] text-xs font-semibold cursor-pointer"
              >
                Download JSON
              </button>
            </ControlSection>
          )}
        </div>
      }
    >
      {!pdfFile ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop a PDF Statement or Invoice"
            subtitle="Reconstructs tables from PDF text coordinates into editable CSV & JSON — zero financial uploads."
            accept=".pdf,application/pdf"
            onFileSelect={loadFile}
          />
        </div>
      ) : (
        <div className="p-4 sm:p-6 w-full max-w-5xl mx-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
              <span>{pdfFile.name}</span>
              <span className="text-[var(--bun-text-secondary)] font-normal">
                ({rows.length} rows)
              </span>
            </div>
            {rows.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(csvString);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="px-3 py-1.5 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied CSV' : 'Copy CSV'}
              </button>
            )}
          </div>

          {rows.length > 0 ? (
            <div className="border border-[var(--bun-border)] rounded-xl bg-[var(--bun-surface-solid)] overflow-auto max-h-[540px]">
              <table className="w-full text-left border-collapse text-xs">
                <tbody>
                  {rows.slice(0, 250).map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className={
                        rIdx === 0 && firstRowHeader
                          ? 'bg-[var(--bun-surface-muted)] font-bold sticky top-0'
                          : 'border-t border-[var(--bun-border)]/50 hover:bg-[var(--bun-surface-muted)]/40'
                      }
                    >
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="p-1.5 border-r border-[var(--bun-border)]/30 min-w-[90px]">
                          <input
                            type="text"
                            value={cell}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRows((prev) =>
                                prev.map((r, ri) =>
                                  ri === rIdx ? r.map((c, ci) => (ci === cIdx ? val : c)) : r
                                )
                              );
                            }}
                            className="w-full bg-transparent px-1 py-0.5 focus:outline-none focus:bg-[#059669]/10"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            !isExtracting && (
              <div className="p-8 border border-[var(--bun-border)] rounded-xl bg-[var(--bun-surface-solid)] text-center space-y-2">
                <Table className="w-6 h-6 mx-auto text-[var(--bun-text-secondary)]" />
                <p className="text-xs text-[var(--bun-text-secondary)]">
                  No selectable text found. If this is a scanned image PDF, run <strong>Local OCR</strong> first.
                </p>
              </div>
            )
          )}
        </div>
      )}
    </EditorShell>
  );
};
