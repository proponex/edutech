'use client';

import React from 'react';
import { BookColorPalette } from './bookshelf-theme';

interface BookSpineProps {
  spineTitle: string;
  volumeLabel: string;
  palette: BookColorPalette;
  thickness: number;
  height: number;
  isSelected: boolean;
  isCentered?: boolean;
}

/**
 * Vintage collector-style vertical book spine facing forward when books align side-by-side.
 * Features top-to-bottom vertical class title (`writing-mode: vertical-rl`) and framed edition plate.
 */
export function BookSpine({
  spineTitle,
  volumeLabel,
  palette,
  thickness,
  height,
  isSelected,
  isCentered = false,
}: BookSpineProps) {
  return (
    <div
      className="book-backface-hidden absolute top-0 flex flex-col items-center justify-between py-2.5 sm:py-3 select-none overflow-hidden"
      style={{
        width: `${thickness}px`,
        height: `${height}px`,
        left: `${-thickness / 2}px`,
        transform: 'rotateY(-90deg) translateZ(0.6px)',
        backgroundColor: palette.spineBg,
        border: isSelected
          ? '2.5px solid #9677D9'
          : isCentered
          ? '2px solid #111111'
          : '1.5px solid #111111',
        boxShadow: isSelected ? 'inset 0 0 0 1.5px #FAF6EC' : 'none',
        borderRadius: '3px 2px 2px 3px',
      }}
    >
      {/* Tactile vertical cloth crease highlight and spine edge bevel */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(to right, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.06) 8px, transparent 36%, rgba(0,0,0,0.24) 100%)',
        }}
      />

      {/* Top Headband Bars & Small Emblem Stamp */}
      <div className="relative z-10 w-full px-1.5 flex flex-col items-center gap-1">
        <div
          className="w-full h-[3px] rounded-full opacity-90"
          style={{ backgroundColor: palette.trimColor }}
        />
        <span
          className="font-mono text-[8px] font-black tracking-widest uppercase leading-none opacity-85"
          style={{ color: palette.trimColor }}
        >
          PREPNX
        </span>
        <div
          className="w-3/4 h-[1px] opacity-40"
          style={{ backgroundColor: palette.trimColor }}
        />
      </div>

      {/* Center Vertical Display Title Reading Top-to-Bottom */}
      <div
        className="relative z-10 flex-1 flex items-center justify-center px-1 py-2"
        style={{ writingMode: 'vertical-rl' }}
      >
        <span
          className="font-display text-base sm:text-lg font-black uppercase tracking-[0.16em] whitespace-nowrap"
          style={{ color: '#FAF6EC' }}
        >
          {spineTitle}
        </span>
      </div>

      {/* Framed Vintage Volume Foot Plate */}
      <div className="relative z-10 w-full px-1.5 flex flex-col items-center gap-1">
        <div
          className={`w-full py-1 px-0.5 text-center border ${
            isSelected
              ? 'bg-[#9677D9] border-[#111111] text-white'
              : 'bg-[#FAF6EC]/92 border-[#111111]/65 text-[#111111]'
          }`}
        >
          <span className="block font-mono text-[8px] sm:text-[9px] font-black tracking-wider uppercase leading-none">
            {volumeLabel.replace('VOL. ', 'V.')}
          </span>
        </div>
        <div
          className="w-full h-[2.5px] rounded-full opacity-90"
          style={{ backgroundColor: palette.trimColor }}
        />
      </div>
    </div>
  );
}
