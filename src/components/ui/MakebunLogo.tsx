import React from 'react';

export const MakebunLogo: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect width="64" height="64" fill="#141414" />
    <rect x="11" y="13" width="11" height="38" fill="#F7F5F0" />
    <rect x="42" y="13" width="11" height="38" fill="#F7F5F0" />
    <path d="M22 13L32 28L42 13V29L32 43L22 29V13Z" fill="#FF4F00" />
    <rect x="29" y="13" width="6" height="6" fill="#F7F5F0" />
  </svg>
);
