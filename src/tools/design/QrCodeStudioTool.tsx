import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, ScanLine } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import {
  canvasToBlob,
  downloadBlob,
  downloadSvgString,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';

export const QrCodeStudioTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tab, setTab] = useState<'generate' | 'scan'>('generate');
  const [value, setValue] = useState('https://makebun.site');
  const [fgColor, setFgColor] = useState('#171717');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [margin, setMargin] = useState(2);
  const [sizePx, setSizePx] = useState(512);
  const [centerText, setCenterText] = useState('');
  const [scannedText, setScannedText] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Generate scannable PNG/SVG QR codes or drop an image to decode.'
  );

  useEffect(() => {
    if (tab !== 'generate' || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const text = value.trim() || 'https://makebun.site';
    void QRCode.toCanvas(
      canvas,
      text,
      {
        width: sizePx,
        margin,
        errorCorrectionLevel: centerText ? 'H' : 'M',
        color: { dark: fgColor, light: bgColor },
      },
      (err) => {
        if (err) {
          setStatusMessage(err.message);
          return;
        }
        if (centerText.trim()) {
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          const badgeW = sizePx * 0.24;
          const badgeH = sizePx * 0.12;
          const bx = (sizePx - badgeW) / 2;
          const by = (sizePx - badgeH) / 2;
          ctx.fillStyle = bgColor;
          ctx.beginPath();
          ctx.roundRect(bx - 6, by - 6, badgeW + 12, badgeH + 12, 12);
          ctx.fill();
          ctx.fillStyle = fgColor;
          ctx.font = `800 ${Math.round(sizePx * 0.055)}px "Bricolage Grotesque", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(centerText.slice(0, 8), sizePx / 2, sizePx / 2);
        }
      }
    );
  }, [tab, value, fgColor, bgColor, margin, sizePx, centerText]);

  const handleScanFile = async (file: File) => {
    setTab('scan');
    try {
      const img = await loadImageFromFile(file);
      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (src: HTMLImageElement) => Promise<Array<{ rawValue: string }>>;
          };
        }
      ).BarcodeDetector;
      if (!BarcodeDetectorCtor) {
        setScannedText(null);
        setStatusMessage(
          'Your browser does not support native BarcodeDetector scanning. Try Chrome/Edge desktop or Android.'
        );
        return;
      }
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      const results = await detector.detect(img);
      if (results.length > 0) {
        setScannedText(results[0].rawValue);
        setStatusMessage('Decoded QR code successfully!');
      } else {
        setScannedText(null);
        setStatusMessage('No QR code detected in that image.');
      }
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to scan image.');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleScanFile(initialFile);
    }
  }, [initialFile]);

  const handleExportPng = async () => {
    if (!canvasRef.current) return;
    const blob = await canvasToBlob(canvasRef.current, 'png', 1);
    downloadBlob(blob, 'makebun-qr.png');
    setStatusMessage('Downloaded makebun-qr.png');
  };

  const handleExportSvg = async () => {
    const svg = await QRCode.toString(value.trim() || 'https://makebun.site', {
      type: 'svg',
      margin,
      color: { dark: fgColor, light: bgColor },
    });
    downloadSvgString(svg, 'makebun-qr.svg');
    setStatusMessage('Downloaded makebun-qr.svg');
  };

  const controls = (
    <>
      <ControlSection title="Mode">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setTab('generate')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-none text-xs font-bold border-[1.5px] ${
              tab === 'generate'
                ? 'bg-[var(--bun-yellow)] border-[var(--bun-border)]'
                : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            Generate
          </button>
          <button
            type="button"
            onClick={() => setTab('scan')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-none text-xs font-bold border-[1.5px] ${
              tab === 'scan'
                ? 'bg-[var(--bun-mint)] border-[var(--bun-border)]'
                : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
            }`}
          >
            <ScanLine className="w-3.5 h-3.5" />
            Scan Image
          </button>
        </div>
      </ControlSection>

      {tab === 'generate' && (
        <>
          <ControlSection title="URL or Text">
            <textarea
              rows={3}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="https://your-site.com"
              className="w-full px-3 py-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] text-xs font-semibold"
            />
            <input
              type="text"
              value={centerText}
              onChange={(e) => setCenterText(e.target.value)}
              placeholder="Optional center label (e.g. BUN)"
              className="mt-2 w-full px-3 py-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] text-xs font-semibold"
            />
          </ControlSection>
          <ControlSection title="Colors & Size">
            <div className="grid grid-cols-2 gap-2 mb-2 text-xs">
              <label className="font-semibold">
                <span className="block mb-1">Foreground</span>
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="w-full h-8 rounded-none border border-[var(--bun-border)] cursor-pointer"
                />
              </label>
              <label className="font-semibold">
                <span className="block mb-1">Background</span>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-full h-8 rounded-none border border-[var(--bun-border)] cursor-pointer"
                />
              </label>
            </div>
            <RangeControl label="Margin" value={margin} min={0} max={6} onChange={setMargin} />
            <RangeControl
              label="Size"
              value={sizePx}
              min={256}
              max={1024}
              step={64}
              unit="px"
              onChange={setSizePx}
            />
            <button
              type="button"
              onClick={() => void handleExportSvg()}
              className="mt-2 w-full py-2 rounded-none bg-[var(--bun-surface-muted)] border-[1.5px] border-[var(--bun-border)] text-xs font-bold hover:bg-[var(--bun-mint)] transition-colors"
            >
              Download Vector SVG
            </button>
          </ControlSection>
        </>
      )}
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleScanFile(f)}
      acceptFiles="image/*"
      exportLabel="Download QR PNG"
      onExport={() => void handleExportPng()}
      statusMessage={statusMessage}
      controls={controls}
    >
      {tab === 'generate' ? (
        <div className="p-6 rounded-none bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] bun-shadow-md">
          <canvas ref={canvasRef} className="max-w-[320px] w-full h-auto rounded-none" />
        </div>
      ) : (
        <div className="w-full max-w-lg p-6 rounded-none bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] bun-shadow-md space-y-4 text-center">
          <p className="font-display font-bold text-base">Scan a QR Code Image</p>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            Use the Upload button above to drop a screenshot or photo containing a QR code.
          </p>
          {scannedText && (
            <div className="p-3 rounded-none bg-[var(--bun-mint)] border border-[var(--bun-border)] text-xs font-bold break-all">
              {scannedText}
            </div>
          )}
        </div>
      )}
    </EditorShell>
  );
};
