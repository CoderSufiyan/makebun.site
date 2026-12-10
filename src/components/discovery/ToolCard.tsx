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
      className="group text-left bun-card bun-card-interactive p-5 flex flex-col justify-between gap-3 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="w-9 h-9 rounded-xl bg-[#059669]/10 flex items-center justify-center text-[#059669]">
            <ToolIcon name={tool.icon} className="w-4.5 h-4.5" />
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(tool.id);
            }}
            aria-label={isFavorite ? `Remove ${tool.name} from favorites` : `Add ${tool.name} to favorites`}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
              isFavorite
                ? 'text-[#059669]'
                : 'text-[var(--bun-text-secondary)] opacity-0 group-hover:opacity-100 hover:text-[#059669]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div>
          <h3 className="font-display font-bold text-[15px] leading-snug text-[var(--bun-text)] group-hover:text-[#059669] transition-colors flex items-center justify-between gap-1">
            <span className="truncate">{tool.name}</span>
            <ArrowUpRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          </h3>
          <p className="text-xs text-[var(--bun-text-secondary)] mt-1 line-clamp-2 leading-relaxed">
            {tool.description}
          </p>
        </div>
      </div>
    </div>
  );
};
