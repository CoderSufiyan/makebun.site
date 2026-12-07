import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Mail, MessageCircle, Sparkles, X } from 'lucide-react';
import { MakebunLogo } from '@/components/ui/MakebunLogo';

const X_HANDLE = 'heyysufiyan';
const X_PROFILE_URL = `https://x.com/${X_HANDLE}`;
const CONTACT_EMAIL = 'sufiyanandkhan@gmail.com';

export const ContactModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const [copiedItem, setCopiedItem] = useState<'x' | 'email' | null>(null);

  if (!open) return null;

  const handleCopy = (val: string, kind: 'x' | 'email') => {
    void navigator.clipboard?.writeText(val);
    setCopiedItem(kind);
    setTimeout(() => setCopiedItem(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Contact Makebun"
        className="relative w-full sm:max-w-lg bun-card rounded-none sm:rounded-none bg-[var(--bun-hero-bg)] text-[var(--bun-hero-text)] p-5 sm:p-6 z-10 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#059669] text-white border border-[var(--bun-border)] text-[11px] font-bold">
              <Sparkles className="w-3 h-3" />
              Say hello
            </div>
            <h2 className="font-display font-extrabold text-2xl">
              Contact Sufiyan
            </h2>
            <p className="text-xs text-[var(--bun-hero-muted)] leading-relaxed">
              Tool requests, bug reports, feedback, or sponsors — reach out on X or via email.
            </p>
          </div>

          <div className="flex items-start gap-2">
            <MakebunLogo className="w-11 h-11 border border-[var(--bun-border)] shrink-0" />
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] text-[var(--bun-text)] hover:bg-[var(--bun-surface-muted)]"
              aria-label="Close contact dialog"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {/* X DM Card */}
          <div className="flex items-center justify-between gap-2 p-3 rounded-none bg-[var(--bun-surface)] text-[var(--bun-text)] border-[1.5px] border-[var(--bun-border)]">
            <a
              href={X_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center gap-3 min-w-0 group"
            >
              <span className="w-10 h-10 rounded-none bg-[#059669] text-white border border-[var(--bun-border)] flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-extrabold flex items-center gap-1 group-hover:underline">
                  DM @{X_HANDLE} on X
                  <ExternalLink className="w-3 h-3" />
                </div>
                <div className="text-[11px] text-[var(--bun-text-secondary)] truncate">
                  {X_PROFILE_URL}
                </div>
              </div>
            </a>
            <button
              type="button"
              onClick={() => handleCopy(`@${X_HANDLE}`, 'x')}
              className="p-2 rounded-none border border-[var(--bun-border)]/40 hover:bg-[var(--bun-surface-muted)] shrink-0"
              title="Copy X handle"
              aria-label="Copy X handle"
            >
              {copiedItem === 'x' ? (
                <Check className="w-4 h-4 text-[#16A34A]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Email Card */}
          <div className="flex items-center justify-between gap-2 p-3 rounded-none bg-[var(--bun-surface)] text-[var(--bun-text)] border-[1.5px] border-[var(--bun-border)]">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="flex-1 flex items-center gap-3 min-w-0 group"
            >
              <span className="w-10 h-10 rounded-none bg-[#059669] text-white border border-[var(--bun-border)] flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-extrabold group-hover:underline">
                  Send an Email
                </div>
                <div className="text-[11px] text-[var(--bun-text-secondary)] truncate">
                  {CONTACT_EMAIL}
                </div>
              </div>
            </a>
            <button
              type="button"
              onClick={() => handleCopy(CONTACT_EMAIL, 'email')}
              className="p-2 rounded-none border border-[var(--bun-border)]/40 hover:bg-[var(--bun-surface-muted)] shrink-0"
              title="Copy email address"
              aria-label="Copy email address"
            >
              {copiedItem === 'email' ? (
                <Check className="w-4 h-4 text-[#16A34A]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
