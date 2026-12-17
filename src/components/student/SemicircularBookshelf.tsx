'use client';

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { ClassItem } from '@/types';
import { getAcademicSubtitle } from './bookshelf-theme';
import { ClassBook } from './ClassBook';

export interface SemicircularBookshelfProps {
  classes: ClassItem[];
  focusedIndex: number;
  prevFocusedIndex?: number;
  selectedClassId: string;
  clickedClassId?: string | null;
  clickPopPulse?: number;
  courseCountsByClassId?: Record<string, number>;
  onScrollFocusChange: (classItem: ClassItem) => void;
  onCenterBookClick: (classItem: ClassItem) => void;
  onAdjacentBookClick: (classItem: ClassItem) => void;
  onClickedBookSettled?: (classItem: ClassItem) => void;
}

const COMPACT_QUERY = '(max-width: 639px)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeMedia(query: string) {
  return (callback: () => void) => {
    const mq = window.matchMedia(query);
    mq.addEventListener('change', callback);
    return () => mq.removeEventListener('change', callback);
  };
}

function getCompactSnapshot() {
  return window.matchMedia(COMPACT_QUERY).matches;
}

function getReducedMotionSnapshot() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getServerFalseSnapshot() {
  return false;
}

function wrapMod(value: number, mod: number): number {
  if (mod <= 0) return 0;
  return ((value % mod) + mod) % mod;
}

function shortestWrappedDelta(from: number, to: number, period: number): number {
  if (period <= 0) return 0;
  let d = wrapMod(to, period) - wrapMod(from, period);
  const half = period / 2;
  while (d > half) d -= period;
  while (d <= -half) d += period;
  return d;
}

interface SlotStyleParams {
  slotIdx: number;
  offset: number;
  totalSlots: number;
  bookWidth: number;
  bookThickness: number;
  spineGap: number;
  isCompact: boolean;
}

function computeSlotVisual({
  slotIdx,
  offset,
  totalSlots,
  bookWidth,
  bookThickness,
  spineGap,
  isCompact,
}: SlotStyleParams): { transform: string; visibility: 'visible' | 'hidden'; zIndex: string } {
  if (totalSlots <= 1) {
    return {
      transform: 'translate3d(0px, -10px, 44px) rotateY(0deg) scale(1.04)',
      visibility: 'visible',
      zIndex: '20',
    };
  }

  const wrapped = wrapMod(offset, totalSlots);
  let d = slotIdx - wrapped;
  const half = totalSlots / 2;
  while (d > half) d -= totalSlots;
  while (d <= -half) d += totalSlots;

  const absD = Math.abs(d);
  // Hide offscreen wrap-around seam cleanly without fractional opacity (fractional opacity flattens 3D!)
  const maxVisibleDist = Math.max(4, half - 2.2);
  if (absD > maxVisibleDist) {
    return {
      transform: 'translate3d(-9999px, 0px, -200px) rotateY(90deg)',
      visibility: 'hidden',
      zIndex: '1',
    };
  }

  const a = Math.min(absD, 1);
  const smoothA = a * a * (3 - 2 * a);

  const stepPx = bookThickness + spineGap;
  const partingPx = (bookWidth - bookThickness) / 2 + (isCompact ? 15 : 24);
  const signD = d === 0 ? 0 : d > 0 ? 1 : -1;
  const parting = signD * partingPx * Math.sin(a * Math.PI * 0.5);

  const x = d * stepPx + parting;
  const y = -(1 - smoothA) * (isCompact ? 8 : 10);

  // Align spine front faces along shelf front while lifting center front cover slightly ahead
  const spineFlushZ = 5;
  const coverFlushZ = 5 + bookWidth / 2 - bookThickness / 2 + (isCompact ? 14 : 20);
  const z = spineFlushZ + (1 - smoothA) * (coverFlushZ - spineFlushZ);

  const rotY = smoothA * 90;
  const scale = 1 + (1 - smoothA) * 0.04;

  const zIndex = Math.max(1, 20 - Math.round(absD * 2));

  return {
    transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(4)})`,
    visibility: 'visible',
    zIndex: String(zIndex),
  };
}

/**
 * Infinite 3D Collector Bookshelf:
 * - Side volumes display broad 72px/54px cloth spines with vertical top-to-bottom class titles.
 * - Center volume turns seamlessly out from its spine to reveal full editorial cover artwork.
 * - Loops infinitely so the first class follows directly after the last class.
 * - Drag/coast runs inside a single per-vsync rAF loop with ZERO React state updates until settled.
 * - Clicking any book selects its class and plays a subtle click pop-up animation.
 */
export function SemicircularBookshelf({
  classes,
  focusedIndex,
  selectedClassId,
  clickedClassId,
  clickPopPulse = 0,
  courseCountsByClassId,
  onScrollFocusChange,
  onCenterBookClick,
  onAdjacentBookClick,
  onClickedBookSettled,
}: SemicircularBookshelfProps) {
  const isCompact = useSyncExternalStore(
    subscribeMedia(COMPACT_QUERY),
    getCompactSnapshot,
    getServerFalseSnapshot
  );

  const reducedMotion = useSyncExternalStore(
    subscribeMedia(REDUCED_MOTION_QUERY),
    getReducedMotionSnapshot,
    getServerFalseSnapshot
  );

  const bookWidth = isCompact ? 136 : 196;
  const bookHeight = isCompact ? 204 : 286;
  const bookThickness = isCompact ? 54 : 72;
  const spineGap = isCompact ? 4 : 6;
  const stageHeight = isCompact ? 278 : 368;
  const stepPx = bookThickness + spineGap;

  const classCount = classes.length;
  const virtualClasses = useMemo(() => {
    if (classCount === 0) return [];
    if (classCount === 1) return [classes[0]];
    const repeats = classCount >= 26 ? 1 : Math.ceil(26 / classCount);
    const list: ClassItem[] = [];
    for (let r = 0; r < repeats; r++) {
      for (let i = 0; i < classCount; i++) {
        list.push(classes[i]);
      }
    }
    return list;
  }, [classes, classCount]);

  const totalSlots = virtualClasses.length;
  const safeFocusedIndex =
    classCount > 0 ? Math.max(0, Math.min(focusedIndex, classCount - 1)) : 0;

  const [mountSeed] = useState(() => safeFocusedIndex);
  const [activeSlotIndex, setActiveSlotIndex] = useState<number>(() => safeFocusedIndex);
  const [hasStraightCenter, setHasStraightCenter] = useState<boolean>(true);

  const initialSlotStyles = useMemo(
    () =>
      virtualClasses.map((_, idx) =>
        computeSlotVisual({
          slotIdx: idx,
          offset: mountSeed,
          totalSlots,
          bookWidth,
          bookThickness,
          spineGap,
          isCompact,
        })
      ),
    [virtualClasses, mountSeed, totalSlots, bookWidth, bookThickness, spineGap, isCompact]
  );

  const slotNodesRef = useRef<(HTMLDivElement | null)[]>([]);
  const stageRef = useRef<HTMLDivElement>(null);
  const titleNodeRef = useRef<HTMLHeadingElement>(null);
  const subtitleNodeRef = useRef<HTMLSpanElement>(null);
  const courseCountNodeRef = useRef<HTMLSpanElement>(null);

  const offsetRef = useRef<number>(safeFocusedIndex);
  const dragDesiredOffsetRef = useRef<number>(safeFocusedIndex);
  const targetOffsetRef = useRef<number>(safeFocusedIndex);
  const velocityRef = useRef<number>(0);
  const modeRef = useRef<'idle' | 'dragging' | 'coasting' | 'animating'>('idle');
  const rafIdRef = useRef<number | null>(null);
  const lastCaptionClassIdxRef = useRef<number>(safeFocusedIndex);
  const lastReportedClassIdxRef = useRef<number>(safeFocusedIndex);
  const activeSlotRef = useRef<number>(safeFocusedIndex);
  const suppressClickRef = useRef<boolean>(false);
  const pendingClickPopRef = useRef<ClassItem | null>(null);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    startOffset: number;
    intent: 'undecided' | 'horizontal' | 'vertical';
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    startOffset: 0,
    intent: 'undecided',
  });

  const latestPropsRef = useRef({
    classes,
    classCount,
    totalSlots,
    bookWidth,
    bookThickness,
    spineGap,
    isCompact,
    reducedMotion,
    courseCountsByClassId,
    onScrollFocusChange,
    onCenterBookClick,
    onAdjacentBookClick,
    onClickedBookSettled,
  });

  useEffect(() => {
    latestPropsRef.current = {
      classes,
      classCount,
      totalSlots,
      bookWidth,
      bookThickness,
      spineGap,
      isCompact,
      reducedMotion,
      courseCountsByClassId,
      onScrollFocusChange,
      onCenterBookClick,
      onAdjacentBookClick,
      onClickedBookSettled,
    };
  }, [
    classes,
    classCount,
    totalSlots,
    bookWidth,
    bookThickness,
    spineGap,
    isCompact,
    reducedMotion,
    courseCountsByClassId,
    onScrollFocusChange,
    onCenterBookClick,
    onAdjacentBookClick,
    onClickedBookSettled,
  ]);

  const applyAllSlotStyles = useCallback((currentOffset: number) => {
    const p = latestPropsRef.current;
    if (p.totalSlots === 0) return;

    for (let i = 0; i < p.totalSlots; i++) {
      const node = slotNodesRef.current[i];
      if (!node) continue;

      const style = computeSlotVisual({
        slotIdx: i,
        offset: currentOffset,
        totalSlots: p.totalSlots,
        bookWidth: p.bookWidth,
        bookThickness: p.bookThickness,
        spineGap: p.spineGap,
        isCompact: p.isCompact,
      });

      node.style.transform = style.transform;
      node.style.visibility = style.visibility;
      node.style.zIndex = style.zIndex;
      node.style.pointerEvents = style.visibility === 'visible' ? 'auto' : 'none';
    }
  }, []);

  // Update the caption directly in DOM during drag/coast so React NEVER re-renders per crossed book!
  const updateCaptionDomIfChanged = useCallback((currentOffset: number) => {
    const p = latestPropsRef.current;
    if (p.classCount === 0) return;

    const newClassIdx = wrapMod(Math.round(currentOffset), p.classCount);
    if (newClassIdx === lastCaptionClassIdxRef.current) return;
    lastCaptionClassIdxRef.current = newClassIdx;

    const cls = p.classes[newClassIdx];
    if (!cls) return;

    if (titleNodeRef.current) {
      titleNodeRef.current.textContent = cls.name;
    }
    if (subtitleNodeRef.current) {
      subtitleNodeRef.current.textContent = getAcademicSubtitle(cls.name, cls.display_order);
    }
    if (courseCountNodeRef.current) {
      const count = p.courseCountsByClassId?.[cls.id];
      courseCountNodeRef.current.textContent =
        typeof count === 'number'
          ? ` · ${count} ${count === 1 ? 'Course' : 'Courses'}`
          : '';
    }
  }, []);

  // Sync discrete React state ONCE when scroll settles to idle (keeps exact fractional stop position!)
  const commitSettledSelection = useCallback((settledOffset: number) => {
    const p = latestPropsRef.current;
    if (p.classCount === 0 || p.totalSlots === 0) return;

    const rounded = Math.round(settledOffset);
    setHasStraightCenter(Math.abs(settledOffset - rounded) < 0.14);

    const newSlotIdx = wrapMod(rounded, p.totalSlots);
    if (newSlotIdx !== activeSlotRef.current) {
      activeSlotRef.current = newSlotIdx;
      setActiveSlotIndex(newSlotIdx);
    }

    const newClassIdx = wrapMod(newSlotIdx, p.classCount);
    if (newClassIdx !== lastReportedClassIdxRef.current) {
      lastReportedClassIdxRef.current = newClassIdx;
      const cls = p.classes[newClassIdx];
      if (cls) {
        p.onScrollFocusChange(cls);
      }
    }
  }, []);

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const startLoop = useCallback(() => {
    if (rafIdRef.current !== null) return;

    const tick = () => {
      const mode = modeRef.current;
      const p = latestPropsRef.current;

      if (mode === 'dragging') {
        offsetRef.current = dragDesiredOffsetRef.current;
        applyAllSlotStyles(offsetRef.current);
        updateCaptionDomIfChanged(offsetRef.current);
        rafIdRef.current = requestAnimationFrame(tick);
        return;
      }

      if (mode === 'coasting') {
        offsetRef.current += velocityRef.current;
        velocityRef.current *= 0.91;

        applyAllSlotStyles(offsetRef.current);
        updateCaptionDomIfChanged(offsetRef.current);

        // Settle cleanly right where momentum stops without auto-straightening
        if (Math.abs(velocityRef.current) < 0.012) {
          if (p.totalSlots > 0) {
            offsetRef.current = wrapMod(offsetRef.current, p.totalSlots);
          }
          dragDesiredOffsetRef.current = offsetRef.current;
          targetOffsetRef.current = offsetRef.current;
          modeRef.current = 'idle';
          applyAllSlotStyles(offsetRef.current);
          updateCaptionDomIfChanged(offsetRef.current);
          commitSettledSelection(offsetRef.current);
          rafIdRef.current = null;
          return;
        }
        rafIdRef.current = requestAnimationFrame(tick);
        return;
      }

      if (mode === 'animating') {
        const diff = targetOffsetRef.current - offsetRef.current;

        if (pendingClickPopRef.current && (p.reducedMotion || Math.abs(diff) < 0.02)) {
          const arrived = pendingClickPopRef.current;
          pendingClickPopRef.current = null;
          const settledSlot = wrapMod(Math.round(targetOffsetRef.current), p.totalSlots);
          activeSlotRef.current = settledSlot;
          setHasStraightCenter(true);
          setActiveSlotIndex(settledSlot);
          lastReportedClassIdxRef.current = wrapMod(settledSlot, p.classCount);
          p.onClickedBookSettled?.(arrived);
        }

        if (p.reducedMotion || Math.abs(diff) < 0.0025) {
          offsetRef.current = targetOffsetRef.current;
          if (p.totalSlots > 0) {
            offsetRef.current = wrapMod(offsetRef.current, p.totalSlots);
            targetOffsetRef.current = offsetRef.current;
          }
          modeRef.current = 'idle';
          applyAllSlotStyles(offsetRef.current);
          updateCaptionDomIfChanged(offsetRef.current);
          commitSettledSelection(offsetRef.current);
          rafIdRef.current = null;
          return;
        }

        offsetRef.current += diff * 0.24;
        applyAllSlotStyles(offsetRef.current);
        updateCaptionDomIfChanged(offsetRef.current);
        rafIdRef.current = requestAnimationFrame(tick);
        return;
      }

      rafIdRef.current = null;
    };

    rafIdRef.current = requestAnimationFrame(tick);
  }, [applyAllSlotStyles, commitSettledSelection, updateCaptionDomIfChanged]);

  // Apply initial & discrete state-driven 3D transforms synchronously before paint
  useLayoutEffect(() => {
    applyAllSlotStyles(offsetRef.current);
  }, [applyAllSlotStyles, activeSlotIndex, totalSlots, isCompact]);

  // Sync external focus updates (e.g., async initial class load)
  useEffect(() => {
    if (classCount === 0 || totalSlots === 0) return;
    if (modeRef.current === 'dragging' || modeRef.current === 'coasting') return;

    const currentClassIdx = wrapMod(Math.round(offsetRef.current), classCount);
    const queuedTargetClassIdx = wrapMod(Math.round(targetOffsetRef.current), classCount);
    if (
      (safeFocusedIndex === lastReportedClassIdxRef.current && safeFocusedIndex === currentClassIdx) ||
      (modeRef.current === 'animating' && safeFocusedIndex === queuedTargetClassIdx)
    ) {
      lastReportedClassIdxRef.current = safeFocusedIndex;
      return;
    }

    lastReportedClassIdxRef.current = safeFocusedIndex;
    const d = shortestWrappedDelta(offsetRef.current, safeFocusedIndex, classCount);
    targetOffsetRef.current = offsetRef.current + d;
    modeRef.current = 'animating';
    startLoop();
  }, [safeFocusedIndex, classCount, totalSlots, startLoop]);

  // Horizontal wheel / trackpad / Shift+Wheel scrolling (never traps vertical page scroll)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    let wheelSettleTimer: ReturnType<typeof setTimeout> | null = null;

    const handleWheel = (e: WheelEvent) => {
      if (totalSlots <= 1) return;
      const horizontalDelta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY)
          ? e.deltaX
          : e.shiftKey
          ? e.deltaY
          : 0;

      if (Math.abs(horizontalDelta) < 0.5) return;

      e.preventDefault();
      pendingClickPopRef.current = null;

      modeRef.current = 'dragging';
      dragDesiredOffsetRef.current = offsetRef.current + horizontalDelta / (stepPx * 1.1);
      startLoop();

      if (wheelSettleTimer) clearTimeout(wheelSettleTimer);
      wheelSettleTimer = setTimeout(() => {
        // Leave shelf cleanly at exact user scroll position without auto-straightening
        stopLoop();
        const curr = latestPropsRef.current;
        offsetRef.current =
          curr.totalSlots > 0
            ? wrapMod(dragDesiredOffsetRef.current, curr.totalSlots)
            : dragDesiredOffsetRef.current;
        dragDesiredOffsetRef.current = offsetRef.current;
        targetOffsetRef.current = offsetRef.current;
        modeRef.current = 'idle';
        applyAllSlotStyles(offsetRef.current);
        updateCaptionDomIfChanged(offsetRef.current);
        commitSettledSelection(offsetRef.current);
      }, 110);
    };

    stage.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      stage.removeEventListener('wheel', handleWheel);
      if (wheelSettleTimer) clearTimeout(wheelSettleTimer);
    };
  }, [applyAllSlotStyles, commitSettledSelection, startLoop, stepPx, stopLoop, totalSlots, updateCaptionDomIfChanged]);

  useEffect(() => {
    return () => {
      stopLoop();
    };
  }, [stopLoop]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || totalSlots <= 1) return;

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      startOffset: offsetRef.current,
      intent: e.pointerType === 'touch' ? 'undecided' : 'horizontal',
    };
    suppressClickRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;

    const dxFromStart = e.clientX - drag.startX;
    const dyFromStart = e.clientY - drag.startY;

    if (drag.intent === 'undecided') {
      if (Math.abs(dxFromStart) < 5 && Math.abs(dyFromStart) < 5) return;
      if (Math.abs(dyFromStart) > Math.abs(dxFromStart)) {
        drag.intent = 'vertical';
        drag.active = false;
        return;
      }
      drag.intent = 'horizontal';
    }

    if (drag.intent !== 'horizontal') return;

    if (Math.abs(dxFromStart) > 5) {
      if (!suppressClickRef.current && drag.pointerId !== null) {
        try {
          e.currentTarget.setPointerCapture?.(drag.pointerId);
        } catch {
          // Safe fallback if already released
        }
      }
      suppressClickRef.current = true;
    }

    pendingClickPopRef.current = null;

    const now = performance.now();
    const dt = Math.max(8, now - drag.lastTime);
    const frameStepDelta = (drag.lastX - e.clientX) / stepPx;
    const instantVel = (frameStepDelta / dt) * 16.6;
    velocityRef.current = velocityRef.current * 0.45 + instantVel * 0.55;

    drag.lastX = e.clientX;
    drag.lastTime = now;

    // Coalesce pointer drag position into rAF instead of forcing extra style recalcs per mouse event
    dragDesiredOffsetRef.current = drag.startOffset - dxFromStart / stepPx;
    modeRef.current = 'dragging';
    startLoop();
  };

  const endPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;

    if (drag.pointerId !== null) {
      try {
        if (e.currentTarget.hasPointerCapture?.(drag.pointerId)) {
          e.currentTarget.releasePointerCapture(drag.pointerId);
        }
      } catch {
        // Ignore if capture never acquired
      }
    }

    drag.active = false;
    drag.pointerId = null;

    if (drag.intent === 'horizontal') {
      const recentlyMoved = performance.now() - drag.lastTime < 90;
      if (recentlyMoved && Math.abs(velocityRef.current) > 0.025 && !reducedMotion) {
        offsetRef.current = dragDesiredOffsetRef.current;
        modeRef.current = 'coasting';
        startLoop();
      } else {
        // Stay right at the dragged position (preserve half-turned cross books as left by user)
        stopLoop();
        offsetRef.current =
          totalSlots > 0
            ? wrapMod(dragDesiredOffsetRef.current, totalSlots)
            : dragDesiredOffsetRef.current;
        dragDesiredOffsetRef.current = offsetRef.current;
        targetOffsetRef.current = offsetRef.current;
        modeRef.current = 'idle';
        applyAllSlotStyles(offsetRef.current);
        updateCaptionDomIfChanged(offsetRef.current);
        commitSettledSelection(offsetRef.current);
      }
    }

    if (suppressClickRef.current) {
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 70);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (totalSlots <= 1) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      pendingClickPopRef.current = null;
      const step = e.key === 'ArrowLeft' ? -1 : 1;
      const base =
        modeRef.current === 'animating'
          ? Math.round(targetOffsetRef.current)
          : Math.round(offsetRef.current);
      targetOffsetRef.current = base + step;
      modeRef.current = 'animating';
      startLoop();
    }
  };

  const handleBookSlotClick = useCallback((slotIdx: number, cls: ClassItem) => {
    if (suppressClickRef.current) return;

    const p = latestPropsRef.current;
    const d = shortestWrappedDelta(offsetRef.current, slotIdx, p.totalSlots);

    if (Math.abs(d) < 0.12) {
      pendingClickPopRef.current = null;
      targetOffsetRef.current = Math.round(offsetRef.current);
      modeRef.current = 'animating';
      startLoop();
      p.onCenterBookClick(cls);
    } else {
      pendingClickPopRef.current = cls;
      targetOffsetRef.current = offsetRef.current + d;
      modeRef.current = 'animating';
      startLoop();
      p.onAdjacentBookClick(cls);
    }
  }, [startLoop]);

  if (classCount === 0) {
    return (
      <div className="bg-[var(--card-bg)] border border-[var(--border-soft)] shadow-[0_8px_24px_rgba(124,58,237,0.10)] rounded-2xl p-8 text-center">
        <p className="text-sm font-bold text-[var(--text-dark)]">
          No active classes found for the bookshelf.
        </p>
      </div>
    );
  }

  const activeClass =
    virtualClasses[wrapMod(activeSlotIndex, totalSlots)] || classes[safeFocusedIndex];
  const activeSubtitle = activeClass
    ? getAcademicSubtitle(activeClass.name, activeClass.display_order)
    : '';
  const activeCourseCount = activeClass ? courseCountsByClassId?.[activeClass.id] : undefined;

  return (
    <section
      aria-label="Infinite 3D Class Bookshelf"
      className="relative z-0 isolate overflow-x-clip bg-[var(--page-bg)] dark:bg-[var(--bg-deep)] border border-[var(--border-soft)] shadow-[0_8px_24px_rgba(124,58,237,0.10)] rounded-2xl"
    >
      {/* Rounded corner & edge border guard above internal fades/caption without overflow:hidden 3D clipping */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[1px] rounded-2xl border border-[var(--border-soft)] z-40"
      />
      {/* Interactive Infinite 3D Stage */}
      <div
        ref={stageRef}
        tabIndex={0}
        role="region"
        aria-roledescription="infinite horizontal class bookshelf"
        aria-label="Drag horizontally or click any class book to select it"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endPointerDrag}
        onPointerCancel={endPointerDrag}
        onKeyDown={handleKeyDown}
        className="relative w-full overflow-x-clip rounded-t-[14px] cursor-grab active:cursor-grabbing outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--primary)] select-none"
        style={{
          height: `${stageHeight}px`,
          perspective: '1450px',
          perspectiveOrigin: '50% 48%',
          touchAction: 'pan-y',
        }}
      >
        {/* Edge fades framing the repeating book belt */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 rounded-tl-[14px] bg-gradient-to-r from-[var(--page-bg)] via-[var(--page-bg)]/75 to-transparent dark:from-[var(--bg-deep)] dark:via-[var(--bg-deep)]/75 z-30"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 rounded-tr-[14px] bg-gradient-to-l from-[var(--page-bg)] via-[var(--page-bg)]/75 to-transparent dark:from-[var(--bg-deep)] dark:via-[var(--bg-deep)]/75 z-30"
        />

        {/* Ambient Contact Shadow Under Shelf */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-4 right-4 h-7 rounded-full opacity-50"
          style={{
            bottom: isCompact ? '10px' : '14px',
            background:
              'radial-gradient(ellipse at center, rgba(27,10,69,0.28) 0%, rgba(27,10,69,0.09) 55%, transparent 80%)',
          }}
        />

        {/* Virtual Loop Slots Container */}
        <div className="relative w-full h-full book-preserve-3d">
          {virtualClasses.map((cls, slotIdx) => {
            const origIdx = slotIdx % classCount;
            const isSlotCentered = slotIdx === activeSlotIndex && hasStraightCenter;
            const isSelected = cls.id === selectedClassId;
            const slotPopPulse =
              clickedClassId && clickedClassId === cls.id && isSlotCentered ? clickPopPulse : 0;
            const initStyle = initialSlotStyles[slotIdx];

            return (
              <div
                key={`slot-${slotIdx}-${cls.id}`}
                ref={(el) => {
                  slotNodesRef.current[slotIdx] = el;
                }}
                className="book-preserve-3d absolute left-1/2"
                style={{
                  bottom: isCompact ? '24px' : '32px',
                  width: `${bookWidth}px`,
                  height: `${bookHeight}px`,
                  marginLeft: `${-bookWidth / 2}px`,
                  transform: initStyle?.transform,
                  visibility: initStyle?.visibility,
                  zIndex: initStyle?.zIndex,
                }}
              >
                <ClassBook
                  classItem={cls}
                  index={origIdx}
                  slotIndex={slotIdx}
                  isCentered={isSlotCentered}
                  isSelected={isSelected}
                  clickPopPulse={slotPopPulse}
                  width={bookWidth}
                  height={bookHeight}
                  thickness={bookThickness}
                  onSlotClick={handleBookSlotClick}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Centered Editorial Caption Below Shelf (Updated directly in DOM during scroll) */}
      <div className="relative z-[35] px-4 sm:px-6 pb-5 pt-2 text-center border-t border-[var(--border-soft)] bg-[var(--card-bg)] rounded-b-[14px]">
        <h3
          ref={titleNodeRef}
          className="card-title-fredoka text-xl sm:text-2xl text-[var(--text-dark)] tracking-tight leading-tight"
        >
          {activeClass?.name || 'Select Class'}
        </h3>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-1 text-[10px] sm:text-xs font-mono font-bold uppercase tracking-widest text-[var(--text-body)]">
          <span ref={subtitleNodeRef}>{activeSubtitle}</span>
          <span ref={courseCountNodeRef} className="text-[var(--primary)]">
            {typeof activeCourseCount === 'number'
              ? ` · ${activeCourseCount} ${activeCourseCount === 1 ? 'Course' : 'Courses'}`
              : ''}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] font-semibold text-[var(--text-body)]">
          Drag horizontally or click any book spine &middot; Loops endlessly &middot; Click any book to select
        </p>
      </div>
    </section>
  );
}
