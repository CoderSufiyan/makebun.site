import React, { useState } from 'react';
import { Check, Palette, Upload, X } from 'lucide-react';
import { loadBrandKit, saveBrandKit, type BrandKit } from '@/engines/storage/brandKit';

interface BrandKitModalProps {
  open: boolean;
  onClose: () => void;
}

export const BrandKitModal: React.FC<BrandKitModalProps> = ({ open, onClose }) => {
  const [kit, setKit] = useState<BrandKit>(() => loadBrandKit());
  const [saved, setSaved] = useState(false);

  if (!open) return null;

  const handleLogoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setKit((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    saveBrandKit(kit);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 650);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-none bg-[var(--bun-surface)] border-2 border-[var(--bun-border)] p-6 bun-shadow-lg space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-none bg-[var(--bun-yellow)] border border-[var(--bun-border)] flex items-center justify-center">
              <Palette className="w-4 h-4 text-[#171717]" />
            </span>
            <div>
              <h2 className="font-display font-extrabold text-base">Global Brand Kit</h2>
              <p className="text-[11px] text-[var(--bun-text-secondary)]">
                Saved locally on your device
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-none hover:bg-[var(--bun-surface-muted)]"
            aria-label="Close Brand Kit"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="font-bold block mb-1">Brand Name</label>
            <input
              type="text"
              value={kit.brandName}
              onChange={(e) => setKit({ ...kit, brandName: e.target.value })}
              className="w-full px-3 py-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] font-semibold"
            />
          </div>
          <div>
            <label className="font-bold block mb-1">Social Handle / URL</label>
            <input
              type="text"
              value={kit.handle}
              onChange={(e) => setKit({ ...kit, handle: e.target.value })}
              className="w-full px-3 py-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] font-semibold"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold block mb-1">Primary Color</label>
              <input
                type="color"
                value={kit.primaryColor}
                onChange={(e) => setKit({ ...kit, primaryColor: e.target.value })}
                className="w-full h-9 rounded-none border-[1.5px] border-[var(--bun-border)] cursor-pointer"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Accent Color</label>
              <input
                type="color"
                value={kit.accentColor}
                onChange={(e) => setKit({ ...kit, accentColor: e.target.value })}
                className="w-full h-9 rounded-none border-[1.5px] border-[var(--bun-border)] cursor-pointer"
              />
            </div>
          </div>
          <div>
            <label className="font-bold block mb-1">Logo Mark</label>
            <label className="flex items-center gap-3 p-3 rounded-none border border-dashed border-[var(--bun-border)]/50 bg-[var(--bun-surface-muted)] cursor-pointer">
              {kit.logoDataUrl ? (
                <img
                  src={kit.logoDataUrl}
                  alt="Brand logo"
                  className="w-10 h-10 rounded-none object-contain bg-white border border-[var(--bun-border)]/30"
                />
              ) : (
                <Upload className="w-5 h-5" />
              )}
              <span className="font-semibold text-[var(--bun-text-secondary)]">
                {kit.logoDataUrl ? 'Change logo...' : 'Upload PNG / SVG logo...'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleLogoUpload(f);
                }}
              />
            </label>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="w-full py-2.5 rounded-none bg-[var(--bun-yellow)] border-[1.5px] border-[var(--bun-border)] font-display font-extrabold text-sm bun-shadow-sm flex items-center justify-center gap-1.5"
        >
          {saved ? <Check className="w-4 h-4" /> : null}
          {saved ? 'Saved Brand Kit!' : 'Save Brand Kit'}
        </button>
      </div>
    </div>
  );
};
