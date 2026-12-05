'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/admin/StatusBadge';
import {
  UserCheck,
  Search,
  Filter,
  Eye,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  BookOpen,
} from 'lucide-react';
import { AdminEnrollmentItem } from '@/types';

export default function AdminEnrollmentsPage() {
  const [enrollments, setEnrollments] = useState<AdminEnrollmentItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const limit = 15;

  const fetchEnrollments = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const res = await fetch(`/api/admin/enrollments?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setEnrollments(data.enrollments || []);
        setTotal(data.total || 0);
      }
    } catch (err) {
      console.error('Failed to load enrollments:', err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchEnrollments();
  }, [fetchEnrollments]);

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b-2 border-[#111111]/15 dark:border-neutral-800">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-lg border-2 border-[#111111] bg-blue-100 text-blue-900 dark:bg-blue-950/80 dark:text-blue-300">
              Subscription Directory
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-display tracking-tight text-[#111111] dark:text-white">
            Enrollment Management
          </h1>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Monitor active learner subscriptions to teacher channels, package choices, and enrollment dates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={fetchEnrollments}
            disabled={loading}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <Card variant="secondary">
        <CardContent className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Filter className="w-3.5 h-3.5 text-[#111111] dark:text-neutral-400" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#111111] dark:text-neutral-300">Filter Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="neo-input text-xs px-2.5 py-1.5 text-[#111111] dark:text-white"
            >
              <option value="all">All Enrollments</option>
              <option value="active">Active Subscriptions</option>
              <option value="pending">Pending</option>
              <option value="cancelled">Cancelled</option>
              <option value="expired">Expired</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Enrollments Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-white dark:bg-neutral-900/80 border-b-2 border-[#111111] text-[#111111] dark:text-neutral-200 font-extrabold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Course / Channel</th>
                <th className="py-3.5 px-4">Package</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Enrolled Date</th>
                <th className="py-3.5 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[#111111]/10 dark:divide-neutral-800/80 text-neutral-800 dark:text-neutral-300">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={6} className="py-4 px-4">
                      <div className="h-6 rounded-lg bg-neutral-100 dark:bg-neutral-800 w-full" />
                    </td>
                  </tr>
                ))
              ) : enrollments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-500">
                    <UserCheck className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="font-black font-display text-sm text-[#111111] dark:text-white">No enrollments match this criteria</p>
                    <p className="text-xs text-neutral-600 mt-1">Enrollment records appear when students subscribe.</p>
                  </td>
                </tr>
              ) : (
                enrollments.map((en) => {
                  const dateStr = en.enrolledAt
                    ? new Date(en.enrolledAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : 'N/A';

                  return (
                    <tr
                      key={en.id}
                      className="hover:bg-[#FBF9F2] dark:hover:bg-neutral-900/40 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/admin/students/${en.studentId}`}
                          className="font-bold text-[#111111] dark:text-white hover:text-[#744AC8] dark:hover:text-[#C8B8F0]"
                        >
                          {en.studentName}
                        </Link>
                        <p className="text-[11px] text-neutral-500">{en.studentEmail}</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <Link
                          href={`/admin/courses/${en.channelId}`}
                          className="font-bold text-[#111111] dark:text-neutral-200 hover:underline"
                        >
                          {en.courseTitle}
                        </Link>
                        <p className="text-[11px] text-neutral-500">Teacher: {en.teacherName}</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="capitalize font-semibold text-[#111111] dark:text-neutral-300">
                          {en.packageType.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <StatusBadge status={en.status} type="general" />
                      </td>

                      <td className="py-3.5 px-4 text-neutral-600 dark:text-neutral-400 whitespace-nowrap font-medium">
                        {dateStr}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <Link href={`/admin/students/${en.studentId}`}>
                          <Button size="sm" variant="outline" className="h-7 text-xs">
                            Student Profile &rarr;
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-4 border-t-2 border-[#111111]/15 dark:border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-600 dark:text-neutral-400">
          <div className="font-semibold">
            Showing {enrollments.length > 0 ? (page - 1) * limit + 1 : 0} to{' '}
            {Math.min(page * limit, total)} of {total} enrollments
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 px-2"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="px-3 font-extrabold text-[#111111] dark:text-neutral-200">
              Page {page} of {totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 px-2"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
