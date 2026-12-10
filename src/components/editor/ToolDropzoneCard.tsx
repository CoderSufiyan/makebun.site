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
    <div className="w-full max-w-xl bg-[var(--bun-surface-solid)] border-[1.5px] border-[var(--bun-border)] p-6 sm:p-8">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-4 p-8 sm:p-10 border-[1.5px] border-dashed transition-colors cursor-pointer text-center ${
          isDragging
            ? 'border-[#059669] bg-[#059669]/5'
            : 'border-[var(--bun-border)]/45 bg-[var(--bun-surface-muted)] hover:border-[#059669]'
        }`}
      >
        {/* Crisp Editorial Swiss Drop SVG */}
        <svg
          width="96"
          height="78"
          viewBox="0 0 96 78"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <rect x="14" y="10" width="56" height="52" fill="#E9EEE7" stroke="#0F172A" strokeWidth="2" />
          <rect x="24" y="16" width="56" height="52" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
          <path d="M24 16H46V26H24V16Z" fill="#0F172A" />
          <rect x="60" y="42" width="22" height="22" fill="#059669" stroke="#0F172A" strokeWidth="2" />
          <path
            d="M71 58V48M71 48L67 52M71 48L75 52"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="square"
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
