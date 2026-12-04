import React, { useState } from 'react';
import { Clipboard, Upload } from 'lucide-react';

interface ToolDropzoneCardProps {
  title: string;
  subtitle: string;
  accept?: string;
  multiple?: boolean;
  onFileSelect: (file: File) => void;
  onFilesSelect?: (files: File[]) => void;
  onUseSample?: () => void;
  sampleLabel?: string;
}

export const ToolDropzoneCard: React.FC<ToolDropzoneCardProps> = ({
  title,
  subtitle,
  accept = 'image/*',
  multiple = false,
  onFileSelect,
  onFilesSelect,
  onUseSample,
  sampleLabel = 'Try with sample image',
}) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const arr = Array.from(fileList);
    if (multiple && onFilesSelect) {
      onFilesSelect(arr);
    } else {
      onFileSelect(arr[0]);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="w-full max-w-xl bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] rounded-3xl p-6 sm:p-8 bun-shadow-md">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-4 p-8 sm:p-10 rounded-2xl border-2 border-dashed transition-all cursor-pointer text-center ${
          isDragging
            ? 'border-[var(--bun-border)] bg-[var(--bun-yellow)]/30 scale-[1.01]'
            : 'border-[var(--bun-border)]/40 bg-[var(--bun-surface-muted)] hover:border-[var(--bun-border)]'
        }`}
      >
        {/* Crisp custom Makebun Drop SVG */}
        <svg
          width="112"
          height="92"
          viewBox="0 0 112 92"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-xs"
          aria-hidden="true"
        >
          <rect
            x="14"
            y="14"
            width="64"
            height="54"
            rx="12"
            transform="rotate(-7 14 14)"
            fill="#E8DAFA"
            stroke="#171717"
            strokeWidth="2.5"
          />
          <rect
            x="30"
            y="18"
            width="68"
            height="56"
            rx="12"
            fill="#FFFFFF"
            stroke="#171717"
            strokeWidth="2.5"
          />
          <circle cx="48" cy="36" r="6" fill="#FDE68A" stroke="#171717" strokeWidth="2" />
          <path
            d="M36 62L50 48L62 58L74 44L90 62H36Z"
            fill="#D5EFD8"
            stroke="#171717"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="88" cy="68" r="16" fill="#FDE68A" stroke="#171717" strokeWidth="2.5" />
          <path
            d="M88 74V62M88 62L83 67M88 62L93 67"
            stroke="#171717"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <div className="space-y-1.5">
          <h2 className="font-display font-extrabold text-lg sm:text-xl text-[var(--bun-text)]">
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--bun-text-secondary)] max-w-sm mx-auto">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--bun-yellow)] border-[1.5px] border-[var(--bun-border)] text-[#171717] text-xs font-extrabold bun-shadow-sm">
            <Upload className="w-3.5 h-3.5" />
            Choose File
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bun-surface)] border border-[var(--bun-border)]/40 text-[11px] font-bold text-[var(--bun-text-secondary)]">
            <Clipboard className="w-3.5 h-3.5" />
            Paste ⌘V
          </span>
        </div>

        <p className="text-[11px] font-semibold text-[var(--bun-text-secondary)]">
          100% browser-local · Nothing leaves your device
        </p>

        <input
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </label>

      {onUseSample && (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={onUseSample}
            className="text-xs font-bold underline underline-offset-2 text-[var(--bun-text-secondary)] hover:text-[var(--bun-text)]"
          >
            {sampleLabel}
          </button>
        </div>
      )}
    </div>
  );
};
