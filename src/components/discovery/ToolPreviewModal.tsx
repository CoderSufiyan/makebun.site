import React from 'react';
import {
  CheckCircle2,
  Cpu,
  Heart,
  Layers,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { TOOL_REGISTRY } from '@/data/toolRegistry';
import { ACCENT_BG, ToolIcon } from '@/components/ui/ToolIcon';
import { MakebunLogo } from '@/components/ui/MakebunLogo';

interface ToolPreviewModalProps {
  tool: ToolDefinition | null;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
  onSelectRelated: (tool: ToolDefinition) => void;
}

export const ToolPreviewModal: React.FC<ToolPreviewModalProps> = ({
  tool,
  isFavorite,
  onToggleFavorite,
  onClose,
  onSelectRelated,
}) => {
  if (!tool) return null;

  const related = TOOL_REGISTRY.filter((t) => tool.relatedTools.includes(t.id));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tool.name}
        className="relative w-full sm:max-w-lg bun-card rounded-none sm:rounded-none bg-[var(--bun-surface)] p-5 sm:p-6 z-10 max-h-[88vh] overflow-y-auto"
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-none border-[1.5px] border-[var(--bun-border)] flex items-center justify-center text-[#171717] ${ACCENT_BG[tool.color]}`}
            >
              <ToolIcon name={tool.icon} className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-extrabold text-xl">{tool.name}</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FF4F00] text-white border border-[var(--bun-border)]">
                  {tool.launchPhase}
                </span>
              </div>
              <p className="text-xs text-[var(--bun-text-secondary)] mt-0.5">
                /tools/{tool.slug}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(tool.id)}
              className={`p-2 rounded-none border-[1.5px] border-[var(--bun-border)] ${
                isFavorite ? 'bg-[var(--bun-surface-muted)] text-[var(--bun-text)]' : 'bg-[var(--bun-surface)]'
              }`}
              aria-label="Toggle favorite"
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-[#171717]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-none border-[1.5px] border-[var(--bun-border)] hover:bg-[var(--bun-surface-muted)]"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <p className="text-sm leading-relaxed mt-4 text-[var(--bun-text)]">
          {tool.description}
        </p>

        {/* Honest Status Banner */}
        <div className="mt-4 p-3.5 rounded-none bg-[#FF4F00] border-[1.5px] border-[var(--bun-border)] text-white flex items-center gap-3">
          <MakebunLogo className="w-10 h-10 border border-white/30 shrink-0" />
          <div className="text-xs leading-relaxed">
            <div className="font-bold">Coming in {tool.launchPhase}</div>
            <p className="mt-0.5">
              We never ship fake or simulated tools. This tool is registered in our launch-day 50-tool architecture and will be built on top of our shared engines.
            </p>
          </div>
        </div>

        {/* Technical Specs */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
          <div className="p-3 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/25">
            <div className="font-bold text-[11px] uppercase tracking-wider text-[var(--bun-text-secondary)]">
              Inputs & Outputs
            </div>
            <div className="mt-1.5 font-semibold">
              {tool.inputFormats.join(', ')} → {tool.outputFormats.join(', ')}
            </div>
          </div>
          <div className="p-3 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/25">
            <div className="font-bold text-[11px] uppercase tracking-wider text-[var(--bun-text-secondary)]">
              Shared Engines
            </div>
            <div className="mt-1.5 font-semibold flex items-center gap-1 flex-wrap">
              <Layers className="w-3.5 h-3.5 shrink-0" />
              {tool.requiredEngines.join(', ')}
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[var(--bun-text-secondary)]">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#171717]" />
            100% browser-local
          </span>
          <span className="inline-flex items-center gap-1">
            <Cpu className="w-3.5 h-3.5" />
            {tool.browserRequirements.join(' · ')}
          </span>
          <span className="inline-flex items-center gap-1">
            <Smartphone className="w-3.5 h-3.5" />
            {tool.mobileCompatible ? 'Mobile ready' : 'Desktop recommended'}
          </span>
        </div>

        {/* Related Tools */}
        {related.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[var(--bun-border)]/20">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--bun-text-secondary)] mb-2">
              Related tools
            </div>
            <div className="flex flex-wrap gap-2">
              {related.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectRelated(rel)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] hover:bg-[var(--bun-surface-muted)] transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {rel.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
