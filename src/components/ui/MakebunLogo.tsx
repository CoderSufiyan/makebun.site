import React from 'react';

export const MakebunLogo: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="16" fill="#059669" />
    {/* Duotone rounded lowercase "m": right arch in soft mint, left arch in crisp white */}
    <path
      d="M32 44V27C32 22 36 19 40 19C44 19 48 21 48 26V44"
      stroke="#A7F3D0"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16 44V26C16 21 20 19 24 19C28 19 32 22 32 27V44"
      stroke="#FFFFFF"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
