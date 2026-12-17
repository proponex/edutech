'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  ShieldAlert,
  Filter,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AuditLogItem } from '@/types';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [entityFilter, setEntityFilter] = useState('all');
  const [page, setPage] = useState(1);
  const limit = 20;

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });
      if (entityFilter !== 'all') params.set('entityType', entityFilter);

      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
        setTotal(data.total || 0);
      }
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  }, [page, entityFilter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[var(--border-soft)] dark:border-white/10">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="ui-eyebrow text-xs px-2.5 py-0.5 rounded-lg border border-[var(--border-soft)] bg-red-100 text-red-900 dark:bg-red-950/80 dark:text-red-300">
              Security Ledger
            </span>
          </div>
          <h1 className="page-title-lilita text-2xl sm:text-3xl tracking-tight text-[var(--text-dark)] dark:text-white">
            Administrative Audit Logs
          </h1>
          <p className="page-subheading text-xs sm:text-sm dark:text-neutral-400 mt-1">
            Tamper-resistant ledger recording critical administrative interventions, account status changes, and pricing updates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={fetchLogs}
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
            <Filter className="w-3.5 h-3.5 text-[var(--text-dark)] dark:text-neutral-400" />
            <span className="ui-eyebrow text-xs tracking-wider text-[var(--text-dark)] dark:text-neutral-300">Filter Target Entity:</span>
            <select
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value);
                setPage(1);
              }}
              className="neo-input text-xs px-2.5 py-1.5 text-[var(--text-dark)] dark:text-white"
            >
              <option value="all">All Entities</option>
              <option value="student">Students</option>
              <option value="teacher">Teachers</option>
              <option value="parent">Parents</option>
              <option value="course">Courses</option>
              <option value="exam">Exams</option>
              <option value="pricing">Pricing</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Audit Log Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-white dark:bg-neutral-900/80 border-b border-[var(--border-soft)] text-[var(--text-dark)] dark:text-neutral-200 font-ui font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">Action</th>
                <th className="py-3.5 px-4">Entity</th>
                <th className="py-3.5 px-4">Target ID</th>
                <th className="py-3.5 px-4">Administrator</th>
                <th className="py-3.5 px-4">Details</th>
                <th className="py-3.5 px-4 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-[var(--border-soft)] dark:divide-white/10 text-neutral-800 dark:text-neutral-300">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={6} className="py-4 px-4">
                      <div className="h-6 rounded-lg bg-neutral-100 dark:bg-neutral-800 w-full" />
                    </td>
                  </tr>
                ))
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-500">
                    <ShieldCheck className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white">No administrative audit logs recorded yet</p>
                    <p className="page-body text-xs dark:text-neutral-400 mt-1">
                      Administrative operations (suspension, publication, pricing edits) will be logged here.
                    </p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const dateStr = log.created_at
                    ? new Date(log.created_at).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'N/A';

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-[var(--card-tint-1)]/40 dark:hover:bg-[#3B1590]/40 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-[var(--text-dark)] dark:text-white">
                          {log.action}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="capitalize px-2 py-0.5 rounded-lg border border-[var(--border-soft)] bg-[var(--card-tint-1)] dark:bg-neutral-800 font-bold text-[var(--text-dark)] dark:text-neutral-200">
                          {log.entity_type}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px] text-neutral-600 dark:text-neutral-400 truncate max-w-[140px]">
                        {log.entity_id}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-neutral-500" />
                          <span className="font-bold text-[var(--text-dark)] dark:text-neutral-200">
                            {log.admin_name || 'Admin'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-[200px] truncate text-neutral-600 dark:text-neutral-400 font-mono text-[11px]">
                        {log.details ? JSON.stringify(log.details) : '—'}
                      </td>

                      <td className="py-3.5 px-4 text-right text-neutral-600 dark:text-neutral-400 whitespace-nowrap font-medium">
                        {dateStr}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-4 border-t border-[var(--border-soft)] dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-600 dark:text-neutral-400">
          <div className="font-semibold">
            Showing {logs.length > 0 ? (page - 1) * limit + 1 : 0} to{' '}
            {Math.min(page * limit, total)} of {total} audit entries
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
            <span className="px-3 font-extrabold text-[var(--text-dark)] dark:text-neutral-200">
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
