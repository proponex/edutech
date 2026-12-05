'use client';

import React, { useEffect, useState, useCallback, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronRight,
  ChevronLeft,
  Trophy,
  Target,
  Lock,
  Maximize2,
  ShieldAlert,
} from 'lucide-react';
import { StudentService } from '@/lib/student-service';
import { NavbarWaveBackdrop } from '@/components/layout/navbar-wave-backdrop';
import { useScrolledNavbar } from '@/components/layout/use-scrolled-navbar';

function getDocumentFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return doc.fullscreenElement || doc.webkitFullscreenElement || null;
}

function isDocumentFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as Document & { webkitFullscreenEnabled?: boolean };
  return Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
}

async function enterBrowserFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const docEl = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  try {
    if (!getDocumentFullscreenElement()) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      }
    }
    const nav = navigator as Navigator & {
      keyboard?: { lock?: (keys?: string[]) => Promise<void>; unlock?: () => void };
    };
    await nav.keyboard?.lock?.(['Escape']).catch(() => {});
  } catch {
    // Caller checks actual fullscreen state below
  }
  return Boolean(getDocumentFullscreenElement());
}

async function exitBrowserFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    const nav = navigator as Navigator & {
      keyboard?: { unlock?: () => void };
    };
    nav.keyboard?.unlock?.();
    const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
    if (getDocumentFullscreenElement()) {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    }
  } catch {
    // Ignore errors when leaving fullscreen
  }
}

function QuizPageContent() {
  const params = useParams();
  const router = useRouter();
  const isScrolled = useScrolledNavbar();
  const quizId = params?.quizId as string;
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Data State
  const [quiz, setQuiz] = useState<any>(null);
  const [attempt, setAttempt] = useState<any>(null);

  // Taker State
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);

  // Strict Fullscreen Lock State (cannot exit until quiz is completed)
  const [hasEnteredQuizMode, setHasEnteredQuizMode] = useState(false);
  const [isFullscreenActive, setIsFullscreenActive] = useState(false);
  const [fullscreenSupported, setFullscreenSupported] = useState(true);
  const [lockWarning, setLockWarning] = useState<string | null>(null);
  const [exitAttemptCount, setExitAttemptCount] = useState(0);

  const isQuizLockedInProgress = Boolean(!loading && quiz && !attempt?.is_completed);
  const isQuizViewAccessible =
    hasEnteredQuizMode && (!fullscreenSupported || isFullscreenActive);

  useEffect(() => {
    async function loadData() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) {
          router.push('/');
          return;
        }

        const { data: profileData } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
        if (profileData) setCurrentUser(profileData);

        const quizData = await StudentService.getQuizDetails(quizId);
        if (!quizData) {
          router.push('/student');
          return;
        }

        // Subscription authorization check for students
        if (!profileData || profileData.role === 'student') {
          const subStatus = await StudentService.getSubscriptionStatus(session.user.id, quizData.channel_id);
          try {
            const pricingRes = await fetch(`/api/monetization/pricing?channelId=${quizData.channel_id}`);
            if (pricingRes.ok) {
              const pricingData = await pricingRes.json();
              const isPaid = Boolean(pricingData?.channelPricing?.is_paid);
              if (isPaid && !subStatus.hasActiveSubscription) {
                router.push(`/channels/${quizData.channel_id}?action=subscribe`);
                return;
              }
            }
          } catch {
            // Non-blocking fallback
          }
        }

        setQuiz(quizData);

        // Check for existing attempt
        const existingAttempt = await StudentService.getQuizAttempt(session.user.id, quizId);
        if (existingAttempt && existingAttempt.is_completed) {
          setAttempt(existingAttempt);
          await exitBrowserFullscreen();
        } else {
          // Initialize timer if not attempted
          const limitSeconds = (quizData.time_limit_minutes || 0) * 60;
          setTimeLeft(limitSeconds > 0 ? limitSeconds : 0);

          const supported = isDocumentFullscreenSupported();
          setFullscreenSupported(supported);
          const activeNow = Boolean(getDocumentFullscreenElement());
          setIsFullscreenActive(activeNow);
          if (activeNow) {
            setHasEnteredQuizMode(true);
          }
        }
      } catch (err) {
        console.error('Error loading quiz:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [quizId, router, supabase]);

  // Enforce browser fullscreen lock and block escaping/navigation until quiz completion
  useEffect(() => {
    if (!isQuizLockedInProgress) return;

    const handleFullscreenChange = () => {
      const nowFull = Boolean(getDocumentFullscreenElement());
      setIsFullscreenActive(nowFull);
      if (!nowFull) {
        setExitAttemptCount((prev) => prev + 1);
        setLockWarning(
          'Fullscreen mode exited. Return to fullscreen to continue and finish your quiz.'
        );
      } else {
        setLockWarning(null);
      }
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    // Keep browser Back button pinned on the active quiz URL until submitted
    window.history.pushState({ quizLocked: true }, '', window.location.href);
    const handlePopState = () => {
      window.history.pushState({ quizLocked: true }, '', window.location.href);
      setLockWarning('You cannot leave or navigate back until you finish the quiz.');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const isReload = e.key === 'F5' || ((e.ctrlKey || e.metaKey) && key === 'r');
      const isCloseOrBack =
        ((e.ctrlKey || e.metaKey) && (key === 'w' || key === 'l')) ||
        (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight'));

      if (e.key === 'Escape' || isReload || isCloseOrBack) {
        e.preventDefault();
        setLockWarning('Leaving or refreshing is disabled until you submit the quiz.');
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isQuizLockedInProgress]);

  const handleEnterQuizFullscreen = async () => {
    setLockWarning(null);
    const supported = isDocumentFullscreenSupported();
    setFullscreenSupported(supported);

    const entered = await enterBrowserFullscreen();
    if (entered || !supported) {
      setIsFullscreenActive(entered);
      setHasEnteredQuizMode(true);
    } else {
      setIsFullscreenActive(false);
      setLockWarning(
        'Your browser blocked fullscreen. Please allow fullscreen permission and try again to take this quiz.'
      );
    }
  };

  const submitQuiz = useCallback(
    async (finalAnswers: Record<string, string>) => {
      if (!quiz || !currentUser || isSubmitting) return;
      setIsSubmitting(true);
      setShowConfirmSubmit(false);

      try {
        let score = 0;
        let totalMarks = 0;
        let correctCount = 0;
        let wrongCount = 0;

        quiz.questions.forEach((q: any) => {
          totalMarks += q.marks || 1;
          const selectedOptId = finalAnswers[q.id];
          const correctOpt = q.options.find((o: any) => o.is_correct);

          if (selectedOptId) {
            if (correctOpt && selectedOptId === correctOpt.id) {
              score += q.marks || 1;
              correctCount++;
            } else {
              wrongCount++;
            }
          }
        });

        const timeTakenSeconds = quiz.time_limit_minutes * 60 - timeLeft;

        await StudentService.submitQuizAttempt({
          studentId: currentUser.id,
          quizId: quiz.id,
          score,
          totalMarks,
          correctCount,
          wrongCount,
          timeTakenSeconds: timeTakenSeconds > 0 ? timeTakenSeconds : 0,
          answers: finalAnswers,
        });

        // Update student progress record to completed
        await StudentService.updateContentProgress({
          studentId: currentUser.id,
          channelId: quiz.channel_id,
          contentType: 'quiz',
          contentId: quiz.id,
          status: 'completed',
        });

        // Fetch the newly created attempt & release fullscreen lock once completed
        const newAttempt = await StudentService.getQuizAttempt(currentUser.id, quiz.id);
        setAttempt(newAttempt);
        await exitBrowserFullscreen();
        window.scrollTo(0, 0);
      } catch (err) {
        console.error('Error submitting quiz:', err);
        alert('Failed to submit quiz. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
    },
    [currentUser, isSubmitting, quiz, timeLeft]
  );

  const handleAutoSubmit = useCallback(async () => {
    if (isSubmitting) return;
    await submitQuiz(answers);
  }, [answers, isSubmitting, submitQuiz]);

  // Timer Countdown Effect (runs only once student is inside the active quiz lock mode)
  useEffect(() => {
    if (
      loading ||
      !isQuizViewAccessible ||
      attempt?.is_completed ||
      timeLeft <= 0 ||
      !quiz?.time_limit_minutes
    ) {
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, isQuizViewAccessible, attempt, timeLeft, quiz, handleAutoSubmit]);

  const handleOptionSelect = (questionId: string, optionId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-transparent flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 rounded-full border-4 border-[#9677D9] border-t-[#111111] animate-spin mx-auto" />
        <p className="text-sm font-black uppercase tracking-wider font-display text-[#111111] bg-white px-5 py-2 rounded-xl border-2 border-[#111111] shadow-[4px_4px_0_#111111]">Loading Quiz Experience...</p>
      </div>
    );
  }

  if (!quiz) return null;

  const currentQuestion = quiz.questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === quiz.questions.length - 1;
  const isTimeRunningOut = timeLeft > 0 && timeLeft < 60; // Less than 1 min
  const hasTimeLimit = (quiz.time_limit_minutes || 0) > 0;

  // =========================================================================================
  // RENDER: COMPLETED / RESULT VIEW
  // =========================================================================================
  if (attempt?.is_completed) {
    const scorePercentage = Math.round((attempt.score / attempt.total_marks) * 100) || 0;

    return (
      <div className="min-h-screen bg-transparent pb-20">
        {/* Header */}
        <header className="sticky top-0 z-40 w-full pointer-events-none">
          <div
            className={`pointer-events-auto relative mx-auto bg-[#270A63] text-white border-4 border-[#111111] transition-[transform,width,border-radius,box-shadow] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
              isScrolled
                ? 'translate-y-2.5 sm:translate-y-3 w-[calc(100%-16px)] sm:w-[calc(100%-32px)] rounded-2xl shadow-[6px_6px_0_#111111]'
                : 'translate-y-0 w-full rounded-none shadow-none'
            }`}
          >
            <NavbarWaveBackdrop isRounded={isScrolled} />
            <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
              <button
                onClick={() => router.push(quiz?.channel_id ? `/channels/${quiz.channel_id}` : '/student')}
                className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#EAE2F8] hover:text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Channel
              </button>
              <div className="text-sm font-black font-display text-white truncate mx-4">
                {quiz.title} - Results
              </div>
              <div className="w-16" /> {/* Spacer */}
            </div>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
          {/* Summary Card */}
          <Card className="bg-[#111111] text-white shadow-[8px_8px_0_#A394C5] overflow-hidden relative">
            <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
              <Trophy className="w-48 h-48" />
            </div>
            <CardContent className="p-8 sm:p-10 relative z-10 flex flex-col items-center text-center space-y-6">
              <div className="inline-flex items-center justify-center px-4 py-1.5 rounded-full border-2 border-[#A394C5] bg-[#1E1035] text-[#EEE8FF] text-xs font-extrabold uppercase tracking-widest">
                Quiz Completed
              </div>

              <div>
                <div className="text-6xl sm:text-7xl font-black font-display tracking-tight text-white">
                  {attempt.score} <span className="text-3xl sm:text-4xl text-[#A394C5] font-bold">/ {attempt.total_marks}</span>
                </div>
                <p className="mt-2 text-[#EEE8FF] font-bold text-lg">
                  Total Score ({scorePercentage}%)
                </p>
              </div>

              <div className="flex items-center gap-4 sm:gap-8 pt-4 w-full justify-center">
                <div className="flex flex-col items-center p-4 rounded-xl bg-white text-[#111111] border-2 border-[#111111] shadow-[4px_4px_0_#A394C5] min-w-[100px]">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 mb-1" />
                  <span className="text-2xl font-black font-display">{attempt.correct_count}</span>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-700">Correct</span>
                </div>
                <div className="flex flex-col items-center p-4 rounded-xl bg-white text-[#111111] border-2 border-[#111111] shadow-[4px_4px_0_#A394C5] min-w-[100px]">
                  <XCircle className="w-6 h-6 text-red-600 mb-1" />
                  <span className="text-2xl font-black font-display">{attempt.wrong_count}</span>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-700">Wrong</span>
                </div>
                <div className="flex flex-col items-center p-4 rounded-xl bg-white text-[#111111] border-2 border-[#111111] shadow-[4px_4px_0_#A394C5] min-w-[100px]">
                  <Target className="w-6 h-6 text-amber-600 mb-1" />
                  <span className="text-2xl font-black font-display">{attempt.score * 10}</span>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-700">Points</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Detailed Review */}
          <div className="space-y-6">
            <h3 className="text-2xl font-black text-[#111111] dark:text-white font-display px-1">
              Detailed Review
            </h3>

            {quiz.questions.map((q: any, idx: number) => {
              const studentOptId = attempt.answers?.[q.id];
              const correctOpt = q.options.find((o: any) => o.is_correct);
              const isCorrect = studentOptId === correctOpt?.id;

              return (
                <Card key={q.id} variant="secondary" className="overflow-hidden">
                  <div className={`p-4 rounded-t-[10px] border-b-2 border-[#111111] dark:border-white/25 ${isCorrect ? 'bg-emerald-50/70 dark:bg-emerald-950/20' : 'bg-red-50/70 dark:bg-red-950/20'} flex items-start justify-between gap-4`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg border-2 border-[#111111] flex items-center justify-center shrink-0 ${isCorrect ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-400' : 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-400'}`}>
                        {isCorrect ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                      </div>
                      <h4 className="font-black text-[#111111] dark:text-white font-display text-base">
                        Question {idx + 1}
                      </h4>
                    </div>
                    <Badge variant="outline" className="text-xs bg-white dark:bg-neutral-900">
                      {q.marks} Marks
                    </Badge>
                  </div>

                  <CardContent className="p-6 space-y-6">
                    <p className="text-neutral-800 dark:text-neutral-200 font-medium leading-relaxed whitespace-pre-wrap">
                      {q.question_text}
                    </p>

                    <div className="space-y-3">
                      {q.options.map((opt: any) => {
                        const isStudentChoice = studentOptId === opt.id;
                        const isActualCorrect = opt.is_correct;

                        let optClass = "border-[#111111]/40 dark:border-neutral-700 bg-[#FBF9F2] dark:bg-neutral-950/50 text-neutral-700 dark:text-neutral-300";
                        let Icon = null;

                        if (isActualCorrect) {
                          optClass = "border-[#111111] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 shadow-[3px_3px_0_#111111]";
                          Icon = <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />;
                        } else if (isStudentChoice && !isActualCorrect) {
                          optClass = "border-[#111111] bg-red-50 dark:bg-red-950/40 text-red-950 dark:text-red-100 shadow-[3px_3px_0_#111111]";
                          Icon = <XCircle className="w-5 h-5 text-red-600 shrink-0" />;
                        }

                        return (
                          <div
                            key={opt.id}
                            className={`flex items-center gap-4 p-4 rounded-xl border-2 transition-all ${optClass}`}
                          >
                            <div className="flex-1 font-medium">{opt.option_text}</div>
                            {Icon && <div>{Icon}</div>}
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================================
  // RENDER: ACTIVE QUIZ TAKER VIEW (STRICT FULLSCREEN LOCK UNTIL COMPLETION)
  // =========================================================================================
  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto dashboard-background flex flex-col">
      {/* Sticky Locked Quiz Header (no exit/leave action until quiz is completed) */}
      <header className="sticky top-0 z-40 w-full pointer-events-none">
        <div
          className={`pointer-events-auto relative mx-auto bg-[#270A63] text-white border-4 border-[#111111] transition-[transform,width,border-radius,box-shadow] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
            isScrolled
              ? 'translate-y-2.5 sm:translate-y-3 w-[calc(100%-16px)] sm:w-[calc(100%-32px)] rounded-2xl shadow-[6px_6px_0_#111111]'
              : 'translate-y-0 w-full rounded-none shadow-none'
          }`}
        >
          <NavbarWaveBackdrop isRounded={isScrolled} />
          <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border-2 border-[#111111] bg-[#1E1035] text-[#EEE8FF] text-xs font-extrabold uppercase tracking-wider shrink-0">
              <Lock className="w-3.5 h-3.5 stroke-[2.25]" />
              <span className="hidden sm:inline">Locked Mode</span>
            </div>

            <div className="text-sm font-black text-white truncate mx-2 font-display">
              {quiz.title}
            </div>

            {hasTimeLimit ? (
              <div className={`flex items-center gap-2 px-3 py-1 rounded-xl border-2 border-[#111111] font-extrabold text-sm transition-colors shrink-0 ${isTimeRunningOut
                ? 'bg-red-100 text-red-900 dark:bg-red-900/50 dark:text-red-300 animate-pulse'
                : 'bg-[#EEE8FF] dark:bg-primary-900/40 text-[#111111] dark:text-primary-200'
                }`}>
                <Clock className="w-4 h-4 shrink-0" />
                <span className="tabular-nums tracking-tight">{formatTime(timeLeft)}</span>
              </div>
            ) : (
              <div className="w-20 shrink-0" />
            )}
          </div>

          {/* Progress Bar */}
          <div className={`relative z-10 w-full h-1.5 bg-[#FAF8FF] dark:bg-neutral-800 border-t-2 border-[#111111] overflow-hidden ${isScrolled ? 'rounded-b-[12px]' : 'rounded-none'}`}>
            <div
              className="h-full bg-[#9677D9] transition-all duration-300"
              style={{ width: `${((currentQuestionIndex + 1) / quiz.questions.length) * 100}%` }}
            />
          </div>
        </div>
      </header>

      {lockWarning && isQuizViewAccessible && (
        <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="p-3 rounded-xl border-2 border-[#111111] bg-amber-50 text-[#111111] text-xs font-extrabold flex items-center gap-2 shadow-[3px_3px_0_#111111]">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
            <span>{lockWarning}</span>
          </div>
        </div>
      )}

      {!isQuizViewAccessible && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen Quiz Lock Required"
          className="fixed inset-0 z-[150] dashboard-background flex items-center justify-center p-4"
        >
          <div className="neo-container w-full max-w-lg p-6 sm:p-8 space-y-6 text-center bg-white">
            <div className="w-16 h-16 rounded-2xl bg-[#EEE8FF] border-2 border-[#111111] text-[#6244A6] flex items-center justify-center mx-auto shadow-[4px_4px_0_#111111]">
              <Maximize2 className="w-8 h-8 stroke-[2.25]" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-[#EEE8FF] text-[#111111] border-2 border-[#111111]">
                <Lock className="w-3.5 h-3.5" />
                Fullscreen Exam Lock
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-[#111111] font-display pt-1">
                {hasEnteredQuizMode
                  ? 'Return to Fullscreen to Continue'
                  : quiz.title}
              </h2>
              <p className="text-xs sm:text-sm font-medium text-[#434343] leading-relaxed">
                {hasEnteredQuizMode
                  ? 'Fullscreen mode is mandatory while taking this quiz. Re-enter fullscreen to unlock your questions.'
                  : 'This quiz runs strictly in Fullscreen Mode. Once you begin, you cannot exit fullscreen or leave this page until you finish and submit the quiz.'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-xl border-2 border-[#111111] bg-[#FAF8FF]">
                <span className="text-[10px] font-extrabold uppercase text-[#434343] block">
                  Questions
                </span>
                <span className="text-base font-black text-[#111111] font-display">
                  {quiz.questions.length}
                </span>
              </div>
              <div className="p-3 rounded-xl border-2 border-[#111111] bg-[#FAF8FF]">
                <span className="text-[10px] font-extrabold uppercase text-[#434343] block">
                  Total Marks
                </span>
                <span className="text-base font-black text-[#111111] font-display">
                  {quiz.questions.reduce((sum: number, q: { marks?: number }) => sum + (q.marks || 1), 0)}
                </span>
              </div>
              <div className="p-3 rounded-xl border-2 border-[#111111] bg-[#FAF8FF]">
                <span className="text-[10px] font-extrabold uppercase text-[#434343] block">
                  Time Limit
                </span>
                <span className="text-base font-black text-[#111111] font-display">
                  {hasTimeLimit ? `${quiz.time_limit_minutes}m` : 'Untimed'}
                </span>
              </div>
            </div>

            {(lockWarning || exitAttemptCount > 0) && (
              <div className="p-3 rounded-xl border-2 border-[#111111] bg-amber-50 text-amber-950 text-xs font-bold flex items-center justify-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  {lockWarning || 'Complete and submit the quiz before exiting fullscreen.'}
                </span>
              </div>
            )}

            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={handleEnterQuizFullscreen}
              className="w-full py-3 text-sm font-black cursor-pointer flex items-center justify-center gap-2"
            >
              <Maximize2 className="w-4 h-4 stroke-[2.25]" />
              <span>
                {hasEnteredQuizMode
                  ? 'Resume Fullscreen & Continue Quiz'
                  : 'Enter Fullscreen & Start Quiz'}
              </span>
            </Button>
          </div>
        </div>
      )}

      {isQuizViewAccessible && (
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col">
        {/* Question Card */}
        <Card className="neo-container flex-1 flex flex-col overflow-hidden">
          <div className="p-6 rounded-t-[14px] border-b-[3px] border-[#111111] dark:border-white/25 flex items-center justify-between bg-white dark:bg-neutral-950/50">
            <h3 className="font-black text-[#111111] dark:text-neutral-200 uppercase tracking-widest text-xs font-display">
              Question {currentQuestionIndex + 1} of {quiz.questions.length}
            </h3>
            <Badge variant="outline" className="font-bold">
              {currentQuestion.marks} Marks
            </Badge>
          </div>

          <CardContent className="p-6 sm:p-10 flex-1 flex flex-col">
            <p className="text-lg sm:text-xl font-bold text-[#111111] dark:text-white leading-relaxed mb-10">
              {currentQuestion.question_text}
            </p>

            <div className="space-y-3 mt-auto">
              {currentQuestion.options.map((opt: any) => {
                const isSelected = answers[currentQuestion.id] === opt.id;

                return (
                  <button
                    key={opt.id}
                    onClick={() => handleOptionSelect(currentQuestion.id, opt.id)}
                    className={`w-full flex items-center gap-4 p-4 sm:p-5 rounded-xl border-2 text-left transition-all cursor-pointer ${isSelected
                      ? 'border-[#111111] bg-[#EEE8FF] dark:bg-primary-950/40 shadow-[4px_4px_0_#A394C5]'
                      : 'border-[#111111]/40 dark:border-neutral-700 hover:border-[#111111] bg-white dark:bg-neutral-900 hover:bg-[#FAF8FF] dark:hover:bg-neutral-800'
                      }`}
                  >
                    <div className={`w-6 h-6 rounded-md shrink-0 border-2 flex items-center justify-center transition-colors ${isSelected
                      ? 'border-[#111111] bg-[#9677D9] text-white'
                      : 'border-[#111111] dark:border-neutral-600 text-transparent'
                      }`}>
                      {isSelected && <div className="w-2.5 h-2.5 rounded-sm bg-white" />}
                    </div>
                    <span className={`font-semibold sm:text-lg ${isSelected ? 'text-[#111111] font-bold dark:text-primary-100' : 'text-[#434343] dark:text-neutral-300'}`}>
                      {opt.option_text}
                    </span>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Navigation / Submit Controls */}
        <div className="mt-6 sm:mt-8 flex items-center justify-between gap-4">
          <Button
            variant="outline"
            size="lg"
            onClick={() => setCurrentQuestionIndex(prev => prev - 1)}
            disabled={currentQuestionIndex === 0}
            className="w-28 disabled:opacity-30"
          >
            <ChevronLeft className="w-5 h-5 mr-1" /> Prev
          </Button>

          {isLastQuestion ? (
            <Button
              variant="primary"
              size="lg"
              onClick={() => setShowConfirmSubmit(true)}
              className="flex-1 sm:flex-none sm:min-w-[200px]"
            >
              Submit Quiz
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="lg"
              onClick={() => setCurrentQuestionIndex(prev => prev + 1)}
              className="w-28"
            >
              Next <ChevronRight className="w-5 h-5 ml-1" />
            </Button>
          )}
        </div>
      </main>
      )}

      {/* Submit Confirmation Modal */}
      {showConfirmSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="neo-container w-full max-w-md p-6 sm:p-8 space-y-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-900/50 border-2 border-[#111111] text-amber-700 dark:text-amber-400 flex items-center justify-center mx-auto shadow-[3px_3px_0_#111111]">
              <AlertCircle className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-2xl font-black text-[#111111] dark:text-white font-display mb-2">
                Ready to Submit?
              </h3>
              <p className="text-sm font-medium text-[#434343] dark:text-neutral-400">
                You have answered {Object.keys(answers).length} out of {quiz.questions.length} questions. You won't be able to change your answers after submission.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4">
              <Button
                variant="outline"
                size="lg"
                onClick={() => setShowConfirmSubmit(false)}
                disabled={isSubmitting}
              >
                Go Back
              </Button>
              <Button
                variant="primary"
                size="lg"
                onClick={() => submitQuiz(answers)}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Submitting...' : 'Yes, Submit'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function QuizPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Loading...</div>}>
      <QuizPageContent />
    </Suspense>
  );
}
