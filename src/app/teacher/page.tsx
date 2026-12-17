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
    <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-white">
      <Header />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {/* Greeting skeleton */}
        <div className="space-y-2">
          <div className="h-8 w-72 bg-white rounded-xl border border-[var(--border-soft)] animate-pulse" />
          <div className="h-4 w-48 bg-white rounded-xl border border-[var(--border-soft)] animate-pulse" />
        </div>
        {/* Stats skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 neo-card-secondary animate-pulse" />
          ))}
        </div>
        {/* Channel cards skeleton */}
        <div className="h-6 w-40 bg-white rounded-xl border border-[var(--border-soft)] animate-pulse" />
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
    <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-white transition-colors">
      <Header />

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">

        {/* ======================================================================= */}
        {/* TAB 1: OVERVIEW */}
        {/* ======================================================================= */}
        {activeTab === 'overview' && (
          <div className="space-y-6 sm:space-y-8">

            {/* ── Welcome Greeting ────────────────────────────────────────────── */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 pb-4 border-b border-[var(--border-soft)] dark:border-white/10">
              <div>
                <p className="ui-eyebrow text-xs uppercase tracking-widest text-[var(--primary)] dark:text-[var(--primary-light)] mb-1">
                  {formatDate()}
                </p>
                <h1 className="page-title-lilita text-3xl sm:text-4xl text-[var(--text-dark)] dark:text-white">
                  {getGreeting()},{' '}
                  <span className="text-[var(--primary)] dark:text-[var(--primary-light)]">
                    {profile?.name ?? profile?.full_name ?? profile?.username ?? 'Teacher'}
                  </span>
                  !
                </h1>
                <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] dark:text-neutral-400 mt-1">
                  Real-time curriculum delivery and enrolled subscriber summary.
                </p>
              </div>
            </div>

            {/* ── 3 Main Summary Cards ────────────────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">

              {/* Card 1: Total Content */}
              <Card variant="secondary" className="relative p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)] dark:text-neutral-400">
                    Total Content
                  </span>
                  <div className="w-10 h-10 bg-[image:var(--grad-pill)] rounded-xl border border-white/25 flex items-center justify-center shrink-0 shadow-[0_6px_16px_-4px_var(--glow)]">
                    <BookOpen className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div>
                  <div className="flex items-end gap-2">
                    <span className="kpi-number text-3xl sm:text-4xl text-[var(--text-dark)] dark:text-white">
                      {totalContent}
                    </span>
                    <span className="mb-1 flex items-center gap-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <TrendingUp className="w-3.5 h-3.5" />
                      Active
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400 mt-1">
                    Published videos, tests and homework.
                  </p>
                </div>
              </Card>

              {/* Card 2: Students Enrolled */}
              <Card variant="secondary" className="relative p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)] dark:text-neutral-400">
                    Students Enrolled
                  </span>
                  <div className="w-10 h-10 bg-[image:var(--grad-button)] rounded-xl border border-white/25 flex items-center justify-center shrink-0 shadow-[0_6px_16px_-4px_var(--glow)]">
                    <Users className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div>
                  <div className="flex items-end gap-2">
                    <span className="kpi-number text-3xl sm:text-4xl text-[var(--text-dark)] dark:text-white">
                      {studentsEnrolled}
                    </span>
                    <span className="mb-1 flex items-center gap-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <TrendingUp className="w-3.5 h-3.5" />
                      Live
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[var(--text-body)] dark:text-white/75 mt-1">
                    Current active subscribed students.
                  </p>
                </div>
              </Card>

              {/* Card 3: Payment This Month */}
              <Card variant="secondary" className="relative p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)] dark:text-white/75">
                    Payment This Month
                  </span>
                  <div className="w-10 h-10 bg-[image:var(--grad-pill)] rounded-xl border border-white/25 flex items-center justify-center shrink-0 shadow-[0_6px_16px_-4px_var(--glow)]">
                    <DollarSign className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div>
                  <div className="flex items-end gap-2">
                    <span className="kpi-number text-3xl sm:text-4xl text-[var(--text-dark)] dark:text-white">
                      ₹{thisMonthEarningsRupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="mb-1 flex items-center gap-0.5 text-xs font-bold text-[var(--primary)] dark:text-[var(--primary-light)]">
                      <TrendingUp className="w-3.5 h-3.5" />
                      Net
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[var(--text-body)] dark:text-white/75 mt-1">
                    Your credited earnings this month.
                  </p>
                </div>
              </Card>
            </div>

            {/* ── Channel Management Section ───────────────────────────────────── */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="section-heading-fredoka text-2xl sm:text-3xl text-[var(--text-dark)] dark:text-white">
                    Channel <span className="funky heading-accent-grad">Catalogs</span>
                  </h2>
                  <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] dark:text-white/75">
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
                    <div className="w-14 h-14 bg-[var(--card-tint-1)] rounded-xl border border-[var(--border-soft)] flex items-center justify-center text-[var(--primary)] shadow-xs">
                      <Tv className="w-7 h-7" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="card-title-fredoka text-xl text-[var(--text-dark)] dark:text-white">
                        No channels created yet
                      </h3>
                      <p className="page-body text-xs dark:text-white/75">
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
                      className="overflow-hidden p-5 flex flex-col justify-between group hover:-translate-y-0.5 hover:border-[var(--primary-light)] hover:shadow-[0_14px_32px_var(--glow)] transition-[transform,box-shadow,border-color] duration-200"
                    >
                      {/* Top Flush Accent Bar (matches Student Channel Card) */}
                      <div className="h-2 -mx-5 -mt-5 mb-4 bg-[image:var(--grad-card)] border-b border-[var(--border-soft)]" />

                      <CardContent className="p-0 space-y-3 flex-1">
                        {/* Header Row: Avatar + Active/Grade Status */}
                        <div className="flex items-start justify-between gap-2">
                          {channel.photo_url ? (
                            <div className="relative w-12 h-12 overflow-hidden bg-[var(--card-bg)] shrink-0 rounded-xl border border-[var(--border-soft)] shadow-xs">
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
                            <div className="w-12 h-12 flex items-center justify-center ui-eyebrow text-lg shrink-0 rounded-xl border border-white/20 shadow-xs text-white bg-[image:var(--grad-pill)]">
                              {channel.name.charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div className="flex flex-col items-end gap-1 min-w-0">
                            <Badge variant="neutral" className="text-[10px] shrink-0 !bg-[var(--card-bg)] text-[var(--text-dark)] border border-[var(--border-soft)]">
                              Active
                            </Badge>
                            {channel.classes && channel.classes.length > 0 && (
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[var(--input-bg)] text-[var(--text-dark)] border border-[var(--border-soft)] truncate max-w-[140px]">
                                {channel.classes.map((c) => c.name).join(', ')}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Channel name + description */}
                        <div className="space-y-1 min-w-0">
                          <h3 className="card-title-fredoka text-base sm:text-lg text-[var(--text-dark)] group-hover:text-[var(--primary)] transition-colors truncate">
                            {channel.name}
                          </h3>
                          <p className="page-body text-xs line-clamp-2">
                            {channel.description || 'Curriculum classroom channel.'}
                          </p>
                        </div>

                        {/* Compact Subject Tags */}
                        {channel.specializations && channel.specializations.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {channel.specializations.slice(0, 3).map((spec, i) => (
                              <span
                                key={i}
                                className="badge-verified px-2 py-0.5 rounded-lg text-[10px] font-bold border border-[var(--border-soft)]"
                              >
                                {spec}
                              </span>
                            ))}
                            {channel.specializations.length > 3 && (
                              <span className="text-[10px] font-bold text-[var(--text-body)]">
                                +{channel.specializations.length - 3}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Compact Inline Content Counts */}
                        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[var(--input-bg)] rounded-xl border border-[var(--border-soft)] text-[11px] font-bold text-[var(--text-dark)]">
                          <span className="inline-flex items-center gap-1">
                            <Video className="w-3.5 h-3.5 text-[var(--primary)]" />
                            {channel.content_counts?.videos ?? 0} Videos
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <FileQuestion className="w-3.5 h-3.5 text-[var(--magenta)]" />
                            {channel.content_counts?.quizzes ?? 0} Quizzes
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5 text-[var(--blue-soft)]" />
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
          <div className="w-10 h-10 rounded-full border-3 border-[var(--border-soft)] border-t-[var(--primary)] animate-spin" />
        </div>
      }
    >
      <TeacherDashboardContent />
    </Suspense>
  );
}
