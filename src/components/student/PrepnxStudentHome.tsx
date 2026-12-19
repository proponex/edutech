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
  Atom,
} from 'lucide-react';
import { Profile, ChannelItem, ClassItem, BannerItem, ChannelSubscription } from '@/types';
import { DEFAULT_CLASSES } from '@/lib/teacher-service';
import { doesBannerMatchPlacement } from '@/lib/banner-placement';
import { SemicircularBookshelf } from '@/components/student/SemicircularBookshelf';
import { SelectedClassCourses } from '@/components/student/SelectedClassCourses';
import {
  ContinueWatchingSection,
  WatchHistoryItem,
} from '@/components/student/ContinueWatchingSection';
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
  const [watchHistory, setWatchHistory] = useState<WatchHistoryItem[]>([]);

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
        // Fetch complete watch history strictly for the current authenticated student UUID
        const { data: progressData, error: pErr } = await supabase
          .from('student_content_progress')
          .select('content_id, channel_id, progress_percent, watched_seconds, status, updated_at')
          .eq('student_id', targetUserId)
          .eq('content_type', 'video')
          .order('updated_at', { ascending: false });

        if (!ignore && !pErr && progressData && progressData.length > 0) {
          // Deduplicate by content_id keeping the most recently watched entry
          const dedupedProgress: Array<{
            content_id: string;
            channel_id: string;
            progress_percent: number | null;
            watched_seconds: number | null;
            status: string | null;
            updated_at: string | null;
          }> = [];
          const seenVideoIds = new Set<string>();
          for (const rec of progressData) {
            if (!rec?.content_id || seenVideoIds.has(rec.content_id)) continue;
            seenVideoIds.add(rec.content_id);
            dedupedProgress.push(rec);
          }

          const uniqueVideoIds = dedupedProgress.map((r) => r.content_id);
          type VideoHistoryRow = {
            id: string;
            title: string;
            subject_name: string | null;
            duration_seconds: number | null;
            channel_id: string;
            thumbnail_url: string | null;
            channel: {
              id?: string;
              name?: string;
              photo_url?: string | null;
              class?: { name?: string } | null;
            } | null;
          };

          const videoById = new Map<string, VideoHistoryRow>();
          for (let i = 0; i < uniqueVideoIds.length; i += 100) {
            const chunk = uniqueVideoIds.slice(i, i + 100);
            const { data: vData, error: vErr } = await supabase
              .from('videos')
              .select('id, title, subject_name, duration_seconds, channel_id, thumbnail_url, channel:channels(id, name, photo_url, class_id, class:classes(id, name))')
              .in('id', chunk);

            if (!vErr && vData) {
              for (const row of vData as unknown as VideoHistoryRow[]) {
                videoById.set(row.id, row);
              }
            }
          }

          if (!ignore) {
            const resolvedHistory: WatchHistoryItem[] = [];
            for (const rec of dedupedProgress) {
              const vData = videoById.get(rec.content_id);
              if (!vData) continue;
              const ch = vData.channel;
              resolvedHistory.push({
                id: vData.id,
                title: vData.title,
                subject_name: vData.subject_name || 'General Subject',
                duration_seconds: vData.duration_seconds,
                channel_id: vData.channel_id,
                channel_name: ch?.name || 'Academic Channel',
                class_name: ch?.class?.name || '',
                thumbnail_url: vData.thumbnail_url || ch?.photo_url || null,
                progress_percent: rec.progress_percent || 0,
                watched_seconds: rec.watched_seconds ?? undefined,
                status: rec.status ?? undefined,
                updated_at: rec.updated_at ?? undefined,
              });
            }
            setWatchHistory(resolvedHistory);
            return;
          }
        }

        // STRICT ISOLATION: If student has not watched any videos, watch history is empty.
        if (!ignore) {
          setWatchHistory([]);
        }
      } catch (err) {
        console.error('Error loading watch history:', err);
        if (!ignore) setWatchHistory([]);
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

  return (
    <div className="w-[92%] sm:w-[92%] md:w-[90%] max-w-[1440px] mx-auto py-6 sm:py-8 space-y-10 sm:space-y-12 text-[#1F2937] font-sans">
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
            <div className="relative w-full aspect-[21/9] sm:aspect-[24/8] md:aspect-[3.2/1] min-h-[180px] sm:min-h-[220px] md:min-h-[280px] lg:min-h-[320px] rounded-[14px] overflow-hidden bg-gradient-to-br from-[#FFF7ED] via-[#FFFBF5] to-[#FFEDD5]">
              {!currentBanner ? (
                <div
                  aria-label="Loading banner"
                  className="w-full h-full animate-pulse bg-gradient-to-r from-[#FFF7ED] via-[#FFEDD5] to-[#FED7AA]"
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
                <div className="pointer-events-auto inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white border border-[#E5E7EB] shadow-sm transition-all">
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
                            ? 'bg-[#F97316] scale-125'
                            : 'bg-[#FED7AA] hover:bg-[#FB923C]'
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
                <h2 className="section-heading-fredoka text-2xl sm:text-3xl text-[#1F2937] tracking-tight flex items-center gap-2">
                  <span>Popular <span className="funky">Classes</span></span>
                </h2>
                <Link
                  href="/student?tab=channels"
                  className="text-xs font-extrabold text-[#EA580C] hover:text-[#C2410C] underline flex items-center gap-1 group lg:hidden"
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
                          ? 'bg-[#FFF7ED] border-[#F97316] text-[#1F2937] shadow-[0_6px_18px_-4px_rgba(249,115,22,0.22)]'
                          : 'bg-white border-[#E5E7EB] text-[#1F2937] shadow-xs hover:bg-[#FFF7ED]/60 hover:border-[#FDBA74] hover:shadow-md'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? 'bg-[#F97316] text-white border-[#EA580C]'
                              : 'bg-[#FFF7ED] text-[#F97316] border-[#FED7AA]'
                          }`}
                        >
                          <PopIcon className="w-4.5 h-4.5" />
                        </div>
                        <span className="nav-ui-action text-sm sm:text-base text-[#1F2937]">
                          {popCls.name}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#6B7280] group-hover:text-[#F97316] stroke-[2.5] group-hover:translate-x-1 transition-transform" />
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
      {profile?.id && <ContinueWatchingSection history={watchHistory} />}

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
            <h2 className="section-heading-fredoka text-2xl sm:text-3xl lg:text-4xl text-[#1F2937] tracking-tight">
              Explore <span className="funky">Courses</span>
            </h2>
            <p className="font-subheading font-medium text-xs sm:text-sm text-[#6B7280] mt-1">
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
        className="neo-container p-7 sm:p-10 lg:p-12 transition-all"
      >
        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] text-[#F97316] flex items-center justify-center shadow-md shrink-0">
              <GraduationCap className="w-9 h-9" />
            </div>

            <div className="space-y-1.5 text-center md:text-left">
              <h2 className="section-heading-fredoka text-2xl sm:text-3xl lg:text-4xl text-[#1F2937] tracking-tight">
                Start Your Learning <span className="funky">Journey</span> with Prepnx
              </h2>
              <p className="font-subheading font-medium text-xs sm:text-sm text-[#6B7280]">
                Expert teachers &bull; Structured courses &bull; Better results
              </p>
            </div>
          </div>

          <div className="shrink-0 w-full md:w-auto">
            <Link
              href="/student?tab=channels"
              className="neo-button w-full md:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 text-sm sm:text-base cursor-pointer group/btn"
            >
              <span>Explore Courses</span>
              <ArrowRight className="w-4 h-4 text-white transition-colors stroke-[2.5]" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
