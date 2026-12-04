import React, { useState, useEffect, useRef } from 'react';
import { Search, X, ArrowRight, CornerDownLeft } from 'lucide-react';
import { searchTools, CATEGORIES } from '@/data/toolRegistry';
import type { ToolDefinition } from '@/types/tool';
import { ACCENT_BG, ToolIcon } from '@/components/ui/ToolIcon';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectTool: (tool: ToolDefinition) => void;
  onSelectCategory: (categoryId: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onSelectTool,
  onSelectCategory,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = searchTools(query).slice(0, 8);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      onSelectTool(results[activeIndex]);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search Makebun tools"
        onKeyDown={handleKeyDown}
        className="relative w-full max-w-xl bun-card rounded-2xl overflow-hidden bg-[var(--bun-surface)] z-10"
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b-[1.5px] border-[var(--bun-border)]">
          <Search className="w-5 h-5 text-[var(--bun-text-secondary)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Try "remove photo background", "trim video", "gif"...'
            className="flex-1 bg-transparent text-sm sm:text-base font-medium focus:outline-none placeholder:text-[var(--bun-text-secondary)]"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-[var(--bun-surface-muted)]"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Category Chips when empty */}
        {!query && (
          <div className="px-4 py-2.5 border-b-[1.5px] border-[var(--bun-border)]/20 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-bold text-[var(--bun-text-secondary)] shrink-0 mr-1">
              Jump to:
            </span>
            {CATEGORIES.slice(0, 6).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onSelectCategory(cat.id);
                  onClose();
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border border-[#242424] text-[#171717] shrink-0 ${ACCENT_BG[cat.color]}`}
              >
                {cat.shortName}
              </button>
            ))}
          </div>
        )}

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--bun-text-secondary)]">
              No tools matched <span className="font-bold text-[var(--bun-text)]">"{query}"</span>. Try "screenshot", "gif", or "thumbnail".
            </div>
          ) : (
            results.map((tool, index) => {
              const isSelected = index === activeIndex;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => {
                    onSelectTool(tool);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-colors ${
                    isSelected
                      ? 'bg-[#E8DAFA] text-[#171717] border-[1.5px] border-[#242424]'
                      : 'border-[1.5px] border-transparent hover:bg-[var(--bun-surface-muted)]'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl border border-[#242424] flex items-center justify-center shrink-0 text-[#171717] ${ACCENT_BG[tool.color]}`}
                  >
                    <ToolIcon name={tool.icon} className="w-4 h-4" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold truncate">{tool.name}</div>
                    <div
                      className={`text-xs truncate ${
                        isSelected ? 'text-[#171717]/80' : 'text-[var(--bun-text-secondary)]'
                      }`}
                    >
                      {tool.description}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--bun-surface)] border border-[#242424] text-[#171717]">
                      {tool.outputFormats[0]}
                    </span>
                    {isSelected && <ArrowRight className="w-4 h-4" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer hints */}
        <div className="px-4 py-2 bg-[var(--bun-surface-muted)] border-t-[1.5px] border-[var(--bun-border)] flex items-center justify-between text-[11px] text-[var(--bun-text-secondary)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="w-3 h-3" /> Open
            </span>
            <span>↑↓ Navigate</span>
            <span>ESC Close</span>
          </div>
          <span className="font-semibold">50 launch-day tools</span>
        </div>
      </div>
    </div>
  );
};
