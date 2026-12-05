import React from 'react';

export default function AbsensiKuLogo({ size = 'md', variant = 'sidebar' }) {
  const dim = size === 'lg' ? 'w-14 h-14' : 'w-8 h-8';
  const strokeColor = variant === 'login' ? '#25589D' : '#1E293B';

  return (
    <svg viewBox="0 0 64 64" className={`${dim} shrink-0`} fill="none" aria-label="Logo AbsensiKu">
      {/* Badan Kalender Putih */}
      <rect
        x="10"
        y="14"
        width="44"
        height="42"
        rx="9"
        fill="#FFFFFF"
        stroke={strokeColor}
        strokeWidth="3.5"
      />
      {/* Header Kalender Biru */}
      <path
        d="M11.75 23C11.75 18.9959 14.9959 15.75 19 15.75H45C49.0041 15.75 52.25 18.9959 52.25 23V27H11.75V23Z"
        fill="#4A89DC"
      />
      {/* Ring Kalender Atas */}
      <rect x="20" y="8" width="4.5" height="10" rx="2.25" fill={strokeColor} />
      <rect x="39.5" y="8" width="4.5" height="10" rx="2.25" fill={strokeColor} />
      {/* Tanda Centang di Tengah Kalender */}
      <path
        d="M23 39.5L29.5 46L42.5 33"
        stroke={strokeColor}
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
