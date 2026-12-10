import React from 'react';

export const MakebunLogo: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="16" fill="#0F172A" />
    {/* Black & green duotone folded-corner PDF/document symbol */}
    <path
      d="M20 14C17.7909 14 16 15.7909 16 18V46C16 48.2091 17.7909 50 20 50H44C46.2091 50 48 48.2091 48 46V25L37 14H20Z"
      fill="#10B981"
    />
    <path d="M37 14V25H48L37 14Z" fill="#0F172A" fillOpacity="0.45" />
    <rect x="23" y="31" width="18" height="3.5" rx="1.75" fill="#0F172A" />
    <rect x="23" y="38" width="12" height="3.5" rx="1.75" fill="#0F172A" />
  </svg>
);
