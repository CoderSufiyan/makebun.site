import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, ExternalLink, MessageCircle, Sparkles } from 'lucide-react';
import { BunMascot } from '@/components/mascot/BunMascot';

const X_HANDLE = 'heyysufiyan';
const X_PROFILE_URL = `https://x.com/${X_HANDLE}`;

export const ContactPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(`@${X_HANDLE}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[var(--bun-bg)] text-[var(--bun-text)] flex flex-col">
      <header className="h-16 px-4 sm:px-6 bg-[var(--bun-surface)] border-b-[1.5px] border-[var(--bun-border)] flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] hover:bg-[var(--bun-surface-muted)] text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Makebun
        </button>
        <span className="text-xs font-bold text-[var(--bun-text-secondary)]">
          makebun.site/contact
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-2xl bun-card rounded-3xl p-6 sm:p-10 bg-[var(--bun-hero-bg)] text-[var(--bun-hero-text)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFE58F] text-[#171717] border-[1.5px] border-[#242424] text-xs font-bold bun-shadow-sm">
                <Sparkles className="w-3.5 h-3.5" />
                Say hello
              </div>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight">
                DM me on X
              </h1>
              <p className="text-sm text-[var(--bun-hero-muted)] max-w-md leading-relaxed">
                Got a tool idea, bug report, feedback, or sponsorship inquiry? My X DMs are open — I read every message.
              </p>
            </div>
            <BunMascot pose="waving" className="w-24 h-24 shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { title: 'Request a New Tool', desc: 'Missing a workflow? Tell me what you want built next.' },
              { title: 'Report a Bug', desc: 'Found an export or browser issue? Send a quick screenshot.' },
              { title: 'Creator Feedback', desc: 'Share what you made with Makebun — I love reposting!' },
              { title: 'Sponsors & Collabs', desc: 'Want to support Makebun and keep it 100% free?' },
            ].map((item) => (
              <div
                key={item.title}
                className="p-3.5 rounded-2xl bg-[var(--bun-surface)] text-[var(--bun-text)] border-[1.5px] border-[var(--bun-border)]"
              >
                <div className="font-display font-bold text-sm">{item.title}</div>
                <div className="text-xs text-[var(--bun-text-secondary)] mt-0.5">
                  {item.desc}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={X_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FFC5A8] text-[#171717] text-sm font-extrabold bun-btn"
            >
              <MessageCircle className="w-4 h-4" />
              Message @{X_HANDLE} on X
              <ExternalLink className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white text-[#171717] text-xs font-bold bun-btn"
            >
              {copied ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied @heyysufiyan!' : `Copy @${X_HANDLE}`}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
