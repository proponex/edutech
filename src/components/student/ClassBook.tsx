'use client';

import React from 'react';
import { ClassItem } from '@/types';
import {
  getAcademicSubtitle,
  getBookCoverMotif,
  getBookPalette,
  getBookSpineTitle,
  getVolumeNumber,
} from './bookshelf-theme';
import { BookCover } from './BookCover';
import { BookSpine } from './BookSpine';

export interface ClassBookProps {
  classItem: ClassItem;
  index: number;
  slotIndex?: number;
  isCentered: boolean;
  isSelected: boolean;
  clickPopPulse?: number;
  width: number;
  height: number;
  thickness: number;
  onClick?: () => void;
  onSlotClick?: (slotIdx: number, classItem: ClassItem) => void;
}

/**
 * Interactive 3D closed physical hardcover book placed inside a continuous infinite-carousel slot.
 * Clicking selects the class immediately and triggers a tactile click pop-up animation (`transform` only).
 */
function ClassBookComponent({
  classItem,
  index,
  slotIndex,
  isCentered,
  isSelected,
  clickPopPulse = 0,
  width,
  height,
  thickness,
  onClick,
  onSlotClick,
}: ClassBookProps) {
  const palette = getBookPalette(classItem, index);
  const motif = getBookCoverMotif(classItem, index);
  const spineTitle = getBookSpineTitle(classItem.name);
  const subtitle = getAcademicSubtitle(classItem.name, classItem.display_order);
  const volumeLabel = getVolumeNumber(classItem, index);
  const halfThickness = thickness / 2;

  const popAnimClass =
    clickPopPulse > 0
      ? clickPopPulse % 2 === 1
        ? 'book-click-pop-a'
        : 'book-click-pop-b'
      : '';

  const triggerSelect = () => {
    if (onSlotClick && typeof slotIndex === 'number') {
      onSlotClick(slotIndex, classItem);
    } else if (onClick) {
      onClick();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerSelect();
    }
  };

  return (
    <div
      role="button"
      tabIndex={isCentered ? 0 : -1}
      aria-label={`${classItem.name}${isSelected ? ' (selected class)' : ''}`}
      aria-pressed={isSelected}
      onClick={triggerSelect}
      onKeyDown={handleKeyDown}
      className={`book-focus-target book-preserve-3d relative outline-none select-none cursor-pointer focus-visible:ring-0 rounded-[3px] ${
        !isCentered ? 'bookshelf-side-book' : ''
      }`}
      style={{
        width: `${width}px`,
        height: `${height}px`,
      }}
    >
      <div
        className={`relative w-full h-full book-preserve-3d ${
          !isCentered ? 'book-hover-lift transition-transform duration-150' : ''
        } ${popAnimClass}`}
      >
        {/* Physical Vertical Book Spine */}
        <BookSpine
          spineTitle={spineTitle}
          volumeLabel={volumeLabel}
          palette={palette}
          thickness={thickness}
          height={height}
          isSelected={isSelected}
          isCentered={isCentered}
        />

        {/* Solid Back Hardcover Board */}
        <div
          aria-hidden="true"
          className="book-backface-hidden absolute inset-0 border-2 border-[#111111]"
          style={{
            transform: `translateZ(${-halfThickness}px) rotateY(180deg)`,
            backgroundColor: palette.spineBg,
          }}
        />

        {/* Paper Block Right Fore-Edge */}
        <div
          aria-hidden="true"
          className="book-page-foreedge book-backface-hidden absolute border-y border-r border-[#111111]/45"
          style={{
            width: `${thickness - 4}px`,
            height: `${height - 8}px`,
            top: '4px',
            right: `${-(thickness - 4) / 2 - 2}px`,
            transform: 'rotateY(90deg)',
          }}
        />

        {/* Paper Block Top Headband Edge */}
        <div
          aria-hidden="true"
          className="book-page-topedge book-backface-hidden absolute border-x border-t border-[#111111]/40"
          style={{
            width: `${width - 6}px`,
            height: `${thickness - 4}px`,
            top: `${-(thickness - 4) / 2 + 4}px`,
            left: '2px',
            transform: 'rotateX(90deg)',
          }}
        />

        {/* Paper Block Bottom Edge */}
        <div
          aria-hidden="true"
          className="book-page-topedge book-backface-hidden absolute border-x border-b border-[#111111]/40"
          style={{
            width: `${width - 6}px`,
            height: `${thickness - 4}px`,
            bottom: `${-(thickness - 4) / 2 + 4}px`,
            left: '2px',
            transform: 'rotateX(-90deg)',
          }}
        />

        {/* Closed Front Hardcover */}
        <BookCover
          classNameTitle={classNameTitleOrFallback(classItem.name)}
          subtitle={subtitle}
          volumeLabel={volumeLabel}
          palette={palette}
          motif={motif}
          isCentered={isCentered}
          isSelected={isSelected}
          halfThickness={halfThickness}
        />
      </div>
    </div>
  );
}

export const ClassBook = React.memo(ClassBookComponent);

function classNameTitleOrFallback(name: string): string {
  return (name || 'Class').trim();
}
