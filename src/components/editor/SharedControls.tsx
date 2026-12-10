import React from 'react';
import {
  BACKDROP_PRESETS,
  type FontFamilyChoice,
} from '@/engines/canvas-engine/canvasHelpers';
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
      className="w-full accent-[#059669] cursor-pointer"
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
        className={`h-8 rounded-lg border transition-transform cursor-pointer ${
          value === preset.id
            ? 'border-[#059669] ring-2 ring-[#059669]/40 scale-105'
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
          className={`py-1.5 rounded-lg text-xs font-semibold uppercase border transition-colors cursor-pointer ${
            format === fmt
              ? 'bg-[#059669] text-white border-[#059669]'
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
            className={`py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              scale === s
                ? 'bg-[#059669] text-white border-[#059669]'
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

export const CustomGradientControls: React.FC<{
  enabled: boolean;
  color1: string;
  color2: string;
  angle: number;
  onChange: (patch: Partial<{ enabled: boolean; color1: string; color2: string; angle: number }>) => void;
}> = ({ enabled, color1, color2, angle, onChange }) => (
  <div className="pt-2 space-y-2">
    <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
      <input
        type="checkbox"
        checked={enabled}
        onChange={(e) => onChange({ enabled: e.target.checked })}
        className="accent-[#059669]"
      />
      Custom Gradient Colors
    </label>
    {enabled && (
      <div className="space-y-2 p-2.5 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/30">
        <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
          <label className="flex items-center gap-1.5">
            <input type="color" value={color1} onChange={(e) => onChange({ color1: e.target.value })} />
            Start
          </label>
          <label className="flex items-center gap-1.5">
            <input type="color" value={color2} onChange={(e) => onChange({ color2: e.target.value })} />
            End
          </label>
        </div>
        <RangeControl label="Angle" value={angle} min={0} max={360} unit="°" onChange={(v) => onChange({ angle: v })} />
      </div>
    )}
  </div>
);

export const FontAndAlignControls: React.FC<{
  font: FontFamilyChoice;
  align: 'left' | 'center' | 'right';
  textColor: string;
  onFontChange: (f: FontFamilyChoice) => void;
  onAlignChange: (a: 'left' | 'center' | 'right') => void;
  onTextColorChange: (c: string) => void;
}> = ({ font, align, textColor, onFontChange, onAlignChange, onTextColorChange }) => (
  <div className="space-y-2">
    <div className="grid grid-cols-4 gap-1">
      {(['display', 'sans', 'serif', 'mono'] as FontFamilyChoice[]).map((f) => (
        <button
          key={f}
          type="button"
          onClick={() => onFontChange(f)}
          className={`py-1 text-[10px] font-bold capitalize border-[1.5px] ${
            font === f ? 'bg-[#059669] text-white border-[#059669]' : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
          }`}
        >
          {f}
        </button>
      ))}
    </div>
    <div className="flex items-center gap-2">
      <div className="grid grid-cols-3 gap-1 flex-1">
        {(['left', 'center', 'right'] as const).map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => onAlignChange(a)}
            className={`py-1 rounded-none text-[10px] font-bold capitalize border-[1.5px] ${
              align === a ? 'bg-[#059669] text-white border-[var(--bun-border)]' : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
            }`}
          >
            {a}
          </button>
        ))}
      </div>
      <label className="inline-flex items-center gap-1 text-[11px] font-bold shrink-0">
        <input type="color" value={textColor} onChange={(e) => onTextColorChange(e.target.value)} />
        Ink
      </label>
    </div>
  </div>
);

export const TemplatePresetsBar: React.FC<{
  templates: { label: string; apply: () => void }[];
}> = ({ templates }) => (
  <ControlSection title="Ready-to-Use Templates">
    <div className="grid grid-cols-2 gap-1.5">
      {templates.map((tpl) => (
        <button
          key={tpl.label}
          type="button"
          onClick={tpl.apply}
          className="py-1.5 px-2 rounded-none text-[11px] font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] hover:bg-[#059669] hover:text-white hover:text-[#171717] transition-colors text-left truncate"
          title={tpl.label}
        >
          ✦ {tpl.label}
        </button>
      ))}
    </div>
  </ControlSection>
);
