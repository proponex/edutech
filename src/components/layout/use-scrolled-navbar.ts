'use client';

import { useEffect, useRef, useState } from 'react';

const ENTER_THRESHOLD_PX = 20;
const EXIT_THRESHOLD_PX = 6;

/**
 * Tracks whether the viewport has scrolled past a hysteresis threshold so sticky
 * full-bleed navbars can float downward and curve corners smoothly without jitter.
 */
export function useScrolledNavbar(): boolean {
  const [isScrolled, setIsScrolled] = useState(false);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const syncScrollState = () => {
      rafRef.current = null;
      const y = window.scrollY || window.pageYOffset || 0;
      setIsScrolled((prev) => {
        if (!prev && y > ENTER_THRESHOLD_PX) return true;
        if (prev && y < EXIT_THRESHOLD_PX) return false;
        return prev;
      });
    };

    const scheduleSync = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(syncScrollState);
    };

    // Sync asynchronously after mount so initial SSR HTML stays unscrolled and hydration-safe
    rafRef.current = window.requestAnimationFrame(syncScrollState);
    window.addEventListener('scroll', scheduleSync, { passive: true });

    return () => {
      window.removeEventListener('scroll', scheduleSync);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  return isScrolled;
}
