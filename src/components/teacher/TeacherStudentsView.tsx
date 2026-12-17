'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  GraduationCap,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  CheckCircle2,
  Clock,
  BookOpen,
  Video,
  FileQuestion,
  FileText,
  Search,
  RefreshCw,
  X,
  Phone,
  Mail,
  Calendar,
  CreditCard,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ChannelItem, Profile } from '@/types';
import { createClient } from '@/lib/supabase/client';
import { LiveCountdownBadge } from '@/components/subscription/live-countdown-badge';

interface DetailedStudentProfile {
  studentId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  className?: string | null;
  boardName?: string | null;
  channelId: string;
  channelName: string;
  // Subscriptions (per channel/subject)
  subscriptions: Array<{
    id: string;
    channelId: string;
    channelName: string;
    subjectName?: string | null;
    packageType: string;
    status: string;
    paymentDate?: string | null;
    amountPaidPaise?: number;
    teacherEarningsPaise?: number;
    startsAt?: string | null;
    expiresAt?: string | null;
    daysRemaining: number;
  }>;
  // Academic Performance
  academic: {
    totalContentItems: number;
    completedItems: number;
    percentageCompleted: number;
    videosCompleted: number;
    totalVideos: number;
    quizzesCompleted: number;
    totalQuizzes: number;
    averageScore: number | null; // null if no assessments completed
    subjectWiseProgress: Record<string, { total: number; completed: number; percentage: number }>;
    chapterWiseProgress: Record<string, { total: number; completed: number; percentage: number }>;
    recentAssessments: Array<{
      contentId: string;
      title: string;
      contentType: string;
      score: number | null;
      completedAt: string;
    }>;
  };
}

interface ChannelGroup {
  channel: ChannelItem;
  classLabel: string;
  activeStudents: DetailedStudentProfile[];
}

export function TeacherStudentsView({ teacherId }: { teacherId: string }) {
  const [groups, setGroups] = useState<ChannelGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [selectedStudent, setSelectedStudent] = useState<DetailedStudentProfile | null>(null);

  const supabase = createClient();

  const loadActiveStudents = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch teacher channels
      const { data: channels, error: chErr } = await supabase
        .from('channels')
        .select(`
          id, name, description, class_id,
          classes:classes(id, name),
          channel_classes(class_id, class:classes(id, name)),
          specializations:channel_specializations(subject_name)
        `)
        .eq('teacher_id', teacherId);

      if (chErr || !channels || channels.length === 0) {
        setGroups([]);
        setLoading(false);
        return;
      }

      const channelIds = channels.map((c) => c.id);
      const now = new Date();

      // 2. Fetch ACTIVE subscriptions only (strictly exclude expired/inactive)
      const { data: subs, error: subErr } = await supabase
        .from('channel_subscriptions')
        .select('*')
        .in('channel_id', channelIds)
        .eq('status', 'active');

      if (subErr || !subs || subs.length === 0) {
        setGroups(
          channels.map((ch: any) => ({
            channel: ch,
            classLabel: ch.channel_classes?.[0]?.class?.name || ch.classes?.name || 'Class',
            activeStudents: [],
          }))
        );
        setLoading(false);
        return;
      }

      // Filter out any where expires_at <= now
      const activeSubs = subs.filter((s) => !s.expires_at || new Date(s.expires_at) > now);

      if (activeSubs.length === 0) {
        setGroups(
          channels.map((ch: any) => ({
            channel: ch,
            classLabel: ch.channel_classes?.[0]?.class?.name || ch.classes?.name || 'Class',
            activeStudents: [],
          }))
        );
        setLoading(false);
        return;
      }

      const activeStudentIds = Array.from(new Set(activeSubs.map((s) => s.student_id)));

      // 3. Fetch Student Profiles & Academic data
      const [
        { data: profiles },
        { data: studentsExtra },
        { data: academicProfiles },
        { data: payments },
        { data: earnings },
        { data: progressList },
        { data: videos },
        { data: quizzes },
        { data: homework },
        { data: units },
      ] = await Promise.all([
        supabase.from('profiles').select('*').in('id', activeStudentIds),
        supabase.from('students').select('*').in('id', activeStudentIds),
        supabase.from('student_academic_profiles')
          .select('student_id, class:classes(name), board:boards(name)')
          .in('student_id', activeStudentIds)
          .eq('is_current', true),
        supabase.from('payment_transactions').select('*').in('student_id', activeStudentIds).eq('status', 'captured'),
        supabase.from('teacher_earnings').select('*').eq('teacher_id', teacherId),
        supabase.from('student_content_progress').select('*').in('student_id', activeStudentIds).in('channel_id', channelIds),
        supabase.from('videos').select('id, channel_id, subject_name, unit_id, title').in('channel_id', channelIds),
        supabase.from('quizzes').select('id, channel_id, subject_name, unit_id, title').in('channel_id', channelIds),
        supabase.from('homework').select('id, channel_id, subject_name, unit_id, title').in('channel_id', channelIds),
        supabase.from('units').select('id, channel_id, subject_name, title').in('channel_id', channelIds),
      ]);

      const profMap = new Map((profiles || []).map((p) => [p.id, p]));
      const extraMap = new Map((studentsExtra || []).map((s) => [s.id, s]));
      const acadMap = new Map((academicProfiles || []).map((a) => [a.student_id, a]));
      const channelMap = new Map(channels.map((c: any) => [c.id, c]));
      const unitMap = new Map((units || []).map((u) => [u.id, u.title]));

      // Build groups by Channel
      const builtGroups: ChannelGroup[] = [];
      const autoExpanded: Record<string, boolean> = {};

      for (const ch of channels as any[]) {
        const classLabel = ch.channel_classes?.[0]?.class?.name || ch.classes?.name || 'Class';
        const chSubs = activeSubs.filter((s) => s.channel_id === ch.id);
        const chStudentsMap = new Map<string, DetailedStudentProfile>();

        // Content in this channel
        const chVideos = (videos || []).filter((v) => v.channel_id === ch.id);
        const chQuizzes = (quizzes || []).filter((q) => q.channel_id === ch.id);
        const chHw = (homework || []).filter((h) => h.channel_id === ch.id);
        const totalChannelContentCount = chVideos.length + chQuizzes.length + chHw.length;

        chSubs.forEach((sub) => {
          const sid = sub.student_id;
          const prof = profMap.get(sid);
          const extra = extraMap.get(sid);
          const acad = acadMap.get(sid);

          // Subscription info
          const linkedTx = (payments || []).find((p) => p.student_id === sid);
          const linkedEarn = (earnings || []).find((e) => e.transaction_id === linkedTx?.id || e.order_id === sub.order_id);
          const subExpiryMs = sub.expires_at
            ? new Date(sub.expires_at).getTime()
            : new Date(sub.starts_at || sub.created_at || now.toISOString()).getTime() + 28 * 24 * 60 * 60 * 1000;
          const exactSecondsRem = Math.max(0, Math.floor((subExpiryMs - now.getTime()) / 1000));
          const daysRem = Math.floor(exactSecondsRem / 86400);

          const subDetail = {
            id: sub.id,
            channelId: ch.id,
            channelName: ch.name,
            subjectName: sub.subject_name || 'All Subjects',
            packageType: sub.package_type || 'channel',
            status: sub.status || 'active',
            paymentDate: linkedTx?.created_at || sub.created_at,
            amountPaidPaise: linkedTx ? Number(linkedTx.amount_paise) : 0,
            teacherEarningsPaise: linkedEarn ? Number(linkedEarn.teacher_share_paise) : 0,
            startsAt: sub.starts_at || sub.created_at,
            expiresAt: sub.expires_at,
            daysRemaining: daysRem,
          };

          if (!chStudentsMap.has(sid)) {
            // Student Content Progress in this channel
            const stProg = (progressList || []).filter((p) => p.student_id === sid && p.channel_id === ch.id);
            const completedItems = stProg.filter((p) => p.status === 'completed');
            const completedVideos = completedItems.filter((p) => p.content_type === 'video').length;
            const completedQuizzes = completedItems.filter((p) => p.content_type === 'quiz').length;

            // Assessments scores (only real recorded scores)
            const scoredItems = completedItems.filter((p) => typeof p.score === 'number' && p.score !== null);
            const avgScore = scoredItems.length > 0
              ? Math.round(scoredItems.reduce((acc, curr) => acc + Number(curr.score), 0) / scoredItems.length)
              : null;

            // Subject-wise progress
            const subjMap: Record<string, { total: number; completed: number; percentage: number }> = {};
            chVideos.forEach((v) => {
              const sn = v.subject_name || 'General';
              if (!subjMap[sn]) subjMap[sn] = { total: 0, completed: 0, percentage: 0 };
              subjMap[sn].total++;
              if (completedItems.some((c) => c.content_id === v.id)) {
                subjMap[sn].completed++;
              }
            });
            Object.keys(subjMap).forEach((k) => {
              if (subjMap[k].total > 0) {
                subjMap[k].percentage = Math.round((subjMap[k].completed / subjMap[k].total) * 100);
              }
            });

            // Chapter-wise progress
            const chapMap: Record<string, { total: number; completed: number; percentage: number }> = {};
            chVideos.forEach((v) => {
              if (v.unit_id) {
                const uTitle = unitMap.get(v.unit_id) || 'Chapter';
                if (!chapMap[uTitle]) chapMap[uTitle] = { total: 0, completed: 0, percentage: 0 };
                chapMap[uTitle].total++;
                if (completedItems.some((c) => c.content_id === v.id)) {
                  chapMap[uTitle].completed++;
                }
              }
            });
            Object.keys(chapMap).forEach((k) => {
              if (chapMap[k].total > 0) {
                chapMap[k].percentage = Math.round((chapMap[k].completed / chapMap[k].total) * 100);
              }
            });

            const videosCompleted = completedItems.filter((c) => c.content_type === 'video').length;
            const quizzesCompleted = completedItems.filter((c) => c.content_type === 'quiz').length;

            const pctTotal = totalChannelContentCount > 0
              ? Math.round((completedItems.length / totalChannelContentCount) * 100)
              : 0;

            chStudentsMap.set(sid, {
              studentId: sid,
              name: prof?.name || 'Enrolled Student',
              email: prof?.email || '',
              phone: prof?.phone || extra?.phone || null,
              className: (acad as any)?.class?.name || classLabel,
              boardName: (acad as any)?.board?.name || 'State Board',
              channelId: ch.id,
              channelName: ch.name,
              subscriptions: [subDetail],
              academic: {
                totalContentItems: totalChannelContentCount,
                completedItems: completedItems.length,
                percentageCompleted: pctTotal,
                videosCompleted,
                totalVideos: chVideos.length,
                quizzesCompleted,
                totalQuizzes: chQuizzes.length,
                averageScore: avgScore,
                subjectWiseProgress: subjMap,
                chapterWiseProgress: chapMap,
                recentAssessments: scoredItems.slice(0, 5).map((p) => ({
                  contentId: p.content_id,
                  title: p.content_type === 'quiz' ? 'Quiz Assessment' : 'Content Item',
                  contentType: p.content_type,
                  score: p.score,
                  completedAt: p.updated_at,
                })),
              },
            });
          } else {
            // Already added student from another subscription in this channel
            const existingStudent = chStudentsMap.get(sid)!;
            existingStudent.subscriptions.push(subDetail);
          }
        });

        const activeStudentList = Array.from(chStudentsMap.values());
        builtGroups.push({
          channel: ch,
          classLabel,
          activeStudents: activeStudentList,
        });

        // Auto-expand groups that have students
        if (activeStudentList.length > 0) {
          autoExpanded[ch.id] = true;
        }
      }

      setGroups(builtGroups);
      setExpandedSections(autoExpanded);
    } catch (err) {
      console.error('[TeacherStudentsView] Error loading students:', err);
    } finally {
      setLoading(false);
    }
  }, [teacherId, supabase]);

  useEffect(() => {
    loadActiveStudents();
  }, [loadActiveStudents]);

  const toggleSection = (channelId: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [channelId]: !prev[channelId],
    }));
  };

  const formatRupees = (paise: number) => {
    return '₹' + (paise / 100).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--border-soft)] dark:border-white/10">
        <div>
          <h1 className="page-title-lilita text-3xl sm:text-4xl text-[var(--text-dark)] dark:text-white">
            Active Subscribed Students
          </h1>
          <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] dark:text-neutral-400 mt-1">
            Organized by class and channel. Displays only learners with active subscriptions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-body)]" />
            <Input
              placeholder="Search active students..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 h-9 text-xs"
            />
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={loadActiveStudents}
            disabled={loading}
            className="text-xs h-9 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-28 neo-container animate-pulse" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <Card className="neo-container p-12 text-center">
          <Users className="w-10 h-10 text-[var(--text-dark)] mx-auto mb-3" />
          <h3 className="card-title-fredoka text-xl text-[var(--text-dark)] dark:text-white">No Channels Found</h3>
          <p className="page-body text-xs mt-1">Create a channel in Overview to start enrolling students.</p>
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => {
            const isExpanded = Boolean(expandedSections[group.channel.id]);
            const filteredStudents = group.activeStudents.filter((st) => {
              if (!searchTerm) return true;
              const term = searchTerm.toLowerCase();
              return (
                st.name.toLowerCase().includes(term) ||
                st.studentId.toLowerCase().includes(term) ||
                st.email?.toLowerCase().includes(term)
              );
            });

            return (
              <div
                key={group.channel.id}
                className="neo-container overflow-hidden"
              >
                {/* Expandable Class/Channel Header */}
                <button
                  type="button"
                  onClick={() => toggleSection(group.channel.id)}
                  className={`w-full px-6 py-4.5 bg-white dark:bg-neutral-800/40 hover:bg-[var(--card-tint-1)]/60 dark:hover:bg-[#3B1590]/60 transition-colors flex items-center justify-between gap-3 cursor-pointer text-left ${
                    isExpanded
                      ? 'rounded-t-[14px] border-b border-[var(--border-soft)] dark:border-white/10'
                      : 'rounded-[14px]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-[var(--card-tint-1)] rounded-xl border border-[var(--border-soft)] dark:bg-[#3B1590] text-[var(--text-dark)] dark:text-[var(--primary-light)] font-bold flex items-center justify-center text-sm">
                      <GraduationCap className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="card-title-fredoka text-base sm:text-lg text-[var(--text-dark)] dark:text-white">
                        Class {group.classLabel} – {group.channel.name} ({group.activeStudents.length} active students)
                      </h3>
                      <p className="text-[11px] font-medium text-[var(--text-body)]">
                        {group.activeStudents.length} Active {group.activeStudents.length === 1 ? 'Student' : 'Students'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold px-3 py-1 bg-white dark:bg-[#2A1068] text-[var(--text-dark)] dark:text-[var(--primary-light)] rounded-xl border border-[var(--border-soft)]">
                      {group.activeStudents.length} Active
                    </span>
                    <div className="p-1.5 rounded-lg border border-[var(--border-soft)] bg-[var(--input-bg)] text-[var(--text-dark)]">
                      {isExpanded ? <ChevronDown className="w-5 h-5 stroke-[2.5]" /> : <ChevronRight className="w-5 h-5 stroke-[2.5]" />}
                    </div>
                  </div>
                </button>

                {/* Section Content: Table */}
                {isExpanded && (
                  <div className="rounded-b-[14px] overflow-hidden animate-in fade-in duration-150">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-white dark:bg-neutral-800/60 border-b border-[var(--border-soft)] dark:border-white/10 text-[var(--text-dark)] uppercase font-black tracking-wider text-[10px]">
                          <tr>
                            <th className="py-3 px-5 w-16 text-center">S.No</th>
                            <th className="py-3 px-5">Student Name</th>
                            <th className="py-3 px-5">Student ID</th>
                            <th className="py-3 px-5 text-center w-24">View</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-soft)] dark:divide-white/10">
                          {filteredStudents.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="py-10 text-center font-bold text-[var(--text-body)]">
                                {searchTerm ? 'No active students matching search.' : 'No active subscribed students in this channel.'}
                              </td>
                            </tr>
                          ) : (
                            filteredStudents.map((student, sIdx) => (
                              <tr
                                key={student.studentId}
                                className="hover:bg-[var(--card-tint-1)]/40 dark:hover:bg-[#3B1590]/40 transition-colors"
                              >
                                {/* S.No */}
                                <td className="py-3.5 px-5 text-center font-black text-[var(--text-body)]">
                                  {sIdx + 1}
                                </td>

                                {/* Student Name */}
                                <td className="py-3.5 px-5">
                                  <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 bg-[image:var(--grad-pill)] rounded-lg border border-white/20 text-white ui-eyebrow flex items-center justify-center text-xs shrink-0">
                                      {student.name.slice(0, 2).toUpperCase()}
                                    </div>
                                    <div>
                                      <span className="card-title-fredoka text-[var(--text-dark)] dark:text-white block text-sm">
                                        {student.name}
                                      </span>
                                      <span className="text-[10px] font-medium text-[var(--text-body)]">{student.email || 'No email provided'}</span>
                                    </div>
                                  </div>
                                </td>

                                {/* Student ID */}
                                <td className="py-3.5 px-5 font-mono text-[11px] font-bold text-[var(--text-dark)] dark:text-neutral-300">
                                  {student.studentId}
                                </td>

                                {/* View Arrow Button */}
                                <td className="py-3.5 px-5 text-center">
                                  <Button
                                    size="icon"
                                    variant="outline"
                                    onClick={() => setSelectedStudent(student)}
                                    className="w-9 h-9 inline-flex items-center justify-center cursor-pointer"
                                    title="View Student Profile & Academic Progress"
                                  >
                                    <ChevronRight className="w-5 h-5 stroke-[2.5]" />
                                  </Button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* STUDENT DETAILED PROFILE MODAL */}
      {/* ========================================================================= */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="neo-container overflow-hidden flex flex-col w-full max-w-2xl max-h-[90vh]">
            {/* Modal Header */}
            <div className="shrink-0 flex items-start justify-between gap-4 px-6 pt-6 pb-4 sm:px-7 sm:pt-7 border-b border-[var(--border-soft)] dark:border-white/10 bg-white rounded-t-[14px]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 bg-[image:var(--grad-pill)] rounded-xl border border-white/20 text-white ui-eyebrow flex items-center justify-center text-base shrink-0 shadow-xs">
                  {selectedStudent.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h3 className="card-title-fredoka text-2xl text-[var(--text-dark)] dark:text-white truncate">
                    {selectedStudent.name}
                  </h3>
                  <p className="font-subheading text-xs font-medium text-[var(--text-body)] capitalize">
                    Active Subscriber &bull; {selectedStudent.className} &bull; {selectedStudent.boardName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="shrink-0 p-1.5 rounded-xl border border-[var(--border-soft)] bg-white text-[var(--text-dark)] hover:bg-[var(--card-tint-1)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 sm:px-7 sm:py-6 space-y-6">

            {/* 1. STUDENT INFORMATION */}
            <div className="space-y-3">
              <span className="text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-dark)] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                Student Information
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-white dark:bg-neutral-800/60 rounded-xl border border-[var(--border-soft)] text-xs">
                <div>
                  <span className="text-[10px] text-[var(--text-body)] uppercase font-bold block">Student ID</span>
                  <span className="font-mono text-[var(--text-dark)] dark:text-white font-bold">{selectedStudent.studentId}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--text-body)] uppercase font-bold block">Email Address</span>
                  <span className="text-[var(--text-dark)] dark:text-white font-medium">{selectedStudent.email || 'Not Provided'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--text-body)] uppercase font-bold block">Phone Number</span>
                  <span className="text-[var(--text-dark)] dark:text-white font-medium">{selectedStudent.phone || 'Not Provided'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--text-body)] uppercase font-bold block">Enrolled Channel</span>
                  <span className="text-[var(--primary)] dark:text-[var(--primary-light)] font-black">{selectedStudent.channelName}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--text-body)] uppercase font-bold block">Grade / Class</span>
                  <span className="text-[var(--text-dark)] dark:text-white font-semibold">{selectedStudent.className || 'General'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--text-body)] uppercase font-bold block">Educational Board</span>
                  <span className="text-[var(--text-dark)] dark:text-white font-semibold">{selectedStudent.boardName || 'State Board'}</span>
                </div>
              </div>
            </div>

            {/* 2. ACADEMIC PERFORMANCE */}
            <div className="space-y-3">
              <span className="text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-dark)] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                Academic Performance &amp; Learning Progress
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 bg-white dark:bg-[#2A1068] rounded-xl border border-[var(--border-soft)] text-center">
                  <span className="text-[10px] font-black text-[var(--text-dark)] dark:text-[var(--primary-light)] uppercase block">Completed</span>
                  <span className="kpi-number text-2xl text-[var(--text-dark)] dark:text-white">
                    {selectedStudent.academic.percentageCompleted}%
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--text-body)] block mt-0.5">
                    {selectedStudent.academic.completedItems} / {selectedStudent.academic.totalContentItems} items
                  </span>
                </div>

                <div className="p-3.5 bg-white dark:bg-neutral-800/60 rounded-xl border border-[var(--border-soft)] text-center">
                  <span className="text-[10px] font-black text-[var(--text-body)] uppercase block">Videos Watched</span>
                  <span className="kpi-number text-2xl text-[var(--text-dark)] dark:text-white">
                    {selectedStudent.academic.videosCompleted}
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--text-body)] block mt-0.5">
                    out of {selectedStudent.academic.totalVideos} videos
                  </span>
                </div>

                <div className="p-3.5 bg-white dark:bg-neutral-800/60 rounded-xl border border-[var(--border-soft)] text-center">
                  <span className="text-[10px] font-black text-[var(--text-body)] uppercase block">Quizzes Done</span>
                  <span className="kpi-number text-2xl text-[var(--text-dark)] dark:text-white">
                    {selectedStudent.academic.quizzesCompleted}
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--text-body)] block mt-0.5">
                    out of {selectedStudent.academic.totalQuizzes} quizzes
                  </span>
                </div>

                <div className="p-3.5 bg-white dark:bg-neutral-800/60 rounded-xl border border-[var(--border-soft)] text-center">
                  <span className="text-[10px] font-black text-[var(--text-body)] uppercase block">Avg Score</span>
                  <span className="kpi-number text-2xl text-[var(--text-dark)] dark:text-white">
                    {selectedStudent.academic.averageScore !== null ? `${selectedStudent.academic.averageScore}%` : 'N/A'}
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--text-body)] block mt-0.5">
                    {selectedStudent.academic.averageScore !== null ? 'Graded assessments' : 'No tests taken'}
                  </span>
                </div>
              </div>

              {/* Subject-Wise & Chapter-Wise Breakdown */}
              {Object.keys(selectedStudent.academic.subjectWiseProgress).length > 0 && (
                <div className="p-4 bg-white dark:bg-neutral-800/60 rounded-xl border border-[var(--border-soft)] space-y-3">
                  <span className="text-[11px] ui-eyebrow text-[var(--text-dark)] uppercase tracking-wider block">
                    Subject-Wise Syllabus Progress
                  </span>
                  <div className="space-y-2">
                    {Object.entries(selectedStudent.academic.subjectWiseProgress).map(([subj, prog]) => (
                      <div key={subj} className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span>{subj}</span>
                          <span className="text-[var(--primary)] dark:text-[var(--primary-light)] font-black">
                            {prog.completed} / {prog.total} ({prog.percentage}%)
                          </span>
                        </div>
                        <div className="w-full h-2 border border-[var(--border-soft)] progress-track overflow-hidden">
                          <div
                            className="h-full progress-bar-a transition-all"
                            style={{ width: `${prog.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 3. SUBSCRIPTION INFORMATION */}
            <div className="space-y-3">
              <span className="text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-dark)] flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5" />
                Subscription &amp; Payment Information
              </span>
              <div className="space-y-3">
                {selectedStudent.subscriptions.map((sub, i) => (
                  <div
                    key={sub.id || i}
                    className="p-4 bg-white dark:bg-neutral-800/60 rounded-xl border border-[var(--border-soft)] space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white">
                        {sub.subjectName || 'Entire Channel'}
                      </span>
                      <LiveCountdownBadge expiresAt={sub.expiresAt} variant="full" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-soft)]">
                      <div>
                        <span className="text-[10px] text-[var(--text-body)] block font-bold uppercase">Payment Date</span>
                        <span className="font-mono font-bold text-[var(--text-dark)] dark:text-white">
                          {sub.paymentDate ? new Date(sub.paymentDate).toLocaleDateString() : 'Active'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-body)] block font-bold uppercase">Your Earning</span>
                        <span className="font-black text-[var(--primary)] dark:text-[var(--primary-light)]">
                          {sub.teacherEarningsPaise && sub.teacherEarningsPaise > 0
                            ? formatRupees(sub.teacherEarningsPaise)
                            : 'Active'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-body)] block font-bold uppercase">Expires On</span>
                        <span className="font-mono font-bold text-[var(--text-dark)] dark:text-white">
                          {sub.expiresAt ? new Date(sub.expiresAt).toLocaleDateString() : '28 days'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            </div>

            {/* Modal Footer */}
            <div className="shrink-0 flex justify-end px-6 py-4 sm:px-7 border-t border-[var(--border-soft)] dark:border-white/10 bg-white rounded-b-[14px]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedStudent(null)}
                className="text-xs cursor-pointer"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
