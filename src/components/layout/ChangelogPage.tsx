import React, { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, CheckCircle2, Tag } from 'lucide-react';
import { CHANGELOG_ENTRIES, type ChangelogCategory } from '@/data/changelog';

interface ChangelogPageProps {
  onBack: () => void;
}

const FILTER_OPTIONS: Array<'All' | ChangelogCategory> = [
  'All',
  'Feature',
  'Design',
  'Privacy',
  'Open Source',
  'SEO',
];

export const ChangelogPage: React.FC<ChangelogPageProps> = ({ onBack }) => {
  const [filter, setFilter] = useState<'All' | ChangelogCategory>('All');

  const filtered = useMemo(() => {
    if (filter === 'All') return CHANGELOG_ENTRIES;
    return CHANGELOG_ENTRIES.filter((entry) => entry.category === filter);
  }, [filter]);

  return (
    <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-8">
      {/* Top Header */}
      <section className="border-b-[1.5px] border-[var(--bun-border)] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] hover:text-[#059669] font-mono text-xs font-bold uppercase transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Studio
          </button>

          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#059669]">
              RELEASE LOG · MAKEBUN
            </div>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-[-0.035em] mt-1">
              Changelog
            </h1>
            <p className="text-xs sm:text-sm text-[var(--bun-text-secondary)] max-w-2xl mt-1.5 leading-relaxed">
              Every milestone, new browser-local tool, privacy engine, and UI update shipped to Makebun — ordered by date.
            </p>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setFilter(opt)}
                className={`px-3 py-1.5 font-mono text-[11px] font-bold uppercase border-[1.5px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]/40 hover:border-[#059669]'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </section>

      {/* Chronological Entries */}
      <section className="space-y-4">
        {filtered.map((entry) => (
          <article
            key={entry.id}
            className="bun-card bg-[var(--bun-surface-solid)] grid grid-cols-1 lg:grid-cols-12"
          >
            {/* Left Meta Column */}
            <div className="lg:col-span-3 p-5 sm:p-6 border-b-[1.5px] lg:border-b-0 lg:border-r-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-muted)] flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 font-mono text-xs font-extrabold text-[var(--bun-text)]">
                  <Calendar className="w-3.5 h-3.5 text-[#059669]" />
                  <span>{entry.date}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 bg-[#141414] text-white font-mono text-[10px] font-bold uppercase">
                    {entry.version}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#059669] text-[#059669] font-mono text-[10px] font-bold uppercase">
                    <Tag className="w-2.5 h-2.5" />
                    {entry.category}
                  </span>
                </div>
              </div>
              <div className="font-mono text-[10px] uppercase text-[var(--bun-text-secondary)]">
                {entry.details.length} updates
              </div>
            </div>

            {/* Right Details Column */}
            <div className="lg:col-span-9 p-5 sm:p-6 space-y-3">
              <div className="space-y-1.5">
                <h2 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">
                  {entry.title}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--bun-text-secondary)] leading-relaxed">
                  {entry.summary}
                </p>
              </div>

              <ul className="space-y-2 pt-2 border-t border-[var(--bun-border)]/20">
                {entry.details.map((detail) => (
                  <li
                    key={detail}
                    className="flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed text-[var(--bun-text)]"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
};
