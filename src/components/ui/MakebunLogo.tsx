import React from 'react';

export const MakebunLogo: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect width="64" height="64" fill="#FF4F00" />
    <path d="M15 48V16H24L32 29L40 16H49V48H41V29L32 43L23 29V48H15Z" fill="#FFFDF7" />
  </svg>
);
