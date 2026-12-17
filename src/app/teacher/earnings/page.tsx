'use client';

import React from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { TeacherEarningsManager } from '@/components/teacher/TeacherEarningsManager';
import { ArrowLeft } from 'lucide-react';

export default function TeacherEarningsPage() {
  return (
    <div className="min-h-screen dashboard-background flex flex-col text-[var(--text-dark)] dark:text-white">
      <Header />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Link
          href="/teacher"
          className="inline-flex items-center gap-1.5 text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-body)] hover:text-[var(--primary)] dark:hover:text-white transition-colors"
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
