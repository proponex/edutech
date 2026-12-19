'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  History,
  Play,
  Search,
  X,
} from 'lucide-react';

export interface WatchHistoryItem {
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
  status?: string;
  updated_at?: string;
}

interface ContinueWatchingSectionProps {
  history: WatchHistoryItem[];
}

type HistoryFilter = 'all' | 'in_progress' | 'completed';

const SHELF_MAX_ITEMS = 16;

function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return '0:43';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function formatRelativeTime(isoDate?: string): string {
  if (!isoDate) return 'Recently watched';
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) return 'Recently watched';

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) return `${diffWeeks}w ago`;
  return new Date(isoDate).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getDateBucketLabel(isoDate?: string): string {
  if (!isoDate) return 'Earlier';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Earlier';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / 86400000);

  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return 'This Week';
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function isCompletedItem(item: WatchHistoryItem): boolean {
  return item.status === 'completed' || item.progress_percent >= 95;
}

function WatchVideoThumbnail({
  item,
  className = '',
}: {
  item: WatchHistoryItem;
  className?: string;
}) {
  return (
    <div
      className={`relative aspect-video overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] flex items-center justify-center shrink-0 transition-all ${className}`}
    >
      {item.thumbnail_url ? (
        <Image
          src={item.thumbnail_url}
          alt={item.title}
          fill
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          unoptimized
        />
      ) : (
        <div className="flex flex-col items-center justify-center text-center p-3 text-[#1F2937] bg-[#FFF7ED] w-full h-full">
          <GraduationCap className="w-7 h-7 text-[#F97316] mb-1" />
          <span className="text-[10px] font-black tracking-wider uppercase text-[#1F2937] line-clamp-1">
            {item.subject_name}
          </span>
        </div>
      )}

      {/* Subtle centered play overlay */}
      <div className="pointer-events-none absolute inset-0 bg-neutral-950/10 group-hover:bg-neutral-950/20 flex items-center justify-center transition-colors">
        <div className="w-10 h-10 rounded-full border border-white/80 bg-white/95 text-[#F97316] shadow-sm flex items-center justify-center opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all pl-0.5">
          <Play className="w-4 h-4 fill-[#F97316] text-[#F97316]" />
        </div>
      </div>

      {/* Duration badge in bottom-right */}
      <span className="pointer-events-none absolute bottom-2 right-1.5 px-1.5 py-0.5 rounded-md bg-neutral-950/85 text-white text-[10px] font-bold font-mono tracking-wide">
        {formatDuration(item.duration_seconds)}
      </span>

      {/* Red/orange bottom watch progress indicator */}
      {item.progress_percent > 0 && (
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-1 bg-black/25">
          <div
            className="h-full bg-[#F97316] transition-all"
            style={{ width: `${Math.min(100, Math.max(4, item.progress_percent))}%` }}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Horizontal scrollable Watch History shelf with arrow controls & View All complete history popup window.
 */
export function ContinueWatchingSection({ history }: ContinueWatchingSectionProps) {
  const scrollTrackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<HistoryFilter>('all');

  const shelfItems = useMemo(() => history.slice(0, SHELF_MAX_ITEMS), [history]);

  const updateScrollButtons = useCallback(() => {
    const el = scrollTrackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons);
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [shelfItems, updateScrollButtons]);

  useEffect(() => {
    if (!historyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHistoryModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [historyModalOpen]);

  const scrollShelf = (direction: 'left' | 'right') => {
    const el = scrollTrackRef.current;
    if (!el) return;
    const delta = Math.max(280, Math.round(el.clientWidth * 0.85));
    el.scrollBy({
      left: direction === 'left' ? -delta : delta,
      behavior: 'smooth',
    });
  };

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (statusFilter === 'completed' && !isCompletedItem(item)) return false;
      if (statusFilter === 'in_progress' && isCompletedItem(item)) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.channel_name.toLowerCase().includes(q) ||
        item.subject_name.toLowerCase().includes(q) ||
        item.class_name.toLowerCase().includes(q)
      );
    });
  }, [history, searchQuery, statusFilter]);

  const groupedHistory = useMemo(() => {
    const groups: Array<{ label: string; items: WatchHistoryItem[] }> = [];
    for (const item of filteredHistory) {
      const label = getDateBucketLabel(item.updated_at);
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.label === label) {
        lastGroup.items.push(item);
      } else {
        groups.push({ label, items: [item] });
      }
    }
    return groups;
  }, [filteredHistory]);

  if (history.length === 0) return null;

  return (
    <>
      <section aria-label="Watch History" className="neo-container p-5 sm:p-7 space-y-5">
        {/* Header Row: Left Title & Subtitle, Right View All + < > Navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#F97316] flex items-center justify-center shadow-xs shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="section-heading-fredoka text-2xl sm:text-3xl text-[#1F2937] tracking-tight">
                Continue <span className="funky">Watching</span>
              </h2>
              <p className="font-subheading font-medium text-xs sm:text-sm text-[#6B7280]">
                Pick up right where you left off in your learning journey
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setHistoryModalOpen(true)}
              className="px-4 py-1.5 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#FFF7ED] hover:border-[#FDBA74] hover:text-[#EA580C] text-xs font-extrabold text-[#1F2937] shadow-xs transition-all cursor-pointer"
            >
              View all
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollShelf('left')}
                disabled={!canScrollLeft}
                aria-label="Scroll watch history left"
                className="w-8 h-8 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#FFF7ED] hover:border-[#FDBA74] hover:text-[#EA580C] disabled:opacity-40 disabled:hover:bg-white disabled:hover:border-[#E5E7EB] disabled:hover:text-[#1F2937] disabled:cursor-not-allowed flex items-center justify-center text-[#1F2937] shadow-xs transition-all cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 stroke-[2.25]" />
              </button>
              <button
                type="button"
                onClick={() => scrollShelf('right')}
                disabled={!canScrollRight}
                aria-label="Scroll watch history right"
                className="w-8 h-8 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#FFF7ED] hover:border-[#FDBA74] hover:text-[#EA580C] disabled:opacity-40 disabled:hover:bg-white disabled:hover:border-[#E5E7EB] disabled:hover:text-[#1F2937] disabled:cursor-not-allowed flex items-center justify-center text-[#1F2937] shadow-xs transition-all cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 stroke-[2.25]" />
              </button>
            </div>
          </div>
        </div>

        {/* Nested Shelf Container Framing the Video Cards */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 sm:p-4">
          <div
            ref={scrollTrackRef}
            onScroll={updateScrollButtons}
            className="bookshelf-scroll-track flex gap-4 overflow-x-auto snap-x snap-mandatory py-1 scroll-smooth"
          >
            {shelfItems.map((item) => (
              <Link
                key={item.id}
                href={`/watch/video/${item.id}?channelId=${item.channel_id}`}
                className="group shrink-0 snap-start w-[78vw] max-w-[290px] sm:w-[270px] md:w-[260px] lg:w-[calc((100%-3rem)/4)] lg:max-w-none flex flex-col neo-card-secondary bg-white p-3 hover:-translate-y-0.5 hover:border-[#FDBA74] hover:shadow-md transition-all"
              >
                <WatchVideoThumbnail
                  item={item}
                  className="w-full shadow-xs group-hover:border-[#FDBA74]"
                />

                <div className="pt-2.5 px-0.5 space-y-1 flex-1 flex flex-col justify-between">
                  <h3 className="text-sm font-bold text-[#1F2937] group-hover:text-[#EA580C] line-clamp-2 leading-snug transition-colors">
                    {item.title}
                  </h3>

                  <div className="space-y-0.5 pt-0.5">
                    <p className="text-xs font-semibold text-[#6B7280] truncate">
                      {item.channel_name}
                      {item.subject_name ? ` · ${item.subject_name}` : ''}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#6B7280]">
                      <span>{formatRelativeTime(item.updated_at)}</span>
                      {isCompletedItem(item) ? (
                        <span className="inline-flex items-center gap-0.5 text-emerald-700 font-extrabold">
                          <CheckCircle2 className="w-3 h-3" />
                          Done
                        </span>
                      ) : item.progress_percent > 0 ? (
                        <span className="text-[#EA580C] font-extrabold">
                          {item.progress_percent}% watched
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Complete Watch History Popup Window */}
      {historyModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 overflow-hidden">
          <div
            className="fixed inset-0 bg-neutral-950/60 backdrop-blur-sm transition-opacity"
            onClick={() => setHistoryModalOpen(false)}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Complete Watch History"
            className="relative z-10 w-full max-w-4xl h-[min(86vh,760px)] flex flex-col neo-container bg-white overflow-hidden animate-in fade-in zoom-in-95 duration-200"
          >
            {/* Popup Window Header */}
            <div className="shrink-0 px-5 sm:px-7 py-4 sm:py-5 border-b border-[#E5E7EB] bg-white space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#F97316] flex items-center justify-center shadow-xs shrink-0">
                    <History className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="card-title-fredoka text-xl sm:text-2xl text-[#1F2937] leading-tight">
                      Watch History
                    </h2>
                    <p className="text-xs font-semibold text-[#6B7280] mt-0.5">
                      {history.length} {history.length === 1 ? 'lesson' : 'lessons'} watched across your courses
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setHistoryModalOpen(false)}
                  aria-label="Close watch history window"
                  className="shrink-0 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#FFF7ED] hover:border-[#F97316] p-2 text-[#1F2937] hover:text-[#EA580C] shadow-xs transition-all cursor-pointer"
                >
                  <X className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>

              {/* Search & Status Filter Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 flex items-center rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] focus-within:bg-white focus-within:border-[#F97316] focus-within:shadow-[0_0_0_3px_rgba(249,115,22,0.18)] transition-all">
                  <Search className="w-4 h-4 text-[#6B7280] ml-3 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search watch history by title, channel, subject, or class..."
                    aria-label="Search watch history"
                    className="w-full px-2.5 py-2 text-xs sm:text-sm font-medium bg-transparent text-[#1F2937] placeholder:text-[#6B7280] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear history search"
                      className="p-1 mr-1.5 rounded-lg text-[#6B7280] hover:text-[#1F2937] hover:bg-[#FFF7ED] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(['all', 'in_progress', 'completed'] as const).map((filterKey) => {
                    const labels: Record<HistoryFilter, string> = {
                      all: 'All',
                      in_progress: 'In Progress',
                      completed: 'Completed',
                    };
                    const active = statusFilter === filterKey;
                    return (
                      <button
                        key={filterKey}
                        type="button"
                        onClick={() => setStatusFilter(filterKey)}
                        className={`px-3 py-1.5 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#2A2A2A] border-[#2A2A2A] text-white shadow-xs'
                            : 'bg-white border-[#E5E7EB] text-[#4B5563] hover:bg-[#FFF7ED] hover:border-[#FDBA74] hover:text-[#EA580C]'
                        }`}
                      >
                        {labels[filterKey]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Scrollable Complete History List */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-6 bg-[#F9FAFB]/60 overscroll-contain">
              {groupedHistory.length > 0 ? (
                groupedHistory.map((group) => (
                  <div key={group.label} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6B7280]">
                        {group.label}
                      </h3>
                      <span className="text-[11px] font-bold text-[#6B7280]">
                        {group.items.length} {group.items.length === 1 ? 'video' : 'videos'}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {group.items.map((item) => (
                        <Link
                          key={item.id}
                          href={`/watch/video/${item.id}?channelId=${item.channel_id}`}
                          onClick={() => setHistoryModalOpen(false)}
                          className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 p-3 rounded-2xl bg-white border border-[#E5E7EB] hover:border-[#FDBA74] hover:shadow-md transition-all"
                        >
                          <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                            <WatchVideoThumbnail
                              item={item}
                              className="w-36 sm:w-44 group-hover:border-[#FDBA74]"
                            />

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {item.subject_name && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-[#FFEDD5] text-[#C2410C] border border-[#FED7AA] uppercase tracking-wide">
                                    {item.subject_name}
                                  </span>
                                )}
                                {item.class_name && (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F3F4F6] text-[#374151] border border-[#E5E7EB]">
                                    {item.class_name}
                                  </span>
                                )}
                              </div>

                              <h4 className="text-sm sm:text-base font-bold text-[#1F2937] group-hover:text-[#EA580C] line-clamp-2 leading-snug transition-colors">
                                {item.title}
                              </h4>

                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B7280] font-medium">
                                <span className="font-bold text-[#374151]">{item.channel_name}</span>
                                <span>&middot;</span>
                                <span>{formatRelativeTime(item.updated_at)}</span>
                                {isCompletedItem(item) ? (
                                  <>
                                    <span>&middot;</span>
                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-extrabold">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Completed
                                    </span>
                                  </>
                                ) : item.progress_percent > 0 ? (
                                  <>
                                    <span>&middot;</span>
                                    <span className="text-[#EA580C] font-extrabold">
                                      {item.progress_percent}% completed
                                    </span>
                                  </>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <span className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-[#EA580C] bg-[#F97316] group-hover:bg-[#EA580C] text-white text-xs font-bold shadow-xs shrink-0 self-end sm:self-center transition-colors">
                            <Play className="w-3.5 h-3.5 fill-white text-white" />
                            <span>{isCompletedItem(item) ? 'Rewatch' : 'Resume'}</span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-6 bg-white rounded-2xl border border-[#E5E7EB]">
                  <History className="w-10 h-10 text-[#9CA3AF] mb-2" />
                  <p className="text-sm font-bold text-[#1F2937]">No matching watch history</p>
                  <p className="text-xs text-[#6B7280] mt-1">
                    Try another keyword or switch your progress filter.
                  </p>
                  {(searchQuery || statusFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('all');
                      }}
                      className="mt-4 px-4 py-1.5 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#FFF7ED] hover:border-[#FDBA74] text-xs font-extrabold text-[#EA580C] transition-colors cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
