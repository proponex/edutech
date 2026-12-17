'use client';

import React, { useEffect, useState, useRef, useCallback, useSyncExternalStore, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { Header } from '@/components/layout/header';
import { PrepnxFooter } from '@/components/student/PrepnxFooter';
import { HeroCarousel } from '@/components/home/hero-carousel';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  User,
  SlidersHorizontal,
  Camera,
  Trash2,
  CheckCircle2,
  X,
  History,
  GraduationCap,
  Sparkles,
  BookOpen,
  Star,
  Clock,
  Award,
  CheckSquare,
  TrendingUp,
  LogOut,
  Search,
  Tv,
  ArrowRight,
  IdCard,
  Copy,
  Check,
  Lock,
  Unlock,
  ChevronRight,
  Home,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import { LearningAnalysisCharts } from '@/components/shared/LearningAnalysisCharts';
import { ChannelDetailsOverlay } from '@/components/student/ChannelDetailsOverlay';
import {
  Profile,
  StudentAcademicProfile,
  ChannelItem,
  ClassItem,
  BoardItem,
  BannerItem,
  ReferenceSubjectItem,
  StudentRecentLearning,
  SubscribedSubjectProgress,
  StudentAnalysisSummary,
  ChannelSubscription,
} from '@/types';
import { StudentService } from '@/lib/student-service';
import { TeacherService, DEFAULT_LANGUAGES } from '@/lib/teacher-service';
import { doesBannerMatchPlacement } from '@/lib/banner-placement';
import { LiveCountdownBadge } from '@/components/subscription/live-countdown-badge';
import { performFullLogout } from '@/lib/auth-logout';

const ALL_RELEVANT_SUBJECTS = [
  'Tamil',
  'English',
  'Maths',
  'Science',
  'Social Science',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'Economics',
  'Accountancy',
  'Business Studies',
  'History',
  'Geography',
  'Hindi',
];
import { HelpMeFindMyTutor, TutorFinderFilters } from '@/components/student/help-me-find-tutor';
import { RecentLearningSection } from '@/components/student/recent-learning-section';
import { ChannelAnalysisSection } from '@/components/student/channel-analysis-section';
import { StudentTestimonialsSection } from '@/components/student/student-testimonials-section';
import { AboutEdutechSection } from '@/components/student/about-edutech-section';
import { StudentParentLinkingSection } from '@/components/student/student-parent-linking-section';
import { StudentLiveSection } from '@/components/student/StudentLiveSection';
import { PrepnxStudentHome } from '@/components/student/PrepnxStudentHome';

function StudentDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get('tab') || 'home';
  const [supabase] = useState(() => createClient());
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Profile & Auth State
  const [profile, setProfile] = useState<Profile | null>(null);
  const [academicProfile, setAcademicProfile] = useState<StudentAcademicProfile | null>(null);
  const [academicHistory, setAcademicHistory] = useState<StudentAcademicProfile[]>([]);
  const [studentId, setStudentId] = useState<string>('');
  const [copiedStudentId, setCopiedStudentId] = useState(false);
  const [loading, setLoading] = useState(true);

  // Subscriptions & Learning State (Phase 5.3)
  const [subscriptions, setSubscriptions] = useState<{
    subscription: ChannelSubscription;
    channel: ChannelItem | null;
    teacher: Profile | null;
    progress: { total: number; completed: number; percentage: number };
  }[]>([]);
  const [recentLearning, setRecentLearning] = useState<StudentRecentLearning | null>(null);
  const [subscribedSubjects, setSubscribedSubjects] = useState<SubscribedSubjectProgress[]>([]);
  const [analysisData, setAnalysisData] = useState<StudentAnalysisSummary | null>(null);

  // Taxonomy References
  const [allClasses, setAllClasses] = useState<ClassItem[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [allBoards, setAllBoards] = useState<BoardItem[]>([]);
  const [referenceSubjects, setReferenceSubjects] = useState<ReferenceSubjectItem[]>([]);

  // Active Discovery Filters
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [filterBoardId, setFilterBoardId] = useState<string>('');
  const [filterSubject, setFilterSubject] = useState<string>('');
  const [filterLanguage, setFilterLanguage] = useState<string>('');

  // Search Tutor Specific State
  const [searchTutorQuery, setSearchTutorQuery] = useState<string>('');
  const [showSearchFilter, setShowSearchFilter] = useState<boolean>(true);
  const [channelFilterMode, setChannelFilterMode] = useState<'all' | 'enrolled'>('all');

  // Handle redirect if user navigates to /student?tab=subscription
  useEffect(() => {
    if (currentTab === 'subscription') {
      router.replace('/student/payments');
    }
  }, [currentTab, router]);

  // Channel Results
  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [channelsLoading, setChannelsLoading] = useState(false);

  // Profile Drawer State
  const isProfileQuery = useSyncExternalStore(
    (cb) => {
      if (typeof window === 'undefined') return () => { };
      window.addEventListener('popstate', cb);
      return () => window.removeEventListener('popstate', cb);
    },
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('openProfile') === 'true',
    () => false
  );
  const [isProfileManualOpen, setIsProfileManualOpen] = useState(false);
  const isProfileOpen = isProfileManualOpen || isProfileQuery;
  const setIsProfileOpen = useCallback((open: boolean) => {
    setIsProfileManualOpen(open);
    if (!open && typeof window !== 'undefined' && window.location.search.includes('openProfile')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('openProfile');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Profile Edit Form State
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editParentPhone, setEditParentPhone] = useState('');
  const [editClassId, setEditClassId] = useState('');
  const [editBoardId, setEditBoardId] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editSubjects, setEditSubjects] = useState<string[]>(['Physics', 'Chemistry', 'Maths']);
  const [editLanguage, setEditLanguage] = useState('English');
  const [editPhotoUrl, setEditPhotoUrl] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const toggleEditSubject = (subj: string) => {
    setEditSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  // Listen for open-student-profile custom event from header
  useEffect(() => {
    const handleOpen = () => setIsProfileOpen(true);
    window.addEventListener('open-student-profile', handleOpen);
    return () => window.removeEventListener('open-student-profile', handleOpen);
  }, [setIsProfileOpen]);

  // Channel Loading Function (Strict 4-Way Matching)
  const loadChannels = useCallback(async (cId: string, bId?: string, sub?: string, lang?: string) => {
    if (!cId) return;
    setChannelsLoading(true);
    try {
      const results = await StudentService.getMatchingChannels({
        classId: cId,
        boardId: bId,
        subject: sub,
        language: lang,
      });
      setChannels(results);
    } catch (err) {
      console.error('Failed to load matching channels', err);
      setChannels([]);
    } finally {
      setChannelsLoading(false);
    }
  }, []);

  // 1. Initial Load
  useEffect(() => {
    async function initDashboard() {
      setLoading(true);
      // Reset all student data to prevent cross-session stale state
      setProfile(null);
      setStudentId('');
      setSubscriptions([]);
      setRecentLearning(null);
      setSubscribedSubjects([]);
      setAnalysisData(null);
      setAcademicHistory([]);
      setBanners([]);

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.push('/');
          return;
        }

        // Fetch taxonomy
        const [cls, bds, subs] = await Promise.all([
          TeacherService.getClasses(),
          TeacherService.getBoards(),
          TeacherService.getReferenceSubjects(),
        ]);
        setAllClasses(cls);
        setAllBoards(bds);
        setReferenceSubjects(subs);

        // Fetch profile, academic history, banners, and student ID (with no-store cache to avoid cross-user stale reads)
        const [prof, acad, hist, activeSubs, recent, analysisRes, myIdData, bannerRes] = await Promise.all([
          StudentService.getStudentProfile(user.id),
          StudentService.getStudentAcademicProfile(user.id),
          StudentService.getStudentAcademicHistory(user.id),
          StudentService.getStudentActiveSubscriptions(user.id),
          StudentService.getStudentRecentLearning(user.id),
          StudentService.getStudentAnalysisData(user.id),
          fetch('/api/student/my-id', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
          supabase.from('banners').select('*').eq('is_active', true).order('display_order', { ascending: true }),
        ]);

        if (!bannerRes.error && bannerRes.data) {
          setBanners(
            (bannerRes.data as BannerItem[]).filter((b) => doesBannerMatchPlacement(b, 'home'))
          );
        }

        const assignedStudentId = myIdData?.student_id_code || prof?.student_id_code || '';
        if (assignedStudentId) {
          setStudentId(assignedStudentId);
        }

        if (prof) {
          setProfile({
            ...prof,
            student_id_code: assignedStudentId || prof.student_id_code,
          });
          setEditName(prof.name || '');
          setEditPhone(prof.phone || '');
          setEditParentPhone(prof.parent_phone || '');
          setEditPhotoUrl(prof.photo_url || null);
          setPhotoPreview(prof.photo_url || null);
        }

        setSubscriptions(activeSubs);
        setRecentLearning(recent);
        setAnalysisData(analysisRes);
        setSubscribedSubjects(analysisRes.subjects);

        // Determine initial active class
        let initialClassId = '';
        if (acad?.class_id) {
          initialClassId = acad.class_id;
        } else if (prof?.class_id) {
          initialClassId = prof.class_id;
        } else {
          const c11 = cls.find((c) => c.name.toLowerCase().includes('11'));
          initialClassId = c11 ? c11.id : cls[0]?.id || '';
        }

        // Determine initial board
        let initialBoardId = '';
        if (acad?.board_id) {
          initialBoardId = acad.board_id;
        } else if (prof?.board_id) {
          initialBoardId = prof.board_id;
        } else {
          const cbse = bds.find((b) => b.name.toLowerCase().includes('cbse'));
          initialBoardId = cbse ? cbse.id : bds[0]?.id || '';
        }

        let initialSubjectsList: string[] = ['Physics', 'Chemistry', 'Maths'];
        if (acad?.subjects && acad.subjects.length > 0) {
          initialSubjectsList = acad.subjects;
        } else if (acad?.subject) {
          initialSubjectsList = acad.subject.split(',').map((s) => s.trim()).filter(Boolean);
        } else if (prof?.subjects && prof.subjects.length > 0) {
          initialSubjectsList = prof.subjects;
        }

        const initialSubject = initialSubjectsList[0] || 'Physics';
        const initialLang = acad?.preferred_language || prof?.preferred_language || 'English';

        setAcademicProfile(acad);
        setAcademicHistory(hist);
        setSelectedClassId(initialClassId);
        setFilterBoardId(initialBoardId);
        setFilterSubject(initialSubject);
        setFilterLanguage(initialLang);

        // Populate edit modal fields
        setEditClassId(initialClassId);
        setEditBoardId(initialBoardId);
        setEditSubject(initialSubject);
        setEditSubjects(initialSubjectsList);
        setEditLanguage(initialLang);

        // Load matching channels
        await loadChannels(initialClassId, initialBoardId, initialSubject, initialLang);
      } catch (err) {
        console.error('Error initializing student dashboard:', err);
      } finally {
        setLoading(false);
      }
    }

    initDashboard();
  }, [supabase, router, loadChannels]);

  // Handle Grade Level Change
  const handleSelectClass = async (classId: string) => {
    setSelectedClassId(classId);
    await loadChannels(classId, filterBoardId, filterSubject, filterLanguage);
  };

  // Handle Tutor Finder Callback
  const handleTutorFinderFilterChange = async (filters: TutorFinderFilters) => {
    if (filters.classId) setSelectedClassId(filters.classId);
    if (filters.boardId) setFilterBoardId(filters.boardId);
    if (filters.preferredLanguage) setFilterLanguage(filters.preferredLanguage);

    await loadChannels(
      filters.classId || selectedClassId,
      filters.boardId || filterBoardId,
      filterSubject,
      filters.preferredLanguage || filterLanguage
    );
  };

  // Overlay State for Channel Analytics
  const [selectedOverlayChannel, setSelectedOverlayChannel] = useState<{
    channel: ChannelItem | null;
    teacher: Profile | null;
    subscription: ChannelSubscription | null;
    progress: { total: number; completed: number; percentage: number };
  } | null>(null);
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);

  const openChannelDetails = (
    channel: ChannelItem,
    teacher?: Profile | null,
    subscription?: ChannelSubscription | null,
    progress?: { total: number; completed: number; percentage: number }
  ) => {
    setSelectedOverlayChannel({
      channel,
      teacher: teacher || null,
      subscription: subscription || null,
      progress: progress || { total: 0, completed: 0, percentage: 0 },
    });
    setIsOverlayOpen(true);
  };

  // Sync classId from URL searchParams
  useEffect(() => {
    const classIdFromUrl = searchParams.get('classId');
    if (classIdFromUrl && classIdFromUrl !== selectedClassId) {
      setSelectedClassId(classIdFromUrl);
      loadChannels(classIdFromUrl, filterBoardId, filterSubject, filterLanguage);
    }
  }, [searchParams, selectedClassId, filterBoardId, filterSubject, filterLanguage, loadChannels]);

  // Logout handler (Complete session & cookie wipe)
  const handleLogout = async () => {
    try {
      await performFullLogout('/?auth=login#hero-login');
    } catch (err) {
      console.error('Logout error:', err);
      window.location.replace('/?auth=login#hero-login');
    }
  };

  // Photo Upload Handlers
  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemovePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    setEditPhotoUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Copy Student ID Helper for Profile Modal
  const handleCopyStudentId = async () => {
    const idToCopy = studentId || profile?.student_id_code;
    if (!idToCopy) return;
    try {
      await navigator.clipboard.writeText(idToCopy);
      setCopiedStudentId(true);
      setTimeout(() => setCopiedStudentId(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = idToCopy;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedStudentId(true);
      setTimeout(() => setCopiedStudentId(false), 2000);
    }
  };

  // Redirect legacy parent-requests tab to home since requests are handled directly on home page
  useEffect(() => {
    if (currentTab === 'parent-requests' || currentTab === 'student-id') {
      router.replace('/student');
    }
  }, [currentTab, router]);

  // Save Profile Details
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    setProfileMessage(null);

    try {
      let finalPhotoUrl = editPhotoUrl;

      if (photoFile) {
        finalPhotoUrl = await StudentService.uploadAvatar(profile.id, photoFile);
        setEditPhotoUrl(finalPhotoUrl);
      }

      const updatedProfile = await StudentService.updateStudentProfile(profile.id, {
        name: editName,
        phone: editPhone,
        parent_phone: editParentPhone,
        photo_url: finalPhotoUrl,
        class_id: editClassId,
        board_id: editBoardId,
        preferred_language: editLanguage,
        subjects: editSubjects,
      });
      setProfile(updatedProfile);

      const primarySubject = editSubjects.length > 0 ? editSubjects.join(', ') : editSubject || 'Physics';
      const updatedAcademic = await StudentService.saveStudentAcademicProfile({
        studentId: profile.id,
        academicYear: '2026–27',
        classId: editClassId,
        boardId: editBoardId,
        subject: primarySubject,
        subjects: editSubjects,
        preferredLanguage: editLanguage,
      });
      setAcademicProfile(updatedAcademic);

      const refreshedHistory = await StudentService.getStudentAcademicHistory(profile.id);
      setAcademicHistory(refreshedHistory);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('student-profile-updated', { detail: updatedProfile }));
      }

      setSelectedClassId(editClassId);
      setFilterBoardId(editBoardId);
      setFilterSubject(editSubject);
      setFilterLanguage(editLanguage);

      await loadChannels(editClassId, editBoardId, editSubject, editLanguage);

      setProfileMessage({ type: 'success', text: 'Profile updated successfully!' });
      setTimeout(() => {
        setIsProfileOpen(false);
        setProfileMessage(null);
      }, 1200);
    } catch (err) {
      setProfileMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save profile changes.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  // Filter channels by search tutor query
  const displayedChannels = channels.filter((ch) => {
    if (!searchTutorQuery.trim()) return true;
    const query = searchTutorQuery.toLowerCase().trim();
    const nameMatch = ch.name.toLowerCase().includes(query);
    const descMatch = ch.description?.toLowerCase().includes(query) || false;
    const specMatch = (ch.specializations || []).some((s) => s.toLowerCase().includes(query));
    return nameMatch || descMatch || specMatch;
  });

  const activeClassName = allClasses.find((c) => c.id === selectedClassId)?.name || 'Class';
  const activeBoardName = allBoards.find((b) => b.id === filterBoardId)?.name || 'Board';

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-transparent text-[var(--text-dark)]">
        <Header />
        {currentTab === 'home' ? (
          <div className="flex-1">
            <div
              aria-busy="true"
              aria-label="Loading Student Dashboard"
              className="w-[92%] sm:w-[92%] md:w-[90%] max-w-[1440px] mx-auto py-6 sm:py-8 space-y-10 sm:space-y-12"
            >
              {/* Section 1 & 2: Hero Banner + Overlapping Popular Classes Skeleton */}
              <div className="relative">
                <section className="neo-container">
                  <div className="relative w-full aspect-[21/9] sm:aspect-[24/8] md:aspect-[3.2/1] min-h-[180px] sm:min-h-[220px] md:min-h-[280px] lg:min-h-[320px] rounded-[14px] overflow-hidden bg-gradient-to-br from-[#2E1070] via-[#7C3AED] to-[#C026D3] animate-pulse" />
                  <div className="absolute bottom-16 sm:bottom-20 md:bottom-24 left-0 right-0 flex items-center justify-center z-20 pointer-events-none">
                    <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white border border-[var(--border-soft)] shadow-sm">
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)]/50" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-soft)]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-soft)]" />
                    </div>
                  </div>
                </section>

                <div className="relative z-30 px-2 sm:px-6 pb-2 -mt-12 sm:-mt-14 md:-mt-16">
                  <section className="max-w-5xl mx-auto w-full neo-container p-4 sm:p-5 lg:p-6">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="h-8 w-44 rounded-xl bg-[var(--card-tint-1)] animate-pulse shrink-0" />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 flex-1 lg:max-w-3xl">
                        {[1, 2, 3].map((n) => (
                          <div
                            key={n}
                            className="px-4 py-3 sm:py-3.5 rounded-xl border border-[var(--border-soft)] bg-white shadow-sm flex items-center justify-between animate-pulse"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-lg border border-[var(--border-soft)] bg-[var(--card-tint-1)] shrink-0" />
                              <div className="h-4 w-20 rounded-md bg-[var(--card-tint-1)]" />
                            </div>
                            <div className="w-4 h-4 rounded bg-[var(--card-tint-1)]" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                </div>
              </div>

              {/* Section 4: Explore Courses Bookshelf & Grid Skeleton */}
              <section className="neo-container p-5 sm:p-8 lg:p-10 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-2 animate-pulse">
                    <div className="h-8 sm:h-9 w-72 max-w-full rounded-xl bg-[var(--card-tint-1)]" />
                    <div className="h-4 w-96 max-w-full rounded-lg bg-[var(--card-tint-1)]" />
                  </div>
                  <div className="h-9 w-36 rounded-xl border border-[var(--border-soft)] bg-white shadow-sm animate-pulse self-start sm:self-auto" />
                </div>

                <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--input-bg)] h-48 sm:h-52 flex items-end justify-center gap-2 px-6 py-5 animate-pulse">
                  {[1, 2, 3, 4, 5, 6, 7].map((book) => (
                    <div
                      key={book}
                      className={`rounded-t-md border border-[var(--border-soft)] ${
                        book === 4
                          ? 'w-20 h-36 bg-[var(--card-tint-1)]'
                          : 'w-9 sm:w-11 h-32 bg-white'
                      }`}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pb-2">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="neo-card-secondary overflow-hidden bg-white p-6 space-y-4 animate-pulse"
                    >
                      <div className="h-2 -mx-6 -mt-6 mb-4 bg-[var(--card-tint-1)] border-b border-[var(--border-soft)]" />
                      <div className="flex items-center justify-between">
                        <div className="w-14 h-14 rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)]" />
                        <div className="w-20 h-6 rounded-lg bg-[var(--card-tint-1)] border border-[var(--border-soft)]" />
                      </div>
                      <div className="space-y-2">
                        <div className="h-5 w-3/4 rounded-md bg-[var(--card-tint-1)]" />
                        <div className="h-3.5 w-1/2 rounded-md bg-[var(--card-tint-1)]" />
                      </div>
                      <div className="h-10 w-full rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)]" />
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        ) : (
          <main className="flex-1 w-[92%] sm:w-[92%] md:w-[90%] max-w-[1440px] mx-auto py-8 space-y-8">
            <div className="animate-pulse space-y-6">
              <div className="space-y-2">
                <div className="h-4 w-36 rounded-lg bg-[var(--card-tint-1)]" />
                <div className="h-9 w-72 max-w-full rounded-xl bg-white border border-[var(--border-soft)]" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-52 neo-card-secondary bg-white p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-14 rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)]" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-3/4 rounded bg-[var(--card-tint-1)]" />
                        <div className="h-3 w-1/2 rounded bg-[var(--card-tint-1)]" />
                      </div>
                    </div>
                    <div className="h-14 w-full rounded-xl bg-[var(--input-bg)] border border-[var(--border-soft)]" />
                  </div>
                ))}
              </div>
            </div>
          </main>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-[var(--text-dark)] transition-colors">
      <Header />

      <div className="flex-1">
        {currentTab === 'home' ? (
          <PrepnxStudentHome
            profile={profile}
            studentId={studentId}
            allClasses={allClasses}
            initialBanners={banners}
            initialClassId={selectedClassId}
            subscriptions={subscriptions}
            onOpenProfile={() => setIsProfileOpen(true)}
            onLogout={handleLogout}
          />
        ) : (
          <main className="w-[92%] sm:w-[92%] md:w-[90%] max-w-[1440px] mx-auto py-8 space-y-10 font-sans">
            {/* ======================================================================= */}
            {/* VIEW: TAB === 'PARENT-REQUESTS' OR TAB === 'STUDENT-ID' (FALLBACK) */}
            {/* ======================================================================= */}
            {(currentTab === 'parent-requests' || currentTab === 'student-id') && (
              <div className="space-y-6">
                <StudentParentLinkingSection
                  initialStudentId={studentId}
                  onStudentIdLoaded={(id) => setStudentId(id)}
                />
              </div>
            )}

            {/* ======================================================================= */}
            {/* VIEW B: TAB === 'SEARCH' (SEARCH TUTOR) */}
            {/* ======================================================================= */}
            {currentTab === 'search' && (
              <div className="space-y-8">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[var(--primary)] text-xs ui-eyebrow uppercase tracking-wider">
                    <Search className="w-4 h-4" />
                    <span>Search &amp; Discovery</span>
                  </div>
                  <h2 className="section-heading-fredoka text-2xl sm:text-4xl text-[var(--text-dark)]">
                    Search <span className="funky">Tutor</span>
                  </h2>
                  <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)]">
                    Find educators by channel name, or fine-tune with the Help Me Find My Tutor preference questionnaire.
                  </p>
                </div>

                {/* Channel-Name Search Bar */}
                <div className="relative max-w-3xl">
                  <div className="flex items-center rounded-xl border border-[var(--border-soft)] bg-[var(--input-bg)] p-2 shadow-sm focus-within:border-[var(--primary)] focus-within:ring-2 focus-within:ring-[#7C3AED]/20 transition-all">
                    <Search className="w-5 h-5 text-[var(--primary)] ml-3 shrink-0" />
                    <input
                      type="text"
                      value={searchTutorQuery}
                      onChange={(e) => setSearchTutorQuery(e.target.value)}
                      placeholder="Search by Channel Name (e.g. Physics Studio, Verma Classes)..."
                      className="w-full px-3 py-2 text-sm sm:text-base bg-transparent text-[var(--text-dark)] placeholder:text-[var(--text-body)]/70 focus:outline-none"
                    />
                    {searchTutorQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchTutorQuery('')}
                        className="p-1.5 text-[var(--text-body)] hover:text-[var(--primary)] mr-1"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowSearchFilter(!showSearchFilter)}
                      className="shrink-0 text-xs flex items-center gap-1.5"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--primary)]" />
                      {showSearchFilter ? 'Hide Filter' : 'Show Filter'}
                    </Button>
                  </div>
                </div>

                {/* Same Help Me Find My Tutor Filter */}
                {showSearchFilter && (
                  <HelpMeFindMyTutor
                    allClasses={allClasses}
                    allBoards={allBoards}
                    currentFilters={{
                      classId: selectedClassId,
                      boardId: filterBoardId,
                      preferredLanguage: filterLanguage,
                    }}
                    onFilterChange={handleTutorFinderFilterChange}
                  />
                )}

                {/* Filtered Channel Results */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="card-title-fredoka text-lg sm:text-xl text-[var(--text-dark)] flex items-center gap-2">
                      <span>Matched Channels</span>
                      <Badge variant="secondary" className="text-xs font-extrabold">
                        {displayedChannels.length}
                      </Badge>
                    </h3>
                    {searchTutorQuery && (
                      <span className="text-xs text-[var(--text-dark)] font-extrabold bg-white px-3 py-1 rounded-lg border border-[var(--border-soft)]">
                        Filtered by name: &ldquo;{searchTutorQuery}&rdquo;
                      </span>
                    )}
                  </div>

                  {channelsLoading ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {[1, 2].map((i) => (
                        <div key={i} className="animate-pulse h-48 neo-container p-6">
                          <div className="h-full rounded-xl bg-white border border-[var(--border-soft)]" />
                        </div>
                      ))}
                    </div>
                  ) : displayedChannels.length > 0 ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {displayedChannels.map((channel) => (
                        <div
                          key={channel.id}
                          className="neo-container p-5 sm:p-6 transition-all flex flex-col sm:flex-row items-start gap-5 sm:gap-6 group"
                        >
                          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-[var(--card-tint-1)] border border-[var(--border-soft)] shrink-0 flex items-center justify-center">
                            {channel.photo_url ? (
                              <Image
                                src={channel.photo_url}
                                alt={channel.name}
                                width={112}
                                height={112}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                unoptimized
                              />
                            ) : (
                              <Tv className="w-10 h-10 text-[var(--primary)]" />
                            )}
                          </div>

                          <div className="flex-1 flex flex-col justify-between min-w-0 w-full space-y-3">
                            <div>
                              <Link href={`/channels/${channel.id}`}>
                                <h4 className="card-title-fredoka text-lg text-[var(--text-dark)] group-hover:text-[var(--primary)] transition-colors truncate">
                                  {channel.name}
                                </h4>
                              </Link>
                              <p className="page-body text-xs mt-1 line-clamp-2">
                                {channel.description || 'Comprehensive tuition lessons and assignments.'}
                              </p>
                              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-500 mt-1.5">
                                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                <span>{channel.rating ? channel.rating.toFixed(1) : '5.0'}</span>
                                <span className="text-[var(--text-body)] font-medium">
                                  ({channel.review_count || 12} reviews)
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <Link href={`/channels/${channel.id}`}>
                                <Button variant="outline" size="sm" className="px-4">
                                  View
                                </Button>
                              </Link>
                              <Link href={`/channels/${channel.id}?action=subscribe`}>
                                <Button size="sm" className="px-5">
                                  Subscribe
                                </Button>
                              </Link>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="neo-container p-10 text-center space-y-3">
                      <div className="w-12 h-12 rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)] flex items-center justify-center mx-auto text-[var(--text-dark)]">
                        <Search className="w-6 h-6" />
                      </div>
                      <h4 className="card-title-fredoka text-lg text-[var(--text-dark)]">
                        No matching teacher channels found.
                      </h4>
                      <p className="page-body text-xs max-w-sm mx-auto">
                        Try searching with another channel name or adjusting your grade and board filters.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ======================================================================= */}
            {/* VIEW C: TAB === 'CHANNELS' (MY CHANNELS & ALL CHANNELS WITH LOCKED/SUBSCRIBED DISTINCTION) */}
            {/* ======================================================================= */}
            {currentTab === 'channels' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="section-heading-fredoka text-2xl sm:text-4xl text-[var(--text-dark)]">
                      My <span className="funky">Channels</span> &amp; Classrooms
                    </h2>
                    <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)]">
                      Access your enrolled classroom channels or discover additional verified educator channels.
                    </p>
                  </div>

                  {/* View Switcher Pills */}
                  <div className="inline-flex p-1.5 rounded-xl bg-[var(--input-bg)] border border-[var(--border-soft)] shadow-sm self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => setChannelFilterMode('all')}
                      className={`px-4 py-2 rounded-lg text-xs uppercase tracking-wider nav-ui-action transition-all cursor-pointer ${channelFilterMode === 'all'
                        ? 'bg-[image:var(--grad-button)] text-white shadow-[0_6px_16px_-4px_var(--glow)]'
                        : 'text-[var(--text-body)] hover:text-[var(--primary)]'
                        }`}
                    >
                      All Channels ({channels.length > 0 ? channels.length : subscriptions.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannelFilterMode('enrolled')}
                      className={`px-4 py-2 rounded-lg text-xs uppercase tracking-wider nav-ui-action transition-all cursor-pointer flex items-center gap-1.5 ${channelFilterMode === 'enrolled'
                        ? 'bg-[image:var(--grad-button)] text-white shadow-[0_6px_16px_-4px_var(--glow)]'
                        : 'text-[var(--text-body)] hover:text-[var(--primary)]'
                        }`}
                    >
                      <span>Enrolled</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${channelFilterMode === 'enrolled' ? 'bg-white/20 text-white' : 'bg-[var(--card-tint-1)] text-[var(--primary)] border border-[var(--border-soft)]'}`}>
                        {subscriptions.length}
                      </span>
                    </button>
                  </div>
                </div>

                {/* If Filter Mode is Enrolled: Render Enrolled Subscriptions only */}
                {channelFilterMode === 'enrolled' ? (
                  subscriptions.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {subscriptions.map(({ subscription, channel, teacher, progress }) => {
                        if (!channel) return null;
                        return (
                          <div
                            key={subscription.id}
                            className="neo-card-secondary p-6 flex flex-col justify-between space-y-4"
                          >
                            <div className="space-y-3">
                              <div className="flex items-start gap-4">
                                <div className="w-16 h-16 rounded-xl overflow-hidden bg-[var(--card-tint-1)] border border-[var(--border-soft)] shrink-0 flex items-center justify-center">
                                  {channel.photo_url ? (
                                    <Image
                                      src={channel.photo_url}
                                      alt={channel.name}
                                      width={64}
                                      height={64}
                                      className="w-full h-full object-cover"
                                      unoptimized
                                    />
                                  ) : (
                                    <Tv className="w-8 h-8 text-[var(--primary)]" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[var(--card-tint-1)] text-[var(--primary)] border border-[var(--border-soft)]">
                                      {subscription.package_type ? subscription.package_type.replace(/_/g, ' ') : 'Channel'}
                                    </span>
                                    <LiveCountdownBadge expiresAt={subscription.expires_at} variant="pill" />
                                  </div>
                                  <h3 className="card-title-fredoka text-base text-[var(--text-dark)] truncate">
                                    {channel.name}
                                  </h3>
                                  <p className="text-xs text-[var(--text-body)] truncate">
                                    By {teacher?.name || 'Educator'}
                                  </p>
                                </div>
                              </div>

                              {/* Progress & Live 28-day Access Countdown */}
                              <div className="p-3.5 rounded-xl bg-white border border-[var(--border-soft)] space-y-2">
                                <div className="flex justify-between text-xs font-semibold">
                                  <span className="text-[var(--text-body)]">Syllabus Completion</span>
                                  <span className="text-[var(--text-dark)] font-bold">
                                    {progress?.percentage || 0}%
                                  </span>
                                </div>
                                <div className="w-full h-2.5 rounded-full progress-track border border-[var(--border-soft)] overflow-hidden">
                                  <div
                                    className="h-full rounded-full progress-bar-a transition-all duration-300"
                                    style={{ width: `${Math.max(progress?.percentage || 0, 3)}%` }}
                                  />
                                </div>
                                <div className="flex items-center justify-between text-[11px] font-bold pt-1 border-t border-[var(--border-soft)]">
                                  <span className="text-[var(--text-body)]">
                                    {progress?.completed || 0}/{progress?.total || 0} activities
                                  </span>
                                  <LiveCountdownBadge expiresAt={subscription.expires_at} variant="digital" />
                                </div>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-[var(--border-soft)] flex items-center gap-2">
                              <Link href={`/channels/${channel.id}`} className="flex-1">
                                <Button size="sm" className="w-full">
                                  <span>Enter Classroom</span>
                                  <ArrowRight className="w-4 h-4 ml-1.5" />
                                </Button>
                              </Link>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => openChannelDetails(channel, teacher, subscription, progress)}
                                className="p-2 shrink-0 cursor-pointer"
                                title="View detailed learning analytics & lesson breakdown"
                              >
                                <ArrowRight className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="neo-container p-12 text-center space-y-4 max-w-xl mx-auto">
                      <div className="w-16 h-16 rounded-2xl bg-[var(--card-tint-1)] border border-[var(--border-soft)] text-[var(--text-dark)] flex items-center justify-center mx-auto">
                        <Tv className="w-8 h-8" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="card-title-fredoka text-xl text-[var(--text-dark)]">
                          No Joined Channels Yet
                        </h3>
                        <p className="page-body text-xs sm:text-sm max-w-md mx-auto">
                          You have not subscribed to any teacher channels yet. Switch to "All Channels" to explore and subscribe.
                        </p>
                      </div>
                      <div className="pt-2 flex justify-center gap-3">
                        <Button
                          size="md"
                          onClick={() => setChannelFilterMode('all')}
                          className="cursor-pointer"
                        >
                          Browse All Channels
                        </Button>
                      </div>
                    </div>
                  )
                ) : (
                  /* All Channels Mode: Shows both Subscribed (unlocked) and Locked channels with clear distinction */
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {(channels.length > 0 ? channels : subscriptions.map((s) => s.channel).filter(Boolean) as ChannelItem[]).map((channel) => {
                      const subItem = subscriptions.find((s) => s.channel?.id === channel.id || s.subscription?.channel_id === channel.id);
                      const isEnrolled = !!subItem;

                      return (
                        <div
                          key={channel.id}
                          className="neo-card-secondary p-6 flex flex-col justify-between space-y-4"
                        >
                          <div className="space-y-3">
                            <div className="flex items-start gap-4">
                              <div className="w-16 h-16 rounded-xl overflow-hidden bg-[var(--card-tint-1)] border border-[var(--border-soft)] shrink-0 flex items-center justify-center">
                                {channel.photo_url ? (
                                  <Image
                                    src={channel.photo_url}
                                    alt={channel.name}
                                    width={64}
                                    height={64}
                                    className="w-full h-full object-cover"
                                    unoptimized
                                  />
                                ) : (
                                  <Tv className="w-8 h-8 text-[var(--primary)]" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  {isEnrolled ? (
                                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                                      <Unlock className="w-3 h-3 text-[var(--success)]" />
                                      Enrolled
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--card-tint-1)] text-[var(--primary)] border border-[var(--border-soft)] flex items-center gap-1">
                                      <Lock className="w-3 h-3" />
                                      Locked
                                    </span>
                                  )}
                                </div>
                                <h3 className="card-title-fredoka text-base text-[var(--text-dark)] truncate">
                                  {channel.name}
                                </h3>
                                <p className="page-body text-xs line-clamp-2 mt-0.5">
                                  {channel.description || 'Comprehensive tuition lessons and syllabus.'}
                                </p>
                              </div>
                            </div>

                            {/* If enrolled: show progress. If locked: show 28-day subscription badge */}
                            {isEnrolled ? (
                              <div className="p-3.5 rounded-xl bg-[var(--input-bg)] border border-[var(--border-soft)] space-y-1.5">
                                <div className="flex justify-between text-xs font-semibold">
                                  <span className="text-[var(--text-body)]">Your Progress</span>
                                  <span className="text-[var(--text-dark)] font-bold">
                                    {subItem?.progress?.percentage || 0}%
                                  </span>
                                </div>
                                <div className="w-full h-2.5 rounded-full progress-track border border-[var(--border-soft)] overflow-hidden">
                                  <div
                                    className="h-full rounded-full progress-bar-b transition-all duration-300"
                                    style={{ width: `${Math.max(subItem?.progress?.percentage || 0, 3)}%` }}
                                  />
                                </div>
                              </div>
                            ) : (
                              <div className="p-3.5 rounded-xl bg-white border border-[var(--border-soft)] flex items-center justify-between text-xs">
                                <span className="text-[var(--text-body)] flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 text-[var(--primary)]" />
                                  <span>Access Period:</span>
                                </span>
                                <span className="font-bold text-[var(--text-dark)]">28 Days per cycle</span>
                              </div>
                            )}
                          </div>

                          <div className="pt-2 border-t border-[var(--border-soft)] flex items-center gap-2">
                            {isEnrolled ? (
                              <div className="flex items-center gap-2 w-full">
                                <Link href={`/channels/${channel.id}`} className="flex-1">
                                  <Button size="sm" className="w-full">
                                    <span>Enter Classroom</span>
                                    <ArrowRight className="w-4 h-4 ml-1.5" />
                                  </Button>
                                </Link>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openChannelDetails(channel, subItem?.teacher, subItem?.subscription, subItem?.progress)}
                                  className="p-2 shrink-0 cursor-pointer"
                                  title="View detailed learning analytics & lesson breakdown"
                                >
                                  <ArrowRight className="w-4 h-4" />
                                </Button>
                              </div>
                            ) : (
                              <>
                                <Link href={`/channels/${channel.id}`} className="flex-1">
                                  <Button variant="outline" size="sm" className="w-full text-xs">
                                    View
                                  </Button>
                                </Link>
                                <Link href={`/channels/${channel.id}?action=subscribe`} className="flex-1">
                                  <Button size="sm" className="w-full text-xs">
                                    Subscribe to Unlock
                                  </Button>
                                </Link>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ======================================================================= */}
            {/* VIEW D: TAB === 'ANALYSIS' */}
            {/* ======================================================================= */}
            {currentTab === 'analysis' && (() => {
              const analysisChannels = analysisData?.channels ?? [];
              const analysisSubjects = analysisData?.subjects ?? subscribedSubjects;
              const activeAnalysisCount = analysisData?.activeCount ?? subscriptions.length;
              const pastAnalysisCount = analysisData?.pastCount ?? 0;
              const totalAnalysisUnits = analysisChannels.reduce((acc, curr) => acc + (curr.progress?.total ?? 0), 0);
              const completedAnalysisUnits = analysisChannels.reduce((acc, curr) => acc + (curr.progress?.completed ?? 0), 0);
              const pendingAnalysisUnits = Math.max(0, totalAnalysisUnits - completedAnalysisUnits);
              const overallAnalysisPct =
                totalAnalysisUnits > 0 ? Math.round((completedAnalysisUnits / totalAnalysisUnits) * 100) : 0;
              const trendPoints = analysisData?.weeklyTrend ?? [];
              const quizStats = analysisData?.quizStats ?? { attemptsCount: 0, averageAccuracy: 0, passedQuizzes: 0 };

              return (
                <div className="space-y-8">
                  <div className="space-y-1">
                    <h2 className="section-heading-fredoka text-2xl sm:text-4xl text-[var(--text-dark)]">
                      Performance &amp; <span className="funky heading-accent-grad">Analysis</span>
                    </h2>
                    <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)]">
                      Detailed concept mastery, syllabus completion, and learning metrics across active and past enrolled channels.
                    </p>
                  </div>

                  {activeAnalysisCount === 0 && (
                    <div className="neo-card-secondary p-4 sm:p-5 bg-[var(--input-bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start sm:items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)] flex items-center justify-center text-[var(--primary)] shrink-0">
                          <History className="w-4 h-4" />
                        </div>
                        <p className="text-xs sm:text-sm text-[var(--text-dark)] font-semibold">
                          {pastAnalysisCount > 0
                            ? `No active channel enrollment right now — showing your saved analytics from ${pastAnalysisCount} past enrolled ${pastAnalysisCount === 1 ? 'channel' : 'channels'}.`
                            : 'You are not currently enrolled in any channel yet. Enroll in a channel to populate your live completion, quiz accuracy, and mastery metrics.'}
                        </p>
                      </div>
                      <Link href="/student?tab=channels" className="shrink-0">
                        <Button size="sm">
                          Find My Tutor
                        </Button>
                      </Link>
                    </div>
                  )}

                  {/* Full Subject Analysis, 6 Summary Cards & Visual Charts */}
                  <div className="space-y-8">
                    {/* 6 TOP-LEVEL SUMMARY CARDS */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                      <div className="p-4 neo-card-secondary">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[var(--text-body)]">Channels</span>
                          <div className="w-7 h-7 rounded-lg bg-[var(--card-tint-1)] text-[var(--primary)] flex items-center justify-center">
                            <Tv className="w-3.5 h-3.5" />
                          </div>
                        </div>
                        <div className="mt-2">
                          <span className="text-xl sm:text-2xl font-extrabold text-[var(--text-dark)]">
                            {analysisChannels.length}
                          </span>
                          <p className="text-[10px] text-[var(--text-body)] mt-0.5">
                            {activeAnalysisCount > 0 && pastAnalysisCount > 0
                              ? `${activeAnalysisCount} Active · ${pastAnalysisCount} Past`
                              : activeAnalysisCount > 0
                              ? 'Enrolled'
                              : pastAnalysisCount > 0
                              ? 'Past Enrolled'
                              : 'None yet'}
                          </p>
                        </div>
                      </div>

                      <div className="p-4 neo-card-secondary">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[var(--text-body)]">Subjects</span>
                          <div className="w-7 h-7 rounded-lg bg-[var(--card-tint-2)] text-[var(--pink)] flex items-center justify-center">
                            <Award className="w-3.5 h-3.5" />
                          </div>
                        </div>
                        <div className="mt-2">
                          <span className="text-xl sm:text-2xl font-extrabold text-[var(--text-dark)]">
                            {analysisSubjects.length}
                          </span>
                          <p className="text-[10px] text-emerald-600 font-medium mt-0.5">Tracked</p>
                        </div>
                      </div>

                      <div className="p-4 neo-card-secondary">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[var(--text-body)]">Total Lessons</span>
                          <div className="w-7 h-7 rounded-lg bg-[var(--card-tint-1)] text-[var(--primary)] flex items-center justify-center">
                            <BookOpen className="w-3.5 h-3.5" />
                          </div>
                        </div>
                        <div className="mt-2">
                          <span className="text-xl sm:text-2xl font-extrabold text-[var(--text-dark)]">
                            {totalAnalysisUnits}
                          </span>
                          <p className="text-[10px] text-[var(--text-body)] mt-0.5">Units</p>
                        </div>
                      </div>

                      <div className="p-4 neo-card-secondary">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[var(--text-body)]">Completed</span>
                          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </div>
                        </div>
                        <div className="mt-2">
                          <span className="text-xl sm:text-2xl font-extrabold text-emerald-600">
                            {completedAnalysisUnits}
                          </span>
                          <p className="text-[10px] text-emerald-700 font-medium mt-0.5">Mastered</p>
                        </div>
                      </div>

                      <div className="p-4 neo-card-secondary">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[var(--text-body)]">Pending</span>
                          <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                            <Clock className="w-3.5 h-3.5" />
                          </div>
                        </div>
                        <div className="mt-2">
                          <span className="text-xl sm:text-2xl font-extrabold text-amber-600">
                            {pendingAnalysisUnits}
                          </span>
                          <p className="text-[10px] text-amber-700 font-medium mt-0.5">Remaining</p>
                        </div>
                      </div>

                      <div className="p-4 neo-card-secondary">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[var(--text-body)]">Overall %</span>
                          <div className="w-7 h-7 rounded-lg bg-[var(--card-tint-1)] text-[var(--primary)] flex items-center justify-center">
                            <TrendingUp className="w-3.5 h-3.5" />
                          </div>
                        </div>
                        <div className="mt-2">
                          <span className="text-xl sm:text-2xl font-extrabold text-[var(--text-dark)]">
                            {overallAnalysisPct}%
                          </span>
                          <p className="text-[10px] text-emerald-600 font-medium mt-0.5">
                            {quizStats.attemptsCount > 0 ? `Quiz Avg ${quizStats.averageAccuracy}%` : 'Avg Progress'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* 3 VISUAL CHARTS: PIE/DONUT, BAR CHART, PROGRESS TREND LINE */}
                    <LearningAnalysisCharts
                      completedUnits={completedAnalysisUnits}
                      pendingUnits={pendingAnalysisUnits}
                      overallPercentage={overallAnalysisPct}
                      barTitle="Subject Mastery"
                      barItems={analysisSubjects.slice(0, 4).map((subj, idx) => ({
                        key: `${subj.channelId}-${subj.subjectName}-${idx}`,
                        label: subj.subjectName,
                        percentage: subj.percentage,
                        hasItems: subj.totalItems > 0,
                        tagText: subj.enrollmentStatus === 'past' ? '(Past)' : undefined,
                      }))}
                      barEmptyText="No subject mastery records yet."
                      barEmptyAction={
                        <Link href="/student?tab=channels">
                          <span className="text-xs font-extrabold text-[var(--primary)] underline">
                            Explore Channels
                          </span>
                        </Link>
                      }
                      barFooterText="Calculated across active & past enrolled lessons and quizzes"
                      trendPoints={trendPoints}
                      trendFooterText={`${completedAnalysisUnits} lessons mastered${
                        quizStats.attemptsCount > 0
                          ? ` · ${quizStats.attemptsCount} quiz attempts`
                          : ''
                      }`}
                      trendEmptyFooterText="Complete lessons or quizzes to plot your learning trend"
                    />

                    {/* Subject-Wise Channel Analysis Table */}
                    <ChannelAnalysisSection
                      subjects={analysisSubjects}
                      onSelectSubject={(subj) => {
                        const analysisMatch = analysisChannels.find((s) => s.channel?.id === subj.channelId);
                        const activeMatch = subscriptions.find((s) => s.channel?.id === subj.channelId);
                        const chosen = analysisMatch || activeMatch;
                        if (chosen && chosen.channel) {
                          openChannelDetails(chosen.channel, chosen.teacher, chosen.subscription, chosen.progress);
                        }
                      }}
                    />
                  </div>
                </div>
              );
            })()}
          </main>
        )}
      </div>

      {/* CHANNEL DETAILS OVERLAY */}
      <ChannelDetailsOverlay
        isOpen={isOverlayOpen}
        onClose={() => setIsOverlayOpen(false)}
        channel={selectedOverlayChannel?.channel || null}
        teacher={selectedOverlayChannel?.teacher}
        subscription={selectedOverlayChannel?.subscription}
        progress={selectedOverlayChannel?.progress}
        studentId={profile?.id}
      />

      {/* FOOTER: Prepnx Light Lavender / White Footer */}
      <PrepnxFooter />

      {/* ========================================================================= */}
      {/* MODAL 1: STUDENT PROFILE & ACADEMIC TIMELINE EDIT PANEL */}
      {/* ========================================================================= */}
      {isProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="neo-container w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 rounded-t-[14px] border-b border-[var(--border-soft)] bg-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[var(--card-tint-1)] border border-[var(--border-soft)] flex items-center justify-center text-[var(--text-dark)]">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="section-heading-fredoka text-xl text-[var(--text-dark)]">
                    My Profile
                  </h2>
                  <p className="font-subheading text-xs font-medium text-[var(--text-body)]">
                    Manage your personal profile, academic context, and account credentials
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsProfileOpen(false)}
                className="p-1.5 rounded-xl border border-[var(--border-soft)] bg-white text-[var(--text-dark)] hover:bg-[var(--card-tint-1)] cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {profileMessage && (
                <div
                  className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 border border-[var(--border-soft)] ${profileMessage.type === 'success'
                    ? 'bg-emerald-50 text-emerald-950'
                    : 'bg-red-50 text-red-950'
                    }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{profileMessage.text}</span>
                </div>
              )}

              {/* Profile Photo (File Upload) */}
              <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl border border-[var(--border-soft)] bg-white">
                <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-[var(--card-tint-1)] border border-[var(--border-soft)] flex items-center justify-center shrink-0">
                  {photoPreview ? (
                    <Image
                      src={photoPreview}
                      alt="Student Preview"
                      width={80}
                      height={80}
                      className="w-full h-full object-cover"
                      unoptimized
                    />
                  ) : (
                    <User className="w-10 h-10 text-[var(--text-dark)]" />
                  )}
                </div>

                <div className="space-y-2 text-center sm:text-left flex-1">
                  <div className="text-xs uppercase tracking-wider font-ui font-semibold text-[var(--text-dark)]">
                    Profile Photo (File Upload)
                  </div>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <input
                      ref={fileInputRef}
                      id="student-photo-file"
                      name="student-photo-file"
                      aria-label="Upload genuine profile photo"
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-[var(--text-dark)]" />
                      {photoPreview ? 'Replace Photo' : 'Upload Photo'}
                    </Button>
                    {photoPreview && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleRemovePhoto}
                        className="text-xs text-red-600 hover:bg-red-50 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </Button>
                    )}
                  </div>
                  <p className="text-[11px] font-medium text-[var(--text-body)]">
                    JPG, PNG or WEBP. Upload genuine profile picture.
                  </p>
                </div>
              </div>

              {/* Editable Profile Fields */}
              <form id="student-profile-form" onSubmit={handleSaveProfile} className="space-y-4">
                {/* Permanent Student ID (Cannot be changed) */}
                <div className="flex flex-col gap-1.5 p-3.5 rounded-xl border border-[var(--border-soft)] bg-white">
                  <div className="flex items-center justify-between">
                    <label htmlFor="student-profile-id" className="text-xs font-ui font-semibold uppercase tracking-wider text-[var(--text-dark)] flex items-center gap-1.5">
                      <IdCard className="w-4 h-4 text-[var(--primary)]" />
                      <span>Student ID</span>
                    </label>
                    <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider bg-white">
                      Cannot be changed
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="student-profile-id"
                      name="student_id"
                      type="text"
                      disabled
                      readOnly
                      value={studentId || profile?.student_id_code || 'Loading ID...'}
                      className="neo-input w-full px-3.5 py-2 text-sm font-mono font-bold tracking-wider cursor-not-allowed select-all"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCopyStudentId}
                      disabled={!studentId && !profile?.student_id_code}
                      className="shrink-0 text-xs flex items-center gap-1.5 px-3 py-2 cursor-pointer"
                      title="Copy Student ID"
                    >
                      {copiedStudentId ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[var(--text-dark)]" />
                          <span>Copy</span>
                        </>
                      )}
                    </Button>
                  </div>
                  <p className="text-[11px] font-medium text-[var(--text-body)]">
                    Official permanent student identifier. It cannot be altered and is used by parents to connect.
                  </p>
                </div>

                <Input
                  label="Full Name"
                  id="student-full-name"
                  name="name"
                  type="text"
                  required
                  autoComplete="name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Enter full name"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Phone Number"
                    id="student-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="+91 9876543210"
                  />
                  <Input
                    label="Parent Mobile Number"
                    id="student-parent-phone"
                    name="parent_phone"
                    type="tel"
                    autoComplete="tel"
                    value={editParentPhone}
                    onChange={(e) => setEditParentPhone(e.target.value)}
                    placeholder="+91 9123456780"
                  />
                </div>

                {/* COMBINED ACCOUNT SETTINGS & CREDENTIALS SECTION */}
                <div className="p-4 rounded-xl border border-[var(--border-soft)] bg-white space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-ui font-semibold uppercase tracking-wider text-[var(--text-dark)]">
                      <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
                      <span>Account Settings &amp; Security</span>
                    </div>
                    <Badge variant="outline" className="text-[10px] font-bold bg-white">
                      Verified Prepnx Account
                    </Badge>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="student-email" className="text-xs font-ui font-semibold uppercase tracking-wider text-[var(--text-dark)]">
                      Email Address (Login Credential)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="student-email"
                        name="email"
                        type="email"
                        disabled
                        readOnly
                        autoComplete="email"
                        value={profile?.email || ''}
                        className="neo-input w-full px-3.5 py-2 text-sm font-medium cursor-not-allowed"
                      />
                      <Badge className="shrink-0 text-[10px] py-1 bg-emerald-50 text-emerald-800 border border-[var(--border-soft)] font-bold">
                        Verified
                      </Badge>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="p-2.5 rounded-xl bg-white border border-[var(--border-soft)] space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-body)]">Account Type</span>
                      <p className="text-xs font-ui font-semibold text-[var(--text-dark)] capitalize">{profile?.role || 'Student'}</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-[var(--border-soft)] space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-body)]">Account Status</span>
                      <p className="text-xs font-ui font-semibold text-emerald-700 flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                        <span>Active</span>
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] font-medium text-[var(--text-body)] leading-relaxed">
                    Login credentials and session authentication are managed securely via Prepnx Authentication. To change your password, use the Forgot Password option on sign-in.
                  </p>
                </div>

                {/* Academic Preferences */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="student-class" className="text-xs font-ui font-semibold uppercase tracking-wider text-[var(--text-dark)]">
                      Class
                    </label>
                    <select
                      id="student-class"
                      name="class"
                      value={editClassId}
                      onChange={(e) => setEditClassId(e.target.value)}
                      className="neo-input w-full px-3 py-2 text-sm"
                    >
                      {allClasses.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="student-board" className="text-xs font-ui font-semibold uppercase tracking-wider text-[var(--text-dark)]">
                      Educational Board
                    </label>
                    <select
                      id="student-board"
                      name="board"
                      value={editBoardId}
                      onChange={(e) => setEditBoardId(e.target.value)}
                      className="neo-input w-full px-3 py-2 text-sm"
                    >
                      {allBoards.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-ui font-semibold uppercase tracking-wider text-[var(--text-dark)]">
                      Subject of the Year (Multiple Selections Supported)
                    </label>
                    <span className="text-[11px] text-[var(--text-body)] font-bold">
                      {editSubjects.length} selected
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 p-2 rounded-xl border border-[var(--border-soft)] bg-white min-h-[42px] items-center">
                    {editSubjects.length === 0 ? (
                      <span className="text-xs text-[var(--text-body)] italic">No subjects selected. Click pills below to add.</span>
                    ) : (
                      editSubjects.map((subj) => (
                        <span
                          key={subj}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-[var(--card-tint-1)] text-[var(--text-dark)] border border-[var(--border-soft)]"
                        >
                          <span>{subj}</span>
                          <button
                            type="button"
                            onClick={() => toggleEditSubject(subj)}
                            className="hover:text-red-500 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1.5 rounded-xl border border-[var(--border-soft)] bg-white">
                    {ALL_RELEVANT_SUBJECTS.map((subj) => {
                      const isSelected = editSubjects.includes(subj);
                      return (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => toggleEditSubject(subj)}
                          className={`px-2.5 py-1 rounded-lg text-xs transition-all cursor-pointer border-2 ${isSelected
                            ? 'bg-[image:var(--grad-button)] text-white border-transparent shadow-[0_4px_12px_-2px_var(--glow)] font-bold'
                            : 'bg-[var(--card-bg)] text-[var(--text-body)] border-[var(--border-soft)] hover:border-[var(--primary-light)] hover:bg-[var(--card-tint-1)]/50 font-semibold'
                            }`}
                        >
                          {isSelected ? `✓ ${subj}` : `+ ${subj}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="student-language" className="text-xs font-ui font-semibold uppercase tracking-wider text-[var(--text-dark)]">
                    Preferred Study Language
                  </label>
                  <select
                    id="student-language"
                    name="language"
                    value={editLanguage}
                    onChange={(e) => setEditLanguage(e.target.value)}
                    className="neo-input w-full px-3 py-2 text-sm"
                  >
                    {DEFAULT_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
              </form>

              {/* Academic Timeline / History */}
              <div className="p-4 rounded-xl border border-[var(--border-soft)] bg-white space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-ui font-semibold uppercase tracking-wider text-[var(--text-dark)]">
                  <History className="w-3.5 h-3.5 text-[var(--primary)]" />
                  Academic History Timeline
                </div>
                {academicHistory.length > 0 ? (
                  <div className="space-y-2">
                    {academicHistory.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between text-xs p-2.5 rounded-lg border border-[var(--border-soft)] bg-white"
                      >
                        <div>
                          <span className="kpi-number text-[var(--text-dark)] mr-2">
                            {h.academic_year}
                          </span>
                          <span className="text-[var(--text-body)] font-medium">
                            {h.class?.name || 'Class'} • {h.board?.name || 'Board'} • {h.subject} ({h.preferred_language})
                          </span>
                        </div>
                        {h.is_current && (
                          <Badge className="text-[10px] py-0.5 bg-[var(--card-tint-1)] text-[var(--text-dark)] font-bold border border-[var(--border-soft)]">
                            Active
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs font-medium text-[var(--text-body)]">
                    Current active academic context: 2026–27. Historical records will be retained year-by-year.
                  </p>
                )}
              </div>
            </div>

            {/* Modal Footer (Pinned, Non-Scrolling, High Contrast) */}
            <div className="px-6 py-4 border-t border-[var(--border-soft)] bg-white flex items-center justify-between gap-3 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="text-xs text-red-600 hover:bg-red-50 flex items-center gap-1.5 cursor-pointer font-bold"
                title="Log out of your account"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </Button>
              <div className="flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsProfileOpen(false)}
                  className="cursor-pointer"
                >
                  Cancel
                </Button>
                <button
                  type="submit"
                  form="student-profile-form"
                  disabled={savingProfile}
                  className="neo-button px-6 py-2.5 text-xs sm:text-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {savingProfile ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      <span>Saving Updates…</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[var(--primary)]" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StudentDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-transparent text-[var(--text-dark)]">
          <div className="text-center space-y-2 neo-card-secondary px-6 py-4">
            <div className="w-8 h-8 rounded-full border-2 border-[var(--border-soft)] border-t-[var(--primary)] animate-spin mx-auto" />
            <p className="text-xs font-ui font-semibold uppercase tracking-wider">Loading Student Dashboard...</p>
          </div>
        </div>
      }
    >
      <StudentDashboardContent />
    </Suspense>
  );
}
