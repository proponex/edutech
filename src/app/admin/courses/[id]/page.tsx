'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import {
  BookOpen,
  ChevronLeft,
  GraduationCap,
  Users,
  Video,
  FileQuestion,
  Calendar,
  Layers,
  Globe,
  Lock,
  PlayCircle,
  Clock,
  IndianRupee,
} from 'lucide-react';
import { AdminCourseDetail } from '@/types';

export default function CourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const { id } = use(params);

  const [course, setCourse] = useState<AdminCourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const loadCourse = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/courses/${id}`);
      if (res.ok) {
        const data = await res.json();
        setCourse(data);
      } else {
        router.push('/admin/courses');
      }
    } catch (err) {
      console.error('Failed to load course details:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourse();
  }, [id]);

  const handleTogglePublication = async () => {
    if (!course) return;
    const targetStatus = !course.is_active;

    try {
      setActionLoading(true);
      const res = await fetch('/api/admin/courses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: course.id,
          is_active: targetStatus,
        }),
      });

      if (res.ok) {
        setDialogOpen(false);
        loadCourse();
      }
    } catch (err) {
      console.error('Status change error:', err);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 w-56 bg-neutral-200 dark:bg-neutral-800 rounded-xl border-2 border-[#111111]/20" />
        <div className="h-64 bg-neutral-200 dark:bg-neutral-800 rounded-2xl border-2 border-[#111111]/20" />
      </div>
    );
  }

  if (!course) {
    return (
      <Card variant="secondary" className="p-12 text-center">
        <p className="font-bold text-neutral-700 dark:text-neutral-300">Course not found.</p>
        <Link href="/admin/courses" className="mt-4 inline-block">
          <Button size="sm" variant="outline">
            Return to Course Catalog
          </Button>
        </Link>
      </Card>
    );
  }

  const isPublished = Boolean(course.is_active);

  return (
    <div className="space-y-6">
      {/* Back button & Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b-4 border-[#111111] dark:border-neutral-700">
        <div className="flex items-center gap-3">
          <Link href="/admin/courses">
            <Button size="sm" variant="outline" className="h-9 px-2.5">
              <ChevronLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-lg border border-[#111111] bg-emerald-100 text-emerald-950 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-700">
                Course Catalog Item
              </span>
              <StatusBadge status={isPublished ? 'published' : 'draft'} type="publication" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black font-display tracking-tight text-[#111111] dark:text-white">
              {course.name}
            </h1>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 font-mono mt-0.5">ID: {course.id}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setDialogOpen(true)}
            className={`flex items-center gap-1.5 ${
              isPublished
                ? 'text-[#111111] dark:text-neutral-200'
                : 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/30'
            }`}
          >
            {isPublished ? (
              <>
                <Lock className="w-4 h-4" />
                <span>Unpublish Course</span>
              </>
            ) : (
              <>
                <Globe className="w-4 h-4" />
                <span>Publish to Public</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Top Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card variant="secondary">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 dark:bg-blue-950/80 rounded-xl border-2 border-[#111111] dark:border-blue-700 flex items-center justify-center text-blue-700 dark:text-blue-300">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">Enrolled Learners</p>
              <p className="text-2xl font-black font-display text-[#111111] dark:text-white">
                {course.subscribers_count}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card variant="secondary">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-[#EEE8FF] dark:bg-primary-950/80 rounded-xl border-2 border-[#111111] dark:border-primary-700 flex items-center justify-center text-[#111111] dark:text-primary-300">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">Curriculum Units</p>
              <p className="text-2xl font-black font-display text-[#111111] dark:text-white">
                {course.units.length}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card variant="secondary">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-950/80 rounded-xl border-2 border-[#111111] dark:border-emerald-700 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">Lessons / Videos</p>
              <p className="text-2xl font-black font-display text-[#111111] dark:text-white">
                {course.videos.length}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card variant="secondary">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-950/80 rounded-xl border-2 border-[#111111] dark:border-purple-700 flex items-center justify-center text-purple-700 dark:text-purple-300">
              <FileQuestion className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">Exams Attached</p>
              <p className="text-2xl font-black font-display text-[#111111] dark:text-white">
                {course.quizzes.length}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Metadata & Teacher Info */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3 border-b-2 border-[#111111] dark:border-neutral-700">
              <CardTitle className="text-sm font-black font-display uppercase tracking-wide flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                Course Metadata
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3 text-xs">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 block mb-0.5">Description</span>
                <p className="text-neutral-800 dark:text-neutral-300 leading-relaxed">
                  {course.description || 'No description provided for this course channel.'}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 block mb-0.5">Assigned Instructor</span>
                <div className="flex items-center justify-between pt-1">
                  <div>
                    <p className="font-bold text-[#111111] dark:text-white">
                      {course.teacher?.name || 'Educator'}
                    </p>
                    <p className="text-neutral-600 dark:text-neutral-400">{course.teacher?.email || 'N/A'}</p>
                  </div>
                  {course.teacher?.id && (
                    <Link href={`/admin/teachers/${course.teacher.id}`}>
                      <Button size="sm" variant="outline" className="h-7 text-[11px]">
                        Teacher Profile
                      </Button>
                    </Link>
                  )}
                </div>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 block mb-0.5">Creation Timestamp</span>
                <div className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-400 font-medium">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>
                    {course.created_at
                      ? new Date(course.created_at).toLocaleString()
                      : 'Unknown'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Configured Pricing (Review before approval) */}
          <Card>
            <CardHeader className="pb-3 border-b-2 border-[#111111] dark:border-neutral-700">
              <CardTitle className="text-sm font-black font-display uppercase tracking-wide flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-[#6244A6]" />
                Configured Pricing
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 text-xs">
              {(() => {
                const rows = (course.contentPricing || []).filter(
                  (r) => r.scope === 'channel' || r.scope === 'subject'
                );
                if (rows.length === 0) {
                  return (
                    <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      No pricing configured for this channel yet.
                    </p>
                  );
                }

                const grouped = new Map<
                  string,
                  {
                    label: string;
                    scope: string;
                    isActive: boolean;
                    monthly?: number;
                    sixMonth?: number;
                    yearly?: number;
                  }
                >();

                for (const r of rows) {
                  const key =
                    r.scope === 'channel' ? '__channel__' : `subject:${r.subject_name || 'General'}`;
                  const existing = grouped.get(key) || {
                    label: r.scope === 'channel' ? 'Entire channel' : r.subject_name || 'Subject',
                    scope: r.scope,
                    isActive: false,
                  };
                  if (r.is_active) existing.isActive = true;
                  if (r.duration === '1_month' || r.duration === '28_days') {
                    existing.monthly = Number(r.amount_paise);
                  } else if (r.duration === '6_months') {
                    existing.sixMonth = Number(r.amount_paise);
                  } else if (r.duration === '12_months' || r.duration === '1_year') {
                    existing.yearly = Number(r.amount_paise);
                  }
                  grouped.set(key, existing);
                }

                const formatTier = (paise?: number): string => {
                  if (paise === undefined) return '—';
                  if (paise === 0) return 'Free';
                  return `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
                };

                const entries = Array.from(grouped.values()).sort((a, b) => {
                  if (a.scope === 'channel' && b.scope !== 'channel') return -1;
                  if (b.scope === 'channel' && a.scope !== 'channel') return 1;
                  return a.label.localeCompare(b.label);
                });

                return (
                  <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {entries.map((item) => (
                      <div key={`${item.scope}-${item.label}`} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#111111] dark:text-white">
                            {item.label}
                          </span>
                          <span
                            className={`font-semibold ${
                              item.isActive
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-neutral-500'
                            }`}
                          >
                            {item.isActive ? 'Enabled' : 'Not offered'}
                          </span>
                        </div>
                        {item.isActive && (
                          <div className="grid grid-cols-3 gap-2 text-[11px] text-neutral-700 dark:text-neutral-300 tabular-nums">
                            <div>
                              <span className="text-neutral-500 block">1 mo</span>
                              <span className="font-semibold">{formatTier(item.monthly)}</span>
                            </div>
                            <div>
                              <span className="text-neutral-500 block">6 mo</span>
                              <span className="font-semibold">{formatTier(item.sixMonth)}</span>
                            </div>
                            <div>
                              <span className="text-neutral-500 block">1 yr</span>
                              <span className="font-semibold">{formatTier(item.yearly)}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                    <p className="pt-2.5 text-[11px] text-neutral-500">
                      Base teacher prices before platform fee.
                    </p>
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          {/* Units / Syllabus Preview */}
          <Card>
            <CardHeader className="pb-3 border-b-2 border-[#111111] dark:border-neutral-700">
              <CardTitle className="text-sm font-black font-display uppercase tracking-wide flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary-600" />
                Curriculum Structure ({course.units.length} Units)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {course.units.length === 0 ? (
                <p className="text-neutral-600 dark:text-neutral-400 text-xs font-medium">No syllabus units structured yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {course.units.map((unit) => (
                    <div
                      key={unit.id}
                      className="neo-card-secondary p-2.5 bg-white dark:bg-neutral-900/60 text-xs flex items-center justify-between"
                    >
                      <span className="font-bold text-[#111111] dark:text-white">
                        {unit.unit_number ? `Unit ${unit.unit_number}: ` : ''}
                        {unit.title}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Columns: Video Lessons & Mux Processing Status */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="pb-3 border-b-2 border-[#111111] dark:border-neutral-700 bg-white dark:bg-neutral-900">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-black font-display uppercase tracking-wide flex items-center gap-2">
                    <Video className="w-4 h-4 text-emerald-600" />
                    Video Lessons & Mux Asset Pipeline
                  </CardTitle>
                  <CardDescription className="text-xs font-medium text-neutral-700 dark:text-neutral-400">
                    Video streaming assets processed by Mux Node integration.
                  </CardDescription>
                </div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-lg border border-[#111111] bg-white dark:bg-neutral-800 text-[#111111] dark:text-neutral-200 dark:border-neutral-700 shrink-0">
                  {course.videos.length} Videos
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              {course.videos.length === 0 ? (
                <div className="text-center py-8 text-neutral-600 dark:text-neutral-400 text-xs font-medium">
                  <Video className="w-8 h-8 mx-auto mb-2 opacity-60" />
                  <p>No video lessons uploaded to this course yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {course.videos.map((vid) => {
                    const durationMins = vid.duration_seconds
                      ? Math.round(vid.duration_seconds / 60)
                      : vid.mux_duration
                      ? Math.round(vid.mux_duration / 60)
                      : null;

                    return (
                      <div
                        key={vid.id}
                        className="neo-card-secondary p-3.5 bg-white dark:bg-neutral-900/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-black font-display text-[#111111] dark:text-white text-sm truncate">
                              {vid.title}
                            </p>
                            <StatusBadge status={vid.mux_status || 'ready'} type="video" />
                            {vid.is_demo && (
                              <span className="text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-md border border-[#111111] bg-[#EEE8FF] text-[#111111] dark:bg-primary-950/80 dark:text-primary-300 dark:border-primary-700">
                                Demo Video
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400 mt-1 flex items-center gap-2">
                            {durationMins ? (
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {durationMins} mins
                              </span>
                            ) : null}
                            <span>
                              Uploaded: {new Date(vid.created_at).toLocaleDateString()}
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {vid.mux_playback_id ? (
                            <Link
                              href={`/watch/${vid.id}`}
                              target="_blank"
                              className="text-xs font-extrabold uppercase tracking-wider text-primary-700 dark:text-primary-400 hover:underline flex items-center gap-1"
                            >
                              <PlayCircle className="w-4 h-4" />
                              <span>Preview Player</span>
                            </Link>
                          ) : (
                            <span className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400">Processing Stream...</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onConfirm={handleTogglePublication}
        title={
          isPublished
            ? `Unpublish ${course.name}?`
            : `Publish ${course.name}?`
        }
        description={
          isPublished
            ? 'Unpublishing hides this course from the public channel marketplace. Enrolled students continue having access.'
            : 'Publishing will immediately make this channel and its active video lessons available to students.'
        }
        confirmText={isPublished ? 'Confirm Unpublish' : 'Confirm Publish'}
        variant={isPublished ? 'warning' : 'primary'}
        isLoading={actionLoading}
      />
    </div>
  );
}
