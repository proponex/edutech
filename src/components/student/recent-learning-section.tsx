'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { User, PlayCircle, BookOpen, GraduationCap, CheckCircle2 } from 'lucide-react';
import { StudentRecentLearning } from '@/types';

interface RecentLearningSectionProps {
  learning: StudentRecentLearning | null;
}

export function RecentLearningSection({ learning }: RecentLearningSectionProps) {
  if (!learning) return null;

  return (
    <section className="w-full">
      <Card className="neo-container">
        <div className="px-6 py-3 bg-[image:var(--grad-card)] border-b border-[var(--border-soft)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--primary)] dark:text-[var(--primary-light)]">
              Recent Learning • Last Watched
            </span>
          </div>
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            Active Classroom
          </span>
        </div>

        <CardContent className="p-6 sm:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* LEFT COLUMN: Channel Name, Teacher Details, Channel Information */}
            <div className="lg:col-span-7 space-y-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  {learning.className && (
                    <Badge variant="primary" className="text-xs font-bold">
                      <GraduationCap className="w-3.5 h-3.5 mr-1" />
                      {learning.className}
                    </Badge>
                  )}
                  {learning.subjectName && (
                    <Badge variant="secondary" className="text-xs font-semibold">
                      <BookOpen className="w-3 h-3 mr-1" />
                      {learning.subjectName}
                    </Badge>
                  )}
                </div>

                {/* Channel Name */}
                <Link href={`/channels/${learning.channelId}`}>
                  <h2 className="section-heading-fredoka text-2xl sm:text-3xl text-[var(--text-dark)] dark:text-white hover:text-[var(--primary)] dark:hover:text-[var(--primary-light)] transition-colors">
                    {learning.channelName}
                  </h2>
                </Link>

                {/* Channel Information / Description */}
                <p className="page-body text-xs sm:text-sm dark:text-neutral-400 line-clamp-2">
                  {learning.channelDescription || 'Comprehensive curriculum lessons, interactive quizzes, and concept mastery.'}
                </p>
              </div>

              {/* Teacher Details */}
              <div className="flex items-center gap-3.5 p-3 rounded-xl bg-white dark:bg-neutral-900/80 border border-[var(--border-soft)] dark:border-white/25 w-fit">
                <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-[var(--card-tint-1)] dark:bg-[#2A1068] border border-[var(--border-soft)] dark:border-white/25 flex items-center justify-center shrink-0">
                  {learning.teacherPhotoUrl ? (
                    <Image
                      src={learning.teacherPhotoUrl}
                      alt={learning.teacherName}
                      width={44}
                      height={44}
                      className="w-full h-full object-cover"
                      unoptimized
                    />
                  ) : (
                    <User className="w-6 h-6 text-[var(--primary)] dark:text-[var(--primary-light)]" />
                  )}
                </div>
                <div className="min-w-0 pr-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block">
                    Instructor
                  </span>
                  <span className="text-sm font-bold text-neutral-900 dark:text-white truncate block">
                    {learning.teacherName}
                  </span>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Overall Learning %, Progress Bar, Continue Learning Button */}
            <div className="lg:col-span-5 p-6 neo-card-secondary space-y-5">
              <div className="flex items-end justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-400 block">
                    Overall Learning
                  </span>
                  <span className="kpi-number text-3xl sm:text-4xl text-[var(--text-dark)] dark:text-white">
                    {learning.overallPercentage}%
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                    {learning.completedItems} of {learning.totalItems} done
                  </span>
                </div>
              </div>

              {/* Progress Bar (calculated strictly from real completed content) */}
              <div className="w-full h-3.5 rounded-full progress-track overflow-hidden p-0.5 border border-[var(--border-soft)] dark:border-white/25">
                <div
                  className="h-full rounded-full progress-bar-a transition-all duration-700"
                  style={{ width: `${Math.max(learning.overallPercentage, 3)}%` }}
                />
              </div>

              {/* Action Button */}
              <div className="pt-1">
                <Link href={`/channels/${learning.channelId}`} className="block">
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full font-bold shadow-md shadow-[0_6px_16px_-4px_var(--glow)] flex items-center justify-center gap-2 py-3"
                  >
                    <PlayCircle className="w-5 h-5" />
                    Continue Watching
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
