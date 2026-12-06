import React, { useEffect, useRef, useState } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection } from '@/components/editor/SharedControls';
import {
  canvasToBlob,
  downloadBlob,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';

type VisionMode = 'normal' | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia';

const MATRICES: Record<VisionMode, number[]> = {
  normal: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
  deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
  tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
  achromatopsia: [0.299, 0.587, 0.114, 0.299, 0.587, 0.114, 0.299, 0.587, 0.114],
};

export const ColorBlindnessSimulatorTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<VisionMode>('deuteranopia');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a UI screenshot to simulate Protanopia, Deuteranopia, Tritanopia, and Achromatopsia.'
  );

  const renderSimulation = async (f: File, targetMode: VisionMode) => {
    const img = await loadImageFromFile(f);
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    if (targetMode !== 'normal') {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = data.data;
      const m = MATRICES[targetMode];
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        d[i] = Math.min(255, r * m[0] + g * m[1] + b * m[2]);
        d[i + 1] = Math.min(255, r * m[3] + g * m[4] + b * m[5]);
        d[i + 2] = Math.min(255, r * m[6] + g * m[7] + b * m[8]);
      }
      ctx.putImageData(data, 0, 0);
    }
    setStatusMessage(`Simulated ${targetMode} vision for ${f.name}.`);
  };

  useEffect(() => {
    if (initialFile) setFile(initialFile);
  }, [initialFile]);

  useEffect(() => {
    if (file) void renderSimulation(file, mode);
  }, [file, mode]);

  const handleExport = async () => {
    if (!canvasRef.current || !file) return;
    const blob = await canvasToBlob(canvasRef.current, 'png');
    downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, '')}-${mode}.png`);
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles="image/*"
      onUploadFile={setFile}
      exportLabel="Download Simulated PNG"
      onExport={file ? handleExport : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Color Vision Profile">
            <div className="space-y-1.5">
              {([
                { id: 'normal', label: 'Normal Vision' },
                { id: 'protanopia', label: 'Protanopia (Red-Blind)' },
                { id: 'deuteranopia', label: 'Deuteranopia (Green-Blind)' },
                { id: 'tritanopia', label: 'Tritanopia (Blue-Blind)' },
                { id: 'achromatopsia', label: 'Achromatopsia (Monochrome)' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-bold ${
                    mode === opt.id
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#E4E4E2] bg-white text-[#111111]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </ControlSection>
        </div>
      }
    >
      {!file ? (
        <ToolDropzoneCard
          accept="image/*"
          title="Drop a UI screenshot or graphic"
          subtitle="Check accessibility across color-vision deficiencies 100% locally."
          onFileSelect={setFile}
        />
      ) : (
        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            className="max-h-[480px] max-w-full rounded-2xl border-2 border-[#111111] bg-white shadow-[4px_4px_0px_0px_#111111]"
          />
        </div>
      )}
    </EditorShell>
  );
};
