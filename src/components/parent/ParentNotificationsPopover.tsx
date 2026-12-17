'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Bell,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCheck,
  Sparkles,
  ArrowRight,
  RefreshCw,
  ClipboardCheck,
  UserCheck,
} from 'lucide-react';
import { formatRelativeNotificationTime } from '@/lib/notifications-shared';
import type {
  ParentNotificationItem,
  ParentNotificationType,
} from '@/lib/parent-notifications-service';

type FilterCategory = 'all' | 'quiz_attempt' | 'request_accepted';

interface ParentNotificationsPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  onUnreadCountChange?: (count: number) => void;
}

const FILTER_TABS: Array<{ key: FilterCategory; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'quiz_attempt', label: 'Tests' },
  { key: 'request_accepted', label: 'Accepted' },
];

function renderTypeBadge(type: ParentNotificationType) {
  switch (type) {
    case 'request_accepted':
      return (
        <div className="w-9 h-9 rounded-xl bg-[#DCFCE7] border border-[var(--border-soft)] text-[#15803D] flex items-center justify-center shrink-0">
          <UserCheck className="w-4.5 h-4.5 stroke-[2.25]" />
        </div>
      );
    case 'quiz_attempt':
    default:
      return (
        <div className="w-9 h-9 rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
          <ClipboardCheck className="w-4.5 h-4.5 stroke-[2.25]" />
        </div>
      );
  }
}

function getTagToneClass(type: ParentNotificationType): string {
  return type === 'request_accepted'
    ? 'bg-[#DCFCE7] text-[#15803D] border-[var(--border-soft)]'
    : 'badge-verified border-[var(--border-soft)]';
}

export function ParentNotificationsPopover({
  isOpen,
  onClose,
  onUnreadCountChange,
}: ParentNotificationsPopoverProps) {
  const [viewMode, setViewMode] = useState<'recent' | 'all'>('recent');
  const [category, setCategory] = useState<FilterCategory>('all');
  const [notifications, setNotifications] = useState<ParentNotificationItem[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [referenceNowMs, setReferenceNowMs] = useState(0);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [unreadCount, setUnreadCount] = useState(0);
  const [countsByType, setCountsByType] = useState<Record<FilterCategory, number>>({
    all: 0,
    quiz_attempt: 0,
    request_accepted: 0,
  });

  const applyPayload = useCallback(
    (data: Record<string, unknown>, targetPage: number) => {
      setNotifications((data.notifications as ParentNotificationItem[]) || []);
      setPage(Number(data.page || targetPage));
      setTotal(Number(data.total || 0));
      setTotalPages(Number(data.totalPages || 1));
      const nextUnread = Number(data.unreadCount || 0);
      setUnreadCount(nextUnread);
      onUnreadCountChange?.(nextUnread);
      setReferenceNowMs(Date.now());
      setHasLoaded(true);
      if (data.countsByType && typeof data.countsByType === 'object') {
        const counts = data.countsByType as Record<string, number>;
        setCountsByType({
          all: Number(counts.all || 0),
          quiz_attempt: Number(counts.quiz_attempt || 0),
          request_accepted: Number(counts.request_accepted || 0),
        });
      }
    },
    [onUnreadCountChange]
  );

  const loadNotificationsPage = useCallback(
    async (targetPage = 1, targetCategory: FilterCategory = category) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: '10',
        });
        if (targetCategory !== 'all') {
          params.set('category', targetCategory);
        }

        const res = await fetch(`/api/parent/notifications?${params.toString()}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = await res.json();
          applyPayload(data, targetPage);
        }
      } catch (err) {
        console.error('Error fetching parent notifications:', err);
      } finally {
        setLoading(false);
      }
    },
    [applyPayload, category]
  );

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const params = new URLSearchParams({
      page: '1',
      limit: '10',
    });
    if (category !== 'all') {
      params.set('category', category);
    }

    fetch(`/api/parent/notifications?${params.toString()}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          applyPayload(data, 1);
        }
      })
      .catch((err) => {
        console.error('Error fetching parent notifications:', err);
      })
      .finally(() => {
        if (active) {
          setHasLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, [isOpen, category, applyPayload]);

  const handleMarkAllRead = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setUnreadCount(0);
    onUnreadCountChange?.(0);
    setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));

    try {
      await fetch('/api/parent/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_all_read' }),
      });
    } catch {
      // Keep optimistic UI state
    }
  };

  const handleItemClick = (item: ParentNotificationItem) => {
    if (!item.is_read) {
      const nextUnread = Math.max(0, unreadCount - 1);
      setUnreadCount(nextUnread);
      onUnreadCountChange?.(nextUnread);
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );

      fetch('/api/parent/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_read', notificationId: item.id }),
      }).catch(() => {});
    }
    onClose();
  };

  const handleCategoryChange = (nextCategory: FilterCategory) => {
    setCategory(nextCategory);
    setPage(1);
    loadNotificationsPage(1, nextCategory);
  };

  const handlePageChange = (targetPage: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (targetPage < 1 || targetPage > totalPages || targetPage === page) return;
    setPage(targetPage);
    loadNotificationsPage(targetPage, category);
  };

  if (!isOpen) return null;

  const displayList = viewMode === 'recent' ? notifications.slice(0, 4) : notifications;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Parent Notifications"
      onClick={(e) => e.stopPropagation()}
      className="fixed sm:absolute right-3 left-3 sm:left-auto sm:right-0 top-[4.85rem] sm:top-full sm:mt-3 neo-container p-4 sm:p-5 z-[100] animate-in fade-in zoom-in-95 text-[var(--text-dark)] flex flex-col sm:w-[460px] max-w-[calc(100vw-1.5rem)] h-[min(540px,calc(100dvh-6.25rem))]"
    >
      {/* Header Bar */}
      <div className="shrink-0 flex items-center justify-between pb-3 border-b border-[var(--border-soft)] gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {viewMode === 'all' && (
            <button
              type="button"
              onClick={() => setViewMode('recent')}
              className="w-8 h-8 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] hover:bg-[var(--card-tint-1)] text-[var(--text-dark)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="Back to Recent"
              aria-label="Back to recent notifications"
            >
              <ChevronLeft className="w-4 h-4 stroke-[2.25]" />
            </button>
          )}
          <div className="w-9 h-9 rounded-xl border border-[var(--border-soft)] bg-[var(--card-tint-1)] text-[var(--primary)] flex items-center justify-center shrink-0">
            <Bell className="w-4.5 h-4.5 stroke-[2.25]" />
          </div>
          <div className="min-w-0">
            <h3 className="card-title-fredoka text-sm sm:text-base text-[var(--text-dark)] truncate leading-tight">
              {viewMode === 'all' ? 'All Parent Updates' : 'Notifications'}
            </h3>
            <span className="text-[11px] font-semibold text-[var(--text-body)] block truncate">
              {countsByType.all > 0
                ? `${countsByType.all} ${countsByType.all === 1 ? 'update' : 'updates'} for your linked children`
                : 'Test attempts & accepted requests'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="text-[11px] font-extrabold text-[var(--primary)] px-2.5 py-1.5 rounded-xl border border-[var(--border-soft)] bg-[var(--input-bg)] hover:bg-[var(--card-tint-1)] transition-colors flex items-center gap-1 cursor-pointer"
              title="Mark all notifications as read"
            >
              <CheckCheck className="w-3.5 h-3.5 stroke-[2.25]" />
              <span className="hidden sm:inline">Mark all read</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] hover:bg-[var(--card-tint-1)] text-[var(--text-dark)] flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close notifications"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* Category Filter Strip + Refresh */}
      <div className="shrink-0 pt-2.5 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-xl bg-[var(--input-bg)] border border-[var(--border-soft)]">
          {FILTER_TABS.map((tab) => {
            const active = category === tab.key;
            const count = countsByType[tab.key];
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleCategoryChange(tab.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                  active
                    ? 'bg-[image:var(--grad-button)] text-white shadow-[0_6px_16px_-4px_var(--glow)]'
                    : 'text-[var(--text-body)] hover:text-[var(--primary)] hover:bg-[var(--card-tint-1)]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded-full font-black ${
                    active ? 'bg-white/20 text-white' : 'bg-[var(--card-tint-1)] text-[var(--primary)]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => loadNotificationsPage(page, category)}
          className="w-8 h-8 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-dark)] hover:bg-[var(--card-tint-1)] transition-colors cursor-pointer flex items-center justify-center shrink-0"
          title="Refresh notifications"
          aria-label="Refresh notifications"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 stroke-[2.25] ${loading ? 'animate-spin text-[var(--primary)]' : ''}`}
          />
        </button>
      </div>

      {/* Notifications List Body */}
      <div className="flex-1 min-h-0 space-y-2.5 overflow-y-auto pr-2.5 pb-1">
        {(!hasLoaded || loading) && notifications.length === 0 ? (
          <div className="py-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-18 rounded-xl border border-[var(--border-soft)] bg-[var(--input-bg)] animate-pulse"
              />
            ))}
          </div>
        ) : displayList.length > 0 ? (
          displayList.map((item) => (
            <Link
              key={item.id}
              href={item.link || '/parent'}
              onClick={() => handleItemClick(item)}
              className={`block p-3 sm:p-3.5 rounded-xl border border-[var(--border-soft)] hover:border-[var(--primary-light)] transition-all duration-150 group relative ${
                item.is_read
                  ? 'bg-[var(--card-bg)] hover:bg-[var(--card-tint-1)]/50'
                  : 'bg-[var(--card-bg)] shadow-[0_4px_14px_rgba(124,58,237,0.08)] hover:bg-[var(--card-tint-1)]/50'
              }`}
            >
              <div className="flex items-start gap-3">
                {renderTypeBadge(item.type)}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-lg border truncate max-w-[160px] ${getTagToneClass(
                        item.type
                      )}`}
                    >
                      {item.tag}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-semibold text-[var(--text-body)]">
                        {formatRelativeNotificationTime(item.created_at, referenceNowMs)}
                      </span>
                      {!item.is_read && (
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-[var(--pink)] border border-[var(--border-soft)]"
                          aria-label="Unread notification"
                        />
                      )}
                    </div>
                  </div>

                  <h4 className="card-title-fredoka text-xs sm:text-sm text-[var(--text-dark)] group-hover:text-[var(--primary)] transition-colors line-clamp-1">
                    {item.title}
                  </h4>
                  <p className="text-[11px] sm:text-xs text-[var(--text-body)] mt-0.5 leading-relaxed line-clamp-2">
                    {item.message}
                  </p>
                </div>
              </div>
            </Link>
          ))
        ) : (
          <div className="py-10 px-4 text-center space-y-2.5 rounded-2xl border border-dashed border-[var(--border-soft)] bg-[var(--input-bg)]">
            <div className="w-10 h-10 rounded-xl border border-[var(--border-soft)] bg-[var(--card-tint-1)] text-[var(--primary)] flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5 stroke-[2.25]" />
            </div>
            <p className="text-xs font-extrabold text-[var(--text-dark)]">
              No notifications yet
            </p>
            <p className="text-[11px] text-[var(--text-body)] leading-relaxed">
              Updates appear here only when your child attends a test or accepts your connection request.
            </p>
          </div>
        )}
      </div>

      {/* Footer / View All / Pagination */}
      <div className="shrink-0 pt-3 mt-2 border-t border-[var(--border-soft)] min-h-[52px] flex flex-col justify-center">
        {viewMode === 'recent' ? (
          <button
            type="button"
            onClick={() => {
              setViewMode('all');
              loadNotificationsPage(1, category);
            }}
            className="neo-button-secondary w-full py-2 px-4 text-xs flex items-center justify-center gap-2 group cursor-pointer"
          >
            <span>View All Updates ({total})</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </button>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
            <span className="text-[11px] font-bold text-[var(--text-body)]">
              Page {page} of {totalPages} ({total} total)
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={(e) => handlePageChange(page - 1, e)}
                className="w-8 h-8 rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] hover:bg-[var(--card-tint-1)] text-[var(--text-dark)] flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                aria-label="Previous Page"
              >
                <ChevronLeft className="w-4 h-4 stroke-[2.25]" />
              </button>

              {Array.from({ length: Math.min(5, totalPages) }, (_, idx) => {
                const startPage = Math.max(1, Math.min(page - 2, totalPages - 4));
                const pageNum = startPage + idx;
                if (pageNum > totalPages) return null;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={(e) => handlePageChange(pageNum, e)}
                    className={`w-8 h-8 rounded-lg border border-[var(--border-soft)] text-xs font-black transition-all cursor-pointer ${
                      pageNum === page
                        ? 'bg-[image:var(--grad-button)] text-white border-transparent shadow-[0_6px_16px_-4px_var(--glow)]'
                        : 'bg-[var(--card-bg)] text-[var(--text-dark)] hover:bg-[var(--card-tint-1)]'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={(e) => handlePageChange(page + 1, e)}
                className="w-8 h-8 rounded-lg border border-[var(--border-soft)] bg-[var(--card-bg)] hover:bg-[var(--card-tint-1)] text-[var(--text-dark)] flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                aria-label="Next Page"
              >
                <ChevronRight className="w-4 h-4 stroke-[2.25]" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
