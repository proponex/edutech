'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { BookColorPalette, BookCoverMotif } from '@/components/student/bookshelf-theme';

interface BookCoverProps {
  classNameTitle: string;
  subtitle: string;
  volumeLabel: string;
  palette: BookColorPalette;
  motif: BookCoverMotif;
  isCentered: boolean;
  isSelected: boolean;
  halfThickness: number;
}

function BookCoverIllustration({
  motif,
  palette,
}: {
  motif: BookCoverMotif;
  palette: BookColorPalette;
}) {
  return (
    <svg
      viewBox="0 0 120 110"
      aria-hidden="true"
      className="w-full h-full object-cover"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="120" height="110" fill={palette.coverBg} />
      {/* Atmospheric sun / horizon backdrop */}
      <circle cx="60" cy="48" r="38" fill={palette.trimColor} opacity="0.22" />
      <circle cx="60" cy="48" r="24" fill={palette.trimColor} opacity="0.35" />

      {motif === 'lighthouse' && (
        <>
          <polygon points="60,28 118,12 118,46" fill={palette.trimColor} opacity="0.32" />
          <polygon points="60,28 2,18 2,42" fill={palette.trimColor} opacity="0.24" />
          <path d="M0 84 Q30 76 60 84 T120 84 V110 H0 Z" fill={palette.spineBg} />
          <path d="M0 94 Q30 88 60 94 T120 94 V110 H0 Z" fill={palette.accentBg} opacity="0.8" />
          <polygon points="52,82 68,82 64,34 56,34" fill="#FAF6EC" stroke="#111111" strokeWidth="1.8" />
          <rect x="54" y="25" width="12" height="9" fill={palette.trimColor} stroke="#111111" strokeWidth="1.5" />
          <polygon points="52,25 68,25 60,17" fill="#111111" />
          <line x1="55" y1="50" x2="65" y2="50" stroke={palette.coverBand} strokeWidth="4" />
          <line x1="54" y1="65" x2="66" y2="65" stroke={palette.coverBand} strokeWidth="4" />
        </>
      )}

      {motif === 'arch' && (
        <>
          <rect x="14" y="34" width="92" height="76" fill={palette.spineBg} opacity="0.45" />
          <path d="M24 102 V56 A36 36 0 0 1 96 56 V102 Z" fill="#FAF6EC" stroke="#111111" strokeWidth="2" />
          <path d="M36 102 V62 A24 24 0 0 1 84 62 V102 Z" fill={palette.coverBand} stroke="#111111" strokeWidth="1.6" />
          <circle cx="60" cy="54" r="10" fill={palette.trimColor} stroke="#111111" strokeWidth="1.5" />
          <line x1="12" y1="102" x2="108" y2="102" stroke="#111111" strokeWidth="2.5" />
        </>
      )}

      {motif === 'compass' && (
        <>
          <circle cx="60" cy="55" r="34" fill="none" stroke="#FAF6EC" strokeWidth="1.8" />
          <circle cx="60" cy="55" r="26" fill={palette.spineBg} stroke={palette.trimColor} strokeWidth="1.4" />
          <polygon points="60,21 67,55 60,89 53,55" fill="#FAF6EC" stroke="#111111" strokeWidth="1.3" />
          <polygon points="26,55 60,48 94,55 60,62" fill={palette.trimColor} stroke="#111111" strokeWidth="1.3" />
          <circle cx="60" cy="55" r="6" fill="#9677D9" stroke="#111111" strokeWidth="1.5" />
        </>
      )}

      {motif === 'orbit' && (
        <>
          <ellipse cx="60" cy="55" rx="44" ry="16" transform="rotate(-22 60 55)" fill="none" stroke="#FAF6EC" strokeWidth="1.8" />
          <ellipse cx="60" cy="55" rx="44" ry="16" transform="rotate(24 60 55)" fill="none" stroke={palette.trimColor} strokeWidth="1.6" />
          <circle cx="60" cy="55" r="15" fill={palette.trimColor} stroke="#111111" strokeWidth="1.8" />
          <circle cx="93" cy="39" r="5" fill="#FAF6EC" stroke="#111111" strokeWidth="1.4" />
          <circle cx="29" cy="70" r="4" fill="#9677D9" stroke="#111111" strokeWidth="1.4" />
        </>
      )}

      {motif === 'prism' && (
        <>
          <line x1="6" y1="68" x2="48" y2="52" stroke="#FAF6EC" strokeWidth="2.5" />
          <line x1="72" y1="50" x2="114" y2="34" stroke={palette.trimColor} strokeWidth="2.5" />
          <line x1="72" y1="55" x2="114" y2="55" stroke="#FAF6EC" strokeWidth="2.5" />
          <line x1="72" y1="60" x2="114" y2="76" stroke="#9677D9" strokeWidth="2.5" />
          <polygon points="60,20 92,84 28,84" fill={palette.coverBand} stroke="#FAF6EC" strokeWidth="2" />
          <polygon points="60,20 92,84 60,84" fill={palette.trimColor} opacity="0.45" />
        </>
      )}

      {motif === 'botanical' && (
        <>
          <rect x="24" y="18" width="72" height="76" fill="#FAF6EC" opacity="0.16" stroke={palette.trimColor} strokeWidth="1.5" />
          <path d="M60 92 C60 64, 60 40, 60 22" stroke="#FAF6EC" strokeWidth="2.2" fill="none" />
          <path d="M60 72 C42 68, 34 54, 42 46 C50 48, 56 60, 60 72 Z" fill={palette.trimColor} stroke="#111111" strokeWidth="1.2" />
          <path d="M60 62 C78 58, 86 44, 78 36 C70 38, 64 50, 60 62 Z" fill="#FAF6EC" stroke="#111111" strokeWidth="1.2" />
          <path d="M60 46 C44 40, 40 28, 48 22 C54 26, 58 36, 60 46 Z" fill={palette.accentBg} stroke="#111111" strokeWidth="1.2" />
        </>
      )}

      {motif === 'waves' && (
        <>
          <circle cx="60" cy="36" r="14" fill="#FAF6EC" stroke="#111111" strokeWidth="1.6" />
          <path d="M0 64 Q20 52 40 64 T80 64 T120 64 V110 H0 Z" fill={palette.coverBand} stroke="#111111" strokeWidth="1.4" />
          <path d="M0 78 Q24 68 48 78 T96 78 T120 78 V110 H0 Z" fill={palette.spineBg} stroke={palette.trimColor} strokeWidth="1.4" />
          <path d="M0 92 Q25 84 50 92 T100 92 T120 92 V110 H0 Z" fill={palette.trimColor} opacity="0.88" />
        </>
      )}

      {motif === 'peaks' && (
        <>
          <circle cx="84" cy="30" r="11" fill={palette.trimColor} stroke="#111111" strokeWidth="1.5" />
          <polygon points="8,96 46,36 84,96" fill={palette.coverBand} stroke="#111111" strokeWidth="1.8" />
          <polygon points="36,96 74,28 112,96" fill="#FAF6EC" stroke="#111111" strokeWidth="1.8" />
          <polygon points="74,28 112,96 74,96" fill={palette.trimColor} opacity="0.65" />
        </>
      )}
    </svg>
  );
}

/**
 * Closed 3D hardcover exterior + solid rear board.
 * Uses vintage editorial cover plate art with an Active selection stamp when selected.
 */
export function BookCover({
  classNameTitle,
  subtitle,
  volumeLabel,
  palette,
  motif,
  isCentered,
  isSelected,
  halfThickness,
}: BookCoverProps) {
  return (
    <div
      className="book-preserve-3d absolute inset-0 pointer-events-none select-none"
      style={{
        transform: `translateZ(${halfThickness}px)`,
      }}
    >
      {/* EXTERIOR COLLECTOR FRONT COVER */}
      <div
        className="book-front-face book-backface-hidden absolute inset-0 border-[2.5px] flex flex-col justify-between p-2.5 sm:p-3 overflow-hidden"
        style={{
          transform: 'translateZ(0.5px)',
          backgroundColor: '#F5EFE2',
          borderColor: isSelected ? '#6244A6' : '#111111',
          boxShadow: isSelected
            ? '0 0 0 2px #111111, 6px 8px 0 #111111'
            : isCentered
            ? '5px 7px 0 #111111'
            : 'none',
        }}
      >
        {/* Subtle left cloth hinge line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1.5 w-[2px] opacity-25 bg-[#111111]"
        />

        {/* Top Collector Typography Band */}
        <div className="relative z-10 pl-1.5 text-center space-y-0.5 pt-0.5">
          <div className="flex items-center justify-end text-[7px] sm:text-[8px] font-mono font-black uppercase tracking-widest text-[#111111]/65">
            <span>{volumeLabel}</span>
          </div>
          <h3
            className={`font-display font-black tracking-tight text-[#111111] leading-none uppercase pt-0.5 break-words ${
              classNameTitle.length > 9
                ? 'text-xs sm:text-[15px]'
                : 'text-sm sm:text-xl'
            }`}
          >
            {classNameTitle}
          </h3>
          <p className="text-[8px] sm:text-[9px] font-extrabold uppercase tracking-wider text-[#555555] truncate">
            {subtitle}
          </p>
        </div>

        {/* Center Framed Cover Artwork Plate */}
        <div className="relative z-10 my-1.5 ml-1.5 flex-1 border-2 border-[#111111] overflow-hidden bg-[#111111]">
          <BookCoverIllustration motif={motif} palette={palette} />
        </div>

        {/* Bottom Collector Edition Stamp */}
        <div className="relative z-10 pl-1.5 flex items-center justify-end gap-1 pt-0.5">
          {isSelected ? (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 border border-[#111111] bg-[#9677D9] text-white text-[8px] font-black uppercase tracking-wider shrink-0">
              <CheckCircle2 className="w-2.5 h-2.5" />
              Active
            </span>
          ) : (
            <span className="px-1.5 py-0.5 border border-[#111111]/60 bg-white text-[#111111] text-[8px] font-black uppercase tracking-wider shrink-0">
              Edition
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
