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
    <div className="prepnx-student-theme dashboard-background relative min-h-screen text-[#111111] selection:bg-[#EEE8FF] selection:text-[#7B59C8] flex flex-col font-sans overflow-x-clip">
      <div className="relative z-10 flex-1 flex flex-col">
        {children}
      </div>
    </div>
  );
}

