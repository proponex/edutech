'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import {
  GraduationCap,
  BookOpen,
  ArrowRight,
  ChevronRight,
  Play,
  Clock,
  Atom,
} from 'lucide-react';
import { Profile, ChannelItem, ClassItem, BannerItem, ChannelSubscription } from '@/types';
import { DEFAULT_CLASSES } from '@/lib/teacher-service';
import { doesBannerMatchPlacement } from '@/lib/banner-placement';
import { SemicircularBookshelf } from '@/components/student/SemicircularBookshelf';
import { SelectedClassCourses } from '@/components/student/SelectedClassCourses';
import {
  ClassChannelWithMeta,
  doesChannelMatchClass,
} from '@/components/student/bookshelf-theme';

interface PrepnxStudentHomeProps {
  profile: Profile | null;
  studentId: string;
  allClasses: ClassItem[];
  initialBanners?: BannerItem[];
  initialClassId?: string;
  subscriptions?: {
    subscription: ChannelSubscription;
    channel: ChannelItem | null;
  }[];
  onOpenProfile: () => void;
  onLogout: () => void;
}

interface WatchHistoryItem {
  id: string; // videoId
  title: string;
  subject_name: string;
  duration_seconds: number | null;
  channel_id: string;
  channel_name: string;
  class_name: string;
  thumbnail_url: string | null;
  progress_percent: number;
  watched_seconds?: number;
  updated_at?: string;
}

interface RawHomeChannelRow {
  id: string;
  teacher_id: string;
  class_id: string | null;
  name: string;
  description: string | null;
  photo_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  class?: { id: string; name: string; display_order: number } | null;
  channel_classes?: Array<{ class_id: string }> | null;
  channel_specializations?: Array<{ subject_name: string }> | null;
}

function findInitialClass(
  availableClasses: ClassItem[],
  initialClassId?: string,
  profileClassId?: string | null
): ClassItem | null {
  if (availableClasses.length === 0) return null;
  if (initialClassId) {
    const byInitial = availableClasses.find((c) => c.id === initialClassId);
    if (byInitial) return byInitial;
  }
  if (profileClassId) {
    const byProfile = availableClasses.find((c) => c.id === profileClassId);
    if (byProfile) return byProfile;
  }
  const c12 = availableClasses.find((c) => c.name.toLowerCase().includes('12'));
  return c12 || availableClasses[availableClasses.length - 1] || availableClasses[0];
}

export function PrepnxStudentHome({
  profile,
  allClasses,
  initialBanners,
  initialClassId,
  subscriptions = [],
}: PrepnxStudentHomeProps) {
  const supabase = createClient();

  // Dynamic database classes ordered cleanly (never hardcoded)
  const availableClasses = useMemo(() => {
    const active = (allClasses || []).filter((c) => c.is_active !== false);
    const source = active.length > 0 ? active : DEFAULT_CLASSES;
    return [...source].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
  }, [allClasses]);

  // 1. Banners from Supabase database filtered strictly for Student Home Page
  const [banners, setBanners] = useState<BannerItem[]>(() =>
    (initialBanners ?? []).filter((b) => doesBannerMatchPlacement(b, 'home'))
  );
  const [bannersLoading, setBannersLoading] = useState<boolean>(() => initialBanners === undefined);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);
  const autoResumeTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Manual dot selection: switches slide, pauses auto-slide for 5 seconds, then resumes automatically
  const handleDotClick = (idx: number) => {
    setHeroSlideIdx(idx);
    setIsHeroPaused(true);
    if (autoResumeTimerRef.current) {
      clearTimeout(autoResumeTimerRef.current);
    }
    autoResumeTimerRef.current = setTimeout(() => {
      setIsHeroPaused(false);
    }, 5000);
  };

  useEffect(() => {
    return () => {
      if (autoResumeTimerRef.current) {
        clearTimeout(autoResumeTimerRef.current);
      }
    };
  }, []);

  // 2. 3D Bookshelf & Dynamic Class Courses State
  const initialClassItem = useMemo(
    () => findInitialClass(availableClasses, initialClassId, profile?.class_id),
    [availableClasses, initialClassId, profile?.class_id]
  );
  const [focusState, setFocusState] = useState<{ id: string; prevId: string }>(() => {
    const startId = initialClassItem?.id || '';
    return { id: startId, prevId: startId };
  });
  const [selectedClassId, setSelectedClassId] = useState<string>(() => initialClassItem?.id || '');
  const [clickPop, setClickPop] = useState<{ classId: string; pulse: number }>({
    classId: '',
    pulse: 0,
  });

  const [selectedCourses, setSelectedCourses] = useState<ClassChannelWithMeta[]>([]);
  const [coursesLoading, setCoursesLoading] = useState<boolean>(true);
  const [courseCountsByClassId, setCourseCountsByClassId] = useState<Record<string, number>>({});

  // Refs for unmount and stale-request cancellation
  const mountedRef = useRef(true);
  const latestCourseRequestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const focusedClassId = useMemo(() => {
    if (focusState.id && availableClasses.some((c) => c.id === focusState.id)) {
      return focusState.id;
    }
    return initialClassItem?.id || '';
  }, [availableClasses, focusState.id, initialClassItem?.id]);

  const prevFocusedClassId = useMemo(() => {
    if (focusState.prevId && availableClasses.some((c) => c.id === focusState.prevId)) {
      return focusState.prevId;
    }
    return focusedClassId;
  }, [availableClasses, focusState.prevId, focusedClassId]);

  const focusedIndex = useMemo(() => {
    const idx = availableClasses.findIndex((c) => c.id === focusedClassId);
    return idx >= 0 ? idx : 0;
  }, [availableClasses, focusedClassId]);

  const prevFocusedIndex = useMemo(() => {
    const idx = availableClasses.findIndex((c) => c.id === prevFocusedClassId);
    return idx >= 0 ? idx : focusedIndex;
  }, [availableClasses, prevFocusedClassId, focusedIndex]);

  const selectedClass = useMemo(() => {
    if (selectedClassId) {
      const matched = availableClasses.find((c) => c.id === selectedClassId);
      if (matched) return matched;
    }
    return initialClassItem || availableClasses[0] || null;
  }, [availableClasses, selectedClassId, initialClassItem]);

  // Fast active subscription channel-ID set for preserving Paid/Subscribed indicators
  const activeSubscribedChannelIds = useMemo(() => {
    const set = new Set<string>();
    const now = new Date();
    for (const item of subscriptions) {
      const sub = item.subscription;
      if (!sub) continue;
      const notExpired = !sub.expires_at || new Date(sub.expires_at) > now;
      if (sub.status === 'active' && notExpired && sub.channel_id) {
        set.add(sub.channel_id);
      }
    }
    return set;
  }, [subscriptions]);

  // Fetch active courses strictly for the selected class (race-safe with monotonic request ID)
  const fetchCoursesForClass = useCallback(
    async (targetClass: ClassItem) => {
      const reqId = ++latestCourseRequestIdRef.current;
      setCoursesLoading(true);

      try {
        const { data: rawChannels, error } = await supabase
          .from('channels')
          .select(`
            id, teacher_id, class_id, name, description, photo_url, is_active, created_at, updated_at,
            class:classes(id, name, display_order),
            channel_classes(class_id),
            channel_specializations(subject_name)
          `)
          .eq('is_active', true)
          .order('created_at', { ascending: false });

        if (!mountedRef.current || reqId !== latestCourseRequestIdRef.current) return;

        if (error || !rawChannels) {
          setSelectedCourses([]);
          setCoursesLoading(false);
          return;
        }

        const matchedRaw = (rawChannels as unknown as RawHomeChannelRow[]).filter((ch) =>
          doesChannelMatchClass(ch, targetClass)
        );

        const teacherIds = Array.from(
          new Set(matchedRaw.map((ch) => ch.teacher_id).filter(Boolean))
        );
        const channelIds = matchedRaw.map((ch) => ch.id);

        const teacherNameMap: Record<string, string> = {};
        const minPricingMap: Record<string, number> = {};

        if (teacherIds.length > 0 && channelIds.length > 0) {
          const [teachersRes, pricingRes] = await Promise.all([
            supabase.from('teachers').select('id, name').in('id', teacherIds),
            supabase
              .from('teacher_content_pricing')
              .select('channel_id, scope, amount_paise, is_active')
              .in('channel_id', channelIds)
              .eq('is_active', true),
          ]);

          if (!mountedRef.current || reqId !== latestCourseRequestIdRef.current) return;

          if (!teachersRes.error && teachersRes.data) {
            for (const t of teachersRes.data as Array<{ id: string; name: string }>) {
              if (t.id && t.name) {
                teacherNameMap[t.id] = t.name;
              }
            }
          }

          if (!pricingRes.error && pricingRes.data) {
            for (const p of pricingRes.data as Array<{
              channel_id: string;
              amount_paise: number;
            }>) {
              const paise = Number(p.amount_paise);
              if (p.channel_id && paise > 0) {
                const studentPaise = Math.round(paise * 1.2);
                const prevMin = minPricingMap[p.channel_id];
                if (prevMin === undefined || studentPaise < prevMin) {
                  minPricingMap[p.channel_id] = studentPaise;
                }
              }
            }
          }
        }

        const enriched: ClassChannelWithMeta[] = matchedRaw.map((ch) => {
          const specs = (ch.channel_specializations || []).map((s) => s.subject_name);
          const minStudentPaise = minPricingMap[ch.id] ?? null;

          return {
            id: ch.id,
            teacher_id: ch.teacher_id,
            class_id: ch.class_id || undefined,
            class: ch.class
              ? {
                  id: ch.class.id,
                  name: ch.class.name,
                  display_order: ch.class.display_order,
                  is_active: true,
                }
              : undefined,
            name: ch.name,
            description: ch.description || '',
            photo_url: ch.photo_url,
            is_active: ch.is_active,
            created_at: ch.created_at,
            updated_at: ch.updated_at,
            specializations: specs,
            teacherName: teacherNameMap[ch.teacher_id] || 'Prepnx Faculty',
            minStudentMonthlyPaise: minStudentPaise,
            hasPaidPlan: minStudentPaise !== null && minStudentPaise > 0,
            isSubscribed: activeSubscribedChannelIds.has(ch.id),
          };
        });

        if (!mountedRef.current || reqId !== latestCourseRequestIdRef.current) return;
        setSelectedCourses(enriched);
      } catch {
        if (!mountedRef.current || reqId !== latestCourseRequestIdRef.current) return;
        setSelectedCourses([]);
      } finally {
        if (mountedRef.current && reqId === latestCourseRequestIdRef.current) {
          setCoursesLoading(false);
        }
      }
    },
    [supabase, activeSubscribedChannelIds]
  );

  // Compute course counts per class across active DB channels (populates book inside-page stamps)
  useEffect(() => {
    let ignore = false;
    async function loadClassCourseCounts() {
      try {
        const { data, error } = await supabase
          .from('channels')
          .select('id, name, class_id, class:classes(id, name), channel_classes(class_id)')
          .eq('is_active', true);

        if (ignore || error || !data) return;

        const counts: Record<string, number> = {};
        for (const cls of availableClasses) {
          counts[cls.id] = 0;
        }

        for (const ch of data as unknown as RawHomeChannelRow[]) {
          for (const cls of availableClasses) {
            if (doesChannelMatchClass(ch, cls)) {
              counts[cls.id] = (counts[cls.id] || 0) + 1;
            }
          }
        }
        setCourseCountsByClassId(counts);
      } catch {
        // Non-blocking metadata
      }
    }
    if (availableClasses.length > 0) {
      loadClassCourseCounts();
    }
    return () => {
      ignore = true;
    };
  }, [availableClasses, supabase]);

  // Initial course load when selectedClass becomes available
  const hasLoadedInitialCoursesRef = useRef(false);
  useEffect(() => {
    if (selectedClass && !hasLoadedInitialCoursesRef.current) {
      hasLoadedInitialCoursesRef.current = true;
      fetchCoursesForClass(selectedClass);
    }
  }, [selectedClass, fetchCoursesForClass]);

  // Update centered book highlight cleanly as the user scrolls horizontally across the shelf
  const handleScrollFocusChange = useCallback(
    (classItem: ClassItem) => {
      setFocusState((prev) =>
        prev.id === classItem.id
          ? prev
          : { id: classItem.id, prevId: prev.id || focusedClassId }
      );
    },
    [focusedClassId]
  );

  const triggerBookClickPopup = useCallback((classId: string) => {
    setClickPop((prev) => ({ classId, pulse: prev.pulse + 1 }));
  }, []);

  // User clicks front centered book: select class and trigger click pop-up animation
  const handleCenterBookClick = useCallback(
    (classItem: ClassItem) => {
      setFocusState((prev) => ({ id: classItem.id, prevId: prev.id || focusedClassId }));
      setSelectedClassId(classItem.id);
      triggerBookClickPopup(classItem.id);
      fetchCoursesForClass(classItem);
    },
    [fetchCoursesForClass, focusedClassId, triggerBookClickPopup]
  );

  // User clicks any standing book on the shelf: focus & select immediately; shelf arrival triggers click pop-up
  const handleAdjacentBookClick = useCallback(
    (classItem: ClassItem) => {
      setFocusState((prev) => ({ id: classItem.id, prevId: prev.id || focusedClassId }));
      setSelectedClassId(classItem.id);
      fetchCoursesForClass(classItem);
    },
    [fetchCoursesForClass, focusedClassId]
  );

  const handleClickedBookSettled = useCallback(
    (classItem: ClassItem) => {
      triggerBookClickPopup(classItem.id);
    },
    [triggerBookClickPopup]
  );

  // 3. Watch History State
  const [lastWatched, setLastWatched] = useState<WatchHistoryItem | null>(null);

  // Sync active banners from Supabase (prevents flashing stale/deleted default images)
  useEffect(() => {
    let ignore = false;
    async function loadBanners() {
      try {
        const { data, error } = await supabase
          .from('banners')
          .select('*')
          .eq('is_active', true)
          .order('display_order', { ascending: true });

        if (!ignore && !error && data) {
          setBanners((data as BannerItem[]).filter((b) => doesBannerMatchPlacement(b, 'home')));
        }
      } catch {
        if (!ignore && initialBanners === undefined) {
          setBanners([]);
        }
      } finally {
        if (!ignore) {
          setBannersLoading(false);
        }
      }
    }
    loadBanners();
    return () => {
      ignore = true;
    };
  }, [supabase, initialBanners]);

  // Banner Carousel auto-rotation (every 4 seconds, pauses on hover, only when slides.length > 1)
  useEffect(() => {
    const slides = banners;
    if (slides.length <= 1 || isHeroPaused) return;

    const interval = setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % slides.length);
    }, 4000);

    return () => clearInterval(interval);
  }, [banners, isHeroPaused]);

  // Load student watch history strictly for the authenticated student
  useEffect(() => {
    let ignore = false;
    const targetUserId = profile?.id;

    if (!targetUserId) {
      return;
    }

    async function loadWatchHistory() {
      try {
        // Check student_content_progress strictly for the current authenticated student UUID
        const { data: progressData, error: pErr } = await supabase
          .from('student_content_progress')
          .select('content_id, channel_id, progress_percent, watched_seconds, updated_at')
          .eq('student_id', targetUserId)
          .eq('content_type', 'video')
          .order('updated_at', { ascending: false })
          .limit(1);

        if (!ignore && !pErr && progressData && progressData.length > 0) {
          const rec = progressData[0];
          const { data: vData, error: vErr } = await supabase
            .from('videos')
            .select('id, title, subject_name, duration_seconds, channel_id, thumbnail_url, channel:channels(id, name, photo_url, class_id, class:classes(id, name))')
            .eq('id', rec.content_id)
            .maybeSingle();

          if (!ignore && !vErr && vData) {
            const ch = vData.channel as unknown as {
              name?: string;
              photo_url?: string | null;
              class?: { name?: string } | null;
            } | null;
            setLastWatched({
              id: vData.id,
              title: vData.title,
              subject_name: vData.subject_name || 'General Subject',
              duration_seconds: vData.duration_seconds,
              channel_id: vData.channel_id,
              channel_name: ch?.name || 'Academic Channel',
              class_name: ch?.class?.name || 'Class 12',
              thumbnail_url: vData.thumbnail_url || ch?.photo_url || null,
              progress_percent: rec.progress_percent || 0,
              watched_seconds: rec.watched_seconds,
              updated_at: rec.updated_at,
            });
            return;
          }
        }

        // STRICT ISOLATION: If student has not watched any videos, watch history is null.
        if (!ignore) {
          setLastWatched(null);
        }
      } catch (err) {
        console.error('Error loading watch history:', err);
        if (!ignore) setLastWatched(null);
      }
    }

    loadWatchHistory();
    return () => {
      ignore = true;
    };
  }, [profile?.id, supabase]);

  // Top 3 dynamic Popular Classes mapped from real DB classes
  const popularClasses = useMemo(() => {
    const preferredOrder = ['class 12', 'class 11', 'class 10'];
    const picked: ClassItem[] = [];
    for (const target of preferredOrder) {
      const found = availableClasses.find((c) => c.name.toLowerCase().trim() === target);
      if (found) picked.push(found);
    }
    if (picked.length < 3) {
      for (let i = availableClasses.length - 1; i >= 0 && picked.length < 3; i--) {
        const candidate = availableClasses[i];
        if (!picked.some((p) => p.id === candidate.id)) {
          picked.push(candidate);
        }
      }
    }
    return picked;
  }, [availableClasses]);

  // Popular class click: Scrolls smoothly to bookshelf, rotates to class, selects book & plays popup
  const handleSelectPopularClass = (classItem: ClassItem) => {
    const elem = document.getElementById('explore-courses');
    if (elem) {
      elem.scrollIntoView({ behavior: 'smooth' });
    }
    if (classItem.id === focusedClassId) {
      handleCenterBookClick(classItem);
      return;
    }
    handleAdjacentBookClick(classItem);
  };

  const safeSlideIdx = banners.length > 0 ? heroSlideIdx % banners.length : 0;
  const currentBanner = banners.length > 0 ? banners[safeSlideIdx] : null;
  const showBannerSection = bannersLoading || currentBanner !== null;

  const firstClassName = availableClasses[0]?.name || 'Foundation';
  const lastClassName = availableClasses[availableClasses.length - 1]?.name || 'Class 12';

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '0:43';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div className="w-[92%] sm:w-[92%] md:w-[90%] max-w-[1440px] mx-auto py-6 sm:py-8 space-y-10 sm:space-y-12 text-[var(--text-dark)] font-sans">
      {/* ========================================================================= */}
      {/* SECTION 1 & 2: HERO BANNER + OVERLAYING POPULAR CLASSES                   */}
      {/* ========================================================================= */}
      <div className="relative">
        {/* SECTION 1: HERO BANNER */}
        {showBannerSection && (
          <section
            aria-label="Hero Promotion Banner"
            onMouseEnter={() => setIsHeroPaused(true)}
            onMouseLeave={() => setIsHeroPaused(false)}
            className="neo-container transition-all duration-300"
          >
            {/* Full-width Responsive Banner Image or Loading Skeleton */}
            <div className="relative w-full aspect-[21/9] sm:aspect-[24/8] md:aspect-[3.2/1] min-h-[180px] sm:min-h-[220px] md:min-h-[280px] lg:min-h-[320px] rounded-[14px] overflow-hidden bg-gradient-to-br from-[#2E1070] via-[#7C3AED] to-[#C026D3]">
              {!currentBanner ? (
                <div
                  aria-label="Loading banner"
                  className="w-full h-full animate-brand-shimmer"
                />
              ) : currentBanner.button_link ? (
                <Link
                  href={currentBanner.button_link}
                  className="block w-full h-full relative cursor-pointer group"
                  title={currentBanner.title || 'Educational Banner'}
                >
                  <Image
                    src={currentBanner.image_url}
                    alt={currentBanner.title || 'EduTech Learning Banner'}
                    fill
                    priority
                    sizes="100vw"
                    className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.01]"
                    unoptimized
                  />
                </Link>
              ) : (
                <Image
                  src={currentBanner.image_url}
                  alt={currentBanner.title || 'EduTech Learning Banner'}
                  fill
                  priority
                  sizes="100vw"
                  className="w-full h-full object-cover object-center"
                  unoptimized
                />
              )}
            </div>

            {/* Carousel Indicator Dots Overlay on Poster Bottom Center - Circular Dots Container */}
            {banners.length >= 1 && (
              <div className="absolute bottom-16 sm:bottom-20 md:bottom-24 left-0 right-0 flex items-center justify-center z-20 pointer-events-none">
                <div className="pointer-events-auto inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white border border-[var(--border-soft)] shadow-sm transition-all">
                  {banners.map((_, idx) => {
                    const isCurrent = safeSlideIdx === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleDotClick(idx)}
                        disabled={banners.length <= 1}
                        aria-label={`Banner slide ${idx + 1}`}
                        title={`Slide ${idx + 1} of ${banners.length}`}
                        className={`w-2.5 h-2.5 rounded-full transition-transform duration-200 ${
                          banners.length <= 1 ? 'cursor-default' : 'cursor-pointer'
                        } ${
                          isCurrent
                            ? 'bg-[var(--primary)] scale-125'
                            : 'bg-[var(--border-soft)] hover:bg-[var(--primary-light)]'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* SECTION 2: POPULAR CLASSES - 50% OVERLAY ON SLIDE WHEN BANNER IS VISIBLE */}
        <div
          className={`relative z-30 px-2 sm:px-6 pb-2 ${
            showBannerSection ? '-mt-12 sm:-mt-14 md:-mt-16' : ''
          }`}
        >
          <section
            aria-label="Popular Classes"
            className="max-w-5xl mx-auto w-full neo-container p-4 sm:p-5 lg:p-6"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Heading */}
              <div className="flex items-center justify-between lg:justify-start gap-3 shrink-0">
                <h2 className="section-heading-fredoka text-2xl sm:text-3xl text-[var(--text-dark)] tracking-tight flex items-center gap-2">
                  <span>Popular <span className="funky heading-accent-grad">Classes</span></span>
                </h2>
                <Link
                  href="/student?tab=channels"
                  className="text-xs font-extrabold text-[var(--primary)] hover:text-[var(--magenta)] underline flex items-center gap-1 group lg:hidden"
                >
                  <span>View all</span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>

              {/* 3 Prominent Class Cards (Horizontal Grid on Larger Screens) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 flex-1 lg:max-w-3xl">
                {popularClasses.map((popCls, idx) => {
                  const isActive = selectedClass?.id === popCls.id;
                  const PopIcon =
                    idx === 0 ? GraduationCap : idx === 1 ? BookOpen : Atom;
                  return (
                    <button
                      key={popCls.id}
                      type="button"
                      onClick={() => handleSelectPopularClass(popCls)}
                      className={`group flex items-center justify-between px-4 py-3 sm:py-3.5 rounded-xl border transition-all duration-150 cursor-pointer text-left hover:-translate-y-0.5 ${
                        isActive
                          ? 'bg-[image:var(--grad-card)] border-[var(--primary)] text-[var(--text-dark)] shadow-[0_6px_18px_-4px_var(--glow)]'
                          : 'bg-[var(--card-bg)] border-[var(--border-soft)] text-[var(--text-dark)] shadow-xs hover:bg-[var(--card-tint-1)]/50 hover:border-[var(--primary-light)] hover:shadow-[0_8px_20px_var(--glow)]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-lg border border-[var(--border-soft)] flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? 'bg-[image:var(--grad-button)] text-white border-transparent'
                              : 'bg-[var(--card-tint-1)] text-[var(--primary)]'
                          }`}
                        >
                          <PopIcon className="w-4.5 h-4.5" />
                        </div>
                        <span className="nav-ui-action text-sm sm:text-base text-[var(--text-dark)]">
                          {popCls.name}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--primary)] stroke-[2.5] group-hover:translate-x-1 transition-transform" />
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SECTION 3: WATCH HISTORY / CONTINUE WATCHING                              */}
      {/* (After Popular Classes & Before Explore Courses)                          */}
      {/* ========================================================================= */}
      {profile?.id && lastWatched && (
        <section aria-label="Watch History" className="space-y-4 pt-1 pb-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-[var(--border-soft)] text-[var(--text-dark)] flex items-center justify-center shadow-sm">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="section-heading-fredoka text-2xl sm:text-3xl text-[var(--text-dark)] tracking-tight">
                Continue <span className="funky">Watching</span>
              </h2>
              <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)]">
                Pick up right where you left off in your learning journey
              </p>
            </div>
          </div>

          {/* Continue Watching Video Card */}
          <div className="neo-container p-5 sm:p-6 flex flex-col md:flex-row items-center justify-between gap-6 group">
            {/* Left: Thumbnail & Play Preview */}
            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 w-full md:w-auto">
              <div className="relative w-full sm:w-56 aspect-video rounded-xl overflow-hidden bg-[var(--card-tint-1)] shrink-0 border border-[var(--border-soft)] shadow-sm flex items-center justify-center transition-shadow">
                {lastWatched.thumbnail_url ? (
                  <Image
                    src={lastWatched.thumbnail_url}
                    alt={lastWatched.title}
                    fill
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    unoptimized
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-3 text-[var(--text-dark)]">
                    <GraduationCap className="w-8 h-8 text-[var(--text-dark)] mb-1" />
                    <span className="text-[11px] font-black tracking-wider uppercase text-[var(--text-dark)]">
                      {lastWatched.subject_name}
                    </span>
                  </div>
                )}

                {/* Play Button Overlay */}
                <div className="absolute inset-0 bg-[var(--bg-deep)]/25 flex items-center justify-center">
                  <div className="w-11 h-11 rounded-full border border-[var(--border-soft)] bg-white text-[var(--text-dark)] shadow-sm flex items-center justify-center group-hover:scale-105 transition-all pl-0.5">
                    <Play className="w-5 h-5 fill-[var(--primary)] text-[var(--primary)]" />
                  </div>
                </div>

                {/* Duration Badge */}
                <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg bg-[var(--card-bg)] border border-[var(--border-soft)] text-[var(--text-dark)] text-[10px] font-extrabold font-mono tracking-wide">
                  {formatDuration(lastWatched.duration_seconds)}
                </div>

                {/* Progress bar on bottom edge */}
                {lastWatched.progress_percent > 0 && (
                  <div className="absolute bottom-0 left-0 right-0 h-1.5 progress-track">
                    <div
                      className="h-full progress-bar-a"
                      style={{ width: `${Math.min(100, Math.max(5, lastWatched.progress_percent))}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Video Details */}
              <div className="space-y-1.5 text-center sm:text-left w-full sm:w-auto">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="badge-verified px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold border border-[var(--border-soft)] uppercase tracking-wide">
                    {lastWatched.subject_name}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-[var(--card-bg)] text-[var(--text-dark)] border border-[var(--border-soft)]">
                    {lastWatched.class_name}
                  </span>
                  {lastWatched.progress_percent > 0 && (
                    <span className="text-[11px] font-extrabold text-[var(--primary)]">
                      {lastWatched.progress_percent}% completed
                    </span>
                  )}
                </div>

                <h3 className="card-title-fredoka text-lg sm:text-xl text-[var(--text-dark)] group-hover:text-[var(--primary)] transition-colors leading-snug">
                  {lastWatched.title}
                </h3>

                <p className="text-xs text-[var(--text-body)] font-medium flex items-center justify-center sm:justify-start gap-1.5">
                  <span>Channel:</span>
                  <span className="font-extrabold text-[var(--text-dark)]">{lastWatched.channel_name}</span>
                </p>
              </div>
            </div>

            {/* Right: Continue Button */}
            <div className="shrink-0 w-full sm:w-auto flex justify-center sm:justify-end">
              <Link
                href={`/watch/video/${lastWatched.id}?channelId=${lastWatched.channel_id}`}
                className="neo-button w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 text-sm cursor-pointer group/btn"
              >
                <Play className="w-4 h-4 fill-white text-white transition-colors" />
                <span>Continue</span>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* SECTION 4: 3D SEMICIRCULAR BOOKSHELF + SELECTED CLASS COURSES BELOW       */}
      {/* ========================================================================= */}
      <section
        id="explore-courses"
        aria-label="Explore Courses by Grade"
        className="neo-container p-5 sm:p-8 lg:p-10 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="section-heading-fredoka text-2xl sm:text-3xl lg:text-4xl text-[var(--text-dark)] tracking-tight">
              Explore <span className="funky heading-accent-grad">Courses</span> ({firstClassName} &ndash; {lastClassName})
            </h2>
            <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] mt-1">
              Drag or scroll horizontally across the endless bookshelf, click any book to select its class, and explore courses below
            </p>
          </div>

          <Link
            href="/student?tab=channels"
            className="neo-button-secondary px-4 py-2 text-xs flex items-center gap-1 group self-start sm:self-auto"
          >
            <span>Browse All Courses</span>
            <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        {/* 3D Straight Scrollable Vertical-Spine Bookshelf */}
        <SemicircularBookshelf
          classes={availableClasses}
          focusedIndex={focusedIndex}
          prevFocusedIndex={prevFocusedIndex}
          selectedClassId={selectedClass?.id || ''}
          clickedClassId={clickPop.classId}
          clickPopPulse={clickPop.pulse}
          courseCountsByClassId={courseCountsByClassId}
          onScrollFocusChange={handleScrollFocusChange}
          onCenterBookClick={handleCenterBookClick}
          onAdjacentBookClick={handleAdjacentBookClick}
          onClickedBookSettled={handleClickedBookSettled}
        />

        {/* Lower Courses Container Strictly Filtered to Selected Class */}
        <SelectedClassCourses
          classNameTitle={selectedClass?.name || 'Selected Class'}
          courses={selectedCourses}
          loading={coursesLoading}
        />
      </section>

      {/* ========================================================================= */}
      {/* SECTION 5: LEARNING CTA BANNER                                            */}
      {/* ========================================================================= */}
      <section
        aria-label="Start Learning Call to Action"
        className="hero-grad-surface neo-container p-7 sm:p-10 lg:p-12 transition-all border border-white/20"
      >
        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/15 border border-white/30 text-white flex items-center justify-center shadow-md shrink-0 backdrop-blur-xs">
              <GraduationCap className="w-9 h-9" />
            </div>

            <div className="space-y-1.5 text-center md:text-left">
              <h2 className="section-heading-fredoka text-2xl sm:text-3xl lg:text-4xl text-white tracking-tight">
                Start Your Learning <span className="funky text-[var(--gold)]">Journey</span> with Prepnx
              </h2>
              <p className="font-subheading font-medium text-xs sm:text-sm text-white/80">
                Expert teachers &bull; Structured courses &bull; Better results
              </p>
            </div>
          </div>

          <div className="shrink-0 w-full md:w-auto">
            <Link
              href="/student?tab=channels"
              className="neo-button-secondary w-full md:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 text-sm sm:text-base cursor-pointer group/btn"
            >
              <span>Explore Courses</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover/btn:translate-x-1 stroke-[2.5]" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
