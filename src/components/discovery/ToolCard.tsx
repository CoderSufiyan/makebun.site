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
      className="group text-left bun-card bun-card-interactive rounded-2xl p-4 flex flex-col justify-between gap-3 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
    >
      <div>
        {/* Top Row: Squircle App Icon + Badges + Favorite */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div
            className={`w-11 h-11 rounded-2xl border border-black/10 shadow-sm flex items-center justify-center text-[#171717] ${ACCENT_BG[tool.color]}`}
          >
            <ToolIcon name={tool.icon} className="w-5 h-5" />
          </div>

          <div className="flex items-center gap-1.5">
            {tool.isNew && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/25">
                New
              </span>
            )}
            {tool.status === 'ready' && !tool.isNew && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                Local
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(tool.id);
              }}
              aria-label={isFavorite ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
              className={`p-1.5 rounded-xl border transition-colors ${
                isFavorite
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-300'
                  : 'border-transparent hover:bg-[var(--bun-surface-muted)] text-[var(--bun-text-secondary)]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {/* Title & Description */}
        <h3 className="font-display font-bold text-[15px] leading-snug text-[var(--bun-text)] group-hover:text-[#7C3AED] dark:group-hover:text-[#A78BFA] transition-colors flex items-center gap-1">
          <span>{tool.name}</span>
          <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
        </h3>
        <p className="text-xs text-[var(--bun-text-secondary)] mt-1 line-clamp-2 leading-relaxed">
          {tool.description}
        </p>
      </div>

      {/* Bottom Row: Output Formats & Mobile indicator */}
      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--bun-border)]">
        <div className="flex items-center gap-1 flex-wrap">
          {tool.outputFormats.slice(0, 3).map((fmt) => (
            <span
              key={fmt}
              className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--bun-surface-muted)] text-[var(--bun-text-secondary)] border border-[var(--bun-border)]"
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
        </div>
      </div>
    </div>
  );
};
