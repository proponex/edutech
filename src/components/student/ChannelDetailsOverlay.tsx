'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import {
  X,
  Tv,
  User,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  PlayCircle,
  Award,
  ArrowRight,
  ExternalLink,
  FileText,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChannelItem, ChannelSubscription, Profile } from '@/types';
import { LiveCountdownBadge } from '@/components/subscription/live-countdown-badge';
import { useSubscriptionCountdown } from '@/lib/subscription-utils';

interface ChannelDetailsOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  channel: ChannelItem | null;
  teacher?: Profile | null;
  subscription?: ChannelSubscription | null;
  progress?: { total: number; completed: number; percentage: number };
  studentId?: string;
}

interface ChapterLesson {
  id: string;
  title: string;
  contentType: 'video' | 'quiz' | 'document';
  duration?: string;
  isCompleted: boolean;
}

export function ChannelDetailsOverlay({
  isOpen,
  onClose,
  channel,
  teacher,
  subscription,
  progress = { total: 0, completed: 0, percentage: 0 },
  studentId,
}: ChannelDetailsOverlayProps) {
  const supabase = createClient();
  const countdown = useSubscriptionCountdown(subscription?.expires_at);
  const isPastSubscription = Boolean(
    subscription && (subscription.status !== 'active' || !subscription.expires_at || countdown.isExpired)
  );
  const [loadingContent, setLoadingContent] = useState(false);
  const [lessons, setLessons] = useState<ChapterLesson[]>([]);
  const [totalVideos, setTotalVideos] = useState(0);
  const [completedVideos, setCompletedVideos] = useState(0);

  useEffect(() => {
    const channelId = channel?.id;
    if (!isOpen || !channelId) return;

    let ignore = false;
    async function loadChannelBreakdown() {
      setLoadingContent(true);
      try {
        // Fetch videos
        const { data: videosData } = await supabase
          .from('videos')
          .select('id, title, duration, created_at')
          .eq('channel_id', channelId)
          .order('created_at', { ascending: true })
          .limit(20);

        // Fetch completed progress strictly for this authenticated student
        let completedIds = new Set<string>();
        if (studentId) {
          const { data: progressData } = await supabase
            .from('student_content_progress')
            .select('content_id, status')
            .eq('student_id', studentId)
            .eq('status', 'completed');

          if (progressData) {
            completedIds = new Set(progressData.map((p) => p.content_id));
          }
        }

        if (!ignore && videosData) {
          const formattedLessons: ChapterLesson[] = videosData.map((v) => ({
            id: v.id,
            title: v.title,
            contentType: 'video',
            duration: v.duration ? `${Math.round(v.duration / 60)} mins` : '15 mins',
            isCompleted: completedIds.has(v.id),
          }));

          setLessons(formattedLessons);
          setTotalVideos(formattedLessons.length);
          setCompletedVideos(formattedLessons.filter((l) => l.isCompleted).length);
        }
      } catch (err) {
        console.error('Failed to load channel breakdown:', err);
      } finally {
        if (!ignore) setLoadingContent(false);
      }
    }

    loadChannelBreakdown();
    return () => {
      ignore = true;
    };
  }, [isOpen, channel?.id, studentId, supabase]);

  if (!isOpen || !channel) return null;

  const total = progress.total > 0 ? progress.total : totalVideos;
  const completed = progress.completed > 0 ? progress.completed : completedVideos || 0;
  const pending = Math.max(0, total - completed);
  const completionPercentage = progress.percentage > 0 ? progress.percentage : (total > 0 ? Math.round((completed / total) * 100) : 0);

  // SVG Circular progress ring calculations
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (completionPercentage / 100) * circumference;

  // Donut chart stroke dashes for completed vs pending
  const donutCompletedDash = (completionPercentage / 100) * 100;
  const donutPendingDash = 100 - donutCompletedDash;

  // Days remaining calculation
  let daysRemaining: number | null = null;
  if (subscription?.expires_at) {
    const diff = new Date(subscription.expires_at).getTime() - Date.now();
    daysRemaining = Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  // Next suggested lesson
  const nextLesson = lessons.find((l) => !l.isCompleted) || lessons[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="channel-details-title"
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
    >
      {/* Backdrop click area */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Slide-over Drawer Panel */}
      <div className="relative w-full max-w-2xl h-full rounded-l-[18px] bg-white border-l border-[#E5E7EB] shadow-[-16px_0_40px_-10px_rgba(17,24,39,0.14)] flex flex-col z-10 font-sans overflow-hidden">
        {/* Drawer Header */}
        <div className="p-6 bg-white border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center shrink-0">
              {channel.photo_url ? (
                <Image
                  src={channel.photo_url}
                  alt={channel.name}
                  width={48}
                  height={48}
                  className="w-full h-full object-cover"
                  unoptimized
                />
              ) : (
                <Tv className="w-6 h-6 text-[#F97316]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-lg bg-[#FFEDD5] text-[#C2410C] border border-[#FED7AA]">
                  Learning Breakdown
                </span>
                {subscription ? (
                  <LiveCountdownBadge expiresAt={subscription.expires_at} variant="pill" />
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#F9FAFB] text-[#6B7280] border border-[#E5E7EB]">
                    Available Channel
                  </span>
                )}
              </div>
              <h2 id="channel-details-title" className="section-heading-fredoka text-xl sm:text-2xl text-[#1F2937] truncate">
                {channel.name}
              </h2>
              <p className="font-subheading font-medium text-xs text-[#6B7280] truncate">
                Taught by {teacher?.name || 'Verified Educator'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="w-9 h-9 rounded-xl bg-white border border-[#E5E7EB] hover:bg-[#FFF7ED] hover:border-[#FDBA74] text-[#1F2937] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Top Performance Stats Grid */}
          {subscription && (
            <div className="p-4 neo-card-secondary flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#EA580C] block">
                  {isPastSubscription ? 'Past Enrollment Window' : '28-Day Access Window'}
                </span>
                <span className="text-xs text-[#6B7280] block">
                  {isPastSubscription
                    ? 'Subscription expired — showing saved learning progress. Re-enroll anytime to resume lessons.'
                    : 'Live countdown until renewal:'}
                </span>
              </div>
              <LiveCountdownBadge expiresAt={subscription.expires_at} variant="digital" />
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="neo-card-secondary p-4">
              <span className="text-[11px] font-semibold text-[#6B7280] block">Completion</span>
              <span className="text-xl font-extrabold text-[#F97316] mt-1 block">
                {completionPercentage}%
              </span>
              <span className="text-[10px] text-emerald-600 font-medium">Syllabus tracked</span>
            </div>

            <div className="neo-card-secondary p-4">
              <span className="text-[11px] font-semibold text-[#6B7280] block">Total Lessons</span>
              <span className="text-xl font-extrabold text-[#1F2937] mt-1 block">
                {total}
              </span>
              <span className="text-[10px] text-[#6B7280]">Curriculum units</span>
            </div>

            <div className="neo-card-secondary p-4">
              <span className="text-[11px] font-semibold text-[#6B7280] block">Completed</span>
              <span className="text-xl font-extrabold text-emerald-600 mt-1 block">
                {completed}
              </span>
              <span className="text-[10px] text-emerald-700 font-medium">Mastered</span>
            </div>

            <div className="neo-card-secondary p-4">
              <span className="text-[11px] font-semibold text-[#6B7280] block">Pending</span>
              <span className="text-xl font-extrabold text-amber-600 mt-1 block">
                {pending}
              </span>
              <span className="text-[10px] text-amber-700 font-medium">Remaining</span>
            </div>
          </div>

          {/* Visual Analytics Row: Ring & Donut Charts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* SVG Circular Progress Chart */}
            <div className="neo-card-secondary p-5 flex items-center gap-5">
              <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                <svg className="w-24 h-24 transform -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    className="stroke-[#FFEDD5]"
                    strokeWidth="9"
                    fill="transparent"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    className="stroke-[#F97316] transition-all duration-700 ease-out"
                    strokeWidth="9"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    fill="transparent"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-base font-extrabold text-[#1F2937] leading-none">
                    {completionPercentage}%
                  </span>
                  <span className="text-[9px] text-[#6B7280] font-medium mt-0.5">Done</span>
                </div>
              </div>
              <div className="space-y-1 min-w-0">
                <h4 className="card-title-fredoka text-sm text-[#1F2937]">Mastery Level</h4>
                <p className="page-body text-xs">
                  {completionPercentage >= 80
                    ? 'Excellent progress! Ready for full-length mock tests.'
                    : completionPercentage >= 40
                    ? 'Consistent momentum. Keep watching upcoming chapters.'
                    : 'Getting started. Begin the first chapter lectures below.'}
                </p>
              </div>
            </div>

            {/* Donut Ratio Breakdown */}
            <div className="neo-card-secondary p-5 space-y-3">
              <h4 className="ui-eyebrow text-xs uppercase tracking-wider text-[#1F2937]">
                Lesson Status Breakdown
              </h4>
              <div className="space-y-2">
                <div>
                  <div className="flex justify-between text-xs font-medium mb-1">
                    <span className="text-emerald-700 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Completed Lessons
                    </span>
                    <span className="font-bold text-[#1F2937]">{completed}</span>
                  </div>
                  <div className="w-full h-2.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${completionPercentage}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-medium mb-1">
                    <span className="text-amber-700 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      Pending Lessons
                    </span>
                    <span className="font-bold text-[#1F2937]">{pending}</span>
                  </div>
                  <div className="w-full h-2.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500"
                      style={{ width: `${100 - completionPercentage}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Next Recommended Activity Card */}
          {nextLesson && (
            <div className="neo-card-secondary bg-white p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] text-[#F97316] border border-[#FED7AA] flex items-center justify-center shrink-0">
                  <PlayCircle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold text-[#EA580C] uppercase tracking-wider block">
                    Next Recommended Activity
                  </span>
                  <h4 className="card-title-fredoka text-sm text-[#1F2937] truncate mt-0.5">
                    {nextLesson.title}
                  </h4>
                  <span className="text-xs text-[#6B7280] block">
                    Duration: {nextLesson.duration}
                  </span>
                </div>
              </div>
              <Link href={`/channels/${channel.id}`} className="shrink-0">
                <Button size="sm">
                  <span>Start</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </Link>
            </div>
          )}

          {/* Chapter / Lessons Breakdown List */}
          <div className="neo-container overflow-hidden">
            <div className="px-5 py-3.5 bg-white border-b border-[#E5E7EB] rounded-t-[17px] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#F97316]" />
                <h4 className="ui-eyebrow text-xs uppercase tracking-wider text-[#1F2937]">
                  Curriculum Lessons &amp; Chapters
                </h4>
              </div>
              <span className="text-xs font-medium text-[#6B7280]">
                {lessons.length} {lessons.length === 1 ? 'lesson' : 'lessons'} listed
              </span>
            </div>

            <div className="divide-y divide-[#E5E7EB]">
              {loadingContent ? (
                <div className="p-8 text-center text-xs text-[#6B7280] animate-pulse">
                  Loading channel lesson structure...
                </div>
              ) : lessons.length > 0 ? (
                lessons.map((lesson, idx) => (
                  <div
                    key={lesson.id}
                    className="p-4 flex items-center justify-between gap-3 hover:bg-[#FFF7ED]/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-xs font-black text-[#EA580C] shrink-0">
                        {idx + 1}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#1F2937] truncate">
                          {lesson.title}
                        </p>
                        <span className="text-[11px] text-[#6B7280]">
                          {lesson.duration} &bull; Video Lecture
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {lesson.isCompleted ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Done
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6B7280] bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg px-2.5 py-0.5">
                          Pending
                        </span>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-xs text-[#6B7280]">
                  No published lessons found for this channel yet.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-5 bg-white border-t border-[#E5E7EB] flex items-center justify-end gap-3 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
          >
            Close
          </Button>
          <Link href={`/channels/${channel.id}`}>
            <Button
              size="sm"
            >
              <span>Enter Classroom</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

