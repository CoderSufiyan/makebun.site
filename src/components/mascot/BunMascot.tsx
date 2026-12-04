import React from 'react';

export type BunPose =
  | 'waving'
  | 'pencil'
  | 'camera'
  | 'headphones'
  | 'play'
  | 'slides'
  | 'canvas';

interface BunMascotProps {
  pose?: BunPose;
  className?: string;
}

export const BunMascot: React.FC<BunMascotProps> = ({
  pose = 'waving',
  className = 'w-16 h-16',
}) => {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={`Makebun mascot (${pose})`}
    >
      {/* Subtle ground shadow */}
      <ellipse cx="60" cy="104" rx="34" ry="6" fill="#242424" fillOpacity="0.12" />

      {/* Headphones band (behind/over head when pose === 'headphones') */}
      {pose === 'headphones' && (
        <path
          d="M24 62C24 34 38 22 60 22C82 22 96 34 96 62"
          stroke="#242424"
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}

      {/* Left stubby arm */}
      <path
        d={
          pose === 'waving'
            ? 'M26 70C16 64 13 52 19 46C24 41 30 48 31 58'
            : 'M26 70C17 72 15 80 21 84C26 87 31 82 32 76'
        }
        fill="#FFE58F"
        stroke="#242424"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Right stubby arm */}
      <path
        d={
          pose === 'pencil'
            ? 'M94 68C104 62 108 55 103 49C99 44 91 52 90 60'
            : 'M94 70C103 72 105 80 99 84C94 87 89 82 88 76'
        }
        fill="#FFE58F"
        stroke="#242424"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Little feet */}
      <ellipse cx="45" cy="98" rx="8" ry="5" fill="#FFC5A8" stroke="#242424" strokeWidth="3" />
      <ellipse cx="75" cy="98" rx="8" ry="5" fill="#FFC5A8" stroke="#242424" strokeWidth="3" />

      {/* Main Bun Body */}
      <path
        d="M22 76C22 46 34 28 60 28C86 28 98 46 98 76C98 90 85 96 60 96C35 96 22 90 22 76Z"
        fill="#FFE58F"
        stroke="#242424"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />

      {/* Warm baked highlight / swirl on top */}
      <path
        d="M44 38C50 33 60 32 69 35"
        stroke="#FFC5A8"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M52 44C57 41 64 41 68 43"
        stroke="#242424"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.35"
      />

      {/* Eyes */}
      <circle cx="46" cy="62" r="4.2" fill="#242424" />
      <circle cx="44.8" cy="60.5" r="1.4" fill="#FFFFFF" />
      <circle cx="74" cy="62" r="4.2" fill="#242424" />
      <circle cx="72.8" cy="60.5" r="1.4" fill="#FFFFFF" />

      {/* Rosy cheeks */}
      <ellipse cx="37" cy="69" rx="5" ry="3" fill="#FFC5A8" />
      <ellipse cx="83" cy="69" rx="5" ry="3" fill="#FFC5A8" />

      {/* Happy mouth */}
      <path
        d="M53 69C55.5 73.5 64.5 73.5 67 69"
        stroke="#242424"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Pose-specific props */}
      {pose === 'headphones' && (
        <>
          <rect x="14" y="52" width="12" height="24" rx="6" fill="#C9A7F5" stroke="#242424" strokeWidth="3" />
          <rect x="94" y="52" width="12" height="24" rx="6" fill="#C9A7F5" stroke="#242424" strokeWidth="3" />
        </>
      )}

      {pose === 'pencil' && (
        <g transform="translate(88, 30) rotate(28)">
          <rect x="0" y="0" width="10" height="32" rx="2" fill="#C9A7F5" stroke="#242424" strokeWidth="2.5" />
          <path d="M0 32L5 42L10 32H0Z" fill="#FAF7F2" stroke="#242424" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M3.5 39L5 42L6.5 39H3.5Z" fill="#242424" />
        </g>
      )}

      {pose === 'camera' && (
        <g transform="translate(36, 74)">
          <rect x="0" y="4" width="48" height="28" rx="6" fill="#DCEBFA" stroke="#242424" strokeWidth="2.8" />
          <rect x="16" y="0" width="16" height="6" rx="2" fill="#C9A7F5" stroke="#242424" strokeWidth="2.5" />
          <circle cx="24" cy="18" r="8" fill="#FFFFFF" stroke="#242424" strokeWidth="2.5" />
          <circle cx="24" cy="18" r="3.5" fill="#242424" />
          <circle cx="39" cy="11" r="2.2" fill="#FFC5A8" />
        </g>
      )}

      {pose === 'play' && (
        <g transform="translate(82, 68)">
          <circle cx="14" cy="14" r="13" fill="#D5EFD8" stroke="#242424" strokeWidth="2.8" />
          <path d="M11 9L20 14L11 19V9Z" fill="#242424" />
        </g>
      )}

      {pose === 'slides' && (
        <g transform="translate(76, 66)">
          <rect x="0" y="0" width="32" height="24" rx="4" fill="#F8D5E1" stroke="#242424" strokeWidth="2.6" />
          <line x1="6" y1="8" x2="22" y2="8" stroke="#242424" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="6" y1="14" x2="16" y2="14" stroke="#242424" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}

      {pose === 'canvas' && (
        <g transform="translate(78, 64)">
          <rect x="0" y="0" width="28" height="28" rx="5" fill="#E8DAFA" stroke="#242424" strokeWidth="2.6" />
          <circle cx="10" cy="11" r="4" fill="#FFE58F" stroke="#242424" strokeWidth="2" />
          <path d="M5 23L13 15L19 20L23 16L25 23H5Z" fill="#D5EFD8" stroke="#242424" strokeWidth="2" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
};
