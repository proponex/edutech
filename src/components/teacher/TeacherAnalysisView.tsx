'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  TrendingUp,
  Users,
  CreditCard,
  BookOpen,
  Filter,
  RefreshCw,
  Clock,
  CheckCircle2,
  Video,
  FileQuestion,
  ArrowUpRight,
  PieChart,
  HelpCircle,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ChannelItem } from '@/types';
import { createClient } from '@/lib/supabase/client';

type DatePreset = 'today' | '7days' | '30days' | 'this_month' | 'last_month' | 'custom';

interface TimeBucket {
  label: string;
  start: Date;
  end: Date;
  newEnrollments: number;
  teacherSharePaise: number;
}

export function TeacherAnalysisView({
  teacherId,
  channels,
}: {
  teacherId: string;
  channels: ChannelItem[];
}) {
  const supabase = createClient();

  // =========================================================================
  // MASTER FILTERS (Date range, Channel, Subject - NO Grade filter)
  // =========================================================================
  const [datePreset, setDatePreset] = useState<DatePreset>('30days');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');

  // Chart Interactive Hover States
  const [hoveredEnrollmentIdx, setHoveredEnrollmentIdx] = useState<number | null>(null);
  const [hoveredRevenueIdx, setHoveredRevenueIdx] = useState<number | null>(null);

  // Raw Database State
  const [loading, setLoading] = useState(true);
  const [rawSubs, setRawSubs] = useState<any[]>([]);
  const [rawEarnings, setRawEarnings] = useState<any[]>([]);
  const [rawWithdrawals, setRawWithdrawals] = useState<any[]>([]);
  const [rawProgress, setRawProgress] = useState<any[]>([]);
  const [rawVideos, setRawVideos] = useState<any[]>([]);
  const [rawQuizzes, setRawQuizzes] = useState<any[]>([]);
  const [rawPaymentOrders, setRawPaymentOrders] = useState<any[]>([]);

  // Discovered Subjects across channels (scoped to selected channel if chosen)
  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    const targetChannels =
      selectedChannelId === 'all'
        ? channels
        : channels.filter((c) => c.id === selectedChannelId);

    targetChannels.forEach((ch) => {
      ch.specializations?.forEach((s) => set.add(s));
      ch.subjects?.forEach((s) => set.add(s));
    });
    return Array.from(set);
  }, [channels, selectedChannelId]);

  // Load Raw Data from Supabase
  const loadAnalyticsData = useCallback(async () => {
    setLoading(true);
    try {
      const channelIds = channels.map((c) => c.id);

      if (channelIds.length === 0) {
        setRawSubs([]);
        setRawEarnings([]);
        setRawWithdrawals([]);
        setRawProgress([]);
        setRawVideos([]);
        setRawQuizzes([]);
        setRawPaymentOrders([]);
        setLoading(false);
        return;
      }

      const [
        { data: subs },
        { data: earnings },
        { data: withdrawals },
        { data: progress },
        { data: videos },
        { data: quizzes },
        { data: paymentOrders },
      ] = await Promise.all([
        supabase.from('channel_subscriptions').select('*').in('channel_id', channelIds),
        supabase.from('teacher_earnings').select('*').eq('teacher_id', teacherId),
        supabase.from('withdrawal_requests').select('*').eq('teacher_id', teacherId),
        supabase.from('student_content_progress').select('*').in('channel_id', channelIds),
        supabase.from('videos').select('id, channel_id, subject_name, unit_id').in('channel_id', channelIds),
        supabase.from('quizzes').select('id, channel_id, subject_name, unit_id, total_marks').in('channel_id', channelIds),
        supabase.from('payment_orders').select('id, item_id, subject_name, package_type').in('item_id', channelIds),
      ]);

      setRawSubs(subs || []);
      setRawEarnings(earnings || []);
      setRawWithdrawals(withdrawals || []);
      setRawProgress(progress || []);
      setRawVideos(videos || []);
      setRawQuizzes(quizzes || []);
      setRawPaymentOrders(paymentOrders || []);
    } catch (err) {
      console.error('[TeacherAnalysisView] Error loading data:', err);
    } finally {
      setLoading(false);
    }
  }, [teacherId, channels, supabase]);

  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]);

  // Compute Active Date Range Window
  const dateWindow = useMemo(() => {
    const now = new Date();
    let start = new Date();
    let end = new Date(now.getTime() + 24 * 60 * 60 * 1000); // end of today

    if (datePreset === 'today') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    } else if (datePreset === '7days') {
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (datePreset === '30days') {
      start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (datePreset === 'this_month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (datePreset === 'last_month') {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
    } else if (datePreset === 'custom') {
      if (customStartDate) start = new Date(customStartDate);
      if (customEndDate) end = new Date(new Date(customEndDate).getTime() + 24 * 60 * 60 * 1000);
    }

    return { start, end };
  }, [datePreset, customStartDate, customEndDate]);

  // Order mapping for earnings filtering by channel / subject
  const orderMap = useMemo(() => {
    const map: Record<string, { channel_id?: string; subject_name?: string }> = {};
    rawPaymentOrders.forEach((o) => {
      map[o.id] = {
        channel_id: o.item_id,
        subject_name: o.subject_name || undefined,
      };
    });
    return map;
  }, [rawPaymentOrders]);

  // Content map for subject identification of student progress
  const contentSubjectMap = useMemo(() => {
    const map: Record<string, string> = {};
    rawVideos.forEach((v) => {
      if (v.subject_name) map[v.id] = v.subject_name;
    });
    rawQuizzes.forEach((q) => {
      if (q.subject_name) map[q.id] = q.subject_name;
    });
    return map;
  }, [rawVideos, rawQuizzes]);

  // Filter Data by Active Master Filters
  const filteredData = useMemo(() => {
    const { start, end } = dateWindow;
    const now = new Date();

    // 1. Filter Subscriptions
    const subs = rawSubs.filter((s) => {
      if (selectedChannelId !== 'all' && s.channel_id !== selectedChannelId) return false;
      if (selectedSubject !== 'all' && s.subject_name !== selectedSubject) return false;
      return true;
    });

    // Subscriptions created within the date window
    const windowSubs = subs.filter((s) => {
      const d = new Date(s.starts_at || s.created_at);
      return d >= start && d <= end;
    });

    // Active subscriptions: status = 'active' and (!expires_at || expires_at > now)
    const activeSubs = subs.filter(
      (s) => s.status === 'active' && (!s.expires_at || new Date(s.expires_at) > now)
    );
    // Deduplicate active students across channels
    const uniqueActiveStudentIds = new Set(activeSubs.map((s) => s.student_id));
    const totalActiveStudents = uniqueActiveStudentIds.size;

    const expiredSubs = subs.filter(
      (s) => s.status === 'expired' || (s.expires_at && new Date(s.expires_at) <= now)
    );

    // 2. Filter Earnings
    const earn = rawEarnings.filter((e) => {
      const orderInfo = orderMap[e.order_id];
      if (selectedChannelId !== 'all' && orderInfo?.channel_id && orderInfo.channel_id !== selectedChannelId) {
        return false;
      }
      if (selectedSubject !== 'all' && orderInfo?.subject_name && orderInfo.subject_name !== selectedSubject) {
        return false;
      }
      const d = new Date(e.created_at);
      return d >= start && d <= end;
    });

    let totalTeacherEarningsPaise = 0;
    const earningsByChannelMap: Record<string, number> = {};

    earn.forEach((e) => {
      const share = Number(e.teacher_share_paise) || 0;
      totalTeacherEarningsPaise += share;
      const chId = orderMap[e.order_id]?.channel_id || 'direct';
      earningsByChannelMap[chId] = (earningsByChannelMap[chId] || 0) + share;
    });

    const channelEarningsBreakdown = channels
      .filter((ch) => selectedChannelId === 'all' || ch.id === selectedChannelId)
      .map((ch) => ({
        channelId: ch.id,
        channelName: ch.name,
        earnedPaise: earningsByChannelMap[ch.id] || 0,
      }))
      .sort((a, b) => b.earnedPaise - a.earnedPaise);

    // 3. Filter Withdrawals
    const pendingWithdrawalsPaise = rawWithdrawals
      .filter((w) => w.status === 'requested' || w.status === 'processing')
      .reduce((acc, curr) => acc + (Number(curr.requested_amount_paise) || 0), 0);

    const completedWithdrawalsPaise = rawWithdrawals
      .filter((w) => w.status === 'completed')
      .reduce((acc, curr) => acc + (Number(curr.requested_amount_paise) || 0), 0);

    // 4. Learning Content & Progress
    const videosFiltered = rawVideos.filter((v) => {
      if (selectedChannelId !== 'all' && v.channel_id !== selectedChannelId) return false;
      if (selectedSubject !== 'all' && v.subject_name !== selectedSubject) return false;
      return true;
    });

    const quizzesFiltered = rawQuizzes.filter((q) => {
      if (selectedChannelId !== 'all' && q.channel_id !== selectedChannelId) return false;
      if (selectedSubject !== 'all' && q.subject_name !== selectedSubject) return false;
      return true;
    });

    const totalContentItems = videosFiltered.length + quizzesFiltered.length;

    const progressFiltered = rawProgress.filter((p) => {
      if (selectedChannelId !== 'all' && p.channel_id !== selectedChannelId) return false;
      if (selectedSubject !== 'all') {
        const itemSubject = contentSubjectMap[p.content_id];
        if (itemSubject && itemSubject !== selectedSubject) return false;
      }
      return true;
    });

    const completedProg = progressFiltered.filter((p) => p.status === 'completed');
    const inProgressProg = progressFiltered.filter((p) => p.status === 'in_progress');

    const completedVideosCount = completedProg.filter((p) => p.content_type === 'video').length;

    const scoredQuizzes = completedProg.filter(
      (p) => p.content_type === 'quiz' && typeof p.score === 'number'
    );
    const avgQuizScore =
      scoredQuizzes.length > 0
        ? Math.round(scoredQuizzes.reduce((acc, c) => acc + Number(c.score), 0) / scoredQuizzes.length)
        : null;

    // Content Completion Breakdown for Donut Chart
    const totalPotentialInteractions = Math.max(
      totalContentItems * Math.max(1, totalActiveStudents),
      completedProg.length + inProgressProg.length
    );

    const completedCount = completedProg.length;
    const inProgressCount = inProgressProg.length;
    const remainingCount = Math.max(0, totalPotentialInteractions - completedCount - inProgressCount);

    const totalInteractionsBase = Math.max(1, completedCount + inProgressCount + remainingCount);
    const pctCompleted = Math.round((completedCount / totalInteractionsBase) * 100);
    const pctInProgress = Math.round((inProgressCount / totalInteractionsBase) * 100);
    const pctRemaining = Math.max(0, 100 - pctCompleted - pctInProgress);

    // Subject-Wise Progress Breakdown
    const subjWise: Record<string, { totalItems: number; completedItems: number; pct: number }> = {};
    videosFiltered.forEach((v) => {
      const s = v.subject_name || 'General';
      if (!subjWise[s]) subjWise[s] = { totalItems: 0, completedItems: 0, pct: 0 };
      subjWise[s].totalItems++;
      if (completedProg.some((c) => c.content_id === v.id)) {
        subjWise[s].completedItems++;
      }
    });
    quizzesFiltered.forEach((q) => {
      const s = q.subject_name || 'General';
      if (!subjWise[s]) subjWise[s] = { totalItems: 0, completedItems: 0, pct: 0 };
      subjWise[s].totalItems++;
      if (completedProg.some((c) => c.content_id === q.id)) {
        subjWise[s].completedItems++;
      }
    });

    Object.keys(subjWise).forEach((k) => {
      if (subjWise[k].totalItems > 0) {
        subjWise[k].pct = Math.round((subjWise[k].completedItems / subjWise[k].totalItems) * 100);
      }
    });

    return {
      totalActiveStudents,
      newEnrollments: windowSubs.length,
      activeSubsCount: activeSubs.length,
      expiredSubsCount: expiredSubs.length,
      windowSubs,
      windowEarnings: earn,
      totalTeacherEarningsPaise,
      channelEarningsBreakdown,
      pendingWithdrawalsPaise,
      completedWithdrawalsPaise,
      totalContentItems,
      completedVideosCount,
      totalVideosCount: videosFiltered.length,
      avgQuizScore,
      completedCount,
      inProgressCount,
      remainingCount,
      pctCompleted,
      pctInProgress,
      pctRemaining,
      subjectWise: subjWise,
    };
  }, [
    dateWindow,
    rawSubs,
    rawEarnings,
    rawWithdrawals,
    rawProgress,
    rawVideos,
    rawQuizzes,
    selectedChannelId,
    selectedSubject,
    channels,
    orderMap,
    contentSubjectMap,
  ]);

  // =========================================================================
  // TIME SERIES BUCKETS (Shared by Enrollment Chart and Revenue Chart)
  // =========================================================================
  const timeSeriesBuckets = useMemo(() => {
    const { start, end } = dateWindow;
    const startMs = start.getTime();
    const endMs = end.getTime();
    const totalDays = Math.max(1, Math.ceil((endMs - startMs) / (24 * 60 * 60 * 1000)));

    const buckets: TimeBucket[] = [];

    if (totalDays <= 1) {
      // 6 intervals of 4 hours for a 1-day range
      for (let i = 0; i < 6; i++) {
        const bStart = new Date(startMs + i * 4 * 60 * 60 * 1000);
        const bEnd = new Date(startMs + (i + 1) * 4 * 60 * 60 * 1000);
        const h = bStart.getHours().toString().padStart(2, '0');
        buckets.push({
          label: `${h}:00`,
          start: bStart,
          end: bEnd,
          newEnrollments: 0,
          teacherSharePaise: 0,
        });
      }
    } else if (totalDays <= 31) {
      // Daily intervals
      for (let i = 0; i < totalDays; i++) {
        const bStart = new Date(startMs + i * 24 * 60 * 60 * 1000);
        const bEnd = new Date(startMs + (i + 1) * 24 * 60 * 60 * 1000);
        buckets.push({
          label: bStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          start: bStart,
          end: bEnd,
          newEnrollments: 0,
          teacherSharePaise: 0,
        });
      }
    } else {
      // Group into 12-14 intervals for longer windows
      const intervalDays = Math.ceil(totalDays / 12);
      for (let i = 0; i < totalDays; i += intervalDays) {
        const bStart = new Date(startMs + i * 24 * 60 * 60 * 1000);
        const bEnd = new Date(Math.min(endMs, startMs + (i + intervalDays) * 24 * 60 * 60 * 1000));
        buckets.push({
          label: bStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          start: bStart,
          end: bEnd,
          newEnrollments: 0,
          teacherSharePaise: 0,
        });
      }
    }

    // Allocate window enrollments to buckets
    filteredData.windowSubs.forEach((s) => {
      const d = new Date(s.starts_at || s.created_at).getTime();
      const b = buckets.find((bucket) => d >= bucket.start.getTime() && d < bucket.end.getTime());
      if (b) b.newEnrollments++;
    });

    // Allocate window earnings to buckets
    filteredData.windowEarnings.forEach((e) => {
      const d = new Date(e.created_at).getTime();
      const b = buckets.find((bucket) => d >= bucket.start.getTime() && d < bucket.end.getTime());
      if (b) {
        b.teacherSharePaise += Number(e.teacher_share_paise) || 0;
      }
    });

    return buckets;
  }, [dateWindow, filteredData.windowSubs, filteredData.windowEarnings]);

  const formatRupees = (paise: number) => {
    return (
      '₹' +
      (paise / 100).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    );
  };

  // =========================================================================
  // SVG ENROLLMENT CHART CALCULATIONS
  // =========================================================================
  const enrollmentChartData = useMemo(() => {
    const buckets = timeSeriesBuckets;
    const N = buckets.length;
    if (N === 0) return null;

    const values = buckets.map((b) => b.newEnrollments);
    const maxVal = Math.max(...values, 4);

    const width = 640;
    const height = 180;
    const pad = { top: 20, right: 25, bottom: 30, left: 35 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const points = values.map((v, i) => {
      const x = pad.left + (N === 1 ? plotW / 2 : (i / (N - 1)) * plotW);
      const y = pad.top + plotH - (v / maxVal) * plotH;
      return { x, y, value: v, label: buckets[i].label };
    });

    const linePath =
      points.length > 1
        ? 'M ' + points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')
        : `M ${pad.left},${points[0]?.y || pad.top + plotH} L ${pad.left + plotW},${points[0]?.y || pad.top + plotH}`;

    const areaPath =
      points.length > 1
        ? `M ${points[0].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} L ` +
          points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ') +
          ` L ${points[points.length - 1].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`
        : '';

    return {
      width,
      height,
      pad,
      plotW,
      plotH,
      maxVal,
      points,
      linePath,
      areaPath,
    };
  }, [timeSeriesBuckets]);

  // =========================================================================
  // SVG EARNINGS CHART CALCULATIONS
  // =========================================================================
  const revenueChartData = useMemo(() => {
    const buckets = timeSeriesBuckets;
    const N = buckets.length;
    if (N === 0) return null;

    const valuesTeacherRupees = buckets.map((b) => b.teacherSharePaise / 100);
    const maxVal = Math.max(...valuesTeacherRupees, 100);

    const width = 600;
    const height = 180;
    const pad = { top: 20, right: 25, bottom: 30, left: 45 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const pointsEarned = valuesTeacherRupees.map((v, i) => {
      const x = pad.left + (N === 1 ? plotW / 2 : (i / (N - 1)) * plotW);
      const y = pad.top + plotH - (v / maxVal) * plotH;
      return {
        x,
        y,
        value: v,
        label: buckets[i].label,
      };
    });

    const linePathEarned =
      pointsEarned.length > 1
        ? 'M ' + pointsEarned.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')
        : `M ${pad.left},${pointsEarned[0]?.y || pad.top + plotH} L ${pad.left + plotW},${pointsEarned[0]?.y || pad.top + plotH}`;

    const areaPathEarned =
      pointsEarned.length > 1
        ? `M ${pointsEarned[0].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} L ` +
          pointsEarned.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ') +
          ` L ${pointsEarned[pointsEarned.length - 1].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`
        : '';

    return {
      width,
      height,
      pad,
      plotW,
      plotH,
      maxVal,
      pointsEarned,
      linePathEarned,
      areaPathEarned,
    };
  }, [timeSeriesBuckets]);

  // =========================================================================
  // DONUT CHART CALCULATIONS (Section 3: Curriculum Distribution)
  // =========================================================================
  const donutData = useMemo(() => {
    const r = 38;
    const circumference = 2 * Math.PI * r; // ~238.76

    const pComp = filteredData.pctCompleted;
    const pProg = filteredData.pctInProgress;
    const pRem = filteredData.pctRemaining;

    // Stroke dashes
    const dashCompleted = (pComp / 100) * circumference;
    const dashProgress = (pProg / 100) * circumference;
    const dashRemaining = (pRem / 100) * circumference;

    // Offsets (clockwise rotation starting from top)
    const offsetCompleted = 0;
    const offsetProgress = -dashCompleted;
    const offsetRemaining = -(dashCompleted + dashProgress);

    return {
      r,
      circumference,
      pComp,
      pProg,
      pRem,
      dashCompleted,
      dashProgress,
      dashRemaining,
      offsetCompleted,
      offsetProgress,
      offsetRemaining,
    };
  }, [filteredData]);

  return (
    <div className="space-y-8 font-sans">
      {/* ========================================================================= */}
      {/* TOP HEADER */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--border-soft)] dark:border-white/10">
        <div>
          <h1 className="page-title-lilita text-3xl sm:text-4xl text-[var(--text-dark)] dark:text-white">
            Teacher Channel &amp; Revenue Analytics
          </h1>
          <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] dark:text-neutral-400 mt-1">
            Student enrollment trends, your channel earnings, and curriculum learning metrics.
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={loadAnalyticsData}
          disabled={loading}
          className="text-xs h-9 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </Button>
      </div>

      {/* ========================================================================= */}
      {/* MASTER FILTERS BAR (Date presets + Channel + Subject - No Grade Filter) */}
      {/* ========================================================================= */}
      <div className="p-5 neo-container space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300">
            <Filter className="w-4 h-4 text-[var(--primary)]" />
            <span>Master Analytics Filters</span>
          </div>
          <span className="text-[11px] font-semibold text-[var(--text-body)]">All filters apply concurrently</span>
        </div>

        {/* Date Presets Row */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-extrabold text-[var(--text-dark)] mr-1">Date Range:</span>
          {(
            [
              ['today', 'Today'],
              ['7days', 'Last 7 Days'],
              ['30days', 'Last 30 Days'],
              ['this_month', 'This Month'],
              ['last_month', 'Last Month'],
              ['custom', 'Custom Range'],
            ] as [DatePreset, string][]
          ).map(([preset, label]) => (
            <button
              key={preset}
              type="button"
              onClick={() => setDatePreset(preset)}
              className={`px-3 py-1.5 rounded-xl border border-[var(--border-soft)] text-xs font-extrabold transition-all cursor-pointer ${
                datePreset === preset
                  ? 'bg-[image:var(--grad-button)] text-white shadow-[0_6px_16px_-4px_var(--glow)]'
                  : 'bg-[var(--card-bg)] dark:bg-[#2A1068] text-[var(--text-dark)] dark:text-white hover:bg-[var(--card-tint-1)]/50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Custom Date Inputs if Custom selected */}
        {datePreset === 'custom' && (
          <div className="flex items-center gap-3 pt-1">
            <div>
              <label className="text-[10px] text-[var(--text-body)] uppercase font-extrabold block mb-1">
                Start Date
              </label>
              <Input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] text-[var(--text-body)] uppercase font-extrabold block mb-1">
                End Date
              </label>
              <Input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          </div>
        )}

        {/* Channel & Subject Selectors ONLY (Grade/Class Filter Removed) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-soft)] dark:border-white/10">
          {/* Channel Filter */}
          <div>
            <label className="text-[11px] ui-eyebrow text-[var(--text-dark)] uppercase tracking-wider block mb-1">
              Channel:
            </label>
            <select
              value={selectedChannelId}
              onChange={(e) => {
                setSelectedChannelId(e.target.value);
                setSelectedSubject('all'); // reset subject on channel change
              }}
              className="neo-input w-full h-9 text-xs px-3 font-bold"
            >
              <option value="all">All Channels ({channels.length})</option>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>
          </div>

          {/* Subject Filter */}
          <div>
            <label className="text-[11px] ui-eyebrow text-[var(--text-dark)] uppercase tracking-wider block mb-1">
              Subject / Specialization:
            </label>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="neo-input w-full h-9 text-xs px-3 font-bold"
            >
              <option value="all">All Subjects</option>
              {availableSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SECTION 1: STUDENT ENROLLMENT ANALYTICS */}
      {/* ========================================================================= */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="section-heading-fredoka text-base uppercase tracking-wider text-[var(--text-dark)] dark:text-white flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[var(--primary)]" />
            <span>1. Student Enrollment <span className="funky">Analytics</span></span>
          </h2>
          <Badge variant="outline" className="text-[10px]">
            Active Subscriber Insights
          </Badge>
        </div>

        {/* Metric Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Card: Total Active Students */}
          <Card variant="secondary" className="p-5">
            <span className="text-xs ui-eyebrow uppercase text-[var(--text-body)] block">
              Total Active Students
            </span>
            <span className="kpi-number text-3xl text-[var(--text-dark)] dark:text-white mt-2 block">
              {filteredData.totalActiveStudents}
            </span>
            <p className="text-[11px] text-[var(--text-body)] mt-1 font-medium">
              Currently holding active access
            </p>
          </Card>

          {/* Card: New Enrollments */}
          <Card variant="secondary" className="p-5">
            <span className="text-xs ui-eyebrow uppercase text-[var(--text-body)] block">
              New Enrollments
            </span>
            <span className="kpi-number text-3xl text-[var(--primary)] dark:text-[var(--primary-light)] mt-2 block">
              +{filteredData.newEnrollments}
            </span>
            <p className="text-[11px] text-[var(--text-body)] mt-1 font-medium">
              Joined in selected time window
            </p>
          </Card>

          {/* Card: Active vs Expired */}
          <Card variant="secondary" className="p-5">
            <span className="text-xs ui-eyebrow uppercase text-[var(--text-body)] block">
              Active vs Expired
            </span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="kpi-number text-2xl text-emerald-700">
                {filteredData.activeSubsCount}
              </span>
              <span className="text-xs font-semibold text-[var(--text-body)]">active /</span>
              <span className="kpi-number text-2xl text-[var(--text-body)]">
                {filteredData.expiredSubsCount}
              </span>
              <span className="text-xs font-semibold text-[var(--text-body)]">expired</span>
            </div>
            <p className="text-[11px] text-[var(--text-body)] mt-1 font-medium">
              Overall subscription retention
            </p>
          </Card>
        </div>

        {/* Compact Line/Area Chart: Enrollments Over Time */}
        <Card className="neo-container p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                <span>New Student Enrollments Over Time</span>
                <span className="text-xs font-extrabold badge-verified px-2 py-0.5 border border-[var(--border-soft)]">
                  Trendline
                </span>
              </h3>
              <p className="text-xs font-medium text-[var(--text-body)] mt-0.5">
                Timeline distribution of active memberships joining your channel
              </p>
            </div>

            {/* Hover Tooltip Readout */}
            {hoveredEnrollmentIdx !== null && enrollmentChartData?.points[hoveredEnrollmentIdx] && (
              <div className="text-right">
                <span className="text-xs font-bold text-neutral-900 dark:text-white block">
                  {enrollmentChartData.points[hoveredEnrollmentIdx].label}
                </span>
                <span className="text-xs font-extrabold text-[var(--primary)]">
                  +{enrollmentChartData.points[hoveredEnrollmentIdx].value} new enrollment
                  {enrollmentChartData.points[hoveredEnrollmentIdx].value === 1 ? '' : 's'}
                </span>
              </div>
            )}
          </div>

          {/* Responsive SVG Line/Area Container */}
          {enrollmentChartData && (
            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${enrollmentChartData.width} ${enrollmentChartData.height}`}
                className="w-full h-44 sm:h-52 select-none"
              >
                <defs>
                  <linearGradient id="enrollmentGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal Gridlines */}
                {[0, 0.33, 0.66, 1].map((ratio, idx) => {
                  const y =
                    enrollmentChartData.pad.top +
                    enrollmentChartData.plotH * (1 - ratio);
                  const gridVal = Math.round(enrollmentChartData.maxVal * ratio);
                  return (
                    <g key={idx}>
                      <line
                        x1={enrollmentChartData.pad.left}
                        y1={y}
                        x2={enrollmentChartData.width - enrollmentChartData.pad.right}
                        y2={y}
                        stroke="currentColor"
                        className="text-neutral-200 dark:text-neutral-800"
                        strokeDasharray="4 4"
                        strokeWidth="1"
                      />
                      <text
                        x={enrollmentChartData.pad.left - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        className="fill-neutral-400 text-[9px] font-medium"
                      >
                        {gridVal}
                      </text>
                    </g>
                  );
                })}

                {/* Shaded Area */}
                {enrollmentChartData.areaPath && (
                  <path d={enrollmentChartData.areaPath} fill="url(#enrollmentGrad)" />
                )}

                {/* Trendline */}
                <path
                  d={enrollmentChartData.linePath}
                  fill="none"
                  stroke="#22C55E"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Hover Guideline */}
                {hoveredEnrollmentIdx !== null &&
                  enrollmentChartData.points[hoveredEnrollmentIdx] && (
                    <line
                      x1={enrollmentChartData.points[hoveredEnrollmentIdx].x}
                      y1={enrollmentChartData.pad.top}
                      x2={enrollmentChartData.points[hoveredEnrollmentIdx].x}
                      y2={enrollmentChartData.pad.top + enrollmentChartData.plotH}
                      stroke="#16A34A"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />
                  )}

                {/* Data Points */}
                {enrollmentChartData.points.map((pt, i) => {
                  const isHovered = hoveredEnrollmentIdx === i;
                  return (
                    <g key={i}>
                      {/* Invisible hover hitbox */}
                      <rect
                        x={pt.x - 12}
                        y={enrollmentChartData.pad.top}
                        width={24}
                        height={enrollmentChartData.plotH}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredEnrollmentIdx(i)}
                        onMouseLeave={() => setHoveredEnrollmentIdx(null)}
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 5.5 : pt.value > 0 ? 3.5 : 2}
                        fill={isHovered ? '#16A34A' : '#22C55E'}
                        stroke="#ffffff"
                        strokeWidth={isHovered ? 2 : 1}
                        className="transition-all"
                      />
                    </g>
                  );
                })}

                {/* X-Axis Date Labels */}
                {enrollmentChartData.points.map((pt, i) => {
                  const N = enrollmentChartData.points.length;
                  // Show all if <= 8, or sample every step to prevent label overlap
                  const step = N <= 8 ? 1 : Math.ceil(N / 7);
                  if (i % step !== 0 && i !== N - 1) return null;

                  return (
                    <text
                      key={i}
                      x={pt.x}
                      y={enrollmentChartData.height - 8}
                      textAnchor="middle"
                      className="fill-neutral-400 text-[9px] font-medium"
                    >
                      {pt.label}
                    </text>
                  );
                })}
              </svg>
            </div>
          )}
        </Card>
      </div>

      {/* ========================================================================= */}
      {/* SECTION 2: FINANCIAL & REVENUE ANALYTICS */}
      {/* ========================================================================= */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="section-heading-fredoka text-base uppercase tracking-wider text-[var(--text-dark)] dark:text-white flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-[var(--primary)]" />
            <span>2. Financial &amp; Earnings <span className="funky">Analytics</span></span>
          </h2>
          <Badge variant="outline" className="text-[10px]">
            Your Channel Earnings
          </Badge>
        </div>

        {/* 3 Main Teacher Earnings Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Card: Teacher Earnings */}
          <Card variant="secondary" className="bg-white dark:bg-[#2A1068] p-5">
            <div className="flex justify-between items-center flex-wrap gap-2">
              <span className="text-xs ui-eyebrow uppercase text-[var(--text-dark)] dark:text-[var(--primary-light)]">
                Total Earnings
              </span>
              <Badge variant="primary" className="text-[10px]">
                Credited
              </Badge>
            </div>
            <span className="kpi-number text-2xl sm:text-3xl text-[var(--primary)] dark:text-[var(--primary-light)] mt-2 block">
              {formatRupees(filteredData.totalTeacherEarningsPaise)}
            </span>
            <p className="text-[11px] text-[var(--text-body)] mt-1 font-medium">
              Your earnings credited across selected filters
            </p>
          </Card>

          {/* Card: Paid Enrollments */}
          <Card variant="secondary" className="p-5">
            <div className="flex justify-between items-center">
              <span className="text-xs ui-eyebrow uppercase text-[var(--text-body)]">
                Paid Enrollments
              </span>
              <Badge variant="outline" className="text-[10px]">
                Orders
              </Badge>
            </div>
            <span className="kpi-number text-2xl sm:text-3xl text-[var(--text-dark)] dark:text-white mt-2 block">
              {filteredData.windowEarnings.length}
            </span>
            <p className="text-[11px] text-[var(--text-body)] mt-1 font-medium">
              Verified student purchases for your channels
            </p>
          </Card>

          {/* Card: Average Earning Per Enrollment */}
          <Card variant="secondary" className="p-5">
            <div className="flex justify-between items-center">
              <span className="text-xs ui-eyebrow uppercase text-[var(--text-body)]">
                Avg. Earning / Sale
              </span>
              <Badge variant="secondary" className="text-[10px]">
                Per Student
              </Badge>
            </div>
            <span className="kpi-number text-2xl sm:text-3xl text-[var(--text-dark)] dark:text-neutral-300 mt-2 block">
              {formatRupees(
                filteredData.windowEarnings.length > 0
                  ? Math.round(
                      filteredData.totalTeacherEarningsPaise /
                        filteredData.windowEarnings.length
                    )
                  : 0
              )}
            </span>
            <p className="text-[11px] text-[var(--text-body)] mt-1 font-medium">
              Average credited earning per enrollment
            </p>
          </Card>
        </div>

        {/* Financial Graphs: Earnings Line Chart + Earnings by Channel */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Graph 1: Teacher Earnings Over Time Line Chart */}
          <Card className="neo-container p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                    <span>Earnings Over Time</span>
                    <span className="text-xs font-extrabold badge-verified px-2 py-0.5 border border-[var(--border-soft)]">
                      Daily
                    </span>
                  </h3>
                  <p className="text-xs font-medium text-[var(--text-body)] mt-0.5">
                    Your credited earnings across selected date window
                  </p>
                </div>

                {/* Hover Readout */}
                {hoveredRevenueIdx !== null && revenueChartData?.pointsEarned[hoveredRevenueIdx] && (
                  <div className="text-right">
                    <span className="text-xs font-bold text-neutral-900 dark:text-white block">
                      {revenueChartData.pointsEarned[hoveredRevenueIdx].label}
                    </span>
                    <span className="text-xs font-extrabold text-[var(--primary)]">
                      ₹{revenueChartData.pointsEarned[hoveredRevenueIdx].value.toFixed(2)} Earned
                    </span>
                  </div>
                )}
              </div>

              {/* Responsive SVG Earnings Line Chart */}
              {revenueChartData && (
                <div className="w-full overflow-hidden">
                  <svg
                    viewBox={`0 0 ${revenueChartData.width} ${revenueChartData.height}`}
                    className="w-full h-44 sm:h-48 select-none"
                  >
                    <defs>
                      <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal Gridlines */}
                    {[0, 0.5, 1].map((ratio, idx) => {
                      const y =
                        revenueChartData.pad.top +
                        revenueChartData.plotH * (1 - ratio);
                      const gridVal = Math.round(revenueChartData.maxVal * ratio);
                      return (
                        <g key={idx}>
                          <line
                            x1={revenueChartData.pad.left}
                            y1={y}
                            x2={revenueChartData.width - revenueChartData.pad.right}
                            y2={y}
                            stroke="currentColor"
                            className="text-neutral-200 dark:text-neutral-800"
                            strokeDasharray="4 4"
                            strokeWidth="1"
                          />
                          <text
                            x={revenueChartData.pad.left - 8}
                            y={y + 3.5}
                            textAnchor="end"
                            className="fill-neutral-400 text-[9px] font-medium"
                          >
                            ₹{gridVal}
                          </text>
                        </g>
                      );
                    })}

                    {/* Shaded Area */}
                    {revenueChartData.areaPathEarned && (
                      <path d={revenueChartData.areaPathEarned} fill="url(#revenueGrad)" />
                    )}

                    {/* Line */}
                    <path
                      d={revenueChartData.linePathEarned}
                      fill="none"
                      stroke="#16A34A"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Hover Guideline */}
                    {hoveredRevenueIdx !== null &&
                      revenueChartData.pointsEarned[hoveredRevenueIdx] && (
                        <line
                          x1={revenueChartData.pointsEarned[hoveredRevenueIdx].x}
                          y1={revenueChartData.pad.top}
                          x2={revenueChartData.pointsEarned[hoveredRevenueIdx].x}
                          y2={revenueChartData.pad.top + revenueChartData.plotH}
                          stroke="#16A34A"
                          strokeWidth="1.5"
                          strokeDasharray="3 3"
                        />
                      )}

                    {/* Data Points */}
                    {revenueChartData.pointsEarned.map((pt, i) => {
                      const isHovered = hoveredRevenueIdx === i;
                      return (
                        <g key={i}>
                          <rect
                            x={pt.x - 12}
                            y={revenueChartData.pad.top}
                            width={24}
                            height={revenueChartData.plotH}
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredRevenueIdx(i)}
                            onMouseLeave={() => setHoveredRevenueIdx(null)}
                          />
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isHovered ? 5.5 : pt.value > 0 ? 3.5 : 2}
                            fill={isHovered ? '#16A34A' : '#22C55E'}
                            stroke="#ffffff"
                            strokeWidth={isHovered ? 2 : 1}
                            className="transition-all"
                          />
                        </g>
                      );
                    })}

                    {/* X-Axis Date Labels */}
                    {revenueChartData.pointsEarned.map((pt, i) => {
                      const N = revenueChartData.pointsEarned.length;
                      const step = N <= 8 ? 1 : Math.ceil(N / 6);
                      if (i % step !== 0 && i !== N - 1) return null;

                      return (
                        <text
                          key={i}
                          x={pt.x}
                          y={revenueChartData.height - 8}
                          textAnchor="middle"
                          className="fill-neutral-400 text-[9px] font-medium"
                        >
                          {pt.label}
                        </text>
                      );
                    })}
                  </svg>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-neutral-100 dark:border-white/10 flex items-center justify-between text-xs text-neutral-500">
              <span>Selected Window Earnings:</span>
              <span className="font-extrabold text-neutral-900 dark:text-white">
                {formatRupees(filteredData.totalTeacherEarningsPaise)}
              </span>
            </div>
          </Card>

          {/* Graph 2: Your Earnings by Channel */}
          <Card className="neo-container p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white">
                    Earnings by Channel
                  </h3>
                  <p className="text-xs font-medium text-[var(--text-body)] mt-0.5">
                    Your credited earnings distribution across channels
                  </p>
                </div>
                <Badge variant="outline" className="text-[10px]">
                  {filteredData.channelEarningsBreakdown.length}{' '}
                  {filteredData.channelEarningsBreakdown.length === 1 ? 'Channel' : 'Channels'}
                </Badge>
              </div>

              {filteredData.channelEarningsBreakdown.length === 0 ? (
                <div className="py-10 text-center text-xs font-semibold text-[var(--text-body)] rounded-xl border border-dashed border-[var(--border-soft)]">
                  No channels match your current filter.
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  {filteredData.channelEarningsBreakdown.slice(0, 5).map((item) => {
                    const pct =
                      filteredData.totalTeacherEarningsPaise > 0
                        ? Math.round((item.earnedPaise / filteredData.totalTeacherEarningsPaise) * 100)
                        : 0;
                    return (
                      <div key={item.channelId} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-extrabold text-[var(--text-dark)] truncate max-w-[220px]">
                            {item.channelName}
                          </span>
                          <span className="font-mono font-black text-emerald-700">
                            {formatRupees(item.earnedPaise)}{' '}
                            <span className="text-[10px] font-bold text-[var(--text-body)]">({pct}%)</span>
                          </span>
                        </div>
                        <div className="w-full h-3 bg-white rounded-full border border-[var(--border-soft)] progress-track overflow-hidden p-0.5">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                            style={{ width: `${Math.max(item.earnedPaise > 0 ? 6 : 0, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-neutral-100 dark:border-white/10 flex items-center justify-between text-xs text-neutral-500">
              <span>Total Window Earnings:</span>
              <span className="font-extrabold text-[var(--text-dark)] dark:text-white">
                {formatRupees(filteredData.totalTeacherEarningsPaise)}
              </span>
            </div>
          </Card>
        </div>

        {/* Withdrawals Status Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card variant="secondary" className="p-4 sm:p-5 flex items-center justify-between">
            <div>
              <span className="text-xs ui-eyebrow uppercase text-[var(--text-body)] block">
                Pending Withdrawals
              </span>
              <span className="kpi-number text-xl sm:text-2xl text-amber-700 dark:text-amber-400 mt-1 block">
                {formatRupees(filteredData.pendingWithdrawalsPaise)}
              </span>
              <span className="text-[10px] font-semibold text-[var(--text-body)]">In-flight payout requests</span>
            </div>
            <div className="w-10 h-10 bg-amber-100 rounded-xl border border-[var(--border-soft)] dark:bg-amber-950/80 text-amber-800 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </Card>

          <Card variant="secondary" className="p-4 sm:p-5 flex items-center justify-between">
            <div>
              <span className="text-xs ui-eyebrow uppercase text-[var(--text-body)] block">
                Completed Withdrawals
              </span>
              <span className="kpi-number text-xl sm:text-2xl text-emerald-700 dark:text-emerald-400 mt-1 block">
                {formatRupees(filteredData.completedWithdrawalsPaise)}
              </span>
              <span className="text-[10px] font-semibold text-[var(--text-body)]">Disbursed to your bank / UPI</span>
            </div>
            <div className="w-10 h-10 bg-emerald-100 rounded-xl border border-[var(--border-soft)] dark:bg-emerald-950/80 text-emerald-800 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </Card>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SECTION 3: CURRICULUM & LEARNING ANALYTICS */}
      {/* ========================================================================= */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="section-heading-fredoka text-base uppercase tracking-wider text-[var(--text-dark)] dark:text-white flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-[var(--primary)]" />
            <span>3. Curriculum &amp; Learning <span className="funky">Analytics</span></span>
          </h2>
          <Badge variant="outline" className="text-[10px]">
            Syllabus Completion
          </Badge>
        </div>

        {/* Learning Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card variant="secondary" className="p-5">
            <span className="text-xs ui-eyebrow uppercase text-[var(--text-body)] block">
              Overall Content Completion
            </span>
            <span className="kpi-number text-3xl text-[var(--text-dark)] dark:text-white mt-2 block">
              {filteredData.pctCompleted}%
            </span>
            <p className="text-[11px] text-[var(--text-body)] mt-1 font-medium">
              Aggregated across enrolled active students
            </p>
          </Card>

          <Card variant="secondary" className="p-5">
            <span className="text-xs ui-eyebrow uppercase text-[var(--text-body)] block">
              Lessons Completed
            </span>
            <span className="kpi-number text-3xl text-[var(--text-dark)] dark:text-white mt-2 block">
              {filteredData.completedCount}
            </span>
            <p className="text-[11px] text-[var(--text-body)] mt-1 font-medium">
              out of {filteredData.totalContentItems} uploaded curriculum items
            </p>
          </Card>

          <Card variant="secondary" className="p-5">
            <span className="text-xs ui-eyebrow uppercase text-[var(--text-body)] block">
              Avg Assessment Score
            </span>
            <span className="kpi-number text-3xl text-[var(--text-dark)] dark:text-white mt-2 block">
              {filteredData.avgQuizScore !== null ? `${filteredData.avgQuizScore}%` : 'N/A'}
            </span>
            <p className="text-[11px] text-[var(--text-body)] mt-1 font-medium">
              {filteredData.avgQuizScore !== null
                ? 'Recorded across evaluated quizzes'
                : 'No quiz attempts recorded yet'}
            </p>
          </Card>
        </div>

        {/* Visuals: Compact Donut Chart + Subject-Wise Progress */}
        {filteredData.totalContentItems === 0 ? (
          <Card className="neo-container p-10 text-center">
            <div className="max-w-md mx-auto space-y-3">
              <div className="w-12 h-12 bg-[var(--card-tint-1)] rounded-xl border border-[var(--border-soft)] dark:bg-neutral-800 text-[var(--text-dark)] flex items-center justify-center mx-auto">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="card-title-fredoka text-xl text-[var(--text-dark)] dark:text-white">
                No curriculum content uploaded yet
              </h3>
              <p className="text-xs font-medium text-[var(--text-body)] leading-relaxed">
                Upload video lessons, quizzes, and homework in your classroom channel to start tracking real-time student completion rates.
              </p>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Donut Chart Card */}
            <Card className="neo-container p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
                  <div>
                    <h3 className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white">
                      Content Completion Distribution
                    </h3>
                    <p className="text-xs font-medium text-[var(--text-body)] mt-0.5">
                      Learner progress ratio across syllabus materials
                    </p>
                  </div>
                  <Badge variant="outline" className="text-[10px]">
                    Donut View
                  </Badge>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-4">
                  {/* Compact SVG Donut Chart */}
                  <div className="relative w-36 h-36 shrink-0">
                    <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                      {/* Background Ring */}
                      <circle
                        cx="50"
                        cy="50"
                        r={donutData.r}
                        fill="transparent"
                        stroke="currentColor"
                        className="text-neutral-100 dark:text-neutral-800"
                        strokeWidth="12"
                      />

                      {/* Remaining Slice */}
                      {donutData.pRem > 0 && (
                        <circle
                          cx="50"
                          cy="50"
                          r={donutData.r}
                          fill="transparent"
                          stroke="#E4DBFF"
                          strokeWidth="12"
                          strokeDasharray={`${donutData.dashRemaining} ${donutData.circumference}`}
                          strokeDashoffset={donutData.offsetRemaining}
                          className="dark:stroke-neutral-700 transition-all duration-500"
                        />
                      )}

                      {/* In Progress Slice */}
                      {donutData.pProg > 0 && (
                        <circle
                          cx="50"
                          cy="50"
                          r={donutData.r}
                          fill="transparent"
                          stroke="#D946EF"
                          strokeWidth="12"
                          strokeDasharray={`${donutData.dashProgress} ${donutData.circumference}`}
                          strokeDashoffset={donutData.offsetProgress}
                          className="transition-all duration-500"
                        />
                      )}

                      {/* Completed Slice */}
                      {donutData.pComp > 0 && (
                        <circle
                          cx="50"
                          cy="50"
                          r={donutData.r}
                          fill="transparent"
                          stroke="#22C55E"
                          strokeWidth="12"
                          strokeDasharray={`${donutData.dashCompleted} ${donutData.circumference}`}
                          strokeDashoffset={donutData.offsetCompleted}
                          className="transition-all duration-500"
                        />
                      )}
                    </svg>

                    {/* Center Text */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="kpi-number text-xl text-[var(--text-dark)] dark:text-white">
                        {donutData.pComp}%
                      </span>
                      <span className="text-[10px] uppercase font-bold text-[var(--text-body)]">
                        Covered
                      </span>
                    </div>
                  </div>

                  {/* Donut Legend */}
                  <div className="space-y-2.5 w-full max-w-xs">
                    <div className="flex items-center justify-between p-2 bg-white dark:bg-emerald-950/40 rounded-xl border border-[var(--border-soft)]">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 bg-emerald-500 border border-[var(--border-soft)] shrink-0" />
                        <span className="text-xs font-extrabold text-[var(--text-dark)] dark:text-neutral-200">
                          Completed
                        </span>
                      </div>
                      <span className="text-xs font-black text-emerald-800 dark:text-emerald-400">
                        {filteredData.completedCount} ({donutData.pComp}%)
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-2 bg-white dark:bg-amber-950/40 rounded-xl border border-[var(--border-soft)]">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 bg-amber-500 border border-[var(--border-soft)] shrink-0" />
                        <span className="text-xs font-extrabold text-[var(--text-dark)] dark:text-neutral-200">
                          In Progress
                        </span>
                      </div>
                      <span className="text-xs font-black text-amber-800 dark:text-amber-400">
                        {filteredData.inProgressCount} ({donutData.pProg}%)
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-2 bg-white dark:bg-neutral-800/60 rounded-xl border border-[var(--border-soft)]">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 bg-neutral-400 border border-[var(--border-soft)] shrink-0" />
                        <span className="text-xs font-extrabold text-[var(--text-dark)] dark:text-neutral-200">
                          Remaining
                        </span>
                      </div>
                      <span className="text-xs font-black text-[var(--text-body)] dark:text-neutral-400">
                        {filteredData.remainingCount} ({donutData.pRem}%)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[11px] font-medium text-[var(--text-body)] pt-3 border-t border-[var(--border-soft)] dark:border-white/10">
                Calculated in real-time from active student lesson watch times and test submissions.
              </p>
            </Card>

            {/* Subject-Wise Progress Breakdown Card */}
            <Card className="neo-container p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
                  <div>
                    <h3 className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white">
                      Subject-Wise Completion
                    </h3>
                    <p className="text-xs font-medium text-[var(--text-body)] mt-0.5">
                      Student syllabus coverage categorized per subject
                    </p>
                  </div>
                  <Badge variant="secondary" className="text-[10px]">
                    Specializations
                  </Badge>
                </div>

                {Object.keys(filteredData.subjectWise).length === 0 ? (
                  <div className="py-12 text-center font-bold text-[var(--text-body)] text-xs">
                    No subject progress recorded for current filters.
                  </div>
                ) : (
                  <div className="space-y-3.5 pt-1">
                    {Object.entries(filteredData.subjectWise).map(([subj, data]) => (
                      <div key={subj} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-extrabold">
                          <span className="card-title-fredoka text-[var(--text-dark)] dark:text-white">{subj}</span>
                          <span className="text-[var(--primary)] dark:text-[var(--primary-light)] font-black">
                            {data.completedItems} / {data.totalItems} ({data.pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[var(--input-bg)] border border-[var(--border-soft)] dark:bg-neutral-800 overflow-hidden">
                          <div
                            className="h-full progress-bar-a transition-all duration-500"
                            style={{ width: `${Math.min(100, data.pct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[var(--border-soft)] dark:border-white/10 flex items-center justify-between text-xs font-bold text-[var(--text-body)]">
                <span>Active Subjects Monitored:</span>
                <span className="kpi-number text-[var(--text-dark)] dark:text-white">
                  {Object.keys(filteredData.subjectWise).length}
                </span>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
