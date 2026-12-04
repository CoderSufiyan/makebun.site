import React from 'react';
import { BunMascot } from './BunMascot';

export const HeroWorkspaceIllustration: React.FC = () => {
  return (
    <div className="relative w-full max-w-[460px] mx-auto select-none">
      {/* Floating decorative badge: 100% Local */}
      <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#D5EFD8] border-[1.5px] border-[#242424] bun-shadow-sm text-xs font-bold text-[#171717] absolute -top-3 -left-3 z-20 rotate-[-3deg]">
        <span className="w-2 h-2 rounded-full bg-[#242424]" />
        0ms server · local
      </div>

      {/* Floating decorative badge: Export formats */}
      <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFE58F] border-[1.5px] border-[#242424] bun-shadow-sm text-xs font-bold text-[#171717] absolute -bottom-3 right-6 z-20 rotate-[2deg]">
        PNG · MP4 · GIF · PDF
      </div>

      {/* Main Editor Frame */}
      <div className="bun-card rounded-2xl overflow-hidden bg-[var(--bun-surface)]">
        {/* Window Top Bar */}
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b-[1.5px] border-[var(--bun-border)] bg-[#E8DAFA]">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FFC5A8] border border-[#242424]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FFE58F] border border-[#242424]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#D5EFD8] border border-[#242424]" />
          </div>
          <span className="text-[11px] font-bold tracking-wide uppercase text-[#171717]/80">
            makebun studio
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[#FFC5A8] border border-[#242424] text-[10px] font-bold text-[#171717]">
            Export
          </span>
        </div>

        {/* Canvas Area */}
        <div className="p-4 bun-dot-grid relative min-h-[210px] flex flex-col justify-between gap-3">
          <div className="grid grid-cols-12 gap-3 items-center">
            {/* Left mini tool swatches */}
            <div className="col-span-2 flex flex-col gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#C9A7F5] border-[1.5px] border-[#242424] flex items-center justify-center text-xs font-bold text-[#171717]">
                T
              </div>
              <div className="w-8 h-8 rounded-lg bg-[#FFC5A8] border-[1.5px] border-[#242424] flex items-center justify-center">
                <span className="w-3.5 h-3.5 rounded-sm border-[1.5px] border-[#242424] bg-[#FFE58F]" />
              </div>
              <div className="w-8 h-8 rounded-lg bg-[#DCEBFA] border-[1.5px] border-[#242424] flex items-center justify-center">
                <span className="w-3 h-3 rounded-full bg-[#242424]" />
              </div>
            </div>

            {/* Center Artboard with Bun Mascot */}
            <div className="col-span-10 bg-white border-[1.5px] border-[#242424] rounded-xl p-3 bun-shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-1.5 flex-1">
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F8D5E1] border border-[#242424] text-[10px] font-bold text-[#171717]">
                    ✦ Scene 01
                  </div>
                  <div className="font-display font-bold text-base sm:text-lg leading-tight text-[#171717]">
                    Launch video
                    <br />
                    in 2 mins
                  </div>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <span className="w-4 h-4 rounded-full bg-[#C9A7F5] border border-[#242424]" />
                    <span className="w-4 h-4 rounded-full bg-[#FFC5A8] border border-[#242424]" />
                    <span className="w-4 h-4 rounded-full bg-[#D5EFD8] border border-[#242424]" />
                  </div>
                </div>
                <div className="animate-float-slow shrink-0">
                  <BunMascot pose="headphones" className="w-24 h-24 sm:w-28 sm:h-28" />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Mini Timeline */}
          <div className="bg-[var(--bun-surface)] border-[1.5px] border-[#242424] rounded-xl p-2 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-[var(--bun-text-secondary)] px-1">
              <span>00:00</span>
              <span className="text-[var(--bun-text)]">▶ 00:04.12</span>
              <span>00:12</span>
            </div>
            <div className="grid grid-cols-12 gap-1.5 items-center">
              <div className="col-span-7 h-4 rounded-md bg-[#C9A7F5] border border-[#242424] flex items-center px-1.5 text-[9px] font-bold text-[#171717]">
                Intro clip
              </div>
              <div className="col-span-5 h-4 rounded-md bg-[#D5EFD8] border border-[#242424] flex items-center px-1.5 text-[9px] font-bold text-[#171717]">
                Caption track
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
