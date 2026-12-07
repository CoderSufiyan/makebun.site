import React, { useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Plus, Trash2 } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob } from '@/engines/export-engine/imageExport';

interface LineItem {
  id: string;
  description: string;
  qty: number;
  price: number;
}

export const InvoiceGeneratorTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const [invoiceNo, setInvoiceNo] = useState('INV-2026-001');
  const [issueDate, setIssueDate] = useState('2026-12-06');
  const [dueDate, setDueDate] = useState('2026-12-20');
  const [currency, setCurrency] = useState('$');
  const [fromName, setFromName] = useState('Makebun Studio');
  const [fromDetails, setFromDetails] = useState('hello@makebun.site\nSurat, India');
  const [toName, setToName] = useState('Acme Corp');
  const [toDetails, setToDetails] = useState('billing@acme.com\nSan Francisco, CA');
  const [taxPct, setTaxPct] = useState(0);
  const [discountPct, setDiscountPct] = useState(0);
  const [notes, setNotes] = useState('Thank you for your business! Payment due within 14 days.');
  const [items, setItems] = useState<LineItem[]>([
    { id: '1', description: 'Product Design & Interactive Prototype', qty: 1, price: 1200 },
    { id: '2', description: 'Frontend Engineering Sprint', qty: 2, price: 450 },
  ]);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Edit your invoice details and export a crisp A4 PDF instantly.'
  );

  const subtotal = items.reduce((acc, it) => acc + it.qty * it.price, 0);
  const discountAmt = (subtotal * discountPct) / 100;
  const taxable = Math.max(0, subtotal - discountAmt);
  const taxAmt = (taxable * taxPct) / 100;
  const total = taxable + taxAmt;

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const pdfDoc = await PDFDocument.create();
      const page = pdfDoc.addPage([595.28, 841.89]); // A4
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const ink = rgb(0.07, 0.07, 0.07);
      const muted = rgb(0.4, 0.4, 0.44);

      page.drawRectangle({ x: 0, y: 760, width: 595.28, height: 82, color: ink });
      page.drawText('INVOICE', { x: 48, y: 798, size: 24, font: bold, color: rgb(1, 0.87, 0) });
      page.drawText(invoiceNo, { x: 48, y: 778, size: 11, font, color: rgb(1, 1, 1) });
      page.drawText(`Issued: ${issueDate}`, { x: 410, y: 804, size: 10, font, color: rgb(1, 1, 1) });
      page.drawText(`Due: ${dueDate}`, { x: 410, y: 786, size: 10, font, color: rgb(1, 1, 1) });

      let y = 720;
      page.drawText('FROM', { x: 48, y, size: 9, font: bold, color: muted });
      page.drawText('BILL TO', { x: 320, y, size: 9, font: bold, color: muted });
      y -= 16;
      page.drawText(fromName, { x: 48, y, size: 12, font: bold, color: ink });
      page.drawText(toName, { x: 320, y, size: 12, font: bold, color: ink });
      y -= 15;
      fromDetails.split('\n').forEach((line, idx) => {
        page.drawText(line, { x: 48, y: y - idx * 13, size: 9.5, font, color: muted });
      });
      toDetails.split('\n').forEach((line, idx) => {
        page.drawText(line, { x: 320, y: y - idx * 13, size: 9.5, font, color: muted });
      });

      y -= 65;
      page.drawRectangle({ x: 48, y: y - 4, width: 499, height: 22, color: rgb(0.95, 0.95, 0.94) });
      page.drawText('DESCRIPTION', { x: 56, y: y + 3, size: 9, font: bold, color: ink });
      page.drawText('QTY', { x: 360, y: y + 3, size: 9, font: bold, color: ink });
      page.drawText('PRICE', { x: 420, y: y + 3, size: 9, font: bold, color: ink });
      page.drawText('TOTAL', { x: 490, y: y + 3, size: 9, font: bold, color: ink });

      y -= 24;
      for (const it of items) {
        page.drawText(it.description.slice(0, 52), { x: 56, y, size: 10, font, color: ink });
        page.drawText(String(it.qty), { x: 365, y, size: 10, font, color: ink });
        page.drawText(`${currency}${it.price.toFixed(2)}`, { x: 420, y, size: 10, font, color: ink });
        page.drawText(`${currency}${(it.qty * it.price).toFixed(2)}`, {
          x: 490,
          y,
          size: 10,
          font: bold,
          color: ink,
        });
        y -= 22;
      }

      y -= 16;
      page.drawText(`Subtotal: ${currency}${subtotal.toFixed(2)}`, { x: 400, y, size: 10, font, color: muted });
      if (discountPct > 0) {
        y -= 16;
        page.drawText(`Discount (${discountPct}%): -${currency}${discountAmt.toFixed(2)}`, {
          x: 400,
          y,
          size: 10,
          font,
          color: muted,
        });
      }
      if (taxPct > 0) {
        y -= 16;
        page.drawText(`Tax (${taxPct}%): ${currency}${taxAmt.toFixed(2)}`, {
          x: 400,
          y,
          size: 10,
          font,
          color: muted,
        });
      }
      y -= 24;
      page.drawRectangle({ x: 390, y: y - 8, width: 157, height: 28, color: rgb(1, 0.87, 0) });
      page.drawText(`TOTAL: ${currency}${total.toFixed(2)}`, {
        x: 400,
        y: y + 1,
        size: 12,
        font: bold,
        color: ink,
      });

      if (notes.trim()) {
        page.drawText(notes.slice(0, 95), { x: 48, y: 72, size: 9.5, font, color: muted });
      }

      const bytes = await pdfDoc.save();
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
        `${invoiceNo.toLowerCase()}.pdf`
      );
      setStatusMessage(`Exported ${invoiceNo}.pdf`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      exportLabel="Download Invoice PDF"
      isExporting={isExporting}
      onExport={handleExport}
      controls={
        <div className="space-y-4">
          <ControlSection title="Invoice Meta">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                className="rounded-none border border-[#E4E4E2] px-2.5 py-1.5 text-xs font-bold"
              />
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="rounded-none border border-[#E4E4E2] px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="$">USD ($)</option>
                <option value="€">EUR (€)</option>
                <option value="£">GBP (£)</option>
                <option value="₹">INR (₹)</option>
              </select>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="rounded-none border border-[#E4E4E2] px-2 py-1.5 text-xs"
              />
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-none border border-[#E4E4E2] px-2 py-1.5 text-xs"
              />
            </div>
          </ControlSection>
          <ControlSection title="Tax & Discount">
            <RangeControl label="Tax" value={taxPct} min={0} max={30} onChange={setTaxPct} unit="%" />
            <RangeControl
              label="Discount"
              value={discountPct}
              min={0}
              max={50}
              onChange={setDiscountPct}
              unit="%"
            />
          </ControlSection>
        </div>
      }
    >
      <div className="mx-auto max-w-2xl rounded-none border-2 border-[var(--bun-border)] bg-white p-6  space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-none bg-[#111111] p-4 text-white">
          <div>
            <div className="font-display text-xl font-extrabold text-[#FFDE00]">INVOICE</div>
            <div className="font-mono text-xs">{invoiceNo}</div>
          </div>
          <div className="text-right font-mono text-[11px]">
            <div>Issued: {issueDate}</div>
            <div>Due: {dueDate}</div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 text-xs">
          <div className="space-y-1.5">
            <span className="font-mono text-[10px] font-bold uppercase text-[#666666]">From</span>
            <input
              type="text"
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
              className="w-full rounded border border-[#E4E4E2] px-2.5 py-1.5 font-bold"
            />
            <textarea
              rows={2}
              value={fromDetails}
              onChange={(e) => setFromDetails(e.target.value)}
              className="w-full rounded border border-[#E4E4E2] px-2.5 py-1.5"
            />
          </div>
          <div className="space-y-1.5">
            <span className="font-mono text-[10px] font-bold uppercase text-[#666666]">Bill To</span>
            <input
              type="text"
              value={toName}
              onChange={(e) => setToName(e.target.value)}
              className="w-full rounded border border-[#E4E4E2] px-2.5 py-1.5 font-bold"
            />
            <textarea
              rows={2}
              value={toDetails}
              onChange={(e) => setToDetails(e.target.value)}
              className="w-full rounded border border-[#E4E4E2] px-2.5 py-1.5"
            />
          </div>
        </div>

        <div className="space-y-2">
          {items.map((it) => (
            <div key={it.id} className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                value={it.description}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((x) => (x.id === it.id ? { ...x, description: e.target.value } : x))
                  )
                }
                className="min-w-[180px] flex-1 rounded border border-[#E4E4E2] px-2.5 py-1.5"
              />
              <input
                type="number"
                min={1}
                value={it.qty}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((x) => (x.id === it.id ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x))
                  )
                }
                className="w-16 rounded border border-[#E4E4E2] px-2 py-1.5 text-right"
              />
              <input
                type="number"
                min={0}
                value={it.price}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((x) => (x.id === it.id ? { ...x, price: Math.max(0, Number(e.target.value)) } : x))
                  )
                }
                className="w-24 rounded border border-[#E4E4E2] px-2 py-1.5 text-right"
              />
              <button
                type="button"
                disabled={items.length <= 1}
                onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                className="p-1 text-red-600 disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setItems((prev) => [
                ...prev,
                { id: String(Date.now()), description: 'Additional Service', qty: 1, price: 250 },
              ])
            }
            className="inline-flex items-center gap-1 rounded-none border border-[#E4E4E2] px-3 py-1.5 text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5" /> Add Line Item
          </button>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-[#E4E4E2] pt-4">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes / payment instructions..."
            className="min-w-[220px] flex-1 rounded border border-[#E4E4E2] px-2.5 py-1.5 text-xs"
          />
          <div className="rounded-none border border-[var(--bun-border)] bg-[#059669] px-4 py-2 font-display text-lg font-extrabold text-[#111111]">
            Total: {currency}
            {total.toFixed(2)}
          </div>
        </div>
      </div>
    </EditorShell>
  );
};
