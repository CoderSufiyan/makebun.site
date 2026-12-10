import React, { useEffect, useState } from 'react';
import { PDFCheckBox, PDFDocument, PDFDropdown, PDFRadioGroup, PDFTextField } from 'pdf-lib';
import { CheckSquare, FileText, Lock, ShieldCheck } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

interface FormFieldItem {
  name: string;
  kind: 'text' | 'checkbox' | 'dropdown' | 'radio';
  value: string | boolean;
  options?: string[];
}

export const PdfFormFillerTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [fields, setFields] = useState<FormFieldItem[]>([]);
  const [flattenOnExport, setFlattenOnExport] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a fillable PDF (tax form, application, NDA) to edit form fields 100% locally.'
  );

  const loadPdf = async (file: File) => {
    setPdfFile(file);
    try {
      const buf = await file.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      const form = doc.getForm();
      const rawFields = form.getFields();

      const parsed: FormFieldItem[] = [];
      for (const f of rawFields) {
        const name = f.getName();
        if (f instanceof PDFTextField) {
          parsed.push({ name, kind: 'text', value: f.getText() ?? '' });
        } else if (f instanceof PDFCheckBox) {
          parsed.push({ name, kind: 'checkbox', value: f.isChecked() });
        } else if (f instanceof PDFDropdown) {
          parsed.push({
            name,
            kind: 'dropdown',
            value: f.getSelected()[0] ?? '',
            options: f.getOptions(),
          });
        } else if (f instanceof PDFRadioGroup) {
          parsed.push({
            name,
            kind: 'radio',
            value: f.getSelected() ?? '',
            options: f.getOptions(),
          });
        }
      }

      setFields(parsed);
      setStatusMessage(
        parsed.length > 0
          ? `Found ${parsed.length} fillable form field(s) in ${file.name}.`
          : `${file.name} has no AcroForm fields. Use Sign PDF or PDF Watermark to type onto flat PDFs.`
      );
    } catch {
      setFields([]);
      setStatusMessage('Could not read PDF form fields.');
    }
  };

  useEffect(() => {
    if (initialFile) void loadPdf(initialFile);
  }, [initialFile]);

  const handleExport = async () => {
    if (!pdfFile) return;
    setIsExporting(true);
    try {
      const buf = await pdfFile.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      const form = doc.getForm();

      for (const item of fields) {
        try {
          if (item.kind === 'text') {
            form.getTextField(item.name).setText(String(item.value));
          } else if (item.kind === 'checkbox') {
            const cb = form.getCheckBox(item.name);
            if (item.value) cb.check();
            else cb.uncheck();
          } else if (item.kind === 'dropdown' && item.value) {
            form.getDropdown(item.name).select(String(item.value));
          } else if (item.kind === 'radio' && item.value) {
            form.getRadioGroup(item.name).select(String(item.value));
          }
        } catch {
          // skip incompatible field updates
        }
      }

      if (flattenOnExport) {
        form.flatten();
      }

      const outBytes = await doc.save();
      const outName = pdfFile.name.replace(/\.pdf$/i, '') + '-filled.pdf';
      downloadBlob(new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }), outName);
      setStatusMessage(`Exported ${outName}${flattenOnExport ? ' (flattened)' : ''}!`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to save filled PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void loadPdf(f)}
      acceptFiles=".pdf,application/pdf"
      uploadLabel="Upload PDF"
      exportLabel="Download Filled PDF"
      isExporting={isExporting}
      onExport={pdfFile && fields.length > 0 ? () => void handleExport() : undefined}
      onReset={
        pdfFile
          ? () => {
              setPdfFile(null);
              setFields([]);
              setStatusMessage('Drop a fillable PDF to edit form fields locally.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Export Options">
            <label className="flex items-center justify-between p-2.5 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-solid)] cursor-pointer text-xs font-medium">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#059669]" />
                Flatten Fields (Read-Only)
              </span>
              <input
                type="checkbox"
                checked={flattenOnExport}
                onChange={(e) => setFlattenOnExport(e.target.checked)}
                className="accent-[#059669] w-4 h-4"
              />
            </label>
          </ControlSection>
          <ControlSection title="Summary">
            <div className="p-2.5 border border-[var(--bun-border)]/30 bg-[var(--bun-surface-solid)] font-mono text-xs flex justify-between">
              <span>Detected Fields</span>
              <span className="font-bold text-[#059669]">{fields.length}</span>
            </div>
          </ControlSection>
        </div>
      }
    >
      {!pdfFile ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop a Fillable PDF Form"
            subtitle="Auto-detects text inputs, checkboxes, dropdowns & radio groups — fill and export 100% locally."
            accept=".pdf,application/pdf"
            onFileSelect={(f) => void loadPdf(f)}
          />
        </div>
      ) : (
        <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-4">
          <div className="flex items-center justify-between p-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)]">
            <div className="flex items-center gap-2 font-mono text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-[#059669]" />
              <span>{pdfFile.name}</span>
            </div>
            <span className="font-mono text-xs text-[var(--bun-text-secondary)]">
              {fields.length} field(s)
            </span>
          </div>

          {fields.length === 0 ? (
            <div className="p-6 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-center space-y-2">
              <FileText className="w-6 h-6 mx-auto text-[var(--bun-text-secondary)]" />
              <div className="font-mono text-xs font-bold">No interactive AcroForm fields detected</div>
              <p className="text-xs text-[var(--bun-text-secondary)]">
                This PDF appears to be flat/scanned without embedded form fields.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {fields.map((field, idx) => (
                <div
                  key={`${field.name}-${idx}`}
                  className="p-3 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] space-y-1.5"
                >
                  <label className="block font-mono text-[11px] font-bold text-[var(--bun-text-secondary)]">
                    {field.name}
                  </label>

                  {field.kind === 'text' && (
                    <input
                      type="text"
                      value={String(field.value)}
                      onChange={(e) => {
                        const v = e.target.value;
                        setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, value: v } : f)));
                      }}
                      className="w-full px-2.5 py-1.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] font-mono text-xs focus:outline-none focus:border-[#059669]"
                    />
                  )}

                  {field.kind === 'checkbox' && (
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(field.value)}
                        onChange={(e) => {
                          const v = e.target.checked;
                          setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, value: v } : f)));
                        }}
                        className="accent-[#059669] w-4 h-4"
                      />
                      <CheckSquare className="w-3.5 h-3.5 text-[#059669]" />
                      <span>Checked</span>
                    </label>
                  )}

                  {(field.kind === 'dropdown' || field.kind === 'radio') && (
                    <select
                      value={String(field.value)}
                      onChange={(e) => {
                        const v = e.target.value;
                        setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, value: v } : f)));
                      }}
                      className="w-full px-2.5 py-1.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] font-mono text-xs focus:outline-none focus:border-[#059669]"
                    >
                      <option value="">-- Select --</option>
                      {(field.options ?? []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </EditorShell>
  );
};
