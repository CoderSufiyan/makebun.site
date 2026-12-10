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
    <div className="w-full max-w-xl rounded-2xl bg-[var(--bun-surface-solid)] border border-[var(--bun-border)] p-5 sm:p-7 shadow-sm">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-4 p-8 sm:p-10 rounded-xl border-2 border-dashed transition-colors cursor-pointer text-center ${
          isDragging
            ? 'border-[#059669] bg-[#059669]/5'
            : 'border-[var(--bun-border)] bg-[var(--bun-surface-muted)]/60 hover:border-[#059669]'
        }`}
      >
        {/* Soft Modern Drop Illustration */}
        <svg
          width="88"
          height="72"
          viewBox="0 0 96 78"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <rect x="14" y="10" width="56" height="52" rx="8" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.5" />
          <rect x="24" y="16" width="56" height="52" rx="8" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.5" />
          <rect x="32" y="26" width="24" height="4" rx="2" fill="#CBD5E1" />
          <rect x="32" y="34" width="36" height="4" rx="2" fill="#E2E8F0" />
          <rect x="58" y="40" width="26" height="26" rx="8" fill="#059669" />
          <path
            d="M71 58V48M71 48L67 52M71 48L75 52"
            stroke="#FFFFFF"
            strokeWidth="2.2"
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
          <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] text-white text-xs font-bold shadow-sm">
            <Upload className="w-3.5 h-3.5" />
            Choose File
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--bun-surface-solid)] border border-[var(--bun-border)] text-[11px] font-semibold text-[var(--bun-text)]">
            <Clipboard className="w-3.5 h-3.5" />
            Paste ⌘V
          </span>
        </div>

        <p className="text-[11px] font-medium text-[var(--bun-text-secondary)]">
          100% browser-local · Your files never leave your device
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
            className="text-xs font-bold underline underline-offset-2 text-[var(--bun-text-secondary)] hover:text-[#059669] cursor-pointer"
          >
            {sampleLabel}
          </button>
        </div>
      )}
    </div>
  );
};
