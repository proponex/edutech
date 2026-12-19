'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  Clock,
  Lock,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tv,
  Unlock,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { LiveCountdownBadge } from '@/components/subscription/live-countdown-badge';
import { FacultyLabel } from '@/components/student/FacultyLabel';
import { doesChannelMatchClass } from '@/components/student/bookshelf-theme';
import { DEFAULT_LANGUAGES } from '@/lib/teacher-service';
import {
  BoardItem,
  ChannelItem,
  ChannelSubscription,
  ClassItem,
  Profile,
  ReferenceSubjectItem,
} from '@/types';

export interface StudentSubscriptionCardData {
  subscription: ChannelSubscription;
  channel: ChannelItem | null;
  teacher: Profile | null;
  progress: { total: number; completed: number; percentage: number };
}

interface StudentChannelsTabProps {
  matchedChannels: ChannelItem[];
  subscriptions: StudentSubscriptionCardData[];
  allClasses: ClassItem[];
  allBoards: BoardItem[];
  referenceSubjects: ReferenceSubjectItem[];
  onOpenChannelDetails: (
    channel: ChannelItem,
    teacher?: Profile | null,
    subscription?: ChannelSubscription | null,
    progress?: { total: number; completed: number; percentage: number }
  ) => void;
}

type ChannelViewMode = 'all' | 'enrolled';
type ChannelAccessFilter = 'all' | 'enrolled' | 'locked';

type OneOrMany<T> = T | T[] | null | undefined;

function toRelationArray<T>(val: OneOrMany<T>): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

type RawCatalogChannel = {
  id: string;
  teacher_id: string;
  class_id: string | null;
  name: string;
  description: string | null;
  photo_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  channel_classes?: OneOrMany<{ class_id: string }>;
  channel_boards?: OneOrMany<{ board_id: string }>;
  channel_specializations?: OneOrMany<{ subject_name: string }>;
  channel_languages?: OneOrMany<{ language: string }>;
};

/**
 * Student Channels tab with full search bar and multi-criteria filter panel
 * across Class, Subject, Board, Language, and Enrollment Status.
 */
export function StudentChannelsTab({
  matchedChannels,
  subscriptions,
  allClasses,
  allBoards,
  referenceSubjects,
  onOpenChannelDetails,
}: StudentChannelsTabProps) {
  const [supabase] = useState(() => createClient());
  const [catalogChannels, setCatalogChannels] = useState<ChannelItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [channelFilterMode, setChannelFilterMode] = useState<ChannelViewMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterPopoverRef = useRef<HTMLDivElement>(null);

  const [selectedClassFilter, setSelectedClassFilter] = useState('all');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('all');
  const [selectedBoardFilter, setSelectedBoardFilter] = useState('all');
  const [selectedLanguageFilter, setSelectedLanguageFilter] = useState('all');
  const [selectedAccessFilter, setSelectedAccessFilter] = useState<ChannelAccessFilter>('all');

  const [draftClassFilter, setDraftClassFilter] = useState('all');
  const [draftSubjectFilter, setDraftSubjectFilter] = useState('all');
  const [draftBoardFilter, setDraftBoardFilter] = useState('all');
  const [draftLanguageFilter, setDraftLanguageFilter] = useState('all');
  const [draftAccessFilter, setDraftAccessFilter] = useState<ChannelAccessFilter>('all');

  useEffect(() => {
    if (!filtersOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (filterPopoverRef.current && !filterPopoverRef.current.contains(event.target as Node)) {
        setFiltersOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setFiltersOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [filtersOpen]);

  useEffect(() => {
    let ignore = false;

    async function loadAllActiveChannels() {
      try {
        const { data, error } = await supabase
          .from('channels')
          .select(
            `
            id, teacher_id, class_id, name, description, photo_url, is_active, created_at, updated_at,
            channel_classes ( class_id ),
            channel_boards ( board_id ),
            channel_specializations ( subject_name ),
            channel_languages ( language )
          `
          )
          .eq('is_active', true)
          .order('created_at', { ascending: false });

        if (!ignore && !error && Array.isArray(data)) {
          const mapped: ChannelItem[] = (data as unknown as RawCatalogChannel[]).map((raw) => {
            const channelClasses = toRelationArray(raw.channel_classes);
            const channelBoards = toRelationArray(raw.channel_boards);
            const channelSpecializations = toRelationArray(raw.channel_specializations);
            const channelLanguages = toRelationArray(raw.channel_languages);

            const classIds = new Set<string>();
            if (raw.class_id) classIds.add(raw.class_id);
            for (const cc of channelClasses) {
              if (cc?.class_id) classIds.add(cc.class_id);
            }
            const primaryClassId = raw.class_id || channelClasses[0]?.class_id || '';
            const primaryClass = allClasses.find((c) => c.id === primaryClassId);
            const matchedChannelClasses = allClasses.filter((c) => classIds.has(c.id));
            const chBoardIds = channelBoards.map((b) => b?.board_id).filter(Boolean);

            return {
              id: raw.id,
              teacher_id: raw.teacher_id,
              class_id: primaryClassId,
              class: primaryClass,
              name: raw.name,
              description: raw.description || '',
              photo_url: raw.photo_url,
              is_active: raw.is_active,
              created_at: raw.created_at,
              updated_at: raw.updated_at,
              classes: matchedChannelClasses.length > 0 ? matchedChannelClasses : primaryClass ? [primaryClass] : [],
              boards: allBoards.filter((b) => chBoardIds.includes(b.id)),
              specializations: channelSpecializations
                .map((s) => s?.subject_name)
                .filter((s): s is string => Boolean(s)),
              languages: channelLanguages
                .map((l) => l?.language)
                .filter((l): l is string => Boolean(l)),
            };
          });
          setCatalogChannels(mapped);
        }
      } catch (err) {
        console.error('Failed to load active channels catalog:', err);
      } finally {
        if (!ignore) {
          setCatalogLoading(false);
        }
      }
    }

    loadAllActiveChannels();
    return () => {
      ignore = true;
    };
  }, [supabase, allClasses, allBoards]);

  const subscriptionByChannelId = useMemo(() => {
    const map = new Map<string, StudentSubscriptionCardData>();
    for (const sub of subscriptions) {
      const chId = sub.channel?.id || sub.subscription?.channel_id;
      if (chId) map.set(chId, sub);
    }
    return map;
  }, [subscriptions]);

  const allAvailableChannels = useMemo(() => {
    const merged = new Map<string, ChannelItem>();
    const seedLists: ChannelItem[] = [
      ...catalogChannels,
      ...matchedChannels,
      ...subscriptions.map((s) => s.channel).filter((c): c is ChannelItem => Boolean(c)),
    ];
    for (const ch of seedLists) {
      if (!ch?.id) continue;
      if (!merged.has(ch.id)) {
        merged.set(ch.id, ch);
      }
    }
    return Array.from(merged.values());
  }, [catalogChannels, matchedChannels, subscriptions]);

  const sortedClasses = useMemo(
    () => [...allClasses].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0)),
    [allClasses]
  );

  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    for (const ref of referenceSubjects) {
      if (ref?.name?.trim()) set.add(ref.name.trim());
    }
    for (const ch of allAvailableChannels) {
      for (const spec of ch.specializations || []) {
        if (spec?.trim()) set.add(spec.trim());
      }
      for (const subj of ch.subjects || []) {
        if (subj?.trim()) set.add(subj.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [referenceSubjects, allAvailableChannels]);

  const languageOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_LANGUAGES);
    for (const ch of allAvailableChannels) {
      for (const lang of ch.languages || []) {
        if (lang?.trim()) set.add(lang.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allAvailableChannels]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedClassFilter !== 'all') count += 1;
    if (selectedSubjectFilter !== 'all') count += 1;
    if (selectedBoardFilter !== 'all') count += 1;
    if (selectedLanguageFilter !== 'all') count += 1;
    if (channelFilterMode === 'all' && selectedAccessFilter !== 'all') count += 1;
    return count;
  }, [
    selectedClassFilter,
    selectedSubjectFilter,
    selectedBoardFilter,
    selectedLanguageFilter,
    selectedAccessFilter,
    channelFilterMode,
  ]);

  const hasActiveSearchOrFilters = searchQuery.trim().length > 0 || activeFilterCount > 0;

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedClassFilter('all');
    setSelectedSubjectFilter('all');
    setSelectedBoardFilter('all');
    setSelectedLanguageFilter('all');
    setSelectedAccessFilter('all');
    setDraftClassFilter('all');
    setDraftSubjectFilter('all');
    setDraftBoardFilter('all');
    setDraftLanguageFilter('all');
    setDraftAccessFilter('all');
    setFiltersOpen(false);
  };

  const toggleFiltersPopover = () => {
    if (!filtersOpen) {
      setDraftClassFilter(selectedClassFilter);
      setDraftSubjectFilter(selectedSubjectFilter);
      setDraftBoardFilter(selectedBoardFilter);
      setDraftLanguageFilter(selectedLanguageFilter);
      setDraftAccessFilter(selectedAccessFilter);
    }
    setFiltersOpen((prev) => !prev);
  };

  const applyDraftFilters = () => {
    setSelectedClassFilter(draftClassFilter);
    setSelectedSubjectFilter(draftSubjectFilter);
    setSelectedBoardFilter(draftBoardFilter);
    setSelectedLanguageFilter(draftLanguageFilter);
    setSelectedAccessFilter(draftAccessFilter);
    setFiltersOpen(false);
  };

  const doesChannelPassFilters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const targetClass = allClasses.find((c) => c.id === selectedClassFilter);
    const targetBoard = allBoards.find((b) => b.id === selectedBoardFilter);
    const subjectNorm = selectedSubjectFilter.toLowerCase();
    const languageNorm = selectedLanguageFilter.toLowerCase();

    return (channel: ChannelItem, isEnrolled: boolean): boolean => {
      if (q) {
        const nameMatch = (channel.name || '').toLowerCase().includes(q);
        const descMatch = (channel.description || '').toLowerCase().includes(q);
        const specMatch = [...(channel.specializations || []), ...(channel.subjects || [])].some(
          (s) => s.toLowerCase().includes(q)
        );
        const classMatch = (channel.class?.name || '').toLowerCase().includes(q);
        const boardMatch = (channel.boards || []).some((b) =>
          (b.name || '').toLowerCase().includes(q)
        );
        if (!nameMatch && !descMatch && !specMatch && !classMatch && !boardMatch) {
          return false;
        }
      }

      if (selectedClassFilter !== 'all' && targetClass) {
        if (!doesChannelMatchClass(channel, targetClass)) {
          return false;
        }
      }

      if (selectedSubjectFilter !== 'all') {
        const chSubjects = [...(channel.specializations || []), ...(channel.subjects || [])];
        const hasSubject = chSubjects.some((s) => {
          const norm = s.trim().toLowerCase();
          return norm === subjectNorm || norm.includes(subjectNorm) || subjectNorm.includes(norm);
        });
        if (!hasSubject) return false;
      }

      if (selectedBoardFilter !== 'all') {
        const hasBoard = (channel.boards || []).some(
          (b) =>
            b.id === selectedBoardFilter ||
            (targetBoard &&
              (b.name.toLowerCase() === targetBoard.name.toLowerCase() ||
                b.code === targetBoard.code))
        );
        if (!hasBoard) return false;
      }

      if (selectedLanguageFilter !== 'all') {
        const hasLang = (channel.languages || []).some(
          (l) => l.trim().toLowerCase() === languageNorm
        );
        if (!hasLang) return false;
      }

      if (channelFilterMode === 'all' && selectedAccessFilter !== 'all') {
        if (selectedAccessFilter === 'enrolled' && !isEnrolled) return false;
        if (selectedAccessFilter === 'locked' && isEnrolled) return false;
      }

      return true;
    };
  }, [
    searchQuery,
    selectedClassFilter,
    selectedSubjectFilter,
    selectedBoardFilter,
    selectedLanguageFilter,
    selectedAccessFilter,
    channelFilterMode,
    allClasses,
    allBoards,
  ]);

  const filteredAllChannels = useMemo(
    () =>
      allAvailableChannels.filter((channel) =>
        doesChannelPassFilters(channel, subscriptionByChannelId.has(channel.id))
      ),
    [allAvailableChannels, doesChannelPassFilters, subscriptionByChannelId]
  );

  const filteredSubscriptions = useMemo(
    () =>
      subscriptions.filter((sub) => {
        if (!sub.channel) return false;
        return doesChannelPassFilters(sub.channel, true);
      }),
    [subscriptions, doesChannelPassFilters]
  );

  const totalInCurrentMode =
    channelFilterMode === 'enrolled' ? subscriptions.length : allAvailableChannels.length;
  const shownInCurrentMode =
    channelFilterMode === 'enrolled' ? filteredSubscriptions.length : filteredAllChannels.length;

  return (
    <div className="space-y-6">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="section-heading-fredoka text-2xl sm:text-4xl text-[#1F2937]">
            My <span className="funky">Channels</span> &amp; Classrooms
          </h2>
          <p className="font-subheading font-medium text-xs sm:text-sm text-[#475569]">
            Access your enrolled classroom channels or discover additional verified educator channels.
          </p>
        </div>

        {/* View Switcher Pills */}
        <div className="inline-flex p-1.5 rounded-xl bg-white border border-[#E5E7EB] shadow-sm self-start sm:self-center">
          <button
            type="button"
            onClick={() => setChannelFilterMode('all')}
            className={`px-4 py-2 rounded-lg text-xs uppercase tracking-wider nav-ui-action transition-all cursor-pointer ${
              channelFilterMode === 'all'
                ? 'bg-[#F97316] text-white shadow-xs'
                : 'text-[#6B7280] hover:text-[#1F2937]'
            }`}
          >
            All Channels ({allAvailableChannels.length})
          </button>
          <button
            type="button"
            onClick={() => setChannelFilterMode('enrolled')}
            className={`px-4 py-2 rounded-lg text-xs uppercase tracking-wider nav-ui-action transition-all cursor-pointer flex items-center gap-1.5 ${
              channelFilterMode === 'enrolled'
                ? 'bg-[#F97316] text-white shadow-xs'
                : 'text-[#6B7280] hover:text-[#1F2937]'
            }`}
          >
            <span>Enrolled</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                channelFilterMode === 'enrolled'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA]'
              }`}
            >
              {subscriptions.length}
            </span>
          </button>
        </div>
      </div>

      {/* Search Bar & Filter Popover Toolbar */}
      <div className="neo-container p-3.5 sm:p-4 space-y-3 relative z-30">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 flex items-center rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] focus-within:bg-white focus-within:border-[#F97316] focus-within:shadow-[0_0_0_3px_rgba(249,115,22,0.18)] transition-all">
            <Search className="w-4 h-4 text-[#F97316] ml-3.5 shrink-0" />
            <input
              type="text"
              role="searchbox"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search channels by name, subject, class, or topic..."
              aria-label="Search channels"
              className="w-full px-3 py-2 text-xs sm:text-sm font-medium bg-transparent text-[#1F2937] placeholder:text-[#6B7280] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear channel search"
                className="p-1.5 mr-1.5 rounded-lg text-[#6B7280] hover:text-[#1F2937] hover:bg-[#FFF7ED] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Filter Popover Trigger + Refresh Icon Reset */}
          <div className="flex items-center justify-end gap-2 shrink-0">
            <div className="relative" ref={filterPopoverRef}>
              <button
                type="button"
                onClick={toggleFiltersPopover}
                aria-expanded={filtersOpen}
                aria-haspopup="dialog"
                className={`inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                  filtersOpen || activeFilterCount > 0
                    ? 'border-[#FDBA74] bg-[#FFF7ED] text-[#EA580C] hover:bg-[#FFEDD5]'
                    : 'border-[#E5E7EB] bg-white text-[#1F2937] hover:bg-[#FFF7ED] hover:border-[#FDBA74]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-black flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {/* Small Filter Popup Tab directly under the Filter button */}
              {filtersOpen && (
                <div
                  role="dialog"
                  aria-label="Filter channels"
                  className="absolute right-0 top-full mt-2 w-72 sm:w-80 rounded-2xl bg-white border border-[#E5E7EB] shadow-[0_18px_40px_-8px_rgba(17,24,39,0.18)] p-4 space-y-3.5 z-50 animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                    <span className="card-title-fredoka text-sm text-[#1F2937]">
                      Filter Channels
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiltersOpen(false)}
                      aria-label="Close filters popup"
                      className="p-1 rounded-lg text-[#6B7280] hover:text-[#1F2937] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label
                        htmlFor="channel-filter-class"
                        className="block text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]"
                      >
                        Class
                      </label>
                      <select
                        id="channel-filter-class"
                        value={draftClassFilter}
                        onChange={(e) => setDraftClassFilter(e.target.value)}
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#1F2937] focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/20 cursor-pointer"
                      >
                        <option value="all">All Classes</option>
                        {sortedClasses.map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            {cls.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor="channel-filter-subject"
                        className="block text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]"
                      >
                        Subject
                      </label>
                      <select
                        id="channel-filter-subject"
                        value={draftSubjectFilter}
                        onChange={(e) => setDraftSubjectFilter(e.target.value)}
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#1F2937] focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/20 cursor-pointer"
                      >
                        <option value="all">All Subjects</option>
                        {subjectOptions.map((subject) => (
                          <option key={subject} value={subject}>
                            {subject}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label
                          htmlFor="channel-filter-board"
                          className="block text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]"
                        >
                          Board
                        </label>
                        <select
                          id="channel-filter-board"
                          value={draftBoardFilter}
                          onChange={(e) => setDraftBoardFilter(e.target.value)}
                          className="w-full rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1F2937] focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/20 cursor-pointer"
                        >
                          <option value="all">All Boards</option>
                          {allBoards.map((board) => (
                            <option key={board.id} value={board.id}>
                              {board.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="channel-filter-language"
                          className="block text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]"
                        >
                          Language
                        </label>
                        <select
                          id="channel-filter-language"
                          value={draftLanguageFilter}
                          onChange={(e) => setDraftLanguageFilter(e.target.value)}
                          className="w-full rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1F2937] focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/20 cursor-pointer"
                        >
                          <option value="all">All</option>
                          {languageOptions.map((lang) => (
                            <option key={lang} value={lang}>
                              {lang}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {channelFilterMode === 'all' && (
                      <div className="space-y-1">
                        <label
                          htmlFor="channel-filter-status"
                          className="block text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]"
                        >
                          Access Status
                        </label>
                        <select
                          id="channel-filter-status"
                          value={draftAccessFilter}
                          onChange={(e) =>
                            setDraftAccessFilter(e.target.value as ChannelAccessFilter)
                          }
                          className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#1F2937] focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/20 cursor-pointer"
                        >
                          <option value="all">All Channels</option>
                          <option value="enrolled">Enrolled Only</option>
                          <option value="locked">Locked / Available</option>
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#E5E7EB] flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftClassFilter('all');
                        setDraftSubjectFilter('all');
                        setDraftBoardFilter('all');
                        setDraftLanguageFilter('all');
                        setDraftAccessFilter('all');
                      }}
                      aria-label="Clear selected filters"
                      title="Clear draft filters"
                      className="h-9 w-9 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[#6B7280] hover:text-[#1F2937] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={applyDraftFilters}
                      className="flex-1 h-9 rounded-xl border border-[#EA580C] bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
                    >
                      Apply Filters
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Icon-only Reset / Refresh Button */}
            <button
              type="button"
              onClick={resetAllFilters}
              disabled={!hasActiveSearchOrFilters}
              aria-label="Reset search and filters"
              title="Reset search and filters"
              className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all shrink-0 ${
                hasActiveSearchOrFilters
                  ? 'border-[#FDBA74] bg-[#FFF7ED] text-[#EA580C] hover:bg-[#FFEDD5] cursor-pointer'
                  : 'border-[#E5E7EB] bg-white text-[#9CA3AF] opacity-60 cursor-not-allowed'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact Status Count Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#6B7280]">
          <span>
            Showing <strong className="text-[#1F2937]">{shownInCurrentMode}</strong> of{' '}
            <strong className="text-[#1F2937]">{totalInCurrentMode}</strong>{' '}
            {totalInCurrentMode === 1 ? 'channel' : 'channels'}
          </span>
        </div>
      </div>

      {/* Channels List */}
      {channelFilterMode === 'enrolled' ? (
        subscriptions.length === 0 ? (
          <div className="neo-container p-12 text-center space-y-4 max-w-xl mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-[#FFEDD5] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center mx-auto">
              <Tv className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="card-title-fredoka text-xl text-[#1F2937]">
                No Joined Channels Yet
              </h3>
              <p className="page-body text-xs sm:text-sm max-w-md mx-auto">
                You have not subscribed to any teacher channels yet. Switch to &quot;All Channels&quot; to explore and subscribe.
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
        ) : filteredSubscriptions.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredSubscriptions.map(({ subscription, channel, teacher, progress }) => {
              if (!channel) return null;
              return (
                <div
                  key={subscription.id}
                  className="neo-card-secondary p-6 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-4">
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#FFEDD5] border border-[#FED7AA] shrink-0 flex items-center justify-center">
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
                          <Tv className="w-8 h-8 text-[#F97316]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA]">
                            {subscription.package_type
                              ? subscription.package_type.replace(/_/g, ' ')
                              : 'Channel'}
                          </span>
                          <LiveCountdownBadge expiresAt={subscription.expires_at} variant="pill" />
                        </div>
                        <h3 className="card-title-fredoka text-base text-[#1F2937] truncate">
                          {channel.name}
                        </h3>
                        <FacultyLabel className="mt-0.5" />
                      </div>
                    </div>

                    {/* Progress & Live 28-day Access Countdown */}
                    <div className="p-3.5 rounded-xl bg-white border border-[#E5E7EB] space-y-2">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-[#6B7280]">Syllabus Completion</span>
                        <span className="text-[#1F2937] font-bold">
                          {progress?.percentage || 0}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#FFF7ED] border border-[#FED7AA] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#F97316] transition-all duration-300"
                          style={{ width: `${Math.max(progress?.percentage || 0, 3)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-bold pt-1 border-t border-[#E5E7EB]">
                        <span className="text-[#6B7280]">
                          {progress?.completed || 0}/{progress?.total || 0} activities
                        </span>
                        <LiveCountdownBadge expiresAt={subscription.expires_at} variant="digital" />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#E5E7EB] flex items-center gap-2">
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
                      onClick={() => onOpenChannelDetails(channel, teacher, subscription, progress)}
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
          <div className="neo-container p-10 text-center space-y-3 max-w-xl mx-auto">
            <Search className="w-10 h-10 text-[#9CA3AF] mx-auto" />
            <h3 className="card-title-fredoka text-lg text-[#1F2937]">
              No Matching Enrolled Channels
            </h3>
            <p className="page-body text-xs sm:text-sm text-[#6B7280]">
              None of your joined channels matched your current search or filter criteria.
            </p>
            <Button variant="outline" size="sm" onClick={resetAllFilters} className="cursor-pointer">
              Clear Search &amp; Filters
            </Button>
          </div>
        )
      ) : catalogLoading && allAvailableChannels.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="neo-card-secondary p-6 space-y-4 animate-pulse">
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 rounded-xl bg-[#EDEEF0]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-20 rounded-full bg-[#EDEEF0]" />
                  <div className="h-5 w-3/4 rounded-md bg-[#EDEEF0]" />
                  <div className="h-3 w-full rounded-md bg-[#F3F4F6]" />
                </div>
              </div>
              <div className="h-14 w-full rounded-xl bg-[#F3F4F6]" />
              <div className="h-9 w-full rounded-xl bg-[#F3F4F6]" />
            </div>
          ))}
        </div>
      ) : filteredAllChannels.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAllChannels.map((channel) => {
            const subItem = subscriptionByChannelId.get(channel.id);
            const isEnrolled = !!subItem;

            return (
              <div
                key={channel.id}
                className="neo-card-secondary p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#FFEDD5] border border-[#FED7AA] shrink-0 flex items-center justify-center">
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
                        <Tv className="w-8 h-8 text-[#F97316]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        {isEnrolled ? (
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                            <Unlock className="w-3 h-3 text-[#10B981]" />
                            Enrolled
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA] flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            Locked
                          </span>
                        )}
                        {channel.class?.name && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#374151] border border-[#E5E7EB]">
                            {channel.class.name}
                          </span>
                        )}
                      </div>
                      <h3 className="card-title-fredoka text-base text-[#1F2937] truncate">
                        {channel.name}
                      </h3>
                      <FacultyLabel className="mt-0.5" />
                      <p className="page-body text-xs line-clamp-2 mt-1">
                        {channel.description || 'Comprehensive tuition lessons and syllabus.'}
                      </p>
                    </div>
                  </div>

                  {/* Specialization / Subject pills */}
                  {channel.specializations && channel.specializations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {channel.specializations.slice(0, 3).map((spec) => (
                        <span
                          key={spec}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#F9FAFB] text-[#4B5563] border border-[#E5E7EB]"
                        >
                          {spec}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* If enrolled: show progress. If locked: show 28-day subscription badge */}
                  {isEnrolled ? (
                    <div className="p-3.5 rounded-xl bg-white border border-[#E5E7EB] space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-[#6B7280]">Your Progress</span>
                        <span className="text-[#1F2937] font-bold">
                          {subItem?.progress?.percentage || 0}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#FFF7ED] border border-[#FED7AA] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#F97316] transition-all duration-300"
                          style={{ width: `${Math.max(subItem?.progress?.percentage || 0, 3)}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-between text-xs">
                      <span className="text-[#6B7280] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#F97316]" />
                        <span>Access Period:</span>
                      </span>
                      <span className="font-bold text-[#1F2937]">28 Days per cycle</span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-[#E5E7EB] flex items-center gap-2">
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
                        onClick={() =>
                          onOpenChannelDetails(
                            channel,
                            subItem?.teacher,
                            subItem?.subscription,
                            subItem?.progress
                          )
                        }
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
      ) : (
        <div className="neo-container p-12 text-center space-y-4 max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center mx-auto">
            <Search className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="card-title-fredoka text-xl text-[#1F2937]">
              No Channels Match Your Search
            </h3>
            <p className="page-body text-xs sm:text-sm max-w-md mx-auto">
              Try a different channel name or reset the active class, subject, board, or language filters.
            </p>
          </div>
          {hasActiveSearchOrFilters && (
            <div className="pt-2">
              <Button variant="outline" size="md" onClick={resetAllFilters} className="cursor-pointer">
                Clear Search &amp; Filters
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
