import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';

const ICON_SIZES = [
  { name: 'favicon-16x16.png', size: 16, label: '16px' },
  { name: 'favicon-32x32.png', size: 32, label: '32px' },
  { name: 'favicon-48x48.png', size: 48, label: '48px' },
  { name: 'apple-touch-icon.png', size: 180, label: '180px Apple' },
  { name: 'android-chrome-192x192.png', size: 192, label: '192px Android' },
  { name: 'android-chrome-512x512.png', size: 512, label: '512px PWA' },
];

function createSampleLogo(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FCD34D';
  ctx.beginPath();
  ctx.arc(256, 256, 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#171717';
  ctx.stroke();

  ctx.fillStyle = '#171717';
  ctx.beginPath();
  ctx.arc(204, 240, 18, 0, Math.PI * 2);
  ctx.arc(308, 240, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(256, 266, 44, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.stroke();
  return c;
}

export const FaviconPackTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [source, setSource] = useState<HTMLCanvasElement>(() => createSampleLogo());
  const [appName, setAppName] = useState('Makebun App');
  const [bgColor, setBgColor] = useState<'transparent' | string>('#FFFFFF');
  const [radiusPct, setRadiusPct] = useState(22);
  const [paddingPct, setPaddingPct] = useState(12);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a logo (PNG/SVG/JPG) to generate all favicons, Apple, Android & PWA icons.'
  );

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSource(off);
      setStatusMessage(`Loaded ${file.name} (${off.width}×${off.height})`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load logo.');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleUpload(initialFile);
    }
  }, [initialFile]);

  const renderIcon = (size: number): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const r = (size * radiusPct) / 100;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, r);
    ctx.clip();

    if (bgColor !== 'transparent') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, size, size);
    }

    const pad = (size * paddingPct) / 100;
    const avail = size - pad * 2;
    const scale = Math.min(avail / source.width, avail / source.height);
    const dw = source.width * scale;
    const dh = source.height * scale;
    ctx.drawImage(source, (size - dw) / 2, (size - dh) / 2, dw, dh);
    ctx.restore();
    return c;
  };

  useEffect(() => {
    const urls: Record<string, string> = {};
    for (const item of ICON_SIZES) {
      urls[item.name] = renderIcon(item.size).toDataURL('image/png');
    }
    setPreviewUrls(urls);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, bgColor, radiusPct, paddingPct]);

  const handleExportZip = async () => {
    setIsExporting(true);
    try {
      const zip = new JSZip();
      for (const item of ICON_SIZES) {
        const c = renderIcon(item.size);
        const blob = await canvasToBlob(c, 'png', 1);
        zip.file(item.name, blob);
      }

      const manifest = {
        name: appName,
        short_name: appName,
        icons: [
          { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
        theme_color: bgColor === 'transparent' ? '#ffffff' : bgColor,
        background_color: bgColor === 'transparent' ? '#ffffff' : bgColor,
        display: 'standalone',
      };
      zip.file('site.webmanifest', JSON.stringify(manifest, null, 2));

      const htmlSnippet = `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />\n<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />\n<link rel="manifest" href="/site.webmanifest" />`;
      zip.file('head-tags.html', htmlSnippet);

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, 'makebun-favicon-pack.zip');
      setStatusMessage('Downloaded makebun-favicon-pack.zip (all sizes + site.webmanifest + HTML)');
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="App Name">
        <input
          type="text"
          value={appName}
          onChange={(e) => setAppName(e.target.value)}
          className="w-full px-3 py-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] text-xs font-semibold"
        />
      </ControlSection>
      <ControlSection title="Background & Shape">
        <div className="grid grid-cols-4 gap-1.5 mb-2">
          {[
            { label: 'Clear', val: 'transparent' },
            { label: 'White', val: '#FFFFFF' },
            { label: 'Dark', val: '#171717' },
            { label: 'Yellow', val: '#FDE68A' },
          ].map((bg) => (
            <button
              key={bg.label}
              type="button"
              onClick={() => setBgColor(bg.val)}
              className={`py-1.5 rounded-none text-[11px] font-bold border-[1.5px] ${
                bgColor === bg.val
                  ? 'bg-[var(--bun-mint)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {bg.label}
            </button>
          ))}
        </div>
        <RangeControl
          label="Corner Radius"
          value={radiusPct}
          min={0}
          max={50}
          unit="%"
          onChange={setRadiusPct}
        />
        <RangeControl
          label="Padding"
          value={paddingPct}
          min={0}
          max={30}
          unit="%"
          onChange={setPaddingPct}
        />
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      exportLabel="Download Icon Pack (.zip)"
      isExporting={isExporting}
      onExport={() => void handleExportZip()}
      statusMessage={statusMessage}
      controls={controls}
    >
      <div className="w-full max-w-2xl bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] rounded-none p-6 bun-shadow-md space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {ICON_SIZES.map((item) => (
            <div
              key={item.name}
              className="flex flex-col items-center justify-center gap-2 p-4 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/25"
            >
              {previewUrls[item.name] && (
                <img
                  src={previewUrls[item.name]}
                  alt={item.name}
                  style={{ width: Math.min(72, Math.max(24, item.size)), height: Math.min(72, Math.max(24, item.size)) }}
                  className="object-contain"
                />
              )}
              <div className="text-center">
                <p className="text-xs font-bold">{item.label}</p>
                <p className="text-[10px] text-[var(--bun-text-secondary)]">{item.name}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </EditorShell>
  );
};
