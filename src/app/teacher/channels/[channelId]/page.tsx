'use client';

import React, { useState, useEffect, useMemo, use, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  ArrowLeft,
  Tv,
  Video,
  FileQuestion,
  FileText,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  BookOpen,
  MoreVertical,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Play,
} from 'lucide-react';
import {
  ChannelItem,
  UnitItem,
  VideoContentItem,
  QuizItem,
  HomeworkItem,
} from '@/types';
import { TeacherService } from '@/lib/teacher-service';
import { VideoCreationModal } from '@/components/teacher/VideoCreationModal';
import { QuizCreationModal } from '@/components/teacher/QuizCreationModal';
import { HomeworkCreationModal } from '@/components/teacher/HomeworkCreationModal';

export default function ChannelStudioPage({
  params,
}: {
  params: Promise<{ channelId: string }>;
}) {
  const unwrappedParams = use(params);
  const channelId = unwrappedParams.channelId;
  const router = useRouter();
  const supabase = createClient();

  // Channel & Teacher State
  const [channel, setChannel] = useState<ChannelItem | null>(null);
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Selected Subject Tab
  const [selectedSubject, setSelectedSubject] = useState<string>('');

  // Units created by THIS teacher for THIS channel and THIS subject
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [loadingUnits, setLoadingUnits] = useState(false);

  // Channel Content Items
  const [videos, setVideos] = useState<VideoContentItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [homework, setHomework] = useState<HomeworkItem[]>([]);

  // Expanded Units in the accordion
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});

  // Active Dropdown Menus (controlled by unit ID or content ID)
  const [activePlusMenuUnitId, setActivePlusMenuUnitId] = useState<string | null>(null);
  const [activeDotsMenuUnitId, setActiveDotsMenuUnitId] = useState<string | null>(null);
  const [activeDotsMenuContentId, setActiveDotsMenuContentId] = useState<string | null>(null);

  // Content Creation Modals State
  const [selectedUnitForContent, setSelectedUnitForContent] = useState<UnitItem | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [homeworkModalOpen, setHomeworkModalOpen] = useState(false);

  // Create Unit Modal State
  const [createUnitModalOpen, setCreateUnitModalOpen] = useState(false);
  const [unitTitleInput, setUnitTitleInput] = useState('');
  const [unitDescInput, setUnitDescInput] = useState('');
  const [creatingUnit, setCreatingUnit] = useState(false);
  const [unitCreateError, setUnitCreateError] = useState<string | null>(null);

  // Content Delete Modal State (Typed Confirmation)
  const [contentToDelete, setContentToDelete] = useState<{
    id: string;
    title: string;
    type: 'video' | 'quiz' | 'homework';
  } | null>(null);
  const [contentDeleteInput, setContentDeleteInput] = useState('');
  const [deletingContent, setDeletingContent] = useState(false);

  // Unit Delete Modal State (Two-Stage Confirmation)
  const [unitToDelete, setUnitToDelete] = useState<UnitItem | null>(null);
  const [unitDeleteStage, setUnitDeleteStage] = useState<1 | 2>(1);
  const [unitDeleteInput, setUnitDeleteInput] = useState('');
  const [deletingUnit, setDeletingUnit] = useState(false);

  // Reconcile stuck videos
  const [reconcilingVideoId, setReconcilingVideoId] = useState<string | null>(null);

  const reconcileVideo = async (videoId: string) => {
    setReconcilingVideoId(videoId);
    try {
      const res = await fetch('/api/mux/reconcile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ video_id: videoId }),
      });
      const result = await res.json();
      if (result.reconciled) {
        // Video recovered — refresh the list
        await refreshChannelAndContent();
      } else {
        alert(result.reason || 'Video is still processing on Mux. Please wait a few minutes.');
      }
    } catch (err) {
      console.error('Reconcile failed:', err);
      alert('Failed to check video status. Please try again.');
    } finally {
      setReconcilingVideoId(null);
    }
  };

  // Load Channel and Content
  const refreshChannelAndContent = useCallback(async () => {
    try {
      const ch = await TeacherService.getChannelById(channelId);
      if (ch) setChannel(ch);

      const [vids, qzs, hws] = await Promise.all([
        TeacherService.getChannelVideos(channelId),
        TeacherService.getChannelQuizzes(channelId),
        TeacherService.getChannelHomework(channelId),
      ]);

      setVideos(vids);
      setQuizzes(qzs);
      setHomework(hws);
    } catch (err) {
      console.error('Failed to refresh channel data', err);
    }
  }, [channelId]);

  // Polling for processing videos
  useEffect(() => {
    const hasPendingVideos = videos.some(
      v => v.mux_status === 'waiting' || v.mux_status === 'uploading' || v.mux_status === 'processing'
    );

    if (hasPendingVideos) {
      const interval = setInterval(() => {
        refreshChannelAndContent();
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [videos, refreshChannelAndContent]);

  // Initial load
  useEffect(() => {
    let isMounted = true;
    async function loadInit() {
      try {
        setLoading(true);
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.push('/');
          return;
        }
        if (!isMounted) return;
        setTeacherId(user.id);

        const ch = await TeacherService.getChannelById(channelId);
        if (!isMounted || !ch) {
          if (isMounted) setLoading(false);
          return;
        }
        setChannel(ch);

        if (ch.specializations && ch.specializations.length > 0) {
          setSelectedSubject(ch.specializations[0]);
        } else {
          setSelectedSubject('General');
        }

        const [vids, qzs, hws] = await Promise.all([
          TeacherService.getChannelVideos(channelId),
          TeacherService.getChannelQuizzes(channelId),
          TeacherService.getChannelHomework(channelId),
        ]);

        if (isMounted) {
          setVideos(vids);
          setQuizzes(qzs);
          setHomework(hws);
        }
      } catch (err) {
        console.error('Failed to load channel data', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadInit();
    return () => {
      isMounted = false;
    };
  }, [channelId, router, supabase]);

  // Load Units for the currently selected subject (Teacher + Channel + Subject owned)
  const refreshUnitsForSubject = useCallback(async () => {
    if (!channelId || !selectedSubject) return;
    try {
      setLoadingUnits(true);
      const subjectUnits = await TeacherService.getUnits(channelId, selectedSubject);
      setUnits(subjectUnits);

      const initialExpanded: Record<string, boolean> = {};
      subjectUnits.forEach(u => {
        initialExpanded[u.id] = true;
      });
      setExpandedUnits(prev => ({ ...initialExpanded, ...prev }));
    } catch (err) {
      console.error('Failed to load units for subject', err);
    } finally {
      setLoadingUnits(false);
    }
  }, [channelId, selectedSubject]);

  useEffect(() => {
    let isMounted = true;
    if (!channelId || !selectedSubject) return;

    async function loadUnits() {
      try {
        setLoadingUnits(true);
        const subjectUnits = await TeacherService.getUnits(channelId, selectedSubject);
        if (!isMounted) return;
        setUnits(subjectUnits);

        const initialExpanded: Record<string, boolean> = {};
        subjectUnits.forEach(u => {
          initialExpanded[u.id] = true;
        });
        setExpandedUnits(prev => ({ ...initialExpanded, ...prev }));
      } catch (err) {
        console.error('Failed to load units for subject', err);
      } finally {
        if (isMounted) setLoadingUnits(false);
      }
    }

    loadUnits();
    return () => {
      isMounted = false;
    };
  }, [channelId, selectedSubject]);

  // Close open dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      setActivePlusMenuUnitId(null);
      setActiveDotsMenuUnitId(null);
      setActiveDotsMenuContentId(null);
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  // Primary Class Name of this Channel (ONE CHANNEL = ONE CLASS)
  const channelClassName = useMemo(() => {
    if (channel?.class?.name) return channel.class.name;
    if (channel?.classes && channel.classes.length > 0) return channel.classes[0].name;
    return 'Assigned Class';
  }, [channel]);

  const channelClassId = useMemo(() => {
    if (channel?.class_id) return channel.class_id;
    if (channel?.classes && channel.classes.length > 0) return channel.classes[0].id;
    return '';
  }, [channel]);

  // Handle Unit Toggle Accordion
  const toggleUnitAccordion = (unitId: string) => {
    setExpandedUnits(prev => ({ ...prev, [unitId]: !prev[unitId] }));
  };

  // Content triggering from Unit [+] Menu
  const handleOpenContentModal = (
    unit: UnitItem,
    type: 'video' | 'quiz' | 'homework'
  ) => {
    setSelectedUnitForContent(unit);
    setActivePlusMenuUnitId(null);

    if (type === 'video') setVideoModalOpen(true);
    else if (type === 'quiz') setQuizModalOpen(true);
    else if (type === 'homework') setHomeworkModalOpen(true);
  };

  // Create Unit Submission
  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitTitleInput.trim()) {
      setUnitCreateError('Unit name is required.');
      return;
    }
    if (!teacherId || !channel) {
      setUnitCreateError('Session expired. Please log in again.');
      return;
    }

    setCreatingUnit(true);
    setUnitCreateError(null);

    try {
      await TeacherService.createUnit({
        channelId: channel.id,
        teacherId,
        classId: channelClassId,
        boardId: channel.boards?.[0]?.id,
        subjectName: selectedSubject,
        title: unitTitleInput.trim(),
        description: unitDescInput.trim() || null,
        unitNumber: units.length + 1,
      });

      setUnitTitleInput('');
      setUnitDescInput('');
      setCreateUnitModalOpen(false);
      await refreshUnitsForSubject();
    } catch (err: unknown) {
      console.error('Error creating unit', err);
      setUnitCreateError((err as Error).message || 'Failed to create unit.');
    } finally {
      setCreatingUnit(false);
    }
  };

  // Content Delete Execution (Requirement 20: Typed content name confirmation)
  const handleExecuteContentDelete = async () => {
    if (!contentToDelete) return;
    if (contentDeleteInput.trim() !== contentToDelete.title.trim()) return;

    setDeletingContent(true);
    try {
      await TeacherService.deleteContent(contentToDelete.type, contentToDelete.id);
      setContentToDelete(null);
      setContentDeleteInput('');
      await refreshChannelAndContent();
    } catch (err) {
      console.error('Failed to delete content', err);
    } finally {
      setDeletingContent(false);
    }
  };

  // Unit Delete Execution (Requirements 21 & 22: Two-stage typed confirmation + safe cascade)
  const handleExecuteUnitDelete = async () => {
    if (!unitToDelete) return;
    if (unitDeleteInput.trim() !== unitToDelete.title.trim()) return;

    setDeletingUnit(true);
    try {
      await TeacherService.deleteUnit(unitToDelete.id);
      setUnitToDelete(null);
      setUnitDeleteStage(1);
      setUnitDeleteInput('');
      await refreshUnitsForSubject();
      await refreshChannelAndContent();
    } catch (err) {
      console.error('Failed to delete unit', err);
    } finally {
      setDeletingUnit(false);
    }
  };

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-neutral-100">
        <Header />
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-3" />
          <p className="text-xs font-bold text-neutral-600 dark:text-neutral-400">Loading channel studio...</p>
        </main>
      </div>
    );
  }

  if (!channel) {
    return (
      <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-neutral-100">
        <Header />
        <main className="flex-1 max-w-xl w-full mx-auto px-4 py-20 text-center">
          <Card className="p-8">
            <Tv className="w-12 h-12 text-[var(--text-dark)] dark:text-neutral-300 mx-auto mb-4" />
            <h1 className="page-title-lilita text-xl mb-2">Channel Not Found</h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-6">
              The requested teaching channel does not exist or you do not have permission to manage it.
            </p>
            <Button asChild>
              <Link href="/teacher">Back to Teacher Studio</Link>
            </Button>
          </Card>
        </main>
      </div>
    );
  }

  // Available subjects for this channel
  const channelSubjects = channel.specializations && channel.specializations.length > 0
    ? channel.specializations
    : ['General'];

  return (
    <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-neutral-100">
      <Header />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* Navigation Breadcrumb */}
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/teacher"
            className="inline-flex items-center gap-2 text-xs ui-eyebrow uppercase tracking-wide text-[var(--text-dark)] dark:text-neutral-300 hover:text-[var(--primary)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to All Channels
          </Link>
        </div>

        {/* CHANNEL HEADER CARD */}
        <Card className="mb-8">
          <CardContent className="p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 overflow-hidden bg-[var(--card-tint-1)] dark:bg-neutral-800 rounded-2xl border border-[var(--border-soft)] shrink-0 flex items-center justify-center">
                {channel.photo_url ? (
                  <Image
                    src={channel.photo_url}
                    alt={channel.name}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <Tv className="w-10 h-10 text-[var(--text-dark)] dark:text-neutral-200" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
                  <h1 className="page-title-lilita text-2xl sm:text-3xl text-[var(--text-dark)] dark:text-white truncate">
                    {channel.name}
                  </h1>
                  {/* ONE CHANNEL = ONE CLASS BADGE */}
                  <Badge className="bg-[var(--card-tint-1)] text-[var(--text-dark)] text-xs px-3 py-0.5">
                    <GraduationCap className="w-3.5 h-3.5 mr-1" />
                    {channelClassName}
                  </Badge>
                </div>

                <p className="page-body text-xs sm:text-sm dark:text-neutral-400 line-clamp-2 max-w-3xl mb-3">
                  {channel.description}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-neutral-600 dark:text-neutral-400">
                  {channel.boards && channel.boards.length > 0 && (
                    <Badge variant="outline" className="text-[11px]">
                      {channel.boards.map(b => b.name).join(', ')}
                    </Badge>
                  )}
                  {channel.languages && channel.languages.length > 0 && (
                    <Badge variant="secondary" className="text-[11px]">
                      {channel.languages.join(' • ')}
                    </Badge>
                  )}
                  <span className="text-neutral-400">|</span>
                  <span>{videos.length} Videos</span>
                  <span>•</span>
                  <span>{quizzes.length} Quizzes</span>
                  <span>•</span>
                  <span>{homework.length} Homework</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* SUBJECT-BY-SUBJECT STUDIO BAR (Requirement 6) */}
        <div className="space-y-6">
          <div className="border-b border-[var(--border-soft)] dark:border-white/10 pb-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
                Subjects in this Channel
              </span>
              <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                Class: <strong className="text-[var(--text-dark)] dark:text-white">{channelClassName}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto pb-2 no-scrollbar">
              {channelSubjects.map(sub => {
                const isSelected = selectedSubject.toLowerCase() === sub.toLowerCase();
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSelectedSubject(sub)}
                    className={`px-4 py-2 rounded-xl border text-xs sm:text-sm nav-ui-action transition-all whitespace-nowrap flex items-center gap-2 ${
                      isSelected
                        ? 'bg-[image:var(--grad-button)] text-white border-transparent shadow-[0_6px_16px_-4px_var(--glow)]'
                        : 'bg-[var(--card-bg)] dark:bg-[#2A1068] border-[var(--border-soft)] text-[var(--text-dark)] dark:text-white hover:bg-[var(--card-tint-1)] shadow-xs'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    {sub}
                  </button>
                );
              })}
            </div>
          </div>

          {/* UNIT LIST FOR THE SELECTED SUBJECT */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="section-heading-fredoka text-lg tracking-tight text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                  <span>{selectedSubject} <span className="funky">Units</span></span>
                  <Badge variant="secondary" className="text-xs">
                    {units.length}
                  </Badge>
                </h2>
                <p className="font-subheading text-xs font-medium text-[var(--text-body)] dark:text-neutral-400">
                  Manage your lesson units and educational materials for {selectedSubject}
                </p>
              </div>

              <Button
                type="button"
                onClick={() => setCreateUnitModalOpen(true)}
                className="text-xs flex items-center gap-1.5 h-9"
              >
                <Plus className="w-4 h-4" />
                Create Unit
              </Button>
            </div>

            {loadingUnits ? (
              <div className="p-12 text-center">
                <Loader2 className="w-6 h-6 animate-spin text-[var(--primary)] mx-auto mb-2" />
                <p className="text-xs font-bold text-neutral-600 dark:text-neutral-400">Loading units...</p>
              </div>
            ) : units.length === 0 ? (
              /* EMPTY STATE: No pre-created units! (Requirement 5) */
              <Card className="p-10 text-center">
                <div className="w-14 h-14 bg-[var(--card-tint-1)] dark:bg-neutral-800 text-[var(--text-dark)] dark:text-white rounded-xl border border-[var(--border-soft)] flex items-center justify-center mx-auto mb-4">
                  <BookOpen className="w-7 h-7" />
                </div>
                <h3 className="card-title-fredoka text-base tracking-tight text-[var(--text-dark)] dark:text-white mb-1">
                  No units created yet for {selectedSubject}
                </h3>
                <p className="page-body text-xs dark:text-neutral-400 max-w-md mx-auto mb-6">
                  You have not created any units for this subject yet. Create your first unit to start adding videos, quizzes, and homework.
                </p>
                <Button
                  type="button"
                  onClick={() => setCreateUnitModalOpen(true)}
                  className="text-xs inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Create First Unit
                </Button>
              </Card>
            ) : (
              /* TEACHER-CREATED UNITS LIST (Requirements 7, 10, 11) */
              <div className="space-y-4">
                {units.map((unit, uIdx) => {
                  const unitVideos = videos.filter(v => v.unit_id === unit.id);
                  const unitQuizzes = quizzes.filter(q => q.unit_id === unit.id);
                  const unitHomework = homework.filter(h => h.unit_id === unit.id);
                  const totalItems = unitVideos.length + unitQuizzes.length + unitHomework.length;
                  const isExpanded = !!expandedUnits[unit.id];

                  return (
                    <Card
                      key={unit.id}
                      className="transition-all"
                    >
                      <CardContent className="p-0">
                        {/* Unit Title Bar */}
                        <div
                          className={`p-4 sm:p-5 flex items-center justify-between gap-3 bg-white dark:bg-neutral-900/60 ${
                            isExpanded
                              ? 'rounded-t-[14px] border-b border-[var(--border-soft)] dark:border-white/10'
                              : 'rounded-[14px]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleUnitAccordion(unit.id)}
                            className="flex items-center gap-3 text-left flex-1 min-w-0 group"
                          >
                            <div className="w-7 h-7 bg-[var(--card-tint-1)] dark:bg-neutral-800 text-[var(--text-dark)] dark:text-white rounded-lg border border-[var(--border-soft)] flex items-center justify-center text-xs font-extrabold shrink-0">
                              {unit.unit_number || uIdx + 1}
                            </div>
                            <div className="min-w-0">
                              <h3 className="card-title-fredoka text-sm sm:text-base tracking-tight text-[var(--text-dark)] dark:text-white group-hover:text-[var(--primary)] transition-colors truncate">
                                {unit.title}
                              </h3>
                              {unit.description && (
                                <p className="text-xs text-neutral-600 dark:text-neutral-400 truncate max-w-xl">
                                  {unit.description}
                                </p>
                              )}
                            </div>
                            <span className="text-[var(--text-dark)] dark:text-neutral-400 ml-2 p-1 rounded-lg border border-[var(--border-soft)] bg-[var(--card-tint-1)]/50 shrink-0">
                              {isExpanded ? <ChevronDown className="w-5 h-5 stroke-[2.5]" /> : <ChevronRight className="w-5 h-5 stroke-[2.5]" />}
                            </span>
                          </button>

                          {/* Unit Actions: [+] Menu and [⋮] Options */}
                          <div className="flex items-center gap-2 relative shrink-0">
                            <Badge variant="secondary" className="text-[11px] font-bold hidden sm:inline-flex">
                              {totalItems} Items
                            </Badge>

                            {/* [+] ACTION BUTTON (Requirement 10: Opens small dropdown) */}
                            <div className="relative">
                              <Button
                                type="button"
                                size="icon"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActivePlusMenuUnitId(activePlusMenuUnitId === unit.id ? null : unit.id);
                                  setActiveDotsMenuUnitId(null);
                                }}
                                className="w-9 h-9"
                                title="Add Content to this Unit"
                              >
                                <Plus className="w-5 h-5 stroke-[2.5]" />
                              </Button>

                              {/* Small [+] Dropdown */}
                              {activePlusMenuUnitId === unit.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-0 top-10 w-48 bg-white dark:bg-neutral-900 rounded-xl border border-[var(--border-soft)] shadow-sm p-1.5 z-30 animate-in fade-in zoom-in-95 duration-100"
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleOpenContentModal(unit, 'video')}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-[var(--text-dark)] dark:text-neutral-200 hover:bg-[var(--card-tint-1)] dark:hover:bg-neutral-800 transition-colors"
                                  >
                                    <Video className="w-3.5 h-3.5 text-blue-600" />
                                    Add Video
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleOpenContentModal(unit, 'quiz')}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-[var(--text-dark)] dark:text-neutral-200 hover:bg-[var(--card-tint-1)] dark:hover:bg-neutral-800 transition-colors"
                                  >
                                    <FileQuestion className="w-3.5 h-3.5 text-[var(--primary)]" />
                                    Create Quiz
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenContentModal(unit, 'homework')}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-[var(--text-dark)] dark:text-neutral-200 hover:bg-[var(--card-tint-1)] dark:hover:bg-neutral-800 transition-colors"
                                  >
                                    <FileText className="w-3.5 h-3.5 text-amber-600" />
                                    Assign HW
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* [⋮] UNIT MENU (Delete Unit with 2-stage confirmation) */}
                            <div className="relative">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveDotsMenuUnitId(activeDotsMenuUnitId === unit.id ? null : unit.id);
                                  setActivePlusMenuUnitId(null);
                                }}
                                className="w-9 h-9 text-[var(--text-dark)] dark:text-neutral-300"
                                title="Unit Options"
                              >
                                <MoreVertical className="w-5 h-5 stroke-[2.5]" />
                              </Button>

                              {activeDotsMenuUnitId === unit.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute right-0 top-10 w-44 bg-white dark:bg-neutral-900 rounded-xl border border-[var(--border-soft)] shadow-sm p-1.5 z-30"
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setUnitToDelete(unit);
                                      setUnitDeleteStage(1);
                                      setUnitDeleteInput('');
                                      setActiveDotsMenuUnitId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Delete Unit
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Accordion Body: Content items inside this Unit */}
                        {isExpanded && (
                          <div className="p-4 sm:p-5 space-y-3 rounded-b-[14px]">
                            {totalItems === 0 ? (
                              <div className="py-6 text-center text-xs text-neutral-600 dark:text-neutral-400">
                                No educational content added to this unit yet.
                                <br />
                                Click <strong className="text-[var(--text-dark)] dark:text-white">[ + ]</strong> above to add a video, quiz, or homework.
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                {/* Videos */}
                                {unitVideos.map(vid => (
                                  <div
                                    key={vid.id}
                                    className="flex items-center justify-between p-3 neo-card-secondary transition-colors"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-8 h-8 bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 rounded-lg border border-[var(--border-soft)] flex items-center justify-center shrink-0">
                                        <Video className="w-4 h-4" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs sm:text-sm font-bold text-[var(--text-dark)] dark:text-white truncate">
                                          {vid.title}
                                        </p>
                                        <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                                          Video Lesson {vid.is_demo ? '• Free Demo' : ''} 
                                          {vid.mux_status && vid.mux_status !== 'ready' && (
                                            <span className="text-amber-600 font-bold ml-1">
                                              • {vid.mux_status === 'uploading' ? 'Uploading...' : 
                                                 vid.mux_status === 'processing' ? 'Processing...' : 
                                                 vid.mux_status === 'waiting' ? 'Waiting...' : 
                                                 vid.mux_status === 'errored' ? 'Failed' : vid.mux_status}
                                            </span>
                                          )}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      {vid.mux_status === 'processing' || vid.mux_status === 'uploading' || vid.mux_status === 'waiting' ? (
                                        <>
                                          <Badge variant="outline" className="text-[10px] text-amber-700 flex items-center gap-1">
                                            <Loader2 className="w-3 h-3 animate-spin" />
                                            Processing
                                          </Badge>
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            title="Check if Mux has finished processing"
                                            onClick={() => reconcileVideo(vid.id)}
                                            disabled={reconcilingVideoId === vid.id}
                                            className="w-8 h-8 text-amber-600"
                                          >
                                            {reconcilingVideoId === vid.id
                                              ? <Loader2 className="w-4 h-4 animate-spin" />
                                              : <RefreshCw className="w-4 h-4 stroke-[2.25]" />}
                                          </Button>
                                        </>
                                      ) : vid.mux_status === 'errored' ? (
                                        <div className="flex items-center gap-1">
                                          <Badge
                                            variant="outline"
                                            title={vid.mux_error_message || 'Video processing failed'}
                                            className="text-[10px] text-red-600 cursor-help"
                                          >
                                            Failed
                                          </Badge>
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            title="Check real status with Mux"
                                            onClick={() => reconcileVideo(vid.id)}
                                            disabled={reconcilingVideoId === vid.id}
                                            className="w-8 h-8 text-red-600"
                                          >
                                            {reconcilingVideoId === vid.id ? (
                                              <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                              <RefreshCw className="w-4 h-4 stroke-[2.25]" />
                                            )}
                                          </Button>
                                        </div>
                                      ) : (
                                        <Badge
                                          variant="outline"
                                          className={`text-[10px] ${
                                            vid.is_published
                                              ? 'text-emerald-700'
                                              : 'text-neutral-500'
                                          }`}
                                        >
                                          {vid.is_published ? 'Published' : 'Draft'}
                                        </Badge>
                                      )}

                                      <div className="relative">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveDotsMenuContentId(activeDotsMenuContentId === vid.id ? null : vid.id);
                                          }}
                                          className="w-9 h-9 text-[var(--text-dark)] dark:text-neutral-300"
                                          title="Video Options"
                                        >
                                          <MoreVertical className="w-5 h-5 stroke-[2.25]" />
                                        </Button>

                                        {activeDotsMenuContentId === vid.id && (
                                          <div
                                            onClick={(e) => e.stopPropagation()}
                                            className="absolute right-0 top-8 w-40 bg-white dark:bg-neutral-900 rounded-xl border border-[var(--border-soft)] shadow-sm p-1 z-30 space-y-0.5"
                                          >
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setActiveDotsMenuContentId(null);
                                                router.push(`/watch/video/${vid.id}?channelId=${channelId}`);
                                              }}
                                              className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-[var(--text-dark)] dark:text-neutral-200 hover:bg-[var(--card-tint-1)] dark:hover:bg-neutral-800"
                                            >
                                              <Play className="w-3.5 h-3.5" />
                                              Preview Lesson
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setActiveDotsMenuContentId(null);
                                                reconcileVideo(vid.id);
                                              }}
                                              className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-[var(--text-dark)] dark:text-neutral-200 hover:bg-[var(--card-tint-1)] dark:hover:bg-neutral-800"
                                            >
                                              <RefreshCw className="w-3.5 h-3.5" />
                                              Sync Status
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setContentToDelete({ id: vid.id, title: vid.title, type: 'video' });
                                                setContentDeleteInput('');
                                                setActiveDotsMenuContentId(null);
                                              }}
                                              className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                              Delete
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                ))}

                                {/* Quizzes */}
                                {unitQuizzes.map(quiz => (
                                  <div
                                    key={quiz.id}
                                    className="flex items-center justify-between p-3 neo-card-secondary transition-colors"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-8 h-8 bg-[var(--card-tint-1)] dark:bg-[#3B1590] text-[var(--primary)] dark:text-[var(--primary-light)] rounded-lg border border-[var(--border-soft)] flex items-center justify-center shrink-0">
                                        <FileQuestion className="w-4 h-4" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs sm:text-sm font-bold text-[var(--text-dark)] dark:text-white truncate">
                                          {quiz.title}
                                        </p>
                                        <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                                          Quiz • {quiz.total_marks} Marks
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <Badge
                                        variant="outline"
                                        className={`text-[10px] ${
                                          quiz.is_published
                                            ? 'text-[var(--primary)]'
                                            : 'text-neutral-500'
                                        }`}
                                      >
                                        {quiz.is_published ? 'Published' : 'Draft'}
                                      </Badge>

                                      <div className="relative">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveDotsMenuContentId(activeDotsMenuContentId === quiz.id ? null : quiz.id);
                                          }}
                                          className="w-9 h-9 text-[var(--text-dark)] dark:text-neutral-300"
                                          title="Quiz Options"
                                        >
                                          <MoreVertical className="w-5 h-5 stroke-[2.25]" />
                                        </Button>

                                        {activeDotsMenuContentId === quiz.id && (
                                          <div
                                            onClick={(e) => e.stopPropagation()}
                                            className="absolute right-0 top-8 w-36 bg-white dark:bg-neutral-900 rounded-xl border border-[var(--border-soft)] shadow-sm p-1 z-30"
                                          >
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setContentToDelete({ id: quiz.id, title: quiz.title, type: 'quiz' });
                                                setContentDeleteInput('');
                                                setActiveDotsMenuContentId(null);
                                              }}
                                              className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                              Delete
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                ))}

                                {/* Homework */}
                                {unitHomework.map(hw => (
                                  <div
                                    key={hw.id}
                                    className="flex items-center justify-between p-3 neo-card-secondary transition-colors"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-8 h-8 bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400 rounded-lg border border-[var(--border-soft)] flex items-center justify-center shrink-0">
                                        <FileText className="w-4 h-4" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs sm:text-sm font-bold text-[var(--text-dark)] dark:text-white truncate">
                                          {hw.title}
                                        </p>
                                        <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                                          Homework {hw.due_date ? `• Due ${hw.due_date}` : ''}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      <Badge
                                        variant="outline"
                                        className={`text-[10px] ${
                                          hw.is_published
                                            ? 'text-amber-700'
                                            : 'text-neutral-500'
                                        }`}
                                      >
                                        {hw.is_published ? 'Assigned' : 'Draft'}
                                      </Badge>

                                      <div className="relative">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="icon"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setActiveDotsMenuContentId(activeDotsMenuContentId === hw.id ? null : hw.id);
                                          }}
                                          className="w-9 h-9 text-[var(--text-dark)] dark:text-neutral-300"
                                          title="Homework Options"
                                        >
                                          <MoreVertical className="w-5 h-5 stroke-[2.25]" />
                                        </Button>

                                        {activeDotsMenuContentId === hw.id && (
                                          <div
                                            onClick={(e) => e.stopPropagation()}
                                            className="absolute right-0 top-8 w-36 bg-white dark:bg-neutral-900 rounded-xl border border-[var(--border-soft)] shadow-sm p-1 z-30"
                                          >
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setContentToDelete({ id: hw.id, title: hw.title, type: 'homework' });
                                                setContentDeleteInput('');
                                                setActiveDotsMenuContentId(null);
                                              }}
                                              className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                              Delete
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}

                {/* BOTTOM [+ CREATE UNIT] BUTTON (Requirement 7) */}
                <div className="pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCreateUnitModalOpen(true)}
                    className="w-full py-6 rounded-xl border border-dashed border-[var(--border-soft)] hover:bg-[var(--card-tint-1)] text-[var(--text-dark)] dark:text-white font-extrabold text-sm transition-all"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    + Create Unit
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* CREATE UNIT MODAL (Requirement 7: Asks only for Unit Name and optional Description) */}
      <Dialog open={createUnitModalOpen} onOpenChange={setCreateUnitModalOpen}>
        <DialogContent className="max-w-md w-full p-6">
          <DialogHeader className="pb-2">
            <DialogTitle className="card-title-fredoka text-lg tracking-tight flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[var(--primary)]" />
              Create Unit in {selectedSubject}
            </DialogTitle>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Channel: {channel.name} • {channelClassName}
            </p>
          </DialogHeader>

          <form onSubmit={handleCreateUnit} className="space-y-4 pt-2">
            {unitCreateError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/30 rounded-xl border-2 border-red-600 text-red-700 dark:text-red-400 text-xs font-bold">
                {unitCreateError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="unitName">
                Unit Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="unitName"
                placeholder="e.g. Unit 1 — Electrostatics"
                value={unitTitleInput}
                onChange={e => setUnitTitleInput(e.target.value)}
                className="h-11 text-sm"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="unitDesc">
                Unit Description (Optional)
              </Label>
              <Textarea
                id="unitDesc"
                rows={3}
                placeholder="Core topics, learning outcomes, or syllabus references covered in this unit..."
                value={unitDescInput}
                onChange={e => setUnitDescInput(e.target.value)}
                className="text-xs"
              />
            </div>

            <DialogFooter className="pt-2 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateUnitModalOpen(false)}
                disabled={creatingUnit}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creatingUnit || !unitTitleInput.trim()}
                className="text-xs"
              >
                {creatingUnit ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                    Creating...
                  </>
                ) : (
                  'Create Unit'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* CONTENT DELETE MODAL (Requirement 20: Type exact content name to confirm) */}
      <Dialog
        open={!!contentToDelete}
        onOpenChange={(open) => {
          if (!open) {
            setContentToDelete(null);
            setContentDeleteInput('');
          }
        }}
      >
        <DialogContent className="max-w-md w-full p-6">
          <DialogHeader>
            <div className="w-10 h-10 bg-red-100 dark:bg-red-950/60 text-red-600 rounded-xl border border-[var(--border-soft)] flex items-center justify-center mb-2">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <DialogTitle className="card-title-fredoka text-base tracking-tight">
              Delete Content?
            </DialogTitle>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              This action cannot be undone. To prevent accidental deletion, please confirm.
            </p>
          </DialogHeader>

          {contentToDelete && (
            <div className="space-y-4 py-2">
              <div className="p-3 bg-white dark:bg-neutral-800 rounded-xl border border-[var(--border-soft)] text-xs">
                <span className="text-neutral-500 block mb-0.5 font-semibold">Content item to delete:</span>
                <strong className="text-[var(--text-dark)] dark:text-white font-mono break-all">
                  {contentToDelete.title}
                </strong>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmContentName">
                  Type the exact content name to confirm:
                </Label>
                <Input
                  id="confirmContentName"
                  placeholder={contentToDelete.title}
                  value={contentDeleteInput}
                  onChange={e => setContentDeleteInput(e.target.value)}
                  className="h-11 text-xs font-mono"
                  autoFocus
                />
              </div>

              <DialogFooter className="pt-2 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setContentToDelete(null);
                    setContentDeleteInput('');
                  }}
                  disabled={deletingContent}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleExecuteContentDelete}
                  disabled={
                    deletingContent ||
                    contentDeleteInput.trim() !== contentToDelete.title.trim()
                  }
                  className="text-xs bg-red-600 hover:bg-red-700 text-white disabled:opacity-40"
                >
                  {deletingContent ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                      Deleting...
                    </>
                  ) : (
                    'Delete Content'
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* UNIT DELETE MODAL (Requirement 21: Two-Stage Confirmation + Safe Cascading Cleanup) */}
      <Dialog
        open={!!unitToDelete}
        onOpenChange={(open) => {
          if (!open) {
            setUnitToDelete(null);
            setUnitDeleteStage(1);
            setUnitDeleteInput('');
          }
        }}
      >
        <DialogContent className="max-w-md w-full p-6">
          {unitToDelete && unitDeleteStage === 1 && (
            /* STAGE 1: SHOW WHAT EXISTS INSIDE & WARNING */
            <div>
              <DialogHeader>
                <div className="w-10 h-10 bg-red-100 dark:bg-red-950/60 text-red-600 rounded-xl border border-[var(--border-soft)] flex items-center justify-center mb-2">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <DialogTitle className="card-title-fredoka text-base tracking-tight">
                  Delete Unit: {unitToDelete.title}?
                </DialogTitle>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Deleting this unit will permanently destroy all educational materials associated with it.
                </p>
              </DialogHeader>

              <div className="py-4 space-y-3">
                <div className="p-3.5 bg-red-50 dark:bg-red-950/30 rounded-xl border-2 border-red-600 space-y-1.5 text-xs text-red-800 dark:text-red-300">
                  <p className="font-bold">Content inside this unit:</p>
                  <ul className="list-disc list-inside space-y-0.5 text-neutral-700 dark:text-neutral-400">
                    <li>{videos.filter(v => v.unit_id === unitToDelete.id).length} Video Lessons</li>
                    <li>{quizzes.filter(q => q.unit_id === unitToDelete.id).length} Quizzes & Questions</li>
                    <li>{homework.filter(h => h.unit_id === unitToDelete.id).length} Homework Assignments</li>
                  </ul>
                </div>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  This destructive operation cannot be reversed. Are you sure you want to continue?
                </p>
              </div>

              <DialogFooter className="pt-2 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setUnitToDelete(null);
                    setUnitDeleteStage(1);
                  }}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => setUnitDeleteStage(2)}
                  className="text-xs bg-red-600 hover:bg-red-700 text-white"
                >
                  Continue
                </Button>
              </DialogFooter>
            </div>
          )}

          {unitToDelete && unitDeleteStage === 2 && (
            /* STAGE 2: TYPE EXACT UNIT NAME TO CONFIRM */
            <div>
              <DialogHeader>
                <div className="w-10 h-10 bg-red-100 dark:bg-red-950/60 text-red-600 rounded-xl border border-[var(--border-soft)] flex items-center justify-center mb-2">
                  <Trash2 className="w-5 h-5" />
                </div>
                <DialogTitle className="card-title-fredoka text-base tracking-tight">
                  Final Confirmation: Delete Unit
                </DialogTitle>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Please type the exact unit name to confirm permanent removal.
                </p>
              </DialogHeader>

              <div className="py-4 space-y-3">
                <div className="p-3 bg-white dark:bg-neutral-800 rounded-xl border border-[var(--border-soft)] text-xs">
                  <span className="text-neutral-500 block mb-0.5 font-semibold">Unit name:</span>
                  <strong className="text-[var(--text-dark)] dark:text-white font-mono break-all">
                    {unitToDelete.title}
                  </strong>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmUnitName">
                    Type the name to confirm:
                  </Label>
                  <Input
                    id="confirmUnitName"
                    placeholder={unitToDelete.title}
                    value={unitDeleteInput}
                    onChange={e => setUnitDeleteInput(e.target.value)}
                    className="h-11 text-xs font-mono"
                    autoFocus
                  />
                </div>
              </div>

              <DialogFooter className="pt-2 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setUnitToDelete(null);
                    setUnitDeleteStage(1);
                    setUnitDeleteInput('');
                  }}
                  disabled={deletingUnit}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleExecuteUnitDelete}
                  disabled={
                    deletingUnit ||
                    unitDeleteInput.trim() !== unitToDelete.title.trim()
                  }
                  className="text-xs bg-red-600 hover:bg-red-700 text-white disabled:opacity-40"
                >
                  {deletingUnit ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                      Deleting Unit...
                    </>
                  ) : (
                    'Delete Unit'
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* CONTEXT-AWARE CONTENT CREATION MODALS (Requirement 11) */}
      {selectedUnitForContent && (
        <>
          <VideoCreationModal
            open={videoModalOpen}
            onOpenChange={setVideoModalOpen}
            channelId={channel.id}
            classId={channelClassId}
            className={channelClassName}
            boardId={channel.boards?.[0]?.id}
            subjectName={selectedSubject}
            unitId={selectedUnitForContent.id}
            unitTitle={selectedUnitForContent.title}
            onSuccess={async () => {
              await refreshChannelAndContent();
            }}
          />

          <QuizCreationModal
            open={quizModalOpen}
            onOpenChange={setQuizModalOpen}
            channelId={channel.id}
            classId={channelClassId}
            className={channelClassName}
            boardId={channel.boards?.[0]?.id}
            subjectName={selectedSubject}
            unitId={selectedUnitForContent.id}
            unitTitle={selectedUnitForContent.title}
            onSuccess={async () => {
              await refreshChannelAndContent();
            }}
          />

          <HomeworkCreationModal
            open={homeworkModalOpen}
            onOpenChange={setHomeworkModalOpen}
            channelId={channel.id}
            classId={channelClassId}
            className={channelClassName}
            boardId={channel.boards?.[0]?.id}
            subjectName={selectedSubject}
            unitId={selectedUnitForContent.id}
            unitTitle={selectedUnitForContent.title}
            onSuccess={async () => {
              await refreshChannelAndContent();
            }}
          />
        </>
      )}
      <Footer />
    </div>
  );
}
