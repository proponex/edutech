'use client';

import React from 'react';

/**
 * Custom Parent & Child educational SVG illustration (Orange, Charcoal, Warm White).
 */
export function ParentChildIllustration({
  className = '',
  size = 56,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#FFF7ED" />
      <circle cx="48" cy="14" r="6" fill="#FFEDD5" />
      {/* Parent figure */}
      <circle cx="24" cy="22" r="6.5" fill="#1F2937" />
      <path
        d="M12 49 C12 37, 17 31, 24 31 C31 31, 36 37, 36 49 Z"
        fill="#EA580C"
      />
      <path
        d="M15 49 C15 39, 19 34, 24 34 C29 34, 33 39, 33 49 Z"
        fill="#F97316"
      />
      {/* Child figure alongside */}
      <circle cx="43" cy="28.5" r="5" fill="#1F2937" />
      <path
        d="M34 49 C34 40, 38 35.5, 43 35.5 C48 35.5, 52 40, 52 49 Z"
        fill="#1F2937"
      />
      <rect x="38.5" y="40.5" width="9" height="6.5" rx="1.5" fill="#FFEDD5" />
      {/* Connecting heart / progress badge */}
      <circle cx="33" cy="19" r="5" fill="#FFFFFF" stroke="#FED7AA" strokeWidth="1.5" />
      <path
        d="M33 21.4 C33 21.4 30.2 19.6 30.2 17.8 C30.2 16.9 30.9 16.3 31.7 16.3 C32.3 16.3 32.8 16.6 33 17.1 C33.2 16.6 33.7 16.3 34.3 16.3 C35.1 16.3 35.8 16.9 35.8 17.8 C35.8 19.6 33 21.4 33 21.4 Z"
        fill="#F97316"
      />
    </svg>
  );
}

/**
 * Custom Teacher with Students & Classroom Board SVG illustration.
 */
export function TeacherStudentsIllustration({
  className = '',
  size = 56,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#F3F4F6" />
      {/* Classroom whiteboard */}
      <rect x="18" y="10" width="36" height="24" rx="3.5" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="1.8" />
      <path d="M23 19 L30 16 L36 22 L47 15" stroke="#F97316" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="47" cy="15" r="2" fill="#EA580C" />
      <rect x="23" y="25" width="14" height="2.2" rx="1" fill="#E5E7EB" />
      {/* Educator figure */}
      <circle cx="17" cy="24" r="5.5" fill="#1F2937" />
      <path d="M8 46 C8 36, 12 31, 17 31 C22 31, 26 36, 26 46 Z" fill="#F97316" />
      {/* Students seated / listening */}
      <circle cx="34" cy="39" r="3.8" fill="#1F2937" />
      <path d="M28 52 C28 45.5, 30.5 43, 34 43 C37.5 43, 40 45.5, 40 52 Z" fill="#374151" />
      <circle cx="47" cy="39" r="3.8" fill="#1F2937" />
      <path d="M41 52 C41 45.5, 43.5 43, 47 43 C50.5 43, 53 45.5, 53 52 Z" fill="#4B5563" />
    </svg>
  );
}

/**
 * Custom Student with Stacked Books & Graduation Accent SVG illustration.
 */
export function StudentBooksIllustration({
  className = '',
  size = 56,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#FFEDD5" />
      {/* Student head + graduation cap */}
      <path d="M32 10 L46 16 L32 22 L18 16 Z" fill="#1F2937" />
      <path d="M43 17.5 L43 24" stroke="#EA580C" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="32" cy="24.5" r="6" fill="#1F2937" />
      <path d="M20 41 C20 33.5, 25 30, 32 30 C39 30, 44 33.5, 44 41 Z" fill="#F97316" />
      {/* Stacked colorful books in front */}
      <rect x="14" y="40" width="36" height="6" rx="2" fill="#1F2937" />
      <rect x="17" y="41.5" width="22" height="3" rx="1" fill="#FFFFFF" />
      <rect x="16" y="46.5" width="32" height="6" rx="2" fill="#EA580C" />
      <rect x="20" y="48" width="20" height="3" rx="1" fill="#FFEDD5" />
    </svg>
  );
}
