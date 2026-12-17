'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import type { IssueStatus, UserIssueRecord } from '@/lib/issue-service';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Flag,
  Image as ImageIcon,
  Mail,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';

type StatusFilter = 'all' | IssueStatus;

function StatusPill({ status }: { status: IssueStatus }) {
  if (status === 'resolved') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border border-[var(--border-soft)] text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
        Resolved
      </span>
    );
  }
  if (status === 'in_progress') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border border-[var(--border-soft)] text-[10px] font-extrabold uppercase tracking-wider bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-300">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
        In Review
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border border-[var(--border-soft)] text-[10px] font-extrabold uppercase tracking-wider bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
      Open
    </span>
  );
}

export function IssueManager() {
  const [issues, setIssues] = useState<UserIssueRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedIssue, setSelectedIssue] = useState<UserIssueRecord | null>(null);
  const [editStatus, setEditStatus] = useState<IssueStatus>('open');
  const [editNotes, setEditNotes] = useState('');
  const [savingUpdate, setSavingUpdate] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [copiedContactId, setCopiedContactId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<UserIssueRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadIssuesFromApi = useCallback(async () => {
    const res = await fetch('/api/admin/issues');
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'Failed to fetch reported issues.');
    }
    return Array.isArray(json.issues) ? (json.issues as UserIssueRecord[]) : [];
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    setError(null);
    try {
      const list = await loadIssuesFromApi();
      setIssues(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load reported issues.');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    loadIssuesFromApi()
      .then((list) => {
        if (!active) return;
        setIssues(list);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load reported issues.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadIssuesFromApi]);

  const counts = useMemo(() => {
    let open = 0;
    let inProgress = 0;
    let resolved = 0;
    for (const item of issues) {
      if (item.status === 'resolved') resolved += 1;
      else if (item.status === 'in_progress') inProgress += 1;
      else open += 1;
    }
    return { total: issues.length, open, inProgress, resolved };
  }, [issues]);

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issues.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.reporter_name.toLowerCase().includes(q) ||
        item.reporter_contact.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.page_path || '').toLowerCase().includes(q)
      );
    });
  }, [issues, statusFilter, searchQuery]);

  const openInspectModal = (issue: UserIssueRecord) => {
    setSelectedIssue(issue);
    setEditStatus(issue.status);
    setEditNotes(issue.admin_notes || '');
    setUpdateError(null);
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIssue) return;
    setSavingUpdate(true);
    setUpdateError(null);

    try {
      const res = await fetch('/api/admin/issues', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedIssue.id,
          status: editStatus,
          adminNotes: editNotes,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to update issue status.');
      }

      const updated = json.issue as UserIssueRecord;
      setIssues((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
      setSelectedIssue(updated);
    } catch (err: unknown) {
      setUpdateError(err instanceof Error ? err.message : 'Failed to update issue.');
    } finally {
      setSavingUpdate(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/issues?id=${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to delete issue report.');
      }
      setIssues((prev) => prev.filter((it) => it.id !== deleteTarget.id));
      if (selectedIssue?.id === deleteTarget.id) {
        setSelectedIssue(null);
      }
      setDeleteTarget(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete issue report.');
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyContact = (id: string, contact: string) => {
    navigator.clipboard?.writeText(contact).catch(() => {});
    setCopiedContactId(id);
    setTimeout(() => setCopiedContactId(null), 1800);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-soft)] dark:border-white/10 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-neutral-900 text-[var(--text-dark)] dark:text-neutral-200 border border-[var(--border-soft)] text-[10px] ui-eyebrow tracking-wider shadow-xs mb-2">
            <Flag className="w-3 h-3 text-[var(--primary)]" />
            Tab 5 &bull; Support Triage
          </span>
          <h1 className="page-title-lilita text-2xl sm:text-3xl tracking-tight text-[var(--text-dark)] dark:text-white">
            Reported Issues
          </h1>
          <p className="page-subheading text-xs sm:text-sm dark:text-neutral-400 mt-1">
            Review issue reports submitted from the footer, view optional photo proof, and track resolution.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          isLoading={refreshing}
          className="h-9 text-xs font-extrabold self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Refresh Issues
        </Button>
      </div>

      {/* Stat Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <Card variant="secondary">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="ui-eyebrow text-[11px] tracking-wider text-neutral-500">
                Total Reports
              </p>
              <p className="kpi-number text-2xl text-[var(--text-dark)] dark:text-white mt-1">
                {loading ? '...' : counts.total}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--card-tint-1)] dark:bg-neutral-800 border border-[var(--border-soft)] text-[var(--primary)]">
              <Flag className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card variant="secondary">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="ui-eyebrow text-[11px] tracking-wider text-amber-700 dark:text-amber-400">
                Open Issues
              </p>
              <p className="kpi-number text-2xl text-amber-700 dark:text-amber-300 mt-1">
                {loading ? '...' : counts.open}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 border border-[var(--border-soft)] text-amber-800 dark:text-amber-300">
              <AlertCircle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card variant="secondary">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="ui-eyebrow text-[11px] tracking-wider text-blue-700 dark:text-blue-400">
                In Review
              </p>
              <p className="kpi-number text-2xl text-blue-700 dark:text-blue-300 mt-1">
                {loading ? '...' : counts.inProgress}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-100 dark:bg-blue-950/60 border border-[var(--border-soft)] text-blue-800 dark:text-blue-300">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card variant="secondary">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="ui-eyebrow text-[11px] tracking-wider text-emerald-700 dark:text-emerald-400">
                Resolved
              </p>
              <p className="kpi-number text-2xl text-emerald-700 dark:text-emerald-300 mt-1">
                {loading ? '...' : counts.resolved}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 border border-[var(--border-soft)] text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-2">
          {(
            [
              { key: 'all', label: 'All', count: counts.total },
              { key: 'open', label: 'Open', count: counts.open },
              { key: 'in_progress', label: 'In Review', count: counts.inProgress },
              { key: 'resolved', label: 'Resolved', count: counts.resolved },
            ] as const
          ).map((item) => {
            const active = statusFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setStatusFilter(item.key)}
                className={`px-4 py-2 rounded-xl border border-[var(--border-soft)] text-xs nav-ui-action transition-all flex items-center gap-2 cursor-pointer ${
                  active
                    ? 'bg-[image:var(--grad-button)] text-white shadow-[0_6px_16px_-4px_var(--glow)] border-transparent'
                    : 'bg-[var(--card-bg)] dark:bg-[#2A1068] text-[var(--text-dark)] dark:text-white hover:bg-[var(--card-tint-1)] shadow-xs'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md border font-extrabold ${
                    active
                      ? 'bg-white/20 text-white border-white/25'
                      : 'badge-verified border-[var(--border-soft)]'
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dark)] dark:text-neutral-400 z-10" />
          <Input
            placeholder="Search by reporter name, contact, description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-10 text-xs"
          />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border-2 border-red-600 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Issues Table Container */}
      <div className="neo-container overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-white dark:bg-neutral-900/80 border-b border-[var(--border-soft)] text-[var(--text-dark)] dark:text-neutral-200 uppercase font-extrabold tracking-wider text-[10px]">
              <tr>
                <th className="py-3.5 px-4">Reporter &amp; Contact</th>
                <th className="py-3.5 px-4">Issue Description</th>
                <th className="py-3.5 px-4">Photo Proof</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Submitted</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-soft)] text-[var(--text-body)] dark:text-white/80">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={6} className="py-4 px-4">
                      <div className="h-7 rounded-lg bg-neutral-100 dark:bg-neutral-800 w-full" />
                    </td>
                  </tr>
                ))
              ) : filteredIssues.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 px-4 text-center text-neutral-500">
                    <Flag className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white">
                      {issues.length === 0 ? 'No user issues reported yet' : 'No issues match your filter'}
                    </p>
                    <p className="page-body text-xs dark:text-neutral-400 mt-1">
                      Issues submitted from the &ldquo;Report an Issue&rdquo; footer link appear here immediately.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredIssues.map((issue) => (
                  <tr
                    key={issue.id}
                    className="hover:bg-[var(--card-tint-1)]/40 dark:hover:bg-[#3B1590]/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="space-y-1 min-w-[160px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-[var(--text-dark)] dark:text-white text-sm">
                            {issue.reporter_name}
                          </span>
                          {issue.reporter_role && (
                            <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md border border-[var(--border-soft)] bg-[var(--card-tint-1)] dark:bg-neutral-800 text-[var(--text-dark)] dark:text-neutral-200">
                              {issue.reporter_role}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-neutral-600 dark:text-neutral-400">
                          <span className="truncate max-w-[200px]">{issue.reporter_contact}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyContact(issue.id, issue.reporter_contact)}
                            className="p-1 rounded-md border border-[var(--border-soft)] hover:bg-[var(--card-tint-1)] text-[var(--text-dark)] dark:text-neutral-300 cursor-pointer shrink-0"
                            title="Copy contact"
                          >
                            {copiedContactId === issue.id ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top max-w-md">
                      <p className="text-xs font-medium text-[var(--text-dark)] dark:text-neutral-200 line-clamp-2 leading-relaxed">
                        {issue.description}
                      </p>
                      {issue.page_path && (
                        <span className="inline-flex items-center mt-1.5 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border border-[var(--border-soft)] bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                          Page: {issue.page_path}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      {issue.photo_url ? (
                        <button
                          type="button"
                          onClick={() => openInspectModal(issue)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-soft)] bg-[var(--card-tint-1)] hover:bg-[var(--border-soft)] text-[var(--primary)] text-[11px] font-extrabold cursor-pointer transition-colors"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-[var(--primary)]" />
                          <span>View Proof</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg border border-[var(--border-soft)] bg-neutral-100 dark:bg-neutral-800 text-neutral-500 text-[10px] font-bold">
                          Optional &bull; None
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <StatusPill status={issue.status} />
                    </td>

                    <td className="py-3.5 px-4 align-top whitespace-nowrap text-[11px] text-neutral-600 dark:text-neutral-400">
                      {new Date(issue.created_at).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>

                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openInspectModal(issue)}
                          className="h-8 px-2.5 text-xs font-extrabold"
                        >
                          <Eye className="w-3.5 h-3.5 mr-1" />
                          Inspect
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(issue)}
                          className="p-1.5 rounded-lg border border-[var(--border-soft)] text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Delete Issue"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect / Update Issue Modal */}
      <Dialog
        isOpen={Boolean(selectedIssue)}
        onClose={() => !savingUpdate && setSelectedIssue(null)}
        title={selectedIssue ? `Issue from ${selectedIssue.reporter_name}` : 'Issue Details'}
        description={
          selectedIssue
            ? `Submitted on ${new Date(selectedIssue.created_at).toLocaleString()}`
            : undefined
        }
        maxWidth="lg"
      >
        {selectedIssue && (
          <form onSubmit={handleSaveStatus} className="space-y-4 text-xs">
            {updateError && (
              <div className="p-3 rounded-xl border-2 border-red-600 bg-red-50 dark:bg-red-950/30 text-red-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{updateError}</span>
              </div>
            )}

            {/* Reporter Metadata Card */}
            <div className="neo-card-secondary p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[var(--card-tint-1)]/50 dark:bg-neutral-800/50">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500 block">
                  Reporter Name
                </span>
                <p className="text-sm font-black text-[var(--text-dark)] dark:text-white mt-0.5">
                  {selectedIssue.reporter_name}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500 block">
                  Email or Phone Number
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <Mail className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                  <span className="font-mono font-bold text-[var(--text-dark)] dark:text-white break-all">
                    {selectedIssue.reporter_contact}
                  </span>
                </div>
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500 block">
                  Reported From Page
                </span>
                <span className="font-mono font-bold text-[var(--text-dark)] dark:text-neutral-200 mt-0.5 inline-block">
                  {selectedIssue.page_path || '/'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500 block">
                  Current Status
                </span>
                <div className="mt-1">
                  <StatusPill status={selectedIssue.status} />
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300 block">
                Issue Description
              </span>
              <div className="p-4 rounded-xl border border-[var(--border-soft)] bg-white dark:bg-neutral-900 text-sm text-[var(--text-dark)] dark:text-neutral-100 whitespace-pre-wrap leading-relaxed">
                {selectedIssue.description}
              </div>
            </div>

            {/* Optional Photo Proof Viewer */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300">
                  Photo Proof (Optional)
                </span>
                {selectedIssue.photo_url && (
                  <a
                    href={selectedIssue.photo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[var(--primary)] hover:underline"
                  >
                    <span>Open Full Image</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {selectedIssue.photo_url ? (
                <div className="rounded-xl border border-[var(--border-soft)] overflow-hidden bg-neutral-100 dark:bg-neutral-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selectedIssue.photo_url}
                    alt={`Issue proof from ${selectedIssue.reporter_name}`}
                    className="w-full max-h-72 object-contain"
                  />
                </div>
              ) : (
                <div className="p-3.5 rounded-xl border border-dashed border-[var(--border-soft)] text-center text-neutral-500 font-semibold">
                  No photo proof was uploaded with this issue report.
                </div>
              )}
            </div>

            {/* Triage Update Form */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300">
                  Update Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as IssueStatus)}
                  disabled={savingUpdate}
                  className="neo-input px-3 py-2 text-xs font-bold text-[var(--text-dark)] dark:text-neutral-100 bg-white dark:bg-neutral-900"
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Review</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300">
                  Admin Resolution Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional internal note on how the issue was handled..."
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  disabled={savingUpdate}
                  className="neo-input w-full px-3 py-2 text-xs text-[var(--text-dark)] dark:text-neutral-100"
                />
              </div>
            </div>

            {/* Flush Sticky Footer */}
            <div className="sticky -bottom-5 bg-white dark:bg-neutral-900 -mx-6 -mb-5 px-6 py-4 border-t border-[var(--border-soft)] dark:border-white/10 flex items-center justify-between gap-2.5 z-20">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setDeleteTarget(selectedIssue)}
                disabled={savingUpdate}
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                Delete
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedIssue(null)}
                  disabled={savingUpdate}
                >
                  Close
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={savingUpdate}>
                  Save Status
                </Button>
              </div>
            </div>
          </form>
        )}
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Issue Report"
        description={`Remove the issue reported by "${deleteTarget?.reporter_name || ''}" permanently? This action cannot be undone.`}
        confirmText="Delete Report"
        variant="danger"
        isLoading={deleting}
      />
    </div>
  );
}
