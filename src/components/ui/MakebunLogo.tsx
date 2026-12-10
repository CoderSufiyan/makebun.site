import React from 'react';

export const MakebunLogo: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="16" fill="#059669" />
    {/* Flowing lowercase cursive "m" */}
    <path
      d="M12 42 C14 26, 20 22, 22 28 C23 33, 21 42, 21 42 C24 27, 30 22, 33 28 C35 33, 33 42, 33 42 C36 27, 43 22, 46 29 C48 34, 46 41, 51 40"
      stroke="#FFFFFF"
      strokeWidth="4.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
