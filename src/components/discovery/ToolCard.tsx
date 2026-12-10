import React from 'react';
import { ArrowUpRight, Heart } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { ToolIcon } from '@/components/ui/ToolIcon';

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
      className="group text-left bun-card bun-card-interactive p-4 sm:p-5 flex flex-col justify-between gap-4 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
    >
      <div>
        {/* Top Row: Category Pill + Icon & Favorite */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-[#059669]/10 text-[#059669]">
              {tool.category.replace('-', ' ')}
            </span>
            {tool.isNew && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-[#059669]">
                New
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="w-8 h-8 rounded-lg border border-[var(--bun-border)]/70 bg-[var(--bun-surface-muted)] flex items-center justify-center text-[#059669]">
              <ToolIcon name={tool.icon} className="w-4 h-4" />
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(tool.id);
              }}
              aria-label={isFavorite ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                isFavorite
                  ? 'bg-[#059669] border-[#059669] text-white'
                  : 'border-transparent hover:border-[var(--bun-border)] text-[var(--bun-text-secondary)]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {/* Title & Description */}
        <h3 className="font-display font-bold text-[15px] leading-snug text-[var(--bun-text)] group-hover:text-[#059669] transition-colors flex items-center justify-between gap-1">
          <span>{tool.name}</span>
          <ArrowUpRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
        </h3>
        <p className="text-xs text-[var(--bun-text-secondary)] mt-1.5 line-clamp-2 leading-relaxed">
          {tool.description}
        </p>
      </div>

      {/* Bottom Row: Output Formats */}
      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--bun-border)]/50">
        <div className="flex items-center gap-1.5 flex-wrap">
          {tool.outputFormats.slice(0, 3).map((fmt) => (
            <span
              key={fmt}
              className="px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold bg-[var(--bun-surface-muted)] text-[var(--bun-text-secondary)]"
            >
              {fmt}
            </span>
          ))}
        </div>
        <span className="text-[11px] font-medium text-[var(--bun-text-secondary)]">
          100% Local
        </span>
      </div>
    </div>
  );
};
