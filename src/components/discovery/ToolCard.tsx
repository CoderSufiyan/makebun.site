import React from 'react';
import { ArrowUpRight, Heart, Smartphone } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { ACCENT_BG, ToolIcon } from '@/components/ui/ToolIcon';

interface ToolCardProps {
  tool: ToolDefinition;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onSelect: (tool: ToolDefinition) => void;
}

export const ToolCard: React.FC<ToolCardProps> = ({
  tool,
  isFavorite,
  onToggleFavorite,
  onSelect,
}) => {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(tool)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(tool);
        }
      }}
      className="group text-left bun-card bun-card-interactive rounded-2xl p-4 flex flex-col justify-between gap-3 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A7F5]"
    >
      <div>
        {/* Top Row: Icon + Badges + Favorite */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div
            className={`w-10 h-10 rounded-xl border-[1.5px] border-[#242424] flex items-center justify-center text-[#171717] ${ACCENT_BG[tool.color]}`}
          >
            <ToolIcon name={tool.icon} className="w-5 h-5" />
          </div>

          <div className="flex items-center gap-1.5">
            {tool.status === 'milestone-1' && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D5EFD8] text-[#171717] border border-[#242424]">
                Flagship
              </span>
            )}
            {tool.isNew && tool.status !== 'milestone-1' && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFE58F] text-[#171717] border border-[#242424]">
                New
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(tool.id);
              }}
              aria-label={isFavorite ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
              className={`p-1.5 rounded-lg border transition-colors ${
                isFavorite
                  ? 'bg-[#F8D5E1] border-[#242424] text-[#171717]'
                  : 'border-transparent hover:bg-[var(--bun-surface-muted)] text-[var(--bun-text-secondary)]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#171717]' : ''}`} />
            </button>
          </div>
        </div>

        {/* Title & Description */}
        <h3 className="font-display font-bold text-base leading-snug group-hover:underline decoration-2 underline-offset-2 flex items-center gap-1">
          <span>{tool.name}</span>
          <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
        </h3>
        <p className="text-xs text-[var(--bun-text-secondary)] mt-1 line-clamp-2 leading-relaxed">
          {tool.description}
        </p>
      </div>

      {/* Bottom Row: Output Formats & Mobile indicator */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--bun-border)]/15">
        <div className="flex items-center gap-1 flex-wrap">
          {tool.outputFormats.slice(0, 3).map((fmt) => (
            <span
              key={fmt}
              className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[var(--bun-surface-muted)] text-[var(--bun-text)] border border-[var(--bun-border)]/25"
            >
              {fmt}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[var(--bun-text-secondary)]">
          {tool.mobileCompatible && (
            <span title="Mobile compatible" className="inline-flex items-center gap-0.5">
              <Smartphone className="w-3 h-3" />
            </span>
          )}
          <span>{tool.launchPhase}</span>
        </div>
      </div>
    </div>
  );
};
