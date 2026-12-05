'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Plus,
  Tv,
  Video,
  FileQuestion,
  FileText,
  Users,
  DollarSign,
  ArrowRight,
  BookOpen,
  TrendingUp,
} from 'lucide-react';
import { Profile, ChannelItem } from '@/types';
import { TeacherService } from '@/lib/teacher-service';
import { TeacherStudentsView } from '@/components/teacher/TeacherStudentsView';
import { TeacherAnalysisView } from '@/components/teacher/TeacherAnalysisView';
import { TeacherSubjectMonetization } from '@/components/teacher/TeacherSubjectMonetization';

type TabKey = 'overview' | 'students' | 'analysis' | 'monetization';

// ─── Greeting helper ─────────────────────────────────────────────────────────
function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDate(): string {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// ─── Loading Skeleton ─────────────────────────────────────────────────────────
function DashboardSkeleton() {
  return (
    <div className="min-h-screen flex flex-col dashboard-background text-[#111111] dark:text-neutral-100">
      <Header />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {/* Greeting skeleton */}
        <div className="space-y-2">
          <div className="h-8 w-72 bg-white rounded-xl border-2 border-[#111111] animate-pulse" />
          <div className="h-4 w-48 bg-white rounded-xl border-2 border-[#111111] animate-pulse" />
        </div>
        {/* Stats skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 neo-card-secondary animate-pulse" />
          ))}
        </div>
        {/* Channel cards skeleton */}
        <div className="h-6 w-40 bg-white rounded-xl border-2 border-[#111111] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 neo-card-secondary animate-pulse" />
          ))}
        </div>
      </main>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
function TeacherDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get('tab') || 'overview';

  // Normalize legacy tabs to new 4-tab model
  const activeTab: TabKey =
    rawTab === 'students'
      ? 'students'
      : rawTab === 'analysis'
      ? 'analysis'
      : rawTab === 'monetization' || rawTab === 'pricing' || rawTab === 'earnings' || rawTab === 'payout'
      ? 'monetization'
      : 'overview';

  const supabase = createClient();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Tab 1 Overview Stats
  const [totalContent, setTotalContent] = useState(0);
  const [studentsEnrolled, setStudentsEnrolled] = useState(0);
  const [thisMonthEarningsRupees, setThisMonthEarningsRupees] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function loadTeacherData() {
      try {
        setLoading(true);
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.push('/');
          return;
        }

        // 1. Fetch Profile (merged across profiles & teachers tables)
        const mergedProf = await TeacherService.getTeacherProfile(user.id);
        if (isMounted && mergedProf) {
          setProfile(mergedProf);
        }

        // 2. Fetch Channels with live counts
        const channelList = await TeacherService.getTeacherChannels(user.id);
        if (isMounted) {
          setChannels(channelList);

          // Calculate Total Content (Videos + Quizzes + Homework)
          const contentSum = channelList.reduce(
            (sum, ch) =>
              sum +
              (ch.content_counts?.videos || 0) +
              (ch.content_counts?.quizzes || 0) +
              (ch.content_counts?.homework || 0),
            0
          );
          setTotalContent(contentSum);
        }

        // 3. Fetch Active Students Count (authoritative count: unique active students across all channels)
        const activeCount = await TeacherService.getTeacherActiveStudentCount(user.id);
        if (isMounted) {
          setStudentsEnrolled(activeCount);
        }

        // 4. Fetch Payment This Month (This month's teacher earnings)
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

        const { data: monthEarnings } = await supabase
          .from('teacher_earnings')
          .select('teacher_share_paise')
          .eq('teacher_id', user.id)
          .gte('created_at', startOfMonth);

        if (isMounted && monthEarnings) {
          const monthSumPaise = monthEarnings.reduce(
            (sum, row) => sum + (Number(row.teacher_share_paise) || 0),
            0
          );
          setThisMonthEarningsRupees(monthSumPaise / 100);
        }
      } catch (err) {
        console.error('Error loading teacher overview data:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadTeacherData();

    // Listen for realtime subscription changes (new enrollment, renewal, expiry, cancellation)
    let subsChannel: ReturnType<typeof supabase.channel> | null = null;
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user && isMounted) {
        subsChannel = supabase
          .channel(`teacher-overview-subs-${user.id}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'channel_subscriptions' },
            async () => {
              if (isMounted) {
                const refreshedCount = await TeacherService.getTeacherActiveStudentCount(user.id);
                setStudentsEnrolled(refreshedCount);
              }
            }
          )
          .subscribe();
      }
    });

    const handleTeacherProfileUpdated = (event: Event) => {
      const updated = (event as CustomEvent<Profile>).detail;
      if (updated && isMounted) {
        setProfile(updated);
      }
    };
    window.addEventListener('teacher-profile-updated', handleTeacherProfileUpdated);

    if (searchParams.get('openProfile') === 'true') {
      window.dispatchEvent(new CustomEvent('open-teacher-profile'));
    }

    return () => {
      isMounted = false;
      window.removeEventListener('teacher-profile-updated', handleTeacherProfileUpdated);
      if (subsChannel) {
        supabase.removeChannel(subsChannel);
      }
    };
  }, [router, supabase, searchParams]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="min-h-screen flex flex-col dashboard-background text-[#111111] dark:text-neutral-100 transition-colors">
      <Header />

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">

        {/* ======================================================================= */}
        {/* TAB 1: OVERVIEW */}
        {/* ======================================================================= */}
        {activeTab === 'overview' && (
          <div className="space-y-6 sm:space-y-8">

            {/* ── Welcome Greeting ────────────────────────────────────────────── */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 pb-4 border-b-[3px] border-[#111111] dark:border-neutral-800">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-widest text-[#6B45B8] dark:text-primary-400 font-display mb-1">
                  {formatDate()}
                </p>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#111111] dark:text-white font-display">
                  {getGreeting()},{' '}
                  <span className="text-[#6B45B8] dark:text-primary-400">
                    {profile?.name ?? profile?.full_name ?? profile?.username ?? 'Teacher'}
                  </span>
                  !
                </h1>
                <p className="text-xs sm:text-sm font-medium text-[#434343] dark:text-neutral-400 mt-1">
                  Real-time curriculum delivery and enrolled subscriber summary.
                </p>
              </div>
            </div>

            {/* ── 3 Main Summary Cards ────────────────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">

              {/* Card 1: Total Content */}
              <Card variant="secondary" className="relative p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#434343] dark:text-neutral-400 font-display">
                    Total Content
                  </span>
                  <div className="w-10 h-10 bg-[#111111] rounded-xl border-2 border-[#111111] flex items-center justify-center shrink-0 shadow-[2px_2px_0_#A394C5]">
                    <BookOpen className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div>
                  <div className="flex items-end gap-2">
                    <span className="text-3xl sm:text-4xl font-black text-[#111111] dark:text-white font-display tracking-tight">
                      {totalContent}
                    </span>
                    <span className="mb-1 flex items-center gap-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <TrendingUp className="w-3.5 h-3.5" />
                      Active
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#434343] dark:text-neutral-400 mt-1">
                    Published videos, tests and homework.
                  </p>
                </div>
              </Card>

              {/* Card 2: Students Enrolled */}
              <Card variant="secondary" className="relative p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#434343] dark:text-neutral-400 font-display">
                    Students Enrolled
                  </span>
                  <div className="w-10 h-10 bg-[#9677D9] rounded-xl border-2 border-[#111111] flex items-center justify-center shrink-0 shadow-[2px_2px_0_#111111]">
                    <Users className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div>
                  <div className="flex items-end gap-2">
                    <span className="text-3xl sm:text-4xl font-black text-[#111111] dark:text-white font-display tracking-tight">
                      {studentsEnrolled}
                    </span>
                    <span className="mb-1 flex items-center gap-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <TrendingUp className="w-3.5 h-3.5" />
                      Live
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#434343] dark:text-neutral-400 mt-1">
                    Current active subscribed students.
                  </p>
                </div>
              </Card>

              {/* Card 3: Payment This Month */}
              <Card variant="secondary" className="relative p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#434343] dark:text-neutral-400 font-display">
                    Payment This Month
                  </span>
                  <div className="w-10 h-10 bg-[#111111] rounded-xl border-2 border-[#111111] flex items-center justify-center shrink-0 shadow-[2px_2px_0_#A394C5]">
                    <DollarSign className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div>
                  <div className="flex items-end gap-2">
                    <span className="text-3xl sm:text-4xl font-black text-[#111111] dark:text-white font-display tracking-tight">
                      ₹{thisMonthEarningsRupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="mb-1 flex items-center gap-0.5 text-xs font-bold text-[#6B45B8] dark:text-primary-400">
                      <TrendingUp className="w-3.5 h-3.5" />
                      Net
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#434343] dark:text-neutral-400 mt-1">
                    Your credited earnings this month.
                  </p>
                </div>
              </Card>
            </div>

            {/* ── Channel Management Section ───────────────────────────────────── */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111] dark:text-white font-display">
                    Channel Catalogs
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-[#434343] dark:text-neutral-400">
                    Manage your curriculum channels, upload videos, tests, quizzes and assignments.
                  </p>
                </div>

                {channels.length > 0 && (
                  <Link href="/teacher/channels/create">
                    <Button variant="primary" size="sm" className="flex items-center gap-1.5 text-xs">
                      <Plus className="w-3.5 h-3.5" />
                      Create Channel
                    </Button>
                  </Link>
                )}
              </div>

              {channels.length === 0 ? (
                <Card className="neo-container py-14 text-center">
                  <CardContent className="flex flex-col items-center justify-center space-y-4 max-w-md mx-auto">
                    <div className="w-14 h-14 bg-[#EEE8FF] rounded-xl border-2 border-[#111111] flex items-center justify-center text-[#111111] shadow-[3px_3px_0_#111111]">
                      <Tv className="w-7 h-7" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-xl font-black text-[#111111] dark:text-white font-display">
                        No channels created yet
                      </h3>
                      <p className="text-xs font-medium text-[#434343] dark:text-neutral-400 leading-relaxed">
                        Create your first channel to choose class grades, curriculum subjects, and start uploading video lessons, quizzes, and homework.
                      </p>
                    </div>
                    <Link href="/teacher/channels/create">
                      <Button variant="primary" size="md" className="flex items-center gap-2 text-xs">
                        <Plus className="w-4 h-4" />
                        Create Channel
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                  {channels.map((channel) => (
                    <Card
                      key={channel.id}
                      variant="secondary"
                      className="overflow-hidden p-5 flex flex-col justify-between group hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_#9677D9] transition-[transform,box-shadow] duration-150"
                    >
                      {/* Top Flush Accent Bar (matches Student Channel Card) */}
                      <div className="h-2 -mx-5 -mt-5 mb-4 bg-[#9677D9] border-b-2 border-[#111111]" />

                      <CardContent className="p-0 space-y-3 flex-1">
                        {/* Header Row: Avatar + Active/Grade Status */}
                        <div className="flex items-start justify-between gap-2">
                          {channel.photo_url ? (
                            <div className="relative w-12 h-12 overflow-hidden bg-white shrink-0 rounded-xl border-2 border-[#111111] shadow-[3px_3px_0_#111111]">
                              <Image
                                src={channel.photo_url}
                                alt={channel.name}
                                fill
                                sizes="48px"
                                className="w-full h-full object-cover"
                                unoptimized
                              />
                            </div>
                          ) : (
                            <div className="w-12 h-12 flex items-center justify-center font-black font-display text-lg shrink-0 rounded-xl border-2 border-[#111111] shadow-[3px_3px_0_#111111] text-white bg-[#9677D9]">
                              {channel.name.charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div className="flex flex-col items-end gap-1 min-w-0">
                            <Badge variant="neutral" className="text-[10px] shrink-0 !bg-white text-[#111111] border-2 border-[#111111]">
                              Active
                            </Badge>
                            {channel.classes && channel.classes.length > 0 && (
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#FAF8FF] text-[#111111] border border-[#111111] truncate max-w-[140px]">
                                {channel.classes.map((c) => c.name).join(', ')}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Channel name + description */}
                        <div className="space-y-1 min-w-0">
                          <h3 className="text-base sm:text-lg font-black text-[#111111] group-hover:text-[#6244A6] transition-colors truncate font-display">
                            {channel.name}
                          </h3>
                          <p className="text-xs font-normal text-[#434343] line-clamp-2 leading-relaxed">
                            {channel.description || 'Curriculum classroom channel.'}
                          </p>
                        </div>

                        {/* Compact Subject Tags */}
                        {channel.specializations && channel.specializations.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {channel.specializations.slice(0, 3).map((spec, i) => (
                              <span
                                key={i}
                                className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#EEE8FF] text-[#111111] border border-[#111111]"
                              >
                                {spec}
                              </span>
                            ))}
                            {channel.specializations.length > 3 && (
                              <span className="text-[10px] font-bold text-[#434343]">
                                +{channel.specializations.length - 3}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Compact Inline Content Counts */}
                        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#FAF8FF] rounded-xl border border-[#111111]/25 text-[11px] font-bold text-[#111111]">
                          <span className="inline-flex items-center gap-1">
                            <Video className="w-3.5 h-3.5 text-[#6B45B8]" />
                            {channel.content_counts?.videos ?? 0} Videos
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <FileQuestion className="w-3.5 h-3.5 text-[#6B45B8]" />
                            {channel.content_counts?.quizzes ?? 0} Quizzes
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5 text-[#6B45B8]" />
                            {channel.content_counts?.homework ?? 0} HW
                          </span>
                        </div>
                      </CardContent>

                      <div className="pt-4">
                        <Link href={`/teacher/channels/${channel.id}`}>
                          <Button
                            variant="primary"
                            size="sm"
                            className="w-full h-9 flex items-center justify-center gap-1.5 text-xs"
                          >
                            Open Creator Dashboard
                            <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                          </Button>
                        </Link>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================================================================= */}
        {/* TAB 2: STUDENTS */}
        {/* ======================================================================= */}
        {activeTab === 'students' && (
          <TeacherStudentsView teacherId={profile?.id || ''} />
        )}

        {/* ======================================================================= */}
        {/* TAB 3: ANALYSIS */}
        {/* ======================================================================= */}
        {activeTab === 'analysis' && (
          <TeacherAnalysisView teacherId={profile?.id || ''} channels={channels} />
        )}

        {/* ======================================================================= */}
        {/* TAB 4: MONETIZATION & WITHDRAWAL REQUESTS */}
        {/* ======================================================================= */}
        {activeTab === 'monetization' && (
          <TeacherSubjectMonetization channels={channels} />
        )}
      </main>

      <Footer />
    </div>
  );
}

export default function TeacherDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center dashboard-background">
          <div className="w-10 h-10 border-4 border-[#111111] border-t-[#9677D9] animate-spin" />
        </div>
      }
    >
      <TeacherDashboardContent />
    </Suspense>
  );
}
