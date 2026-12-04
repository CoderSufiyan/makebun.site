import React from 'react';
import { BACKDROP_PRESETS } from '@/engines/canvas-engine/canvasHelpers';
import type { ImageExportFormat } from '@/engines/export-engine/imageExport';

export const ControlSection: React.FC<{
  title: string;
  children: React.ReactNode;
}> = ({ title, children }) => (
  <div className="space-y-2 pb-3.5 border-b border-[var(--bun-border)]/15 last:border-b-0">
    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--bun-text-secondary)]">
      {title}
    </div>
    {children}
  </div>
);

export const RangeControl: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step = 1, unit = '', onChange }) => (
  <div className="space-y-1">
    <div className="flex items-center justify-between text-xs font-semibold">
      <span>{label}</span>
      <span className="font-bold tabular-nums text-[var(--bun-text-secondary)]">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[#C9A7F5] cursor-pointer"
    />
  </div>
);

export const BackdropPicker: React.FC<{
  value: string;
  onChange: (id: string) => void;
}> = ({ value, onChange }) => (
  <div className="grid grid-cols-5 gap-2">
    {BACKDROP_PRESETS.map((preset) => (
      <button
        key={preset.id}
        type="button"
        onClick={() => onChange(preset.id)}
        title={preset.label}
        aria-label={preset.label}
        style={{ background: preset.previewCss }}
        className={`h-8 rounded-lg border-[1.5px] transition-transform ${
          value === preset.id
            ? 'border-[#242424] ring-2 ring-[#C9A7F5] scale-105'
            : 'border-[var(--bun-border)] hover:scale-105'
        }`}
      />
    ))}
  </div>
);

export const FormatScaleControls: React.FC<{
  format: ImageExportFormat;
  onFormatChange: (fmt: ImageExportFormat) => void;
  scale?: number;
  onScaleChange?: (s: number) => void;
}> = ({ format, onFormatChange, scale, onScaleChange }) => (
  <div className="space-y-2.5">
    <div className="grid grid-cols-3 gap-1.5">
      {(['png', 'webp', 'jpeg'] as ImageExportFormat[]).map((fmt) => (
        <button
          key={fmt}
          type="button"
          onClick={() => onFormatChange(fmt)}
          className={`py-1.5 rounded-lg text-xs font-bold uppercase border-[1.5px] transition-colors ${
            format === fmt
              ? 'bg-[#FFE58F] text-[#171717] border-[#242424]'
              : 'bg-[var(--bun-bg)] border-[var(--bun-border)] hover:bg-[var(--bun-surface-muted)]'
          }`}
        >
          {fmt}
        </button>
      ))}
    </div>

    {scale !== undefined && onScaleChange && (
      <div className="grid grid-cols-3 gap-1.5">
        {[1, 2, 3].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onScaleChange(s)}
            className={`py-1.5 rounded-lg text-xs font-bold border-[1.5px] transition-colors ${
              scale === s
                ? 'bg-[#E8DAFA] text-[#171717] border-[#242424]'
                : 'bg-[var(--bun-bg)] border-[var(--bun-border)] hover:bg-[var(--bun-surface-muted)]'
            }`}
          >
            {s}× Scale
          </button>
        ))}
      </div>
    )}
  </div>
);
