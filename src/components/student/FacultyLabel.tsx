'use client';

import React from 'react';
import { User } from 'lucide-react';

interface FacultyLabelProps {
  className?: string;
}

/**
 * Shared faculty attribution label displayed below course/channel titles
 * across student-facing course cards.
 */
export function FacultyLabel({ className }: FacultyLabelProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] leading-tight${
        className ? ` ${className}` : ''
      }`}
    >
      <User className="w-3.5 h-3.5 shrink-0 text-[#F97316]" aria-hidden="true" />
      <span>Prepnx Faculty</span>
    </span>
  );
}
