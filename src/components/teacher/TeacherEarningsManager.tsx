'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Wallet,
  TrendingUp,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Filter,
  ArrowRight,
  BookOpen,
  Layers,
  Tv,
  Calendar,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { TeacherMonetizationOverview, MonetizationScope, SubscriptionDuration } from '@/types';

export function TeacherEarningsManager() {
  const [overview, setOverview] = useState<TeacherMonetizationOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterScope, setFilterScope] = useState<string>('all');
  const [filterDuration, setFilterDuration] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/teacher/monetization');
      const data = await res.json();
      if (res.ok && data.overview) {
        setOverview(data.overview);
      }
    } catch (err) {
      console.error('Error loading teacher earnings:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const netEarningsRupees = overview
    ? (overview.netTeacherEarningsPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })
    : '0.00';

  const pendingRupees = overview
    ? (overview.pendingEarningsPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })
    : '0.00';

  const paidOutRupees = overview
    ? (overview.paidOutEarningsPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })
    : '0.00';

  // Filter transactions
  const transactions = (overview?.recentTransactions || []).filter((tx) => {
    if (filterScope !== 'all' && tx.scope !== filterScope) return false;
    if (filterDuration !== 'all' && tx.duration !== filterDuration) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchName = tx.studentName?.toLowerCase().includes(term);
      const matchEmail = tx.studentEmail?.toLowerCase().includes(term);
      const matchOrder = tx.orderId?.toLowerCase().includes(term);
      const matchTitle = (tx.channelName || tx.unitTitle || tx.subjectName || '').toLowerCase().includes(term);
      if (!matchName && !matchEmail && !matchOrder && !matchTitle) return false;
    }
    return true;
  });

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[var(--border-soft)] dark:border-white/10">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 bg-emerald-100 text-emerald-950 dark:bg-emerald-950/80 dark:text-emerald-300 rounded-lg border border-[var(--border-soft)] dark:border-emerald-800">
              Financial Ledger
            </span>
          </div>
          <h2 className="section-heading-fredoka text-2xl sm:text-4xl tracking-tight text-[var(--text-dark)] dark:text-white">
            Your <span className="funky">Earnings</span> &amp; Ledger
          </h2>
          <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] dark:text-neutral-400 mt-1">
            Real-time statement of your course earnings, balance breakdown, and payout history.
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={fetchOverview}
          disabled={loading}
          className="flex items-center gap-1.5 self-start sm:self-center"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {/* KPI Financial Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Available / Cleared Balance */}
        <Card variant="secondary" className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)]">
              Your Cleared Earnings
            </span>
            <div className="w-9 h-9 bg-emerald-100 rounded-xl border border-[var(--border-soft)] dark:bg-emerald-950/60 flex items-center justify-center text-emerald-800 dark:text-emerald-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="kpi-number text-2xl sm:text-3xl text-emerald-700 dark:text-emerald-400">
              ₹{netEarningsRupees}
            </div>
            <p className="text-[11px] font-medium text-[var(--text-body)] mt-1">
              Available balance credited to your account
            </p>
          </div>
        </Card>

        {/* Paid Out Earnings */}
        <Card variant="secondary" className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)]">
              Paid Out
            </span>
            <div className="w-9 h-9 bg-[var(--input-bg)] rounded-xl border border-[var(--border-soft)] dark:bg-neutral-800 flex items-center justify-center text-[var(--text-dark)] dark:text-neutral-300">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="kpi-number text-2xl sm:text-3xl text-[var(--text-dark)] dark:text-white">
              ₹{paidOutRupees}
            </div>
            <p className="text-[11px] font-medium text-[var(--text-body)] mt-1">
              Disbursed via completed payouts
            </p>
          </div>
        </Card>

        {/* Pending Clearance */}
        <Card variant="secondary" className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)]">
              Pending Earnings
            </span>
            <div className="w-9 h-9 bg-amber-100 rounded-xl border border-[var(--border-soft)] dark:bg-amber-950/60 flex items-center justify-center text-amber-800 dark:text-amber-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="kpi-number text-2xl sm:text-3xl text-[var(--primary)] dark:text-[var(--primary-light)]">
              ₹{pendingRupees}
            </div>
            <p className="text-[11px] font-medium text-[var(--text-body)] mt-1">
              Enrollments awaiting clearance
            </p>
          </div>
        </Card>

        {/* Active Subscriptions Count */}
        <Card variant="secondary" className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="ui-eyebrow text-xs uppercase tracking-wider text-[var(--text-body)]">
              Active Entitlements
            </span>
            <div className="w-9 h-9 bg-[var(--card-tint-1)] rounded-xl border border-[var(--border-soft)] dark:bg-[#2A1068] flex items-center justify-center text-[var(--primary)] dark:text-[var(--primary-light)]">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="kpi-number text-2xl sm:text-3xl text-[var(--text-dark)] dark:text-[#60A5FA]">
              {overview?.activeSubscriptions || 0}
            </div>
            <p className="text-[11px] font-medium text-[var(--text-body)] mt-1">
              Currently active student access passes
            </p>
          </div>
        </Card>
      </div>

      {/* Revenue Breakdown by Scope & Duration */}
      {overview && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Revenue by Scope */}
          <Card variant="secondary" className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[var(--primary)]" />
              <CardTitle className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white">
                Revenue by Monetization Level
              </CardTitle>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between p-3 bg-white dark:bg-neutral-950 rounded-xl border border-[var(--border-soft)]">
                <div className="flex items-center gap-2">
                  <Tv className="w-4 h-4 text-[var(--primary)]" />
                  <span className="font-bold text-[var(--text-dark)] dark:text-neutral-300">
                    Channel Subscriptions
                  </span>
                </div>
                <strong className="text-[var(--text-dark)] dark:text-white font-mono">
                  ₹{(overview.revenueByScope.channelPaise / 100).toLocaleString('en-IN')}
                </strong>
              </div>

              <div className="flex items-center justify-between p-3 bg-white dark:bg-neutral-950 rounded-xl border border-[var(--border-soft)]">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[var(--primary)]" />
                  <span className="font-bold text-[var(--text-dark)] dark:text-neutral-300">
                    Subject Subscriptions
                  </span>
                </div>
                <strong className="text-[var(--text-dark)] dark:text-white font-mono">
                  ₹{(overview.revenueByScope.subjectPaise / 100).toLocaleString('en-IN')}
                </strong>
              </div>

              <div className="flex items-center justify-between p-3 bg-white dark:bg-neutral-950 rounded-xl border border-[var(--border-soft)]">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold text-[var(--text-dark)] dark:text-neutral-300">
                    Chapter Subscriptions
                  </span>
                </div>
                <strong className="text-[var(--text-dark)] dark:text-white font-mono">
                  ₹{(overview.revenueByScope.chapterPaise / 100).toLocaleString('en-IN')}
                </strong>
              </div>
            </div>
          </Card>

          {/* Revenue by Duration */}
          <Card variant="secondary" className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[var(--primary)]" />
              <CardTitle className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white">
                Revenue by Subscription Duration
              </CardTitle>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between p-3 bg-white dark:bg-neutral-950 rounded-xl border border-[var(--border-soft)]">
                <span className="font-bold text-[var(--text-dark)] dark:text-neutral-300">
                  Monthly Subscriptions (1 Month)
                </span>
                <strong className="text-[var(--text-dark)] dark:text-white font-mono">
                  ₹{(overview.revenueByDuration.monthlyPaise / 100).toLocaleString('en-IN')}
                </strong>
              </div>

              <div className="flex items-center justify-between p-3 bg-white dark:bg-neutral-950 rounded-xl border border-[var(--border-soft)]">
                <span className="font-bold text-[var(--text-dark)] dark:text-neutral-300">
                  Six-Month Subscriptions (6 Months)
                </span>
                <strong className="text-[var(--text-dark)] dark:text-white font-mono">
                  ₹{(overview.revenueByDuration.sixMonthPaise / 100).toLocaleString('en-IN')}
                </strong>
              </div>

              <div className="flex items-center justify-between p-3 bg-white dark:bg-neutral-950 rounded-xl border border-[var(--border-soft)]">
                <span className="font-bold text-[var(--text-dark)] dark:text-neutral-300">
                  Yearly Subscriptions (12 Months)
                </span>
                <strong className="text-[var(--text-dark)] dark:text-white font-mono">
                  ₹{(overview.revenueByDuration.yearlyPaise / 100).toLocaleString('en-IN')}
                </strong>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Filterable Transactions Ledger */}
      <Card className="neo-container overflow-hidden">
        <CardHeader className="rounded-t-[14px] bg-white dark:bg-neutral-900/50 border-b border-[var(--border-soft)] dark:border-white/10 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="card-title-fredoka text-xl text-[var(--text-dark)] dark:text-white">
                Recent Earnings Ledger
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm font-medium text-[var(--text-body)]">
                Verified student enrollments and your credited earnings.
              </CardDescription>
            </div>

            {/* Filter controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-body)]" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search student or order..."
                  className="pl-8 text-xs h-9 w-44 sm:w-56"
                />
              </div>

              <select
                value={filterScope}
                onChange={(e) => setFilterScope(e.target.value)}
                className="neo-input px-3 py-1.5 text-xs font-bold h-9"
              >
                <option value="all">All Scopes</option>
                <option value="channel">Channel</option>
                <option value="subject">Subject</option>
                <option value="chapter">Chapter</option>
              </select>

              <select
                value={filterDuration}
                onChange={(e) => setFilterDuration(e.target.value)}
                className="neo-input px-3 py-1.5 text-xs font-bold h-9"
              >
                <option value="all">All Durations</option>
                <option value="1_month">1 Month</option>
                <option value="6_months">6 Months</option>
                <option value="12_months">12 Months</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {transactions.length === 0 ? (
            <div className="p-10 text-center text-xs font-bold text-[var(--text-body)]">
              No matching purchase transactions found for this educator account.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-white dark:bg-neutral-950 text-[var(--text-dark)] text-[11px] uppercase tracking-wider font-black border-b border-[var(--border-soft)] dark:border-white/10">
                  <tr>
                    <th className="py-3 px-6">Date</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Content Scope</th>
                    <th className="py-3 px-4">Duration</th>
                    <th className="py-3 px-4 font-bold text-emerald-600">Your Earning</th>
                    <th className="py-3 px-6 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                  {transactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-neutral-50/50 dark:hover:bg-neutral-900/40 transition-colors"
                    >
                      <td className="py-3.5 px-6 font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-neutral-900 dark:text-white">
                        <div>{tx.studentName}</div>
                        {tx.studentEmail && (
                          <div className="text-[10px] text-neutral-400 font-normal">{tx.studentEmail}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-neutral-900 dark:text-white text-xs">
                          {tx.scope === 'channel'
                            ? tx.channelName || 'Full Channel'
                            : tx.scope === 'subject'
                            ? tx.subjectName || 'Subject'
                            : tx.unitTitle || 'Chapter'}
                        </div>
                        <span className="text-[10px] uppercase font-bold text-neutral-400">
                          {tx.scope}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant="outline" className="text-[10px] py-0.5">
                          {tx.duration.replace(/_/g, ' ')}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        ₹{(tx.teacherSharePaise / 100).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <Badge variant="success" className="text-[10px]">
                          {tx.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
