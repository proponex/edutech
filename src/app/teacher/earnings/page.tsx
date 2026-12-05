'use client';

import React from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { TeacherEarningsManager } from '@/components/teacher/TeacherEarningsManager';
import { ArrowLeft } from 'lucide-react';

export default function TeacherEarningsPage() {
  return (
    <div className="min-h-screen dashboard-background flex flex-col text-[#111111] dark:text-neutral-100">
      <Header />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Link
          href="/teacher"
          className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider font-display text-[#434343] hover:text-[#111111] dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          <span>Back to Teacher Dashboard</span>
        </Link>
        <TeacherEarningsManager />
      </main>
      <Footer />
    </div>
  );
}
