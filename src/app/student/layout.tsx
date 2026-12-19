'use client';

import React, { useEffect } from 'react';

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Enforce light theme only for the entire student dashboard experience
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  return (
    <div className="prepnx-student-theme dashboard-background relative min-h-screen text-[#1F2937] selection:bg-[#FFEDD5] selection:text-[#C2410C] flex flex-col font-sans overflow-x-clip">
      <div className="relative z-10 flex-1 flex flex-col">
        {children}
      </div>
    </div>
  );
}

