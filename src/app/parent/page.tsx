'use client';

import React, { useEffect, useState, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { performFullLogout } from '@/lib/auth-logout';
import { buildStudentWeeklyTrend } from '@/lib/learning-trends';
import { LearningAnalysisCharts } from '@/components/shared/LearningAnalysisCharts';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Users,
  UserCheck,
  BookOpen,
  Award,
  TrendingUp,
  Plus,
  ArrowRight,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  LogOut,
  Copy,
  Check,
  GraduationCap,
  User,
  RefreshCw,
  X,
  FileCheck,
  CheckCircle,
} from 'lucide-react';
import {
  Profile,
  ParentStudentRelation,
  ChildLearningAnalytics,
} from '@/types';

function ParentDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab') || 'overview';
  const childParam = searchParams.get('child') || '';

  const supabase = createClient();

  // Auth & Profile
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  // Parent Data
  const [activeTab, setActiveTab] = useState<'overview' | 'analysis'>(
    tabParam === 'analysis' ? 'analysis' : 'overview'
  );
  const [requests, setRequests] = useState<ParentStudentRelation[]>([]);
  const [children, setChildren] = useState<
    Array<{
      id: string;
      student_id: string;
      name: string;
      email: string;
      student_id_code: string;
      photo_url: string | null;
      relationship_type: string;
      class_name: string | null;
      board_name: string | null;
      enrolled_courses_count: number;
      overall_progress_percentage: number;
      connected_since: string;
    }>
  >([]);

  // Child Analytics
  const [selectedChildId, setSelectedChildId] = useState<string>(childParam);
  const [analytics, setAnalytics] = useState<ChildLearningAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  // Add Child Modal State
  const [isAddChildOpen, setIsAddChildOpen] = useState(false);
  const [addStudentIdInput, setAddStudentIdInput] = useState('');
  const [addRelationshipType, setAddRelationshipType] = useState('Guardian');
  const [submittingAdd, setSubmittingAdd] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addSuccess, setAddSuccess] = useState<string | null>(null);

  // General Notification Banner
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Copied student ID state
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Synchronize tab and child query parameters
  useEffect(() => {
    setActiveTab(tabParam === 'analysis' ? 'analysis' : 'overview');
    if (childParam) {
      setSelectedChildId(childParam);
    }
  }, [tabParam, childParam]);

  // Load Parent Profile
  useEffect(() => {
    async function loadProfile() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.push('/');
          return;
        }

        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        if (data) {
          if (data.role !== 'parent') {
            router.push(`/${data.role}`);
            return;
          }
          setProfile(data as Profile);
        }
      } catch (err) {
        console.error('Failed to load parent profile:', err);
      } finally {
        setLoading(false);
      }
    }

    loadProfile();

    const handleParentProfileUpdated = (event: Event) => {
      const updated = (event as CustomEvent<Profile>).detail;
      if (updated) {
        setProfile(updated);
      }
    };
    window.addEventListener('parent-profile-updated', handleParentProfileUpdated);
    return () => {
      window.removeEventListener('parent-profile-updated', handleParentProfileUpdated);
    };
  }, [supabase, router]);

  // Fetch Parent Requests & Linked Children
  const loadParentData = useCallback(async () => {
    try {
      const [reqRes, childRes] = await Promise.all([
        fetch('/api/parent/requests'),
        fetch('/api/parent/children'),
      ]);

      if (reqRes.ok) {
        const reqData = await reqRes.json();
        setRequests(reqData.requests || []);
      }

      if (childRes.ok) {
        const childData = await childRes.json();
        const loadedChildren = childData.children || [];
        setChildren(loadedChildren);

        // Auto-select child if not selected or current selection is invalid
        if (loadedChildren.length > 0) {
          setSelectedChildId((prev) => {
            if (prev && loadedChildren.some((c: any) => c.student_id === prev)) {
              return prev;
            }
            return loadedChildren[0].student_id;
          });
        }
      }
    } catch (err) {
      console.error('Failed to load parent data:', err);
    }
  }, []);

  useEffect(() => {
    if (!loading && profile) {
      loadParentData();
    }
  }, [loading, profile, loadParentData]);

  // Fetch Analytics for Selected Child
  const loadChildAnalytics = useCallback(async (studentId: string) => {
    if (!studentId) {
      setAnalytics(null);
      return;
    }
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    try {
      const res = await fetch(`/api/parent/children/${studentId}/analytics`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to retrieve child learning analytics.');
      }
      setAnalytics(data.analytics);
    } catch (err: any) {
      setAnalyticsError(err?.message || 'Error loading analytics.');
      setAnalytics(null);
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'analysis' && selectedChildId) {
      loadChildAnalytics(selectedChildId);
    }
  }, [activeTab, selectedChildId, loadChildAnalytics]);

  // Handle Switch to Analysis for a specific child
  const handleViewChildAnalysis = (studentId: string) => {
    setSelectedChildId(studentId);
    setActiveTab('analysis');
    router.push(`/parent?tab=analysis&child=${studentId}`);
  };

  // Submit Add Child
  const handleAddChildSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    setAddSuccess(null);

    const trimmedId = addStudentIdInput.trim().toUpperCase();
    if (!trimmedId) {
      setAddError('Please enter a Student ID (e.g. ED-2026-000001).');
      return;
    }

    setSubmittingAdd(true);
    try {
      const res = await fetch('/api/parent/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id_code: trimmedId,
          relationship_type: addRelationshipType,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send connection request.');
      }

      setAddSuccess(
        `Connection request sent to ${data.studentName || 'student'} (${data.studentIdCode})! Awaiting student approval.`
      );
      setAddStudentIdInput('');
      await loadParentData();

      setTimeout(() => {
        setIsAddChildOpen(false);
        setAddSuccess(null);
      }, 2000);
    } catch (err: any) {
      setAddError(err?.message || 'Failed to send request.');
    } finally {
      setSubmittingAdd(false);
    }
  };

  // Cancel Pending Request
  const handleCancelRequest = async (requestId: string) => {
    try {
      const res = await fetch(`/api/parent/requests/${requestId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to cancel request.');
      }
      setNotification({ type: 'success', text: 'Connection request cancelled.' });
      await loadParentData();
    } catch (err: any) {
      setNotification({ type: 'error', text: err?.message || 'Failed to cancel request.' });
    } finally {
      setTimeout(() => setNotification(null), 3000);
    }
  };

  // Copy ID helper
  const handleCopy = (idCode: string) => {
    navigator.clipboard.writeText(idCode);
    setCopiedId(idCode);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Logout
  const handleLogout = async () => {
    await performFullLogout('/?auth=login#hero-login');
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const totalEnrolled = children.reduce((sum, c) => sum + c.enrolled_courses_count, 0);
  const overallAvgProgress =
    children.length > 0
      ? Math.round(
          children.reduce((sum, c) => sum + c.overall_progress_percentage, 0) / children.length
        )
      : 0;

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-neutral-100">
        <Header />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="animate-pulse space-y-6">
            <div className="h-10 w-64 rounded-xl bg-white dark:bg-neutral-800 border border-[var(--border-soft)]" />
            <div className="h-28 w-full neo-container" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-32 neo-card-secondary" />
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-neutral-100 transition-colors">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* ======================================================================= */}
        {/* TOP GREETING & HEADER BAR */}
        {/* ======================================================================= */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[var(--border-soft)] dark:border-white/10">
          <div>
            <h1 className="page-title-lilita text-3xl sm:text-4xl text-[var(--text-dark)] dark:text-white">
              Welcome back{profile?.name ? `, ${profile.name}` : ''}!
            </h1>
            <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] dark:text-neutral-400 mt-0.5">
              Monitor your children&apos;s learning progress, enrolled courses, and academic achievements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
            <Button
              variant="primary"
              size="md"
              onClick={() => setIsAddChildOpen(true)}
              className="flex items-center gap-2 cursor-pointer"
              id="add-child-button"
            >
              <Plus className="w-4 h-4" />
              <span>Add Child</span>
            </Button>

            <Button
              variant="outline"
              size="md"
              onClick={handleLogout}
              className="flex items-center gap-2 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50/50 dark:hover:bg-red-950/30 px-4 py-2 text-sm cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-[var(--text-dark)] hover:text-red-600 dark:hover:text-red-400" />
              <span>Sign Out</span>
            </Button>
          </div>
        </div>

        {/* NOTIFICATION MESSAGE */}
        {notification && (
          <div
            className={`p-4 rounded-xl border border-[var(--border-soft)] shadow-sm text-sm font-bold flex items-center gap-3 animate-in fade-in duration-150 ${
              notification.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/40 text-red-950 dark:text-red-200'
            }`}
          >
            {notification.type === 'success' ? (
              <CheckCircle className="w-5 h-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 text-red-700 dark:text-red-400" />
            )}
            <span>{notification.text}</span>
          </div>
        )}

        {/* ======================================================================= */}
        {/* VIEW 1: OVERVIEW TAB */}
        {/* ======================================================================= */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* STATS OVERVIEW CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card variant="secondary" className="p-5">
                <div className="flex items-center justify-between">
                  <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)] dark:text-neutral-400">
                    Linked Children
                  </span>
                  <Users className="w-4 h-4 text-[var(--primary)]" />
                </div>
                <div className="mt-3">
                  <span className="kpi-number text-3xl text-[var(--text-dark)] dark:text-white">
                    {children.length}
                  </span>
                  <p className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400 mt-0.5">
                    {children.length === 1 ? '1 active connection' : `${children.length} active connections`}
                  </p>
                </div>
              </Card>

              <Card variant="secondary" className="p-5">
                <div className="flex items-center justify-between">
                  <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)] dark:text-neutral-400">
                    Enrolled Courses
                  </span>
                  <BookOpen className="w-4 h-4 text-[var(--primary)]" />
                </div>
                <div className="mt-3">
                  <span className="kpi-number text-3xl text-[var(--text-dark)] dark:text-white">
                    {totalEnrolled}
                  </span>
                  <p className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400 mt-0.5">
                    Across all linked children
                  </p>
                </div>
              </Card>

              <Card variant="secondary" className="p-5">
                <div className="flex items-center justify-between">
                  <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)] dark:text-neutral-400">
                    Average Progress
                  </span>
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="mt-3">
                  <span className="kpi-number text-3xl text-[var(--text-dark)] dark:text-white">
                    {overallAvgProgress}%
                  </span>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-bold mt-0.5">
                    Curriculum completion
                  </p>
                </div>
              </Card>
            </div>

            {/* PENDING REQUESTS BANNER (IF ANY) */}
            {pendingRequests.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>Connection Requests Awaiting Student Approval</span>
                  </h3>
                </div>

                <div className="space-y-3">
                  {pendingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-4 neo-card-secondary bg-white dark:bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-amber-200 dark:bg-amber-900/50 border border-[var(--border-soft)] text-[var(--text-dark)] dark:text-amber-200 flex items-center justify-center ui-eyebrow text-xs">
                          {req.student?.name?.charAt(0).toUpperCase() || 'S'}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white">
                              {req.student?.name || 'Student'}
                            </span>
                            <span className="font-mono text-xs font-bold text-[var(--text-dark)] dark:text-neutral-400 bg-white dark:bg-neutral-800 px-2 py-0.5 rounded-md border border-[var(--border-soft)]">
                              {req.student?.student_id_code}
                            </span>
                            <Badge variant="outline" className="text-[10px] text-amber-800 dark:text-amber-300">
                              Awaiting Approval
                            </Badge>
                          </div>
                          <span className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400">
                            Sent on {new Date(req.created_at).toLocaleDateString()} • Student must accept from their Student Dashboard
                          </span>
                        </div>
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCancelRequest(req.id)}
                        className="text-xs text-[var(--text-dark)] dark:text-neutral-400 hover:text-red-600 self-end sm:self-center cursor-pointer"
                      >
                        Cancel Request
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* MY CHILDREN QUICK LIST */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="section-heading-fredoka text-xl text-[var(--text-dark)] dark:text-white">
                    Connected <span className="funky">Children</span>
                  </h3>
                  <p className="font-subheading text-xs font-medium text-[var(--text-body)] dark:text-neutral-400">
                    Select a child to inspect curriculum progress and test scores.
                  </p>
                </div>
              </div>

              {children.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {children.map((child) => (
                    <Card
                      key={child.id}
                      variant="secondary"
                      className="p-6 transition-all flex flex-col justify-between space-y-4 group"
                    >
                      <div className="space-y-4">
                        <div className="flex items-start gap-4">
                          <div className="w-14 h-14 rounded-xl overflow-hidden bg-[var(--card-tint-1)] dark:bg-[#2A1068] border border-[var(--border-soft)] shrink-0 flex items-center justify-center ui-eyebrow text-lg text-[var(--text-dark)] dark:text-[var(--primary-light)]">
                            {child.photo_url ? (
                              <Image
                                src={child.photo_url}
                                alt={child.name}
                                width={56}
                                height={56}
                                className="w-full h-full object-cover"
                                unoptimized
                              />
                            ) : (
                              child.name.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="card-title-fredoka text-base text-[var(--text-dark)] dark:text-white truncate">
                              {child.name}
                            </h4>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="font-mono text-xs font-bold text-[var(--text-dark)] dark:text-[var(--primary-light)] bg-[var(--input-bg)] dark:bg-[#2A1068] px-2 py-0.5 rounded-md border border-[var(--border-soft)]">
                                {child.student_id_code}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(child.student_id_code)}
                                className="p-1 text-[var(--text-body)] hover:text-[var(--text-dark)] dark:hover:text-neutral-200 cursor-pointer"
                                title="Copy Student ID"
                              >
                                {copiedId === child.student_id_code ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                            <span className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400 block mt-1">
                              {child.class_name || 'Student'} • {child.relationship_type}
                            </span>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="p-3.5 rounded-xl bg-white dark:bg-neutral-950 border border-[var(--border-soft)] space-y-2">
                          <div className="flex justify-between text-xs font-bold">
                            <span className="text-[var(--text-body)] dark:text-neutral-400">
                              Learning Progress
                            </span>
                            <span className="text-[var(--primary)] dark:text-[var(--primary-light)] font-black">
                              {child.overall_progress_percentage}%
                            </span>
                          </div>
                          <div className="w-full h-2.5 rounded-full progress-track border border-[var(--border-soft)] overflow-hidden">
                            <div
                              className="h-full rounded-full progress-bar-a transition-all duration-300"
                              style={{ width: `${Math.max(child.overall_progress_percentage, 3)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] font-semibold text-[var(--text-body)] pt-0.5">
                            <span>{child.enrolled_courses_count} Enrolled Courses</span>
                            <span>Active Syllabus</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[var(--border-soft)] dark:border-white/10">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleViewChildAnalysis(child.student_id)}
                          className="w-full flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>View Analysis</span>
                          <ArrowRight className="w-4 h-4 ml-1" />
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card className="neo-container p-10 text-center space-y-4 max-w-xl mx-auto">
                  <div className="w-16 h-16 rounded-2xl bg-[var(--card-tint-1)] border border-[var(--border-soft)] dark:bg-[#3B1590] text-[var(--text-dark)] dark:text-[var(--primary-light)] flex items-center justify-center mx-auto">
                    <Users className="w-8 h-8" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="card-title-fredoka text-xl text-[var(--text-dark)] dark:text-white">
                      No Children Linked Yet
                    </h4>
                    <p className="page-body text-xs sm:text-sm dark:text-neutral-400 max-w-md mx-auto">
                      Connect your child using their unique Student ID (ED-YYYY-NNNNNN). Once the student approves the request, their course progress and analytics will appear here.
                    </p>
                  </div>
                  <div className="pt-2">
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() => setIsAddChildOpen(true)}
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Child Now
                    </Button>
                  </div>
                </Card>
              )}
            </div>
          </div>
        )}

        {/* ======================================================================= */}
        {/* VIEW 2: CHILD ANALYSIS TAB */}
        {/* ======================================================================= */}
        {activeTab === 'analysis' && (
          <div className="space-y-8">
            {/* CHILD SELECTOR BAR */}
            {children.length > 0 ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 neo-container">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--card-tint-1)] dark:bg-[#2A1068] border border-[var(--border-soft)] text-[var(--text-dark)] dark:text-[var(--primary-light)] flex items-center justify-center font-bold">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="ui-eyebrow text-xs text-[var(--text-body)] uppercase tracking-wider block">
                      Currently Viewing Child
                    </span>
                    <span className="card-title-fredoka text-base text-[var(--text-dark)] dark:text-white">
                      {children.find((c) => c.student_id === selectedChildId)?.name || 'Select Child'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {children.map((child) => (
                    <button
                      key={child.student_id}
                      onClick={() => handleViewChildAnalysis(child.student_id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer border border-[var(--border-soft)] ${
                        selectedChildId === child.student_id
                          ? 'bg-[image:var(--grad-button)] text-white shadow-[0_6px_16px_-4px_var(--glow)]'
                          : 'bg-[var(--card-bg)] dark:bg-[#2A1068] text-[var(--text-dark)] dark:text-white hover:bg-[var(--card-tint-1)]/50'
                      }`}
                    >
                      {child.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <Card variant="secondary" className="p-8 text-center space-y-3">
                <Users className="w-10 h-10 text-[var(--text-dark)] mx-auto" />
                <h4 className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white">
                  No accepted children to analyze.
                </h4>
                <p className="page-body text-xs max-w-sm mx-auto">
                  Once your child accepts your connection request, their learning metrics will appear here.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsAddChildOpen(true)}
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  Add Child
                </Button>
              </Card>
            )}

            {/* ANALYTICS CONTENT */}
            {analyticsLoading ? (
              <div className="space-y-6">
                <div className="h-28 neo-container animate-pulse" />
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-24 neo-card-secondary animate-pulse" />
                  ))}
                </div>
                <div className="h-64 neo-container animate-pulse" />
              </div>
            ) : analyticsError ? (
              <Card className="neo-container bg-white dark:bg-red-950/20 p-8 text-center space-y-3">
                <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
                <h4 className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white">
                  Unable to load child analytics
                </h4>
                <p className="text-xs font-bold text-red-700 dark:text-red-400 max-w-md mx-auto">
                  {analyticsError}
                </p>
                <div className="pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => loadChildAnalytics(selectedChildId)}
                    className="text-xs flex items-center gap-1.5 mx-auto"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry
                  </Button>
                </div>
              </Card>
            ) : analytics ? (
              <div className="space-y-8">
                {/* 1. CHILD PROFILE HEADER */}
                <Card className="neo-container p-6 sm:p-7">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    <div className="flex items-start gap-5">
                      <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[var(--card-tint-1)] dark:bg-[#2A1068] border border-[var(--border-soft)] flex items-center justify-center ui-eyebrow text-2xl text-[var(--text-dark)] dark:text-[var(--primary-light)] shrink-0">
                        {analytics.student.photo_url ? (
                          <Image
                            src={analytics.student.photo_url}
                            alt={analytics.student.name}
                            width={64}
                            height={64}
                            className="w-full h-full object-cover"
                            unoptimized
                          />
                        ) : (
                          analytics.student.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="card-title-fredoka text-2xl sm:text-3xl text-[var(--text-dark)] dark:text-white">
                            {analytics.student.name}
                          </h3>
                          <Badge variant="success" className="text-[10px]">
                            {analytics.relationship.relationship_type || 'Active Connection'}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-[var(--text-dark)] dark:text-[var(--primary-light)] bg-[var(--input-bg)] dark:bg-[#2A1068] px-2 py-0.5 border border-[var(--border-soft)]">
                            {analytics.student.student_id_code}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(analytics.student.student_id_code)}
                            className="p-1 text-[var(--text-body)] hover:text-[var(--text-dark)] dark:hover:text-neutral-200 cursor-pointer"
                            title="Copy Student ID"
                          >
                            {copiedId === analytics.student.student_id_code ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <span className="text-xs font-semibold text-[var(--text-body)] dark:text-neutral-400">
                            {analytics.student.class_name || 'Enrolled Student'} • {analytics.student.board_name || 'Curriculum'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => loadChildAnalytics(selectedChildId)}
                        className="text-xs flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Refresh Data
                      </Button>
                    </div>
                  </div>
                </Card>

                {/* 2. LEARNING OVERVIEW METRICS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card variant="secondary" className="p-5">
                    <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)] dark:text-neutral-400">
                      Enrolled Courses
                    </span>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="kpi-number text-2xl text-[var(--text-dark)] dark:text-white">
                        {analytics.overview.total_courses}
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-body)]">
                        {analytics.overview.completed_courses} Completed
                      </span>
                    </div>
                  </Card>

                  <Card variant="secondary" className="p-5">
                    <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)] dark:text-neutral-400">
                      Overall Progress
                    </span>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="kpi-number text-2xl text-emerald-700 dark:text-emerald-400">
                        {analytics.overview.overall_completion_percentage}%
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-body)]">
                        {analytics.overview.in_progress_courses} In Progress
                      </span>
                    </div>
                  </Card>

                  <Card variant="secondary" className="p-5">
                    <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)] dark:text-neutral-400">
                      Lessons Completed
                    </span>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="kpi-number text-2xl text-[var(--text-dark)] dark:text-white">
                        {analytics.overview.total_lessons_completed} / {analytics.overview.total_published_lessons}
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-body)]">
                        Published Lessons
                      </span>
                    </div>
                  </Card>

                  <Card variant="secondary" className="p-5">
                    <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)] dark:text-neutral-400">
                      Assessment Average
                    </span>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="kpi-number text-2xl text-[var(--primary)] dark:text-[var(--primary-light)]">
                        {analytics.overview.average_assessment_score}%
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-body)]">
                        {analytics.overview.total_assessments_taken} Tests Taken
                      </span>
                    </div>
                  </Card>
                </div>

                {/* 2b. VISUAL PERFORMANCE CHARTS (MATCHING STUDENT DASHBOARD) */}
                {(() => {
                  const totalUnits = analytics.overview.total_published_lessons;
                  const completedUnits = analytics.overview.total_lessons_completed;
                  const pendingUnits = Math.max(0, totalUnits - completedUnits);

                  const childBarItems =
                    analytics.subjects && analytics.subjects.length > 0
                      ? analytics.subjects.slice(0, 4).map((subj, idx) => ({
                          key: `${subj.channelId}-${subj.subjectName}-${idx}`,
                          label: subj.subjectName,
                          percentage: subj.percentage,
                          hasItems: subj.totalItems > 0,
                        }))
                      : analytics.courses.slice(0, 4).map((course) => ({
                          key: course.channel_id,
                          label:
                            course.subject_name && course.subject_name !== 'General'
                              ? course.subject_name
                              : course.channel_name,
                          percentage: course.progress_percent,
                          hasItems: course.total_lessons > 0,
                        }));

                  const childTrendPoints =
                    analytics.weeklyTrend && analytics.weeklyTrend.length > 0
                      ? analytics.weeklyTrend
                      : buildStudentWeeklyTrend(
                          analytics.assessments.map((a) => a.submitted_at),
                          totalUnits
                        );

                  return (
                    <LearningAnalysisCharts
                      completedUnits={completedUnits}
                      pendingUnits={pendingUnits}
                      overallPercentage={analytics.overview.overall_completion_percentage}
                      barTitle="Subject Mastery"
                      barItems={childBarItems}
                      barEmptyText="No subject mastery records yet for this child."
                      barFooterText="Calculated across enrolled lessons and quizzes"
                      trendPoints={childTrendPoints}
                      trendFooterText={`${completedUnits} lessons completed${
                        analytics.overview.total_assessments_taken > 0
                          ? ` · ${analytics.overview.total_assessments_taken} test attempts`
                          : ''
                      }`}
                      trendEmptyFooterText="Progress trend plots automatically as your child completes lessons or tests"
                    />
                  );
                })()}

                {/* 3. ENROLLED COURSES PROGRESS SECTION */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="section-heading-fredoka text-xl text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-[var(--primary)]" />
                      <span>Enrolled Courses &amp; <span className="funky">Progress</span></span>
                    </h4>
                    <span className="text-xs font-bold text-[var(--text-body)]">
                      {analytics.courses.length} {analytics.courses.length === 1 ? 'course' : 'courses'}
                    </span>
                  </div>

                  {analytics.courses.length > 0 ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {analytics.courses.map((course) => (
                        <Card
                          key={course.channel_id}
                          variant="secondary"
                          className="p-6 flex flex-col justify-between space-y-4"
                        >
                          <div className="space-y-4">
                            <div className="flex items-start gap-4">
                              <div className="w-16 h-16 rounded-xl overflow-hidden bg-[var(--card-tint-1)] dark:bg-[#2A1068] border border-[var(--border-soft)] shrink-0 flex items-center justify-center font-black text-[var(--text-dark)] dark:text-[var(--primary-light)]">
                                {course.channel_photo_url ? (
                                  <Image
                                    src={course.channel_photo_url}
                                    alt={course.channel_name}
                                    width={64}
                                    height={64}
                                    className="w-full h-full object-cover"
                                    unoptimized
                                  />
                                ) : (
                                  <GraduationCap className="w-8 h-8" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <Badge
                                    variant={
                                      course.status === 'completed'
                                        ? 'success'
                                        : course.status === 'in_progress'
                                        ? 'primary'
                                        : 'secondary'
                                    }
                                    className="text-[10px]"
                                  >
                                    {course.status === 'completed'
                                      ? 'Completed'
                                      : course.status === 'in_progress'
                                      ? 'In Progress'
                                      : 'Not Started'}
                                  </Badge>
                                  {course.class_name && (
                                    <span className="text-[11px] font-bold text-[var(--text-body)] dark:text-neutral-400">
                                      {course.class_name}
                                    </span>
                                  )}
                                </div>
                                <h5 className="card-title-fredoka text-base text-[var(--text-dark)] dark:text-white truncate mt-1">
                                  {course.channel_name}
                                </h5>
                                <div className="flex items-center gap-2 mt-1">
                                  {course.teacher_photo_url ? (
                                    <Image
                                      src={course.teacher_photo_url}
                                      alt={course.teacher_name}
                                      width={20}
                                      height={20}
                                      className="w-5 h-5 rounded-md border border-[var(--border-soft)] object-cover"
                                      unoptimized
                                    />
                                  ) : (
                                    <User className="w-4 h-4 text-[var(--text-body)]" />
                                  )}
                                  <span className="text-xs font-bold text-[var(--text-body)] dark:text-neutral-300">
                                    Teacher: {course.teacher_name}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Progress details */}
                            <div className="p-4 rounded-xl bg-white dark:bg-neutral-950 border border-[var(--border-soft)] space-y-2">
                              <div className="flex justify-between text-xs font-bold">
                                <span className="text-[var(--text-body)] dark:text-neutral-400">
                                  Course Progress
                                </span>
                                <span className="text-[var(--primary)] dark:text-[var(--primary-light)] font-black">
                                  {course.progress_percent}%
                                </span>
                              </div>
                              <div className="w-full h-2.5 rounded-full progress-track border border-[var(--border-soft)] overflow-hidden">
                                <div
                                  className="h-full rounded-full progress-bar-a transition-all duration-300"
                                  style={{ width: `${Math.max(course.progress_percent, 2)}%` }}
                                />
                              </div>
                              <div className="flex justify-between items-center text-[11px] font-semibold text-[var(--text-body)] pt-1">
                                <span>
                                  Lessons completed: <strong className="text-[var(--text-dark)]">{course.completed_lessons} / {course.total_lessons}</strong>
                                </span>
                                <span>
                                  {course.last_activity_at
                                    ? `Last active: ${new Date(course.last_activity_at).toLocaleDateString()}`
                                    : 'Enrolled'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <Card variant="secondary" className="p-8 text-center space-y-2">
                      <BookOpen className="w-10 h-10 text-[var(--text-dark)] mx-auto" />
                      <h5 className="card-title-fredoka text-base text-[var(--text-dark)] dark:text-white">
                        No enrolled courses yet.
                      </h5>
                      <p className="page-body text-xs max-w-sm mx-auto">
                        Course progress and lesson breakdown will appear here once your child enrolls in classroom channels.
                      </p>
                    </Card>
                  )}
                </div>

                {/* 4. ASSESSMENTS & EXAMS SECTION */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="section-heading-fredoka text-xl text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                      <Award className="w-5 h-5 text-amber-600" />
                      <span>Assessments &amp; Test <span className="funky">Records</span></span>
                    </h4>
                    <span className="text-xs font-bold text-[var(--text-body)]">
                      {analytics.assessments.length} {analytics.assessments.length === 1 ? 'record' : 'records'}
                    </span>
                  </div>

                  {analytics.assessments.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {analytics.assessments.map((test, idx) => (
                        <Card
                          key={`${test.quiz_id}-${idx}`}
                          variant="secondary"
                          className="p-5 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h5 className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white">
                                {test.quiz_title}
                              </h5>
                              <span className="text-[11px] font-medium text-[var(--text-body)] block mt-0.5">
                                Submitted {new Date(test.submitted_at).toLocaleDateString()}
                              </span>
                            </div>
                            <Badge
                              variant={test.percentage >= 70 ? 'success' : test.percentage >= 40 ? 'primary' : 'secondary'}
                              className="text-xs font-bold"
                            >
                              {test.percentage}%
                            </Badge>
                          </div>

                          <div className="p-3 rounded-xl bg-white border border-[var(--border-soft)] dark:bg-neutral-950 text-xs flex justify-between items-center text-[var(--text-body)] dark:text-neutral-400">
                            <span>
                              Score: <strong className="text-[var(--text-dark)] dark:text-white">{test.score} / {test.total_marks}</strong>
                            </span>
                            <span>
                              Correct: <strong className="text-emerald-700 dark:text-emerald-400">{test.correct_count}</strong>
                              {test.wrong_count > 0 && ` • Wrong: ${test.wrong_count}`}
                            </span>
                          </div>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <Card variant="secondary" className="p-8 text-center space-y-2">
                      <FileCheck className="w-10 h-10 text-[var(--text-dark)] mx-auto" />
                      <h5 className="card-title-fredoka text-base text-[var(--text-dark)] dark:text-white">
                        No assessment attempts recorded.
                      </h5>
                      <p className="page-body text-xs max-w-sm mx-auto">
                        Quiz attempts, scores, and accuracy percentages will be tracked here when your child completes assessments.
                      </p>
                    </Card>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </main>

      {/* ======================================================================= */}
      {/* MODAL: ADD CHILD WITH STUDENT ID (ED-YYYY-NNNNNN) */}
      {/* ======================================================================= */}
      {isAddChildOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="neo-container w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="px-6 py-4 rounded-t-[14px] border-b border-[var(--border-soft)] dark:border-white/10 bg-white dark:bg-neutral-900 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[var(--card-tint-1)] dark:bg-[#2A1068] border border-[var(--border-soft)] text-[var(--text-dark)] dark:text-[var(--primary-light)] flex items-center justify-center font-bold">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white">
                    Add Your Child
                  </h3>
                  <p className="font-subheading text-xs font-medium text-[var(--text-body)]">
                    Enter child&apos;s unique Student ID
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddChildOpen(false);
                  setAddError(null);
                  setAddSuccess(null);
                }}
                className="p-1.5 rounded-xl border border-[var(--border-soft)] bg-white text-[var(--text-dark)] hover:bg-[var(--card-tint-1)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddChildSubmit} className="p-6 space-y-4">
              {addError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-950 dark:text-red-200 text-xs font-bold flex items-center gap-2 border border-[var(--border-soft)] dark:border-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{addError}</span>
                </div>
              )}

              {addSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 text-xs font-bold flex items-center gap-2 border border-[var(--border-soft)] dark:border-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{addSuccess}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="add-student-id-input"
                  className="text-xs font-ui font-semibold uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300"
                >
                  Child&apos;s Student ID <span className="text-red-600">*</span>
                </label>
                <Input
                  id="add-student-id-input"
                  name="student_id"
                  type="text"
                  required
                  placeholder="e.g. ED-2026-000001"
                  value={addStudentIdInput}
                  onChange={(e) => setAddStudentIdInput(e.target.value.toUpperCase())}
                  className="font-mono text-sm tracking-wide uppercase"
                  autoFocus
                />
                <p className="text-[11px] font-medium text-[var(--text-body)]">
                  Format: ED-YYYY-NNNNNN. Your child can find their Student ID on their Student Dashboard.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="add-relationship-type"
                  className="text-xs font-ui font-semibold uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300"
                >
                  Relationship Label
                </label>
                <select
                  id="add-relationship-type"
                  name="relationship_type"
                  value={addRelationshipType}
                  onChange={(e) => setAddRelationshipType(e.target.value)}
                  className="neo-input w-full px-3 py-2 text-sm"
                >
                  <option value="Father">Father</option>
                  <option value="Mother">Mother</option>
                  <option value="Guardian">Guardian</option>
                </select>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsAddChildOpen(false)}
                  disabled={submittingAdd}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={submittingAdd}
                  id="send-connection-request-button"
                >
                  {submittingAdd ? 'Sending...' : 'Send Connection Request'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <Footer />
    </div>
  );
}

export default function ParentDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center dashboard-background">
          <div className="animate-spin h-8 w-8 rounded-full border-2 border-[var(--border-soft)] border-t-[var(--primary)]" />
        </div>
      }
    >
      <ParentDashboardContent />
    </Suspense>
  );
}
