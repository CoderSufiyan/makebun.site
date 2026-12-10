import React, { useState, useEffect, useRef } from 'react';
import { Search, X, ArrowRight, CornerDownLeft } from 'lucide-react';
import { searchTools, CATEGORIES, TOOL_REGISTRY } from '@/data/toolRegistry';
import type { ToolDefinition } from '@/types/tool';
import { ToolIcon } from '@/components/ui/ToolIcon';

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
        className="relative w-full max-w-xl bun-card overflow-hidden bg-[var(--bun-surface-solid)] z-10"
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--bun-border)]">
          <Search className="w-4 h-4 text-[#059669] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Global search (e.g. "ocr", "redact pdf", "strip exif")...'
            className="flex-1 bg-transparent text-sm font-medium focus:outline-none placeholder:text-[var(--bun-text-secondary)]"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 border border-transparent hover:border-[var(--bun-border)]/30"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Category Chips when empty */}
        {!query && (
          <div className="px-4 py-2.5 border-b border-[var(--bun-border)]/25 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)] shrink-0 mr-1">
              Jump:
            </span>
            {CATEGORIES.slice(0, 6).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onSelectCategory(cat.id);
                  onClose();
                }}
                className="px-3 py-1 rounded-full text-xs font-semibold border border-[var(--bun-border)] bg-[var(--bun-surface-muted)] text-[var(--bun-text)] hover:border-[#059669] hover:text-[#059669] shrink-0 transition-colors cursor-pointer"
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
              No tools matched <span className="font-bold text-[var(--bun-text)]">"{query}"</span>. Try "ocr", "redact", or "video".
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
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#059669] text-white border border-[#059669]'
                      : 'border border-transparent hover:bg-[var(--bun-surface-muted)]'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'border-white/40 bg-white/15 text-white'
                        : 'border-[var(--bun-border)] bg-[var(--bun-surface-muted)] text-[var(--bun-text)]'
                    }`}
                  >
                    <ToolIcon name={tool.icon} className="w-4 h-4" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold truncate">{tool.name}</div>
                    <div
                      className={`text-xs truncate ${
                        isSelected ? 'text-white/85' : 'text-[var(--bun-text-secondary)]'
                      }`}
                    >
                      {tool.description}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`rounded-md font-mono text-[10px] font-bold px-2 py-0.5 border ${
                        isSelected
                          ? 'border-white/40 bg-white/15 text-white'
                          : 'border-[var(--bun-border)] bg-[var(--bun-surface-muted)] text-[var(--bun-text-secondary)]'
                      }`}
                    >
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
        <div className="px-4 py-2 bg-[var(--bun-surface-muted)] border-t border-[var(--bun-border)] flex items-center justify-between font-mono text-[10px] text-[var(--bun-text-secondary)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="w-3 h-3" /> OPEN
            </span>
            <span>↑↓ NAVIGATE</span>
            <span>ESC CLOSE</span>
          </div>
          <span className="font-bold uppercase">{TOOL_REGISTRY.length} LOCAL TOOLS</span>
        </div>
      </div>
    </div>
  );
};
