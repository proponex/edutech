'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  IdCard,
  Copy,
  Check,
  Users,
  ShieldCheck,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  UserCheck,
} from 'lucide-react';
import { ParentStudentRelation } from '@/types';

interface StudentParentLinkingSectionProps {
  initialStudentId?: string;
  onStudentIdLoaded?: (id: string) => void;
  className?: string;
}

export function StudentParentLinkingSection({
  initialStudentId,
  onStudentIdLoaded,
  className,
}: StudentParentLinkingSectionProps) {
  const [studentId, setStudentId] = useState<string>(initialStudentId || '');
  const [copied, setCopied] = useState(false);
  const [requests, setRequests] = useState<ParentStudentRelation[]>([]);
  const [linkedParents, setLinkedParents] = useState<
    Array<{
      id: string;
      parent_id: string;
      name: string;
      email: string;
      relationship_type: string;
      connected_since: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      // 1. Fetch Student ID if not already provided
      const idRes = await fetch('/api/student/my-id');
      if (idRes.ok) {
        const idData = await idRes.json();
        if (idData.student_id_code) {
          setStudentId(idData.student_id_code);
          if (onStudentIdLoaded) {
            onStudentIdLoaded(idData.student_id_code);
          }
        }
      }

      // 2. Fetch Parent Requests & Linked Parents
      const reqRes = await fetch('/api/student/parent-requests');
      if (reqRes.ok) {
        const reqData = await reqRes.json();
        setRequests(reqData.requests || []);
        setLinkedParents(reqData.linked_parents || []);
      }
    } catch (err) {
      console.error('Failed to load parent connection requests:', err);
    } finally {
      setLoading(false);
    }
  }, [onStudentIdLoaded]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (initialStudentId && !studentId) {
      setStudentId(initialStudentId);
    }
  }, [initialStudentId, studentId]);

  const handleCopyId = async () => {
    if (!studentId) return;
    try {
      await navigator.clipboard.writeText(studentId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const textArea = document.createElement('textarea');
      textArea.value = studentId;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleRespond = async (requestId: string, action: 'accept' | 'reject') => {
    setActionInProgress(requestId);
    setMessage(null);
    try {
      const res = await fetch(`/api/student/parent-requests/${requestId}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to ${action} request.`);
      }

      setMessage({
        type: 'success',
        text:
          action === 'accept'
            ? 'Parent connection accepted! Your parent can now view your learning progress.'
            : 'Parent connection request rejected.',
      });

      // Reload list
      await loadData();
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err?.message || `Failed to ${action} request.`,
      });
    } finally {
      setActionInProgress(null);
      setTimeout(() => setMessage(null), 4000);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <div className={`space-y-4 ${className || ''}`}>
      {/* FEEDBACK BANNER */}
      {message && (
        <div
          className={`p-3.5 rounded-xl border border-[var(--border-soft)] text-xs sm:text-sm flex items-center gap-2.5 animate-in fade-in duration-200 ${message.type === 'success'
              ? 'bg-[#DCFCE7] border-[#22C55E]/30 text-[#15803D] shadow-xs'
              : 'bg-red-50 border-red-200 text-[#EF4444] shadow-xs'
            }`}
        >
          {message.type === 'success' ? (
            <CheckCircle className="w-4 h-4 shrink-0 text-[var(--success)]" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-[#EF4444]" />
          )}
          <span className="font-bold">{message.text}</span>
        </div>
      )}

      {/* TOP SECTION: LEFT CORNER (STUDENT ID) & RIGHT SIDE (PARENT REQUESTS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch pb-2">
        {/* ======================================================================= */}
        {/* LEFT CORNER: STUDENT ID (READ-ONLY, CANNOT BE CHANGED) */}
        {/* ======================================================================= */}
        <div className="lg:col-span-5 flex flex-col">
          <Card className="h-full flex flex-col justify-between">
            <CardContent className="p-5 sm:p-6 flex flex-col justify-between h-full space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl border border-[var(--border-soft)] bg-[var(--card-tint-1)] text-[var(--primary)] flex items-center justify-center shrink-0 font-bold">
                      <IdCard className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-dark)] block">
                        Student ID
                      </span>
                      <span className="text-[11px] text-[var(--text-body)]">
                        Official Student Identifier
                      </span>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-[var(--card-bg)] text-[var(--text-dark)] font-extrabold"
                  >
                    Cannot be changed
                  </Badge>
                </div>

                <div className="p-4 rounded-xl bg-[var(--input-bg)] border border-[var(--border-soft)] flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-body)] block mb-0.5">
                      Permanent Unique ID
                    </span>
                    <span
                      id="student-dashboard-id-display"
                      className="text-xl sm:text-2xl font-black tracking-tight text-[var(--text-dark)] font-mono truncate block select-all"
                    >
                      {loading && !studentId ? (
                        <span className="inline-block w-40 h-7 bg-[var(--border-soft)] animate-pulse rounded-lg" />
                      ) : (
                        studentId || 'Generating...'
                      )}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    onClick={handleCopyId}
                    disabled={!studentId || loading}
                    variant={copied ? 'success' : 'secondary'}
                    className="font-extrabold shrink-0 flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                    id="copy-student-id-button"
                    title="Copy Student ID"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy ID</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-soft)]">
                <p className="text-xs text-[var(--text-body)] leading-relaxed">
                  Share this permanent ID with your parents so they can request connection to follow your syllabus progress.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ======================================================================= */}
        {/* RIGHT SIDE: PARENT REQUESTS (ACCEPT/REJECT INLINE, NO SEPARATE PAGE) */}
        {/* ======================================================================= */}
        <div className="lg:col-span-7 flex flex-col">
          <Card className="h-full flex flex-col justify-between">
            <CardContent className="p-5 sm:p-6 flex flex-col justify-between h-full space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl border border-[var(--border-soft)] bg-[var(--card-tint-1)] text-[var(--primary)] flex items-center justify-center shrink-0 font-bold">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="card-title-fredoka text-sm sm:text-base text-[var(--text-dark)]">
                        Parent Requests
                      </h3>
                      <span className="text-[11px] text-[var(--text-body)]">
                        Approve or decline connection requests
                      </span>
                    </div>
                  </div>

                  {pendingRequests.length > 0 ? (
                    <Badge className="badge-verified text-xs font-extrabold">
                      {pendingRequests.length} Pending
                    </Badge>
                  ) : linkedParents.length > 0 ? (
                    <Badge variant="success" className="text-[11px] font-extrabold">
                      {linkedParents.length} Connected
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px] text-[var(--text-dark)]">
                      0 Pending
                    </Badge>
                  )}
                </div>

                {loading ? (
                  <div className="h-28 bg-[var(--input-bg)] border border-[var(--border-soft)] rounded-xl animate-pulse" />
                ) : pendingRequests.length > 0 ? (
                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {pendingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg border border-white/20 bg-[image:var(--grad-pill)] text-white font-black text-xs flex items-center justify-center shrink-0">
                            {req.parent?.name?.charAt(0).toUpperCase() || 'P'}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="card-title-fredoka text-sm text-[var(--text-dark)] truncate">
                                {req.parent?.name || 'Parent'}
                              </span>
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-[var(--card-tint-1)] border border-[var(--border-soft)] text-[var(--primary)]">
                                {req.relationship_type || 'Guardian'}
                              </span>
                              <span className="text-[10px] text-amber-700 font-bold flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                Awaiting approval
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--text-body)] truncate mt-0.5">
                              {req.parent?.email ? `${req.parent.email} • ` : ''}
                              Requested{' '}
                              {new Date(req.created_at).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRespond(req.id, 'reject')}
                            disabled={actionInProgress === req.id}
                            className="text-xs font-extrabold text-red-600 px-2.5 py-1.5 cursor-pointer"
                            title="Reject connection request"
                          >
                            <XCircle className="w-3.5 h-3.5 mr-1" />
                            Reject
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleRespond(req.id, 'accept')}
                            disabled={actionInProgress === req.id}
                            className="text-xs font-extrabold px-3 py-1.5 cursor-pointer"
                            title="Accept connection"
                          >
                            <CheckCircle className="w-3.5 h-3.5 mr-1" />
                            {actionInProgress === req.id ? 'Processing...' : 'Accept'}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : linkedParents.length > 0 ? (
                  <div className="space-y-2">
                    <div className="p-3.5 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[#DCFCE7] border border-[var(--border-soft)] text-[#15803D] flex items-center justify-center font-black text-xs shrink-0">
                          {linkedParents[0].name?.charAt(0).toUpperCase() || 'P'}
                        </div>
                        <div>
                          <span className="ui-eyebrow text-xs text-[var(--text-dark)] block">
                            Linked: {linkedParents[0].name}
                          </span>
                          <span className="text-[11px] text-[var(--text-body)]">
                            {linkedParents[0].relationship_type || 'Guardian'} • Active access to curriculum analytics
                          </span>
                        </div>
                      </div>
                      <Badge variant="success" className="text-[10px]">
                        Active
                      </Badge>
                    </div>
                    {linkedParents.length > 1 && (
                      <p className="text-[11px] text-[var(--text-body)] pl-1">
                        +{linkedParents.length - 1} more linked guardian(s)
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-dashed border-[var(--border-soft)] bg-[var(--input-bg)] flex items-center gap-3">
                    <ShieldCheck className="w-6 h-6 text-[var(--primary)] shrink-0" />
                    <div className="text-xs text-[var(--text-body)]">
                      <span className="ui-eyebrow text-[var(--text-dark)] block">
                        No pending parent connection requests
                      </span>
                      When your parent enters your Student ID in their dashboard, their connection request will appear here for your immediate approval.
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--text-body)] pt-2 border-t border-[var(--border-soft)]">
                <span>Student approval required before parents can view analytics</span>
                <span className="font-extrabold text-[var(--primary)]">Secure Parent Linking</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
