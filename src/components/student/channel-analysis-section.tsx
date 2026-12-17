'use client';

import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BarChart3, ExternalLink, BookOpen } from 'lucide-react';
import { SubscribedSubjectProgress } from '@/types';

interface ChannelAnalysisSectionProps {
  subjects: SubscribedSubjectProgress[];
  onSelectSubject?: (item: SubscribedSubjectProgress) => void;
}

export function ChannelAnalysisSection({ subjects, onSelectSubject }: ChannelAnalysisSectionProps) {
  const safeSubjects = subjects || [];
  const activeCount = safeSubjects.filter((s) => s.enrollmentStatus !== 'past').length;
  const pastCount = safeSubjects.filter((s) => s.enrollmentStatus === 'past').length;

  const summaryBadgeText =
    safeSubjects.length === 0
      ? '0 Subjects Tracked'
      : activeCount > 0 && pastCount > 0
      ? `${activeCount} Active · ${pastCount} Past`
      : activeCount === 0 && pastCount > 0
      ? `${pastCount} Past ${pastCount === 1 ? 'Subject' : 'Subjects'}`
      : `${safeSubjects.length} ${safeSubjects.length === 1 ? 'Subscribed Subject' : 'Subscribed Subjects'}`;

  return (
    <section id="channel-analysis" className="w-full space-y-4 font-sans pb-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="section-heading-fredoka text-2xl sm:text-3xl text-[var(--text-dark)] tracking-tight">
            Channel <span className="funky heading-accent-grad">Analysis</span>
          </h2>
          <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)]">
            Subject-wise learning completion across your current and past enrolled channels.
          </p>
        </div>

        <Badge variant="outline" className="text-xs font-extrabold bg-[var(--card-bg)] text-[var(--text-dark)] self-start sm:self-auto shadow-sm">
          {summaryBadgeText}
        </Badge>
      </div>

      <div className="neo-container overflow-hidden">
        {safeSubjects.length === 0 ? (
          <div className="p-8 sm:p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)] flex items-center justify-center mx-auto text-[var(--primary)]">
              <BookOpen className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="card-title-fredoka text-lg text-[var(--text-dark)]">
                No Enrolled or Past Channel Subjects Yet
              </h3>
              <p className="page-body text-xs sm:text-sm max-w-md mx-auto">
                Enroll in any channel to track live syllabus completion and quiz performance, or your past enrolled history will remain visible here anytime.
              </p>
            </div>
            <div className="pt-1">
              <Link href="/student?tab=channels">
                <Button size="sm">
                  Browse Channels
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[14px]">
            {/* Table Header */}
            <div className="grid grid-cols-12 px-6 py-3.5 bg-[var(--card-tint-1)]/60 border-b border-[var(--border-soft)] text-xs font-black uppercase tracking-wider text-[var(--text-dark)] min-w-[600px]">
              <div className="col-span-4 sm:col-span-3">Subject / Channel</div>
              <div className="col-span-6 sm:col-span-7 px-2">Progress</div>
              <div className="col-span-2 text-right">View</div>
            </div>

            <div className="divide-y divide-[var(--border-soft)] min-w-[600px]">
              {safeSubjects.map((item, idx) => {
                const isPast = item.enrollmentStatus === 'past';
                const barClass = ['progress-bar-a', 'progress-bar-b', 'progress-bar-c'][idx % 3];
                return (
                  <div
                    key={`${item.channelId}-${item.subjectName}-${idx}`}
                    className="grid grid-cols-12 items-center px-6 py-4.5 bg-[var(--card-bg)] hover:bg-[var(--card-tint-1)]/40 transition-colors gap-2"
                  >
                    {/* Subject & Channel Info */}
                    <div className="col-span-4 sm:col-span-3 min-w-0 pr-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[var(--card-tint-1)] text-[var(--primary)] border border-[var(--border-soft)] flex items-center justify-center shrink-0">
                          <BookOpen className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="card-title-fredoka text-sm sm:text-base text-[var(--text-dark)] block truncate">
                              {item.subjectName}
                            </span>
                            {isPast ? (
                              <span className="text-[10px] font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-[var(--border-soft)]">
                                Past Enrolled
                              </span>
                            ) : (
                              <span className="badge-verified text-[10px] font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded-md border border-[var(--border-soft)]">
                                Active
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-[var(--text-body)] block truncate">
                            {item.channelName}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar & Percentage */}
                    <div className="col-span-6 sm:col-span-7 px-2 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-[var(--text-body)] font-semibold">
                          {item.completedItems} / {item.totalItems} completed
                        </span>
                        <span className="font-black text-sm text-[var(--text-dark)]">
                          {item.percentage}%
                        </span>
                      </div>
                      <div className="w-full h-3.5 progress-track rounded-full overflow-hidden border border-[var(--border-soft)]">
                        <div
                          className={`h-full ${barClass} transition-all duration-500`}
                          style={{ width: `${Math.max(item.percentage, item.totalItems > 0 ? 3 : 0)}%` }}
                        />
                      </div>
                    </div>

                    {/* View / Analytics Action */}
                    <div className="col-span-2 text-right flex items-center justify-end gap-2">
                      {onSelectSubject && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onSelectSubject(item)}
                          className="px-2.5 py-1.5 text-xs font-extrabold cursor-pointer"
                          title="View detailed breakdown"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      <Link href={`/channels/${item.channelId}`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="px-3 py-1.5 text-xs font-extrabold"
                        >
                          View
                          <ExternalLink className="w-3.5 h-3.5 ml-1" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
