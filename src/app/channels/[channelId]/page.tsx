'use client';

import React, { useEffect, useState, useMemo, useRef, useCallback, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { openAuthModal } from '@/components/auth/auth-modal';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Play,
  Lock,
  CheckCircle2,
  Users,
  Star,
  Sparkles,
  Video,
  HelpCircle,
  FileText,
  User,
  ShieldCheck,
  X,
  MessageSquare,
  Clock,
  Check,
} from 'lucide-react';
import {
  Profile,
  ChannelItem,
  UnitItem,
  VideoContentItem,
  QuizItem,
  HomeworkItem,
  ChannelSubscription,
  SubscriptionPackageType,
  ChannelReview,
  TeacherMessage,
  ContentProgressStatus,
  SubscriptionDuration,
  ScopePricingConfig,
} from '@/types';
import { StudentService } from '@/lib/student-service';
import { LiveCountdownBadge } from '@/components/subscription/live-countdown-badge';
import { MuxVideoPlayer } from '@/components/shared/MuxVideoPlayer';

function ChannelDetailContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const channelId = params?.channelId as string;
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);

  // Channel & Teacher Data
  const [channel, setChannel] = useState<ChannelItem | null>(null);
  const [teacher, setTeacher] = useState<Profile | null>(null);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [demoVideos, setDemoVideos] = useState<VideoContentItem[]>([]);
  const [videos, setVideos] = useState<VideoContentItem[]>([]);

  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [homework, setHomework] = useState<HomeworkItem[]>([]);
  const [subscriberCount, setSubscriberCount] = useState(0);
  const [reviews, setReviews] = useState<ChannelReview[]>([]);
  const [rating, setRating] = useState<number | null>(null);

  // Subscription State
  const [subscription, setSubscription] = useState<ChannelSubscription | null>(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState<{
    hasActiveSubscription: boolean;
    isExpired: boolean;
    subscription: ChannelSubscription | null;
    subscriptions?: ChannelSubscription[];
    activeSubjectNames?: string[];
    hasChannelWideSubscription?: boolean;
    expiresAt?: string;
    startsAt?: string;
    daysRemaining?: number;
  } | null>(null);

  // Video Playing & Swipeable Stacked Demo Cards States
  const [playingDemoVideoId, setPlayingDemoVideoId] = useState<string | null>(null);
  const [activePlayableVideo, setActivePlayableVideo] = useState<VideoContentItem | null>(null);
  const [activeDemoIndex, setActiveDemoIndex] = useState(0);
  const [demoDragOffsetPx, setDemoDragOffsetPx] = useState(0);
  const [isDraggingDemo, setIsDraggingDemo] = useState(false);
  const [isDemoHovered, setIsDemoHovered] = useState(false);
  const [swipeExit, setSwipeExit] = useState<{ dir: -1 | 1; targetIdx: number } | null>(null);
  const swipeExitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const demoWheelCooldownRef = useRef<number>(0);
  const demoDragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    intent: 'undecided' | 'horizontal' | 'vertical';
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    intent: 'undecided',
  });
  const suppressDemoPlayClickRef = useRef(false);

  const demoSlides = useMemo(
    () =>
      activePlayableVideo && !demoVideos.some((v) => v.id === activePlayableVideo.id)
        ? [activePlayableVideo, ...demoVideos]
        : demoVideos,
    [activePlayableVideo, demoVideos]
  );
  const safeDemoIdx = demoSlides.length > 0 ? Math.max(0, Math.min(activeDemoIndex, demoSlides.length - 1)) : 0;

  const triggerCardSwipeTo = useCallback(
    (targetIdx: number, dir: -1 | 1) => {
      if (demoSlides.length <= 1 || swipeExit) return;
      const wrappedTarget = ((targetIdx % demoSlides.length) + demoSlides.length) % demoSlides.length;
      if (wrappedTarget === safeDemoIdx) return;

      setPlayingDemoVideoId(null);
      setDemoDragOffsetPx(0);
      setIsDraggingDemo(false);
      setSwipeExit({ dir, targetIdx: wrappedTarget });

      if (swipeExitTimerRef.current) clearTimeout(swipeExitTimerRef.current);
      swipeExitTimerRef.current = setTimeout(() => {
        setActiveDemoIndex(wrappedTarget);
        setSwipeExit(null);
      }, 220);
    },
    [demoSlides.length, safeDemoIdx, swipeExit]
  );

  // Automatically swap demo video cards at a regular interval when idle
  useEffect(() => {
    const subActive = Boolean(
      subscriptionStatus?.hasActiveSubscription ||
        (subscription &&
          subscription.status === 'active' &&
          (!subscription.expires_at || new Date(subscription.expires_at).getTime() > Date.now()))
    );
    if (
      subActive ||
      demoSlides.length <= 1 ||
      playingDemoVideoId ||
      isDraggingDemo ||
      isDemoHovered ||
      swipeExit
    ) {
      return;
    }

    const timer = setInterval(() => {
      triggerCardSwipeTo(safeDemoIdx + 1, -1);
    }, 4000);

    return () => clearInterval(timer);
  }, [
    subscriptionStatus?.hasActiveSubscription,
    subscription,
    demoSlides.length,
    playingDemoVideoId,
    isDraggingDemo,
    isDemoHovered,
    swipeExit,
    safeDemoIdx,
    triggerCardSwipeTo,
  ]);

  useEffect(() => {
    return () => {
      if (swipeExitTimerRef.current) {
        clearTimeout(swipeExitTimerRef.current);
      }
    };
  }, []);

  // Package Modal & Locked Alert Modal
  const [isPackageModalOpen, setIsPackageModalOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<SubscriptionPackageType>('entire_channel');
  const [monetizationPricing, setMonetizationPricing] = useState<{
    channelPricing?: ScopePricingConfig;
    subjectPricing?: ScopePricingConfig[];
    chapterPricing?: any[];
  } | null>(null);
  const [selectedScope, setSelectedScope] = useState<'channel' | 'subject'>('channel');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [selectedDuration, setSelectedDuration] = useState<SubscriptionDuration>('1_month');
  const [processingSubscribe, setProcessingSubscribe] = useState(false);
  const [subscriptionSuccess, setSubscriptionSuccess] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const currentPlanPricePaise = useMemo(() => {
    if (selectedScope === 'channel') {
      const p = monetizationPricing?.channelPricing;
      if (!p) return 119900;
      let base = p.monthly_paise;
      let student = p.student_monthly_paise;
      if (selectedDuration === '12_months') {
        base = p.yearly_paise || p.monthly_paise * 10;
        student = p.student_yearly_paise || Math.round(base * 1.2);
      } else if (selectedDuration === '6_months') {
        base = p.six_month_paise || p.monthly_paise * 5;
        student = p.student_six_month_paise || Math.round(base * 1.2);
      }
      return student || Math.round(base * 1.2);
    } else {
      const match = monetizationPricing?.subjectPricing?.find((s) => s.subject_name === selectedSubject);
      if (!match) return 59900;
      let base = match.monthly_paise;
      let student = match.student_monthly_paise;
      if (selectedDuration === '12_months') {
        base = match.yearly_paise || match.monthly_paise * 10;
        student = match.student_yearly_paise || Math.round(base * 1.2);
      } else if (selectedDuration === '6_months') {
        base = match.six_month_paise || match.monthly_paise * 5;
        student = match.student_six_month_paise || Math.round(base * 1.2);
      }
      return student || Math.round(base * 1.2);
    }
  }, [monetizationPricing, selectedScope, selectedSubject, selectedDuration]);

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window === 'undefined') return resolve(false);
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };
  // Phase 5.1: Subject Filter & 1.5 Unit Expansion
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [isContentExpanded, setIsContentExpanded] = useState(false);

  // Phase 5.1: Progress Tracking State
  const [studentProgress, setStudentProgress] = useState<{
    overall: { total: number; completed: number; percentage: number };
    bySubject: Record<string, { total: number; completed: number; percentage: number }>;
    progressMap: Record<string, ContentProgressStatus>;
  }>({
    overall: { total: 0, completed: 0, percentage: 0 },
    bySubject: {},
    progressMap: {},
  });

  // Phase 5.1: Teacher Messages State
  const [teacherMessages, setTeacherMessages] = useState<TeacherMessage[]>([]);

  // 1. Fetch channel data & current user state
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        let studentProfile: Profile | null = null;
        if (user) {
          studentProfile = await StudentService.getStudentProfile(user.id);
          setCurrentUser(studentProfile);
        }

        const details = await StudentService.getChannelDetails(channelId);
        if (details) {
          setChannel(details.channel);
          setTeacher(details.teacher);
          setUnits(details.units);
          setDemoVideos(details.demoVideos || (details.demoVideo ? [details.demoVideo] : []));
          setVideos(details.videos);

          setQuizzes(details.quizzes);
          setHomework(details.homework);
          setSubscriberCount(details.subscriberCount);
          setReviews(details.reviews);
          setRating(details.rating);
        }

        if (user) {
          const subStatus = await StudentService.getSubscriptionStatus(user.id, channelId);
          setSubscriptionStatus(subStatus);
          setSubscription(subStatus.hasActiveSubscription ? subStatus.subscription : null);

          // Load progress & messages
          const prog = await StudentService.getStudentProgress(user.id, channelId);
          setStudentProgress(prog);

          const msgs = await StudentService.getMessagesFromTeacher(user.id, channelId);
          setTeacherMessages(msgs);
        }

        // Load authoritative monetization pricing
        try {
          const pricingRes = await fetch(`/api/monetization/pricing?channelId=${channelId}`);
          if (pricingRes.ok) {
            const pricingData = await pricingRes.json();
            setMonetizationPricing(pricingData);
            if (pricingData.subjectPricing && pricingData.subjectPricing.length > 0) {
              setSelectedSubject(pricingData.subjectPricing[0].subject_name || '');
            }
          }
        } catch {
          // Ignored if monetization service unavailable
        }

        // Auto-open subscribe modal if URL has ?action=subscribe
        if (searchParams.get('action') === 'subscribe') {
          setIsPackageModalOpen(true);
        }

        // Auto-play requested video if URL has ?video=[id] or ?videoId=[id]
        const videoIdParam = searchParams.get('video') || searchParams.get('videoId');
        if (videoIdParam && details?.videos) {
          const targetVideo = details.videos.find((v) => v.id === videoIdParam);
          if (targetVideo) {
            setActivePlayableVideo(targetVideo);
            setPlayingDemoVideoId(targetVideo.id);
            const demoList = details.demoVideos || (details.demoVideo ? [details.demoVideo] : []);
            const foundDemoIdx = demoList.findIndex((d) => d.id === targetVideo.id);
            if (foundDemoIdx >= 0) {
              setActiveDemoIndex(foundDemoIdx);
            }
          }
        }
      } catch (err) {
        console.error('Error loading channel details:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [channelId, searchParams, supabase]);

  // Handle Video Click (Demo vs Subscribed vs Locked)
  const handleContentVideoClick = async (video: VideoContentItem) => {
    const parentUnit = units.find((u) => u.id === video.unit_id);
    const unitSubject = parentUnit?.subject_name;
    const isUnlocked = Boolean(
      video.is_demo ||
      subscriptionStatus?.hasChannelWideSubscription ||
      (unitSubject && subscriptionStatus?.activeSubjectNames?.includes(unitSubject))
    );

    if (isUnlocked) {
      router.push(`/watch/video/${video.id}?channelId=${channelId}`);
    } else {
      if (!currentUser) {
        openAuthModal('login', 'Please sign in or create an account to view this lesson.');
        return;
      }
      if (unitSubject) {
        setSelectedScope('subject');
        setSelectedSubject(unitSubject);
      }
      setIsPackageModalOpen(true);
    }
  };

  // Handle Quiz / Homework / Live Click
  const handleInteractiveContentClick = async (
    type: 'quiz' | 'homework',
    contentId: string,
    unitId?: string
  ) => {
    const parentUnit = units.find((u) => u.id === unitId);
    const unitSubject = parentUnit?.subject_name;
    const isUnlocked = Boolean(
      subscriptionStatus?.hasChannelWideSubscription ||
      (unitSubject && subscriptionStatus?.activeSubjectNames?.includes(unitSubject))
    );

    if (isUnlocked && currentUser) {
      // If quiz, enter fullscreen before navigating to locked quiz mode (when not already completed)
      if (type === 'quiz') {
        const alreadyCompleted = studentProgress.progressMap[contentId] === 'completed';
        if (!alreadyCompleted && typeof document !== 'undefined') {
          try {
            const docEl = document.documentElement as HTMLElement & {
              webkitRequestFullscreen?: () => Promise<void> | void;
            };
            if (!document.fullscreenElement) {
              if (docEl.requestFullscreen) {
                await docEl.requestFullscreen();
              } else if (docEl.webkitRequestFullscreen) {
                await docEl.webkitRequestFullscreen();
              }
            }
          } catch {
            // /student/quiz/[quizId] also enforces fullscreen start gate if requestFullscreen is blocked
          }
        }
        router.push(`/student/quiz/${contentId}`);
        return;
      }

      // Otherwise for homework, simply toggle / mark as completed
      const currentStatus = studentProgress.progressMap[contentId];
      const newStatus = currentStatus === 'completed' ? 'in_progress' : 'completed';
      await StudentService.updateContentProgress({
        studentId: currentUser.id,
        channelId,
        contentType: type,
        contentId,
        status: newStatus,
      });
      const updatedProg = await StudentService.getStudentProgress(currentUser.id, channelId);
      setStudentProgress(updatedProg);
    } else {
      // Locked Paid Content -> Show Subscribe / Payment Info popup
      if (!currentUser) {
        openAuthModal('login', 'Please sign in or create an account to view this content.');
        return;
      }
      setIsPackageModalOpen(true);
    }
  };

  // Handle Subscription Package Submission with Razorpay Checkout
  const handleConfirmPackageSelection = async () => {
    if (!currentUser) {
      router.push('/');
      return;
    }

    setProcessingSubscribe(true);
    setSubscriptionSuccess(null);
    setPaymentError(null);

    try {
      const primarySpecialization = channel?.specializations?.[0] || 'Subject';

      // 1. Create order on server (authoritative server price validation)
      const orderRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          item_type: 'course',
          item_id: channelId,
          scope: selectedScope,
          duration: selectedDuration,
          package_type: selectedScope === 'channel' ? 'entire_channel' : 'class_subject',
          class_id: channel?.class_id || channel?.class?.id,
          subject_name: selectedScope === 'subject' ? selectedSubject : (channel?.specializations?.[0] || 'Subject'),
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.success) {
        throw new Error(orderData.error || 'Failed to initialize payment.');
      }

      // If free item, enrollment was granted directly on backend
      if (orderData.isFree) {
        setSubscriptionSuccess('Enrollment successful! Channel access unlocked.');
        const subStatus = await StudentService.getSubscriptionStatus(currentUser.id, channelId);
        setSubscriptionStatus(subStatus);
        setSubscription(subStatus.hasActiveSubscription ? subStatus.subscription : null);
        setSubscriberCount((prev) => prev + 1);
        const prog = await StudentService.getStudentProgress(currentUser.id, channelId);
        setStudentProgress(prog);

        setTimeout(() => {
          setIsPackageModalOpen(false);
          setSubscriptionSuccess(null);
        }, 1500);
        return;
      }

      // 2. Load official Razorpay Checkout SDK
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error('Unable to load Razorpay checkout SDK. Please verify your internet connection.');
      }

      // 3. Open Razorpay Checkout modal
      const options = {
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: 'Edutech Learning Platform',
        description: `${orderData.itemName} - ${selectedPackage.replace(/_/g, ' ')}`,
        order_id: orderData.orderId,
        handler: async function (response: any) {
          try {
            setProcessingSubscribe(true);
            const verifyRes = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(verifyData.error || 'Payment verification failed.');
            }

            const expiryFormatted = verifyData?.expiresAt
              ? new Date(verifyData.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
              : 'active';
            setSubscriptionSuccess(`Payment Successful! Channel access active until ${expiryFormatted}.`);
            const subStatus = await StudentService.getSubscriptionStatus(currentUser.id, channelId);
            setSubscriptionStatus(subStatus);
            setSubscription(subStatus.hasActiveSubscription ? subStatus.subscription : null);
            setSubscriberCount((prev) => prev + 1);
            const prog = await StudentService.getStudentProgress(currentUser.id, channelId);
            setStudentProgress(prog);

            setTimeout(() => {
              setIsPackageModalOpen(false);
              setSubscriptionSuccess(null);
              router.refresh();
            }, 1500);
          } catch (vErr: any) {
            setPaymentError(vErr.message || 'Payment verification failed.');
          } finally {
            setProcessingSubscribe(false);
          }
        },
        prefill: {
          name: currentUser.name || '',
          email: currentUser.email || '',
          contact: currentUser.phone || '',
        },
        theme: {
          color: '#7C3AED',
        },
        modal: {
          ondismiss: function () {
            setProcessingSubscribe(false);
          },
        },
      };

      const rzpInstance = new (window as any).Razorpay(options);
      rzpInstance.on('payment.failed', function (resp: any) {
        console.error('[Razorpay payment failed]:', resp);
        setPaymentError(resp.error?.description || 'Payment was declined or failed.');
        setProcessingSubscribe(false);
      });
      rzpInstance.open();
    } catch (err: any) {
      console.error('Error during checkout flow:', err);
      setPaymentError(err.message || 'Payment initiation error.');
      setProcessingSubscribe(false);
    }
  };

  // Handle Teacher Message Completion
  const handleMarkProcessComplete = async (messageId: string) => {
    if (!currentUser) return;
    await StudentService.markMessageCompleted(messageId);
    const updatedMsgs = await StudentService.getMessagesFromTeacher(currentUser.id, channelId);
    setTeacherMessages(updatedMsgs);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-neutral-100">
        <Header />
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-10">
          <div className="animate-pulse space-y-6">
            <div className="h-40 rounded-2xl bg-white dark:bg-neutral-800 border border-[var(--border-soft)]" />
            <div className="h-80 rounded-2xl bg-white dark:bg-neutral-800 border border-[var(--border-soft)]" />
            <div className="h-64 rounded-2xl bg-white dark:bg-neutral-800 border border-[var(--border-soft)]" />
          </div>
        </main>
      </div>
    );
  }

  if (!channel) {
    return (
      <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-neutral-100">
        <Header />
        <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-16 text-center space-y-4">
          <div className="neo-container p-8 space-y-4">
            <h1 className="page-title-lilita text-3xl text-[var(--text-dark)] dark:text-white">Channel Not Found</h1>
            <p className="page-subheading text-sm dark:text-neutral-400">
              The teacher channel you requested does not exist or is currently inactive.
            </p>
            <Link href="/student">
              <Button variant="outline">Return to Student Dashboard</Button>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const isSubscribed = Boolean(subscriptionStatus?.hasActiveSubscription || (subscription && subscription.status === 'active' && (!subscription.expires_at || new Date(subscription.expires_at) > new Date())));
  const isSubscriptionExpired = Boolean(subscriptionStatus?.isExpired || (subscription && subscription.expires_at && new Date(subscription.expires_at) <= new Date()));

  const getDemoThumbUrl = (video: VideoContentItem): string | null => {
    if (video.thumbnail_url) return video.thumbnail_url;
    if (video.mux_playback_id) {
      return `https://image.mux.com/${video.mux_playback_id}/thumbnail.webp?time=0`;
    }
    return null;
  };

  const handleDemoWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (demoSlides.length <= 1 || playingDemoVideoId || swipeExit) return;
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (Math.abs(dx) < 20) return;

    const now = Date.now();
    if (now - demoWheelCooldownRef.current < 450) return;
    demoWheelCooldownRef.current = now;

    if (dx > 0) {
      triggerCardSwipeTo(safeDemoIdx + 1, -1);
    } else {
      triggerCardSwipeTo(safeDemoIdx - 1, 1);
    }
  };

  const handleDemoPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || demoSlides.length <= 1 || playingDemoVideoId || swipeExit) return;
    if ((e.target as HTMLElement)?.closest('[data-demo-close]')) return;
    demoDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      intent: e.pointerType === 'touch' ? 'undecided' : 'horizontal',
    };
    suppressDemoPlayClickRef.current = false;
  };

  const handleDemoPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = demoDragRef.current;
    if (!drag.active) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (drag.intent === 'undecided') {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.active = false;
        drag.intent = 'vertical';
        return;
      }
      drag.intent = 'horizontal';
    }

    if (drag.intent !== 'horizontal') return;

    if (Math.abs(dx) > 6 && !isDraggingDemo) {
      setIsDraggingDemo(true);
      suppressDemoPlayClickRef.current = true;
      if (drag.pointerId !== null) {
        try {
          e.currentTarget.setPointerCapture?.(drag.pointerId);
        } catch {
          // Ignore if capture is unavailable
        }
      }
    }

    setDemoDragOffsetPx(dx);
  };

  const handleDemoPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = demoDragRef.current;
    if (!drag.active) return;

    if (drag.pointerId !== null) {
      try {
        if (e.currentTarget.hasPointerCapture?.(drag.pointerId)) {
          e.currentTarget.releasePointerCapture(drag.pointerId);
        }
      } catch {
        // Ignore if capture was never acquired
      }
    }

    const dx = e.clientX - drag.startX;
    drag.active = false;
    drag.pointerId = null;

    if (drag.intent === 'horizontal' && Math.abs(dx) >= 50 && demoSlides.length > 1) {
      const dir: -1 | 1 = dx < 0 ? -1 : 1;
      const nextIdx = dx < 0 ? safeDemoIdx + 1 : safeDemoIdx - 1;
      triggerCardSwipeTo(nextIdx, dir);
    } else {
      setIsDraggingDemo(false);
      setDemoDragOffsetPx(0);
    }

    if (suppressDemoPlayClickRef.current) {
      setTimeout(() => {
        suppressDemoPlayClickRef.current = false;
      }, 60);
    }
  };

  // Multiple subjects check (Requirement 4: Subject filter only if multiple subjects exist)
  const availableSubjects = channel.specializations && channel.specializations.length > 0
    ? channel.specializations
    : [];
  const hasMultipleSubjects = availableSubjects.length > 1;

  // Filter units according to active subject filter
  const filteredUnits = filterSubject === 'all'
    ? units
    : units.filter(
        (u) => u.subject_name.toLowerCase() === filterSubject.toLowerCase()
      );

  return (
    <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-neutral-100 transition-colors">
      <Header />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Back Link */}
        <div>
          <Link
            href="/student"
            className="inline-flex items-center gap-1.5 text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-body)] hover:text-[var(--text-dark)] dark:hover:text-white transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Back to Student Discovery
          </Link>
        </div>

        {/* ======================================================================= */}
        {/* 1. CHANNEL INFORMATION AT TOP */}
        {/* ======================================================================= */}
        <div className="relative neo-container p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              {/* Teacher Image / Profile Photo */}
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-[var(--border-soft)] p-1 bg-[var(--card-tint-1)] dark:bg-[#2A1068] shrink-0 shadow-xs">
                {channel.photo_url || teacher?.photo_url ? (
                  <Image
                    src={channel.photo_url || teacher?.photo_url || ''}
                    alt={channel.name}
                    width={96}
                    height={96}
                    className="w-full h-full object-cover"
                    unoptimized
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[var(--card-tint-1)] dark:bg-[#2A1068]">
                    <User className="w-10 h-10 text-[var(--text-dark)] dark:text-[var(--primary-light)]" />
                  </div>
                )}
              </div>

              {/* Channel Meta & Specialist Tags */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="page-title-lilita text-2xl sm:text-4xl text-[var(--text-dark)] dark:text-white">
                    {channel.name}
                  </h1>
                </div>

                {/* Specialist Tags */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {availableSubjects.map((tag, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-[var(--card-tint-1)] dark:bg-[#3B1590] text-[var(--text-dark)] dark:text-[var(--primary-light)] border border-[var(--border-soft)] dark:border-white/20"
                    >
                      {tag}
                    </span>
                  ))}
                  {channel.class && (
                    <Badge variant="outline" className="text-xs">
                      {channel.class.name}
                    </Badge>
                  )}
                  {channel.languages && channel.languages.length > 0 && (
                    <Badge variant="outline" className="text-xs">
                      {channel.languages.join(', ')}
                    </Badge>
                  )}
                </div>

                {/* Subscribers & Rating Counter */}
                <div className="flex items-center gap-4 text-xs font-semibold text-[var(--text-body)] dark:text-neutral-400 pt-1">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[var(--text-dark)] dark:text-neutral-400" />
                    <span>
                      <strong className="text-[var(--text-dark)] dark:text-neutral-200">{subscriberCount}</strong>{' '}
                      {subscriberCount === 1 ? 'Subscriber' : 'Subscribers'}
                    </span>
                  </div>

                  {rating !== null ? (
                    <div className="flex items-center gap-1 text-amber-600 font-extrabold">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>{rating.toFixed(1)} ★</span>
                      <span className="text-[var(--text-body)] font-semibold">({reviews.length})</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-[var(--text-body)] text-xs font-semibold">
                      <Star className="w-3.5 h-3.5" />
                      <span>5.0 ★</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Subscribe / Subscribed / Expired Status Button */}
            <div className="shrink-0">
              {isSubscribed ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800 text-xs font-extrabold shadow-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Active Subscription</span>
                  </div>
                  <LiveCountdownBadge expiresAt={subscriptionStatus?.expiresAt || subscription?.expires_at} variant="digital" />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsPackageModalOpen(true)}
                    className="text-xs font-bold"
                  >
                    Renew Subscription
                  </Button>
                </div>
              ) : isSubscriptionExpired ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-800 text-xs font-extrabold">
                    <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      Subscription Expired{subscriptionStatus?.expiresAt || subscription?.expires_at ? ` on ${new Date((subscriptionStatus?.expiresAt || subscription?.expires_at)!).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}
                    </span>
                  </div>
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() => {
                      if (!currentUser) {
                        openAuthModal('login', 'Please sign in to renew your subscription.');
                        return;
                      }
                      setIsPackageModalOpen(true);
                    }}
                    className="w-full sm:w-auto px-6 cursor-pointer"
                  >
                    Renew Subscription
                  </Button>
                </div>
              ) : (
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => {
                    if (!currentUser) {
                      openAuthModal('login', 'Please sign in or create an account to subscribe to this teacher channel.');
                      return;
                    }
                    setIsPackageModalOpen(true);
                  }}
                  className="w-full sm:w-auto px-6 cursor-pointer"
                >
                  Subscribe
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* ======================================================================= */}
        {/* REQUIREMENT 4 — POST-SUBSCRIPTION: PROGRESS TRACKING BARS */}
        {/* ======================================================================= */}
        {isSubscribed && (
          <section className="p-6 neo-container space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="section-heading-fredoka text-xl text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[var(--primary)]" />
                  <span>Your Curriculum <span className="funky">Learning</span> Track</span>
                </h2>
                <p className="font-subheading text-xs font-medium text-[var(--text-body)] dark:text-neutral-400 mt-0.5">
                  Syllabus milestone and completion progress.
                </p>
              </div>

              <span className="kpi-number text-sm text-[var(--text-dark)] bg-[var(--card-tint-1)] border border-[var(--border-soft)] rounded-lg px-3 py-1 dark:text-[var(--primary-light)]">
                {studentProgress.overall.percentage}% Completed
              </span>
            </div>

            {/* Overall Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold text-[var(--text-body)]">
                <span>Overall Syllabus Progress</span>
                <span>{studentProgress.overall.completed} of {studentProgress.overall.total} Activities Done</span>
              </div>
              <div className="w-full h-3.5 rounded-full progress-track overflow-hidden">
                <div
                  className="h-full rounded-full progress-bar-a transition-all duration-500"
                  style={{ width: `${studentProgress.overall.percentage}%` }}
                />
              </div>
            </div>

            {/* Subject-Wise Progress Bars */}
            {Object.keys(studentProgress.bySubject).length > 0 && (
              <div className="pt-3 border-t border-[var(--border-soft)] dark:border-neutral-800 space-y-3">
                <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-dark)]">
                  Subject Completion
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.entries(studentProgress.bySubject).map(([subj, data]) => (
                    <div
                      key={subj}
                      className="p-3.5 neo-card-secondary space-y-1.5"
                    >
                      <div className="flex justify-between text-xs font-bold">
                        <span className="card-title-fredoka text-[var(--text-dark)] dark:text-white">{subj}</span>
                        <span className="kpi-number text-[var(--primary)] dark:text-[var(--primary-light)]">{data.percentage}%</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full progress-track overflow-hidden">
                        <div
                          className="h-full rounded-full progress-bar-b transition-all duration-300"
                          style={{ width: `${data.percentage}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-[var(--text-body)] block text-right">
                        {data.completed} / {data.total} completed
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ======================================================================= */}
        {/* REQUIREMENT 4 — PRE-SUBSCRIPTION: DEMO VIDEOS (REMOVED AFTER SUBSCRIPTION) */}
        {/* ======================================================================= */}
        {!isSubscribed && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="section-heading-fredoka text-xl sm:text-2xl text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                <Play className="w-5 h-5 text-[var(--primary)] dark:text-[var(--primary-light)]" />
                {demoSlides.length > 1 ? 'Teacher Demo Videos' : 'Teacher Demo Video'}
              </h2>
            </div>

            {demoSlides.length > 0 ? (
              <>
                <div
                  onMouseEnter={() => setIsDemoHovered(true)}
                  onMouseLeave={() => setIsDemoHovered(false)}
                  onWheel={handleDemoWheel}
                  className={`relative w-full ${
                    demoSlides.length > 2
                      ? 'pb-8 sm:pb-9'
                      : demoSlides.length === 2
                      ? 'pb-5 sm:pb-6'
                      : ''
                  }`}
                >
                  <div
                    onPointerDown={handleDemoPointerDown}
                    onPointerMove={handleDemoPointerMove}
                    onPointerUp={handleDemoPointerEnd}
                    onPointerCancel={handleDemoPointerEnd}
                    onKeyDown={(e) => {
                      if (demoSlides.length <= 1) return;
                      if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        triggerCardSwipeTo(safeDemoIdx - 1, 1);
                      } else if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        triggerCardSwipeTo(safeDemoIdx + 1, -1);
                      }
                    }}
                    tabIndex={demoSlides.length > 1 ? 0 : -1}
                    aria-roledescription={demoSlides.length > 1 ? 'carousel' : undefined}
                    aria-label={demoSlides.length > 1 ? 'Swipeable demo video cards' : 'Demo video preview'}
                    className={`relative w-full aspect-video outline-none ${
                      demoSlides.length > 1 && !playingDemoVideoId
                        ? 'cursor-grab active:cursor-grabbing select-none'
                        : ''
                    }`}
                    style={{ touchAction: demoSlides.length > 1 ? 'pan-y' : undefined }}
                  >
                    {Array.from(
                      { length: Math.min(3, demoSlides.length) },
                      (_, i) => Math.min(2, demoSlides.length - 1) - i
                    ).map((depth) => {
                      const cardIdx =
                        depth === 0
                          ? safeDemoIdx
                          : swipeExit && depth === 1
                          ? swipeExit.targetIdx
                          : (safeDemoIdx + depth) % demoSlides.length;
                      const demo = demoSlides[cardIdx];
                      const isFront = depth === 0;
                      const isPlayingSlide = isFront && playingDemoVideoId === demo.id;
                      const thumbUrl = getDemoThumbUrl(demo);

                      const dragProgress = swipeExit
                        ? 1
                        : Math.min(1, Math.abs(demoDragOffsetPx) / 180);

                      let cardTransform = 'translate3d(0px, 0px, 0px) scale(1)';
                      let cardOpacity = 1;

                      if (isFront) {
                        if (swipeExit) {
                          cardTransform = `translate3d(${swipeExit.dir * 108}%, 10px, 0px) rotate(${
                            swipeExit.dir * 7
                          }deg) scale(0.96)`;
                          cardOpacity = 0;
                        } else if (demoDragOffsetPx !== 0) {
                          cardTransform = `translate3d(${demoDragOffsetPx}px, ${
                            Math.abs(demoDragOffsetPx) * 0.04
                          }px, 0px) rotate(${demoDragOffsetPx * 0.025}deg) scale(1)`;
                        }
                      } else if (depth === 1) {
                        const yPx = 14 * (1 - dragProgress);
                        const sc = 0.96 + 0.04 * dragProgress;
                        cardTransform = `translate3d(0px, ${yPx.toFixed(1)}px, 0px) scale(${sc.toFixed(4)})`;
                      } else {
                        const yPx = 26 - 12 * dragProgress;
                        const sc = 0.92 + 0.04 * dragProgress;
                        cardTransform = `translate3d(0px, ${yPx.toFixed(1)}px, 0px) scale(${sc.toFixed(4)})`;
                      }

                      return (
                        <div
                          key={`${demo.id}-depth-${depth}`}
                          aria-hidden={!isFront}
                          onClick={() => {
                            if (!isFront || isPlayingSlide || swipeExit || suppressDemoPlayClickRef.current) {
                              return;
                            }
                            setPlayingDemoVideoId(demo.id);
                          }}
                          className={`absolute inset-0 neo-container overflow-hidden bg-neutral-950 ${
                            isDraggingDemo && isFront
                              ? ''
                              : 'transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none'
                          } ${isFront ? 'z-30' : depth === 1 ? 'z-20 pointer-events-none' : 'z-10 pointer-events-none'}`}
                          style={{
                            transform: cardTransform,
                            opacity: cardOpacity,
                          }}
                        >
                          <div className="relative w-full h-full rounded-[14px] overflow-hidden">
                            {isPlayingSlide && (demo.mux_playback_id || demo.video_url) ? (
                              <div className="relative w-full h-full">
                                <button
                                  type="button"
                                  data-demo-close
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPlayingDemoVideoId(null);
                                  }}
                                  aria-label="Exit demo playback"
                                  className="absolute top-3 right-3 z-30 p-1.5 rounded-lg bg-[var(--bg-deep)]/85 text-white border border-white/40 hover:bg-[var(--bg-deep)] cursor-pointer transition-colors"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                                {demo.mux_playback_id && demo.mux_status === 'ready' ? (
                                  <MuxVideoPlayer
                                    playbackId={demo.mux_playback_id}
                                    muxStatus={demo.mux_status}
                                    title={demo.title}
                                    thumbnailUrl={demo.thumbnail_url}
                                  />
                                ) : demo.mux_status && demo.mux_status !== 'ready' ? (
                                  <MuxVideoPlayer
                                    playbackId={null}
                                    muxStatus={demo.mux_status}
                                    title={demo.title}
                                  />
                                ) : demo.video_url ? (
                                  <video
                                    src={demo.video_url}
                                    controls
                                    autoPlay
                                    className="w-full h-full object-contain"
                                  />
                                ) : (
                                  <MuxVideoPlayer
                                    playbackId={null}
                                    muxStatus={null}
                                    title={demo.title}
                                  />
                                )}
                              </div>
                            ) : (
                              <div
                                className={`relative w-full h-full ${
                                  isFront && !isDraggingDemo ? 'cursor-pointer group' : ''
                                }`}
                              >
                                {thumbUrl ? (
                                  <Image
                                    src={thumbUrl}
                                    alt={demo.title}
                                    fill
                                    draggable={false}
                                    className={`object-cover pointer-events-none transition-transform duration-300 ${
                                      isFront ? 'opacity-95 group-hover:scale-[1.02]' : 'opacity-70'
                                    }`}
                                    unoptimized
                                  />
                                ) : demo.video_url ? (
                                  <video
                                    src={`${demo.video_url}#t=0.5`}
                                    muted
                                    playsInline
                                    preload="metadata"
                                    className="w-full h-full object-cover pointer-events-none opacity-95"
                                  />
                                ) : (
                                  <div className="absolute inset-0 bg-gradient-to-tr from-[#1B0A45] via-[#2E1070] to-[#1B0A45]" />
                                )}

                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent"
                                />

                                <div className="absolute top-3 left-3 z-10 max-w-[75%]">
                                  <span className="inline-block px-3 py-1 rounded-lg bg-[var(--bg-deep)]/85 text-white text-xs font-extrabold border border-white/25 truncate max-w-full">
                                    {demo.title}
                                  </span>
                                </div>

                                {isFront && (
                                  <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (suppressDemoPlayClickRef.current || swipeExit) return;
                                        setPlayingDemoVideoId(demo.id);
                                      }}
                                      aria-label={`Play demo video: ${demo.title}`}
                                      className="pointer-events-auto w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[image:var(--grad-button)] text-white border border-white/25 shadow-[0_8px_24px_var(--glow)] flex items-center justify-center transition-transform duration-200 group-hover:scale-105 cursor-pointer"
                                    >
                                      <Play className="w-8 h-8 sm:w-9 sm:h-9 fill-current translate-x-0.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {demoSlides.length > 1 && !playingDemoVideoId && (
                      <>
                        <button
                          type="button"
                          data-demo-close
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerCardSwipeTo(safeDemoIdx - 1, 1);
                          }}
                          aria-label="Slide to previous demo video"
                          className="hidden sm:flex items-center justify-center absolute left-3 top-1/2 -translate-y-1/2 z-40 w-9 h-9 rounded-full bg-white/95 hover:bg-[var(--card-tint-1)] text-[var(--text-dark)] border border-[var(--border-soft)] shadow-sm cursor-pointer transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          data-demo-close
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerCardSwipeTo(safeDemoIdx + 1, -1);
                          }}
                          aria-label="Slide to next demo video"
                          className="hidden sm:flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 z-40 w-9 h-9 rounded-full bg-white/95 hover:bg-[var(--card-tint-1)] text-[var(--text-dark)] border border-[var(--border-soft)] shadow-sm cursor-pointer transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {demoSlides.length >= 1 && (
                  <div className="flex items-center justify-center">
                    <div
                      role="tablist"
                      aria-label="Demo video slides"
                      className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white border border-[var(--border-soft)] shadow-sm"
                    >
                      {demoSlides.map((slide, idx) => {
                        const activeDotIdx = swipeExit ? swipeExit.targetIdx : safeDemoIdx;
                        const isCurrent = idx === activeDotIdx;
                        return (
                          <button
                            key={slide.id}
                            type="button"
                            role="tab"
                            aria-selected={isCurrent}
                            disabled={demoSlides.length <= 1}
                            onClick={() => {
                              if (demoSlides.length <= 1 || idx === safeDemoIdx || swipeExit) return;
                              triggerCardSwipeTo(idx, idx > safeDemoIdx ? -1 : 1);
                            }}
                            aria-label={`Demo video ${idx + 1}: ${slide.title}`}
                            className={`w-2.5 h-2.5 rounded-full transition-transform duration-200 ${
                              demoSlides.length <= 1 ? 'cursor-default' : 'cursor-pointer'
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
              </>
            ) : (
              <div className="neo-container overflow-hidden bg-white p-10 text-center text-[var(--text-body)] space-y-2">
                <Video className="w-10 h-10 mx-auto text-[var(--primary)] opacity-70" />
                <p className="text-sm font-semibold text-[var(--text-dark)]">
                  Teacher has not published a free demo video yet.
                </p>
              </div>
            )}
          </section>
        )}

        {/* ======================================================================= */}
        {/* REQUIREMENT 4: SUBJECT FILTER (ONLY IF MULTIPLE SUBJECTS EXIST) */}
        {/* ======================================================================= */}
        {hasMultipleSubjects && (
          <div className="flex items-center gap-2 flex-wrap pt-2">
            <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-dark)] mr-1">
              Filter Subject:
            </span>
            <button
              type="button"
              onClick={() => setFilterSubject('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                filterSubject === 'all'
                  ? 'bg-[image:var(--grad-button)] border-transparent text-white shadow-[0_6px_16px_-4px_var(--glow)]'
                  : 'bg-white border-[var(--border-soft)] dark:bg-neutral-900 text-[var(--text-dark)] dark:text-neutral-300 hover:bg-[var(--input-bg)]'
              }`}
            >
              All Subjects
            </button>
            {availableSubjects.map((subj) => (
              <button
                key={subj}
                type="button"
                onClick={() => setFilterSubject(subj)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                  filterSubject.toLowerCase() === subj.toLowerCase()
                    ? 'bg-[image:var(--grad-button)] border-transparent text-white shadow-[0_6px_16px_-4px_var(--glow)]'
                    : 'bg-white border-[var(--border-soft)] dark:bg-neutral-900 text-[var(--text-dark)] dark:text-neutral-300 hover:bg-[var(--input-bg)]'
                }`}
              >
                {subj}
              </button>
            ))}
          </div>
        )}

        {/* Expired Subscription Notice Banner */}
        {isSubscriptionExpired && (
          <div className="p-5 neo-card-secondary bg-white dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="card-title-fredoka text-base text-[var(--text-dark)]">Subscription Expired</h3>
                <p className="text-xs font-medium text-amber-900 dark:text-amber-300 mt-0.5">
                  Your subscription to this channel expired{subscriptionStatus?.expiresAt ? ` on ${new Date(subscriptionStatus.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}. Paid lectures, quizzes, and homework are locked until renewed.
                </p>
              </div>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsPackageModalOpen(true)}
              className="shrink-0 self-start sm:self-center"
            >
              Renew Subscription
            </Button>
          </div>
        )}

        {/* ======================================================================= */}
        {/* REQUIREMENT 4: CONTENT LISTING WITH 1.5 UNITS INITIAL EXPANDABLE PREVIEW */}
        {/* ======================================================================= */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="section-heading-fredoka text-xl sm:text-2xl text-[var(--text-dark)] dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[var(--primary)] dark:text-[var(--primary-light)]" />
              {isSubscribed ? <span>Curriculum Units &amp; Study <span className="funky">Material</span></span> : <span>Curriculum Units &amp; <span className="funky">Syllabus</span></span>}
            </h2>
            <span className="text-xs font-bold text-[var(--text-body)]">
              {filteredUnits.length} {filteredUnits.length === 1 ? 'Unit' : 'Units'}
            </span>
          </div>

          {filteredUnits.length > 0 ? (
            <div className="relative">
              {/* Expandable Container: Initially clips at ~1.5 units if not expanded */}
              <div
                className={`space-y-4 transition-all duration-300 ${
                  !isContentExpanded && filteredUnits.length > 1
                    ? 'max-h-[580px] overflow-hidden pr-2 pb-2'
                    : 'max-h-none'
                }`}
              >
                {filteredUnits.map((unit, uIdx) => {
                  const unitVideos = videos.filter((v) => v.unit_id === unit.id);
                  const unitQuizzes = quizzes.filter((q) => q.unit_id === unit.id);
                  const unitHomework = homework.filter((h) => h.unit_id === unit.id);

                  const isUnitUnlocked = Boolean(
                    subscriptionStatus?.hasChannelWideSubscription ||
                    (unit.subject_name && subscriptionStatus?.activeSubjectNames?.includes(unit.subject_name))
                  );

                  return (
                    <Card
                      key={unit.id}
                      variant="secondary"
                      className="overflow-hidden"
                    >
                      {/* Unit Header */}
                      <div className="p-5 sm:p-6 rounded-t-[13px] border-b border-[var(--border-soft)] dark:border-neutral-800 bg-white dark:bg-neutral-950/40">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--primary)] dark:text-[var(--primary-light)]">
                                Unit {unit.unit_number || uIdx + 1}
                              </span>
                              {unit.subject_name && (
                                <Badge variant="secondary" className="text-[10px]">
                                  {unit.subject_name}
                                </Badge>
                              )}
                            </div>
                            <h3 className="card-title-fredoka text-lg sm:text-xl text-[var(--text-dark)] dark:text-white">
                              {unit.title}
                            </h3>
                            {unit.description && (
                              <p className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400">
                                {unit.description}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Topics inside unit */}
                        {unit.topics && unit.topics.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-3">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-dark)]">Topics:</span>
                            {unit.topics.map((t, tIdx) => (
                              <span
                                key={t.id || tIdx}
                                className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white dark:bg-neutral-800 text-[var(--text-dark)] dark:text-neutral-300 border border-[var(--border-soft)]"
                              >
                                {t.title}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Unit Content Items */}
                      <CardContent className="p-4 sm:p-6 space-y-2.5">
                        {/* Videos */}
                        {unitVideos.map((video) => {
                          const canPlay = video.is_demo || isUnitUnlocked;
                          const isCompleted = studentProgress.progressMap[video.id] === 'completed';

                          return (
                            <div
                              key={video.id}
                              onClick={() => handleContentVideoClick(video)}
                              className={`flex items-center justify-between p-3.5 rounded-xl border border-[var(--border-soft)] transition-all cursor-pointer ${
                                canPlay
                                  ? 'bg-white dark:bg-[#2A1068] hover:border-[var(--primary-light)] hover:shadow-sm'
                                  : 'bg-white dark:bg-neutral-950/10 hover:bg-[var(--input-bg)]'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className={`w-9 h-9 rounded-lg border border-[var(--border-soft)] flex items-center justify-center shrink-0 ${
                                    isCompleted
                                      ? 'bg-emerald-500 text-white'
                                      : canPlay
                                      ? 'bg-[var(--primary)] text-white'
                                      : 'bg-neutral-200 dark:bg-neutral-800 text-[var(--text-dark)]'
                                  }`}
                                >
                                  {isCompleted ? <Check className="w-5 h-5" /> : <Video className="w-4 h-4" />}
                                </div>
                                <div className="min-w-0">
                                  <h4 className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-neutral-100 truncate">
                                    {video.title}
                                  </h4>
                                  {video.duration_seconds && (
                                    <span className="text-[11px] font-semibold text-[var(--text-body)]">
                                      {Math.floor(video.duration_seconds / 60)} mins
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Badges: Free Demo vs Unlocked/Completed vs Locked */}
                              <div>
                                {video.is_demo ? (
                                  <Badge variant="success" className="flex items-center gap-1 text-xs">
                                    <Play className="w-3 h-3 fill-current" />
                                    ▶ Free Demo
                                  </Badge>
                                ) : isUnitUnlocked ? (
                                  isCompleted ? (
                                    <Badge variant="success" className="text-xs flex items-center gap-1">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Done
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-xs text-[var(--primary)]">
                                      Watch Lesson
                                    </Badge>
                                  )
                                ) : (
                                  <Badge variant="outline" className="flex items-center gap-1 text-xs text-[var(--text-body)]">
                                    <Lock className="w-3 h-3 text-[var(--text-body)]" />
                                    🔒 Locked
                                  </Badge>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {/* Quizzes */}
                        {unitQuizzes.map((quiz) => {
                          const isCompleted = studentProgress.progressMap[quiz.id] === 'completed';

                          return (
                            <div
                              key={quiz.id}
                              onClick={() => handleInteractiveContentClick('quiz', quiz.id, unit.id)}
                              className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--border-soft)] bg-white dark:bg-amber-950/10 hover:border-[var(--primary)] hover:shadow-sm transition-all cursor-pointer"
                            >
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-9 h-9 rounded-lg border border-[var(--border-soft)] flex items-center justify-center shrink-0 ${
                                    isCompleted
                                      ? 'bg-emerald-500 text-white'
                                      : 'bg-amber-400 text-[var(--text-dark)]'
                                  }`}
                                >
                                  {isCompleted ? <Check className="w-5 h-5" /> : <HelpCircle className="w-4 h-4" />}
                                </div>
                                <div>
                                  <h4 className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-neutral-100">
                                    🧪 Interactive Quiz — {quiz.title}
                                  </h4>
                                  <span className="text-[11px] font-semibold text-[var(--text-body)]">
                                    Total Marks: {quiz.total_marks} marks
                                  </span>
                                </div>
                              </div>
                              {isUnitUnlocked ? (
                                isCompleted ? (
                                  <Badge variant="success" className="text-xs">
                                    ✓ Submitted
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-xs text-amber-800">
                                    Take Quiz
                                  </Badge>
                                )
                              ) : (
                                <Badge variant="outline" className="flex items-center gap-1 text-xs text-[var(--text-body)]">
                                  <Lock className="w-3 h-3" />
                                  🔒 Locked
                                </Badge>
                              )}
                            </div>
                          );
                        })}

                        {/* Homework */}
                        {unitHomework.map((hw) => {
                          const isCompleted = studentProgress.progressMap[hw.id] === 'completed';

                          return (
                            <div
                              key={hw.id}
                              onClick={() => handleInteractiveContentClick('homework', hw.id, unit.id)}
                              className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--border-soft)] bg-white dark:bg-blue-950/10 hover:border-[var(--primary)] hover:shadow-sm transition-all cursor-pointer"
                            >
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-9 h-9 rounded-lg border border-[var(--border-soft)] flex items-center justify-center shrink-0 ${
                                    isCompleted
                                      ? 'bg-emerald-500 text-white'
                                      : 'bg-[image:var(--grad-button)] text-white'
                                  }`}
                                >
                                  {isCompleted ? <Check className="w-5 h-5" /> : <FileText className="w-4 h-4" />}
                                </div>
                                <div>
                                  <h4 className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-neutral-100">
                                    📝 Homework Assignment — {hw.title}
                                  </h4>
                                  {hw.due_date && (
                                    <span className="text-[11px] font-semibold text-[var(--text-body)]">
                                      Due by: {hw.due_date}
                                    </span>
                                  )}
                                </div>
                              </div>
                              {isUnitUnlocked ? (
                                isCompleted ? (
                                  <Badge variant="success" className="text-xs">
                                    ✓ Completed
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-xs text-[var(--primary)]">
                                    Open Task
                                  </Badge>
                                )
                              ) : (
                                <Badge variant="outline" className="flex items-center gap-1 text-xs text-[var(--text-body)]">
                                  <Lock className="w-3 h-3" />
                                  🔒 Locked
                                </Badge>
                              )}
                            </div>
                          );
                        })}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {/* Merge / Fade Bottom Overlay with Expand Button */}
              {!isContentExpanded && filteredUnits.length > 1 ? (
                <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[var(--page-bg)] dark:from-[var(--bg-deep)] via-[var(--page-bg)]/90 dark:via-[var(--bg-deep)]/90 to-transparent flex items-end justify-center pb-4 pointer-events-auto">
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => setIsContentExpanded(true)}
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <span>Expand Full Syllabus ({filteredUnits.length} Units)</span>
                    <ChevronDown className="w-4 h-4" />
                  </Button>
                </div>
              ) : filteredUnits.length > 1 ? (
                <div className="pt-3 text-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsContentExpanded(false)}
                    className="text-xs text-[var(--text-body)] hover:text-[var(--text-dark)] dark:hover:text-white"
                  >
                    <ChevronUp className="w-4 h-4 mr-1.5" />
                    Collapse Units
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            <Card variant="secondary" className="p-12 text-center">
              <p className="text-xs font-bold text-[var(--text-body)]">
                Teacher has not published units for this subject yet.
              </p>
            </Card>
          )}
        </section>

        {/* ======================================================================= */}
        {/* REQUIREMENT 4: “FROM TEACHER” SECTION */}
        {/* ======================================================================= */}
        <section className="p-6 neo-container space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[var(--card-tint-1)] dark:bg-[#3B1590] border border-[var(--border-soft)] text-[var(--text-dark)] dark:text-[var(--primary-light)] flex items-center justify-center">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h3 className="card-title-fredoka text-lg sm:text-xl text-[var(--text-dark)] dark:text-white">
                  From Teacher
                </h3>
                <p className="font-subheading text-xs font-medium text-[var(--text-body)] dark:text-neutral-400">
                  Direct activities, concept instructions, and tasks assigned to you.
                </p>
              </div>
            </div>

            <Badge variant="outline" className="text-xs">
              {teacherMessages.length} {teacherMessages.length === 1 ? 'Notice' : 'Notices'}
            </Badge>
          </div>

          {teacherMessages.length === 0 ? (
            <div className="p-8 rounded-2xl text-center bg-white dark:bg-neutral-950/40 border border-dashed border-[var(--border-soft)] dark:border-neutral-800 space-y-1">
              <Clock className="w-6 h-6 text-[var(--text-dark)] mx-auto mb-1" />
              <p className="card-title-fredoka text-xs text-[var(--text-dark)] dark:text-neutral-300">
                No active teacher instructions at the moment
              </p>
              <p className="text-[11px] font-medium text-[var(--text-body)]">
                Activities sent by {channel.name} will appear here for you to review and mark as completed.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {teacherMessages.map((msg) => {
                const isDone = msg.status === 'completed';

                return (
                  <div
                    key={msg.id}
                    className={`p-4 rounded-xl border border-[var(--border-soft)] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isDone
                        ? 'bg-white dark:bg-emerald-950/10'
                        : 'bg-white dark:bg-[#2A1068]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white">
                          {msg.title}
                        </h4>
                        <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-lg bg-[var(--card-tint-1)] border border-[var(--border-soft)] dark:bg-neutral-800 text-[var(--text-dark)] dark:text-neutral-300">
                          {msg.action_type || 'Instruction'}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400 leading-relaxed">
                        {msg.content}
                      </p>
                    </div>

                    <div className="shrink-0 self-end sm:self-center">
                      {msg.action_type === 'message' ? (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-800 text-[var(--text-dark)] dark:text-neutral-300 text-xs font-bold border border-[var(--border-soft)] dark:border-neutral-700">
                          <MessageSquare className="w-4 h-4" />
                          Message
                        </div>
                      ) : isDone ? (
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 text-xs font-extrabold border border-[var(--border-soft)] dark:border-emerald-800">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          ✓ Task Done
                        </div>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleMarkProcessComplete(msg.id)}
                          className="flex items-center gap-1.5 text-xs"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Mark as Done
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ======================================================================= */}
        {/* REVIEWS SECTION */}
        {/* ======================================================================= */}
        <section className="space-y-4">
          <h2 className="section-heading-fredoka text-xl sm:text-2xl text-[var(--text-dark)] dark:text-white">
            Student <span className="funky">Reviews</span> ({reviews.length})
          </h2>
          {reviews.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reviews.map((rev) => (
                <Card key={rev.id} variant="secondary" className="p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white">
                      {rev.student_name || 'Enrolled Student'}
                    </span>
                    <div className="flex items-center gap-1 text-amber-600 font-extrabold text-xs">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>{rev.rating.toFixed(1)}</span>
                    </div>
                  </div>
                  <p className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400 leading-relaxed">
                    &ldquo;{rev.review_text}&rdquo;
                  </p>
                </Card>
              ))}
            </div>
          ) : (
            <Card variant="secondary" className="p-6 text-center">
              <p className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400">
                Reviews will appear here once students start learning.
              </p>
            </Card>
          )}
        </section>
      </main>

      {/* ========================================================================= */}
      {/* MODAL: SUBSCRIBE / PAYMENT INFO POPUP */}
      {/* ========================================================================= */}
      {isPackageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="neo-container w-full max-w-xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-6 py-5 rounded-t-[17px] border-b border-[var(--border-soft)] dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-between">
              <div>
                <Badge variant="primary" className="text-[10px] uppercase font-bold tracking-wider mb-1">
                  Subscription / Package Options
                </Badge>
                <h3 className="card-title-fredoka text-xl text-[var(--text-dark)] dark:text-white">
                  Unlock {channel.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPackageModalOpen(false)}
                className="p-1.5 rounded-xl border border-[var(--border-soft)] bg-white text-[var(--text-dark)] hover:bg-[var(--card-tint-1)] dark:hover:text-neutral-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body: 3 Package Options */}
            <div className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
              {subscriptionSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                  {subscriptionSuccess}
                </div>
              )}

              <p className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400">
                Select your preferred learning plan. Choose full channel access, class-specific curriculum, or targeted subject mastery.
              </p>

              {/* Duration Selector Tabs with dynamic plan duration */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] ui-eyebrow text-[var(--text-dark)] uppercase tracking-wider block">
                    Access Duration: <span className="text-[var(--primary)] dark:text-[var(--primary-light)] font-black">{selectedDuration === '1_month' ? '1 Month' : selectedDuration === '6_months' ? '6 Months' : '1 Year'}</span>
                  </label>
                  <span className="text-[10px] text-[var(--text-body)] font-semibold">Calendar-based cycle</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['1_month', '6_months', '12_months'] as SubscriptionDuration[]).map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setSelectedDuration(dur)}
                      className={`py-2 px-3 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                        selectedDuration === dur
                          ? 'bg-[image:var(--grad-button)] border-transparent text-white shadow-[0_6px_16px_-4px_var(--glow)]'
                          : 'bg-white border-[var(--border-soft)] dark:bg-neutral-900 text-[var(--text-dark)] dark:text-neutral-300 hover:bg-[var(--input-bg)]'
                      }`}
                    >
                      {dur === '1_month' ? '1 Month' : dur === '6_months' ? '6 Months' : '1 Year'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-1">
                {/* 1. Entire Channel */}
                <div
                  onClick={() => setSelectedScope('channel')}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    selectedScope === 'channel'
                      ? 'border-[var(--primary)] bg-[var(--card-tint-1)]/50 dark:bg-[#3B1590]/40 shadow-xs'
                      : 'border-[var(--border-soft)] bg-white hover:bg-[var(--input-bg)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-4 h-4 rounded-full border border-[var(--primary)] flex items-center justify-center ${
                          selectedScope === 'channel'
                            ? 'bg-[var(--primary)]'
                            : 'bg-white'
                        }`}
                      >
                        {selectedScope === 'channel' && (
                          <div className="w-1.5 h-1.5 rounded-full bg-white" />
                        )}
                      </div>
                      <span className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white">
                        Entire Channel Subscription
                      </span>
                    </div>
                    <span className="kpi-number text-base text-[var(--primary)] dark:text-[var(--primary-light)]">
                      ₹{(() => {
                        const p = monetizationPricing?.channelPricing;
                        if (!p) return '1,199';
                        const base =
                          selectedDuration === '12_months'
                            ? p.yearly_paise || p.monthly_paise * 10
                            : selectedDuration === '6_months'
                            ? p.six_month_paise || p.monthly_paise * 5
                            : p.monthly_paise;
                        const student =
                          selectedDuration === '12_months'
                            ? p.student_yearly_paise || Math.round(base * 1.2)
                            : selectedDuration === '6_months'
                            ? p.student_six_month_paise || Math.round(base * 1.2)
                            : p.student_monthly_paise || Math.round(base * 1.2);
                        return (student / 100).toLocaleString('en-IN');
                      })()}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400 mt-1 pl-6">
                    Full access to all current and upcoming subjects, units, videos, and materials in this channel (includes 20% platform fee).
                  </p>
                </div>

                {/* 2. Particular Subject */}
                <div
                  onClick={() => setSelectedScope('subject')}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    selectedScope === 'subject'
                      ? 'border-[var(--primary)] bg-[var(--card-tint-1)]/50 dark:bg-[#3B1590]/40 shadow-xs'
                      : 'border-[var(--border-soft)] bg-white hover:bg-[var(--input-bg)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-4 h-4 rounded-full border border-[var(--primary)] flex items-center justify-center ${
                          selectedScope === 'subject'
                            ? 'bg-[var(--primary)]'
                            : 'bg-white'
                        }`}
                      >
                        {selectedScope === 'subject' && (
                          <div className="w-1.5 h-1.5 rounded-full bg-white" />
                        )}
                      </div>
                      <span className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white">
                        Subject Subscription
                      </span>
                    </div>
                    <span className="kpi-number text-base text-[var(--primary)] dark:text-[var(--primary-light)]">
                      ₹{(() => {
                        const match = monetizationPricing?.subjectPricing?.find((s) => s.subject_name === selectedSubject);
                        if (!match) return '599';
                        const base =
                          selectedDuration === '12_months'
                            ? match.yearly_paise || match.monthly_paise * 10
                            : selectedDuration === '6_months'
                            ? match.six_month_paise || match.monthly_paise * 5
                            : match.monthly_paise;
                        const student =
                          selectedDuration === '12_months'
                            ? match.student_yearly_paise || Math.round(base * 1.2)
                            : selectedDuration === '6_months'
                            ? match.student_six_month_paise || Math.round(base * 1.2)
                            : match.student_monthly_paise || Math.round(base * 1.2);
                        return (student / 100).toLocaleString('en-IN');
                      })()}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[var(--text-body)] dark:text-neutral-400 mt-1 pl-6">
                    Targeted access to all units and lessons for a specific subject only.
                  </p>

                  {/* Subject selector when subject scope chosen */}
                  {selectedScope === 'subject' && monetizationPricing?.subjectPricing && monetizationPricing.subjectPricing.length > 0 && (
                    <div className="mt-3 pl-6" onClick={(e) => e.stopPropagation()}>
                      <label className="text-[10px] ui-eyebrow text-[var(--text-dark)] uppercase tracking-wider block mb-1">
                        Select Subject:
                      </label>
                      <select
                        value={selectedSubject}
                        onChange={(e) => setSelectedSubject(e.target.value)}
                        className="neo-input w-full text-xs py-1.5 px-2.5"
                      >
                        {monetizationPricing.subjectPricing.map((s, idx) => (
                          <option key={s.subject_name || idx} value={s.subject_name || ''}>
                            {s.subject_name || 'Subject'}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {/* Error notice if checkout fails */}
              {paymentError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-300">
                  <p className="font-bold">Payment Notice</p>
                  <p className="mt-0.5">{paymentError}</p>
                </div>
              )}

              {/* Razorpay Trust Badge */}
              <div className="p-3 rounded-xl bg-white border border-[var(--border-soft)] dark:bg-neutral-800 text-[11px] text-[var(--text-dark)] dark:text-neutral-300 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="font-bold">Secured by Razorpay • 256-bit SSL</span>
                </div>
                <span className="text-[10px] uppercase font-black tracking-wider px-1.5 py-0.5 rounded-md bg-[var(--card-tint-1)] border border-[var(--border-soft)] dark:bg-neutral-700 text-[var(--text-dark)] dark:text-neutral-300">
                  Instant Activation
                </span>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 rounded-b-[17px] border-t border-[var(--border-soft)] dark:border-neutral-800 bg-white dark:bg-neutral-950/30 flex items-center justify-between gap-3">
              <span className="kpi-number text-xs text-[var(--text-dark)] dark:text-neutral-300">
                Total: ₹{(currentPlanPricePaise / 100).toLocaleString('en-IN')}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsPackageModalOpen(false);
                    setPaymentError(null);
                  }}
                  disabled={processingSubscribe}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleConfirmPackageSelection}
                  disabled={processingSubscribe}
                  isLoading={processingSubscribe}
                  className="px-5"
                >
                  {isSubscriptionExpired ? 'Renew Now' : 'Pay Now'} (₹{(currentPlanPricePaise / 100).toLocaleString('en-IN')})
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
      <Footer />
    </div>
  );
}

export default function ChannelDetailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center dashboard-background">
        <div className="w-12 h-12 rounded-full border-4 border-[var(--border-soft)] border-t-[var(--primary)] animate-spin" />
      </div>
    }>
      <ChannelDetailContent />
    </Suspense>
  );
}
