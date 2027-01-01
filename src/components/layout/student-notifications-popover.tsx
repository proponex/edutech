'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Bell,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCheck,
  RefreshCw,
  PlayCircle,
  Megaphone,
  Radio,
  Users,
  CreditCard,
  FileQuestion,
  Info,
} from 'lucide-react';

export interface NotificationRecord {
  id: string;
  type: 'lesson' | 'announcement' | 'live' | 'parent' | 'subscription' | 'quiz' | 'system';
  icon?: string;
  title: string;
  message: string;
  created_at: string;
  link: string;
  tag: string;
  is_read: boolean;
}

interface StudentNotificationsPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  onUnreadCountChange?: (count: number) => void;
}

function getNotificationIcon(type: NotificationRecord['type']) {
  switch (type) {
    case 'lesson':
      return PlayCircle;
    case 'announcement':
      return Megaphone;
    case 'live':
      return Radio;
    case 'parent':
      return Users;
    case 'subscription':
      return CreditCard;
    case 'quiz':
      return FileQuestion;
    default:
      return Info;
  }
}

export function StudentNotificationsPopover({
  isOpen,
  onClose,
  onUnreadCountChange,
}: StudentNotificationsPopoverProps) {
  const [viewMode, setViewMode] = useState<'recent' | 'all'>('recent');
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/student/notifications?page=${targetPage}&limit=10`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          setErrorMsg(res.status === 401 ? 'Sign in to view notifications.' : 'Could not load notifications.');
          return;
        }
        const data = await res.json();
        setNotifications(data.notifications || []);
        setPage(data.page || targetPage);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
        const nextUnread = Number(data.unreadCount || 0);
        setUnreadCount(nextUnread);
        onUnreadCountChange?.(nextUnread);
      } catch {
        setErrorMsg('Network issue. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [onUnreadCountChange]
  );

  useEffect(() => {
    if (isOpen) {
      fetchNotifications(page);
    }
  }, [isOpen, page, fetchNotifications]);

  const handleMarkRead = async (item: NotificationRecord) => {
    if (item.is_read) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
    );
    const nextUnread = Math.max(0, unreadCount - 1);
    setUnreadCount(nextUnread);
    onUnreadCountChange?.(nextUnread);

    try {
      await fetch('/api/student/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_read', notificationId: item.id }),
      });
    } catch {
      // Keep optimistic state
    }
  };

  const handleMarkAllRead = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setUnreadCount(0);
    onUnreadCountChange?.(0);
    setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));

    try {
      await fetch('/api/student/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_all_read' }),
      });
    } catch {
      // Keep optimistic state
    }
  };

  const handlePageChange = (targetPage: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (targetPage < 1 || targetPage > totalPages || targetPage === page) return;
    setPage(targetPage);
  };

  const formatRelativeTime = (isoString: string) => {
    try {
      const diffMs = Date.now() - new Date(isoString).getTime();
      const diffMinutes = Math.floor(diffMs / 60_000);
      const diffHours = Math.floor(diffMs / 3_600_000);
      const diffDays = Math.floor(diffMs / 86_400_000);

      if (diffMinutes < 1) return 'Just now';
      if (diffMinutes < 60) return `${diffMinutes}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      return new Date(isoString).toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '';
    }
  };

  if (!isOpen) return null;

  const displayList = viewMode === 'recent' ? notifications.slice(0, 5) : notifications;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Student notifications"
      onClick={(e) => e.stopPropagation()}
      className="absolute right-0 mt-2.5 z-[100] w-[min(92vw,420px)] max-h-[min(520px,calc(100dvh-6rem))] flex flex-col rounded-xl bg-white border-2 border-[#111111] shadow-[5px_5px_0_#111111] text-[#111111] overflow-hidden"
    >
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-neutral-200 bg-white">
        <div className="flex items-center gap-2 min-w-0">
          {viewMode === 'all' && (
            <button
              type="button"
              onClick={() => setViewMode('recent')}
              className="p-1 rounded-md text-neutral-600 hover:text-[#111111] hover:bg-neutral-100 transition-colors cursor-pointer"
              aria-label="Back to recent notifications"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <Bell className="w-4 h-4 text-[#6244A6] shrink-0" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[#111111] truncate">
            {viewMode === 'all' ? 'All notifications' : 'Notifications'}
          </h3>
          {unreadCount > 0 && (
            <span className="text-[11px] font-semibold text-[#6244A6] tabular-nums">
              ({unreadCount} unread)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold text-[#6244A6] hover:bg-[#EEE8FF] transition-colors cursor-pointer"
              title="Mark all as read"
            >
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Mark all read</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => fetchNotifications(page)}
            className="p-1.5 rounded-md text-neutral-500 hover:text-[#111111] hover:bg-neutral-100 transition-colors cursor-pointer"
            aria-label="Refresh notifications"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#6244A6]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-neutral-500 hover:text-[#111111] hover:bg-neutral-100 transition-colors cursor-pointer"
            aria-label="Close notifications"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-neutral-100">
        {loading && notifications.length === 0 ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="space-y-1.5 animate-pulse">
                <div className="h-3.5 w-2/3 rounded bg-neutral-100" />
                <div className="h-3 w-full rounded bg-neutral-100" />
              </div>
            ))}
          </div>
        ) : errorMsg ? (
          <div className="p-6 text-center space-y-2">
            <p className="text-xs font-medium text-neutral-700">{errorMsg}</p>
            <button
              type="button"
              onClick={() => fetchNotifications(page)}
              className="text-xs font-semibold text-[#6244A6] hover:underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : displayList.length > 0 ? (
          displayList.map((item) => {
            const Icon = getNotificationIcon(item.type);
            return (
              <Link
                key={item.id}
                href={item.link || '/student'}
                onClick={() => {
                  void handleMarkRead(item);
                  onClose();
                }}
                className={`flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[#FAF8FF] ${
                  item.is_read ? 'bg-white' : 'bg-[#F6F3FF]/60'
                }`}
              >
                <div className="mt-0.5 shrink-0 text-[#6244A6]">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>

                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={`text-xs leading-snug line-clamp-1 ${
                        item.is_read ? 'font-medium text-neutral-800' : 'font-bold text-[#111111]'
                      }`}
                    >
                      {item.title}
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      <span className="text-[11px] text-neutral-500 whitespace-nowrap">
                        {formatRelativeTime(item.created_at)}
                      </span>
                      {!item.is_read && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#6244A6]"
                          aria-label="Unread"
                        />
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-neutral-600 leading-relaxed line-clamp-2">
                    {item.message}
                  </p>
                </div>
              </Link>
            );
          })
        ) : (
          <div className="py-10 px-4 text-center space-y-1">
            <p className="text-sm font-semibold text-[#111111]">You&apos;re all caught up</p>
            <p className="text-xs text-neutral-500">
              New lessons, quizzes, and announcements will appear here.
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      {total > 0 && (
        <div className="shrink-0 px-4 py-2.5 border-t border-neutral-200 bg-neutral-50/70">
          {viewMode === 'recent' ? (
            <button
              type="button"
              onClick={() => {
                setViewMode('all');
                if (page !== 1) setPage(1);
              }}
              className="w-full py-1.5 text-xs font-semibold text-[#6244A6] hover:text-[#4D328A] transition-colors cursor-pointer"
            >
              View all updates ({total})
            </button>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs text-neutral-600">
              <span className="tabular-nums">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => handlePageChange(page - 1, e)}
                  disabled={page <= 1 || loading}
                  className="p-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => handlePageChange(page + 1, e)}
                  disabled={page >= totalPages || loading}
                  className="p-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
