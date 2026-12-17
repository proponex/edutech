'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/admin/StatCard';
import { SimpleTrendChart } from '@/components/admin/SimpleTrendChart';
import {
  CreditCard,
  Lock,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  Wallet,
  Receipt,
  FileCheck,
  AlertCircle,
  TrendingUp,
  Percent,
  Download,
  Search,
  Filter,
  Eye,
  X,
  Layers,
  BookOpen,
  Calendar,
  Clock,
  User,
  Hash,
} from 'lucide-react';
import { MonetizationScope, SubscriptionDuration } from '@/types';

interface TransactionLedgerItem {
  id: string;
  orderId: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  teacherId: string;
  teacherName: string;
  contentTitle: string;
  scope: MonetizationScope;
  subjectName?: string | null;
  unitTitle?: string | null;
  duration: SubscriptionDuration;
  grossAmountPaise: number;
  platformCommissionPaise: number;
  teacherSharePaise: number;
  currency: string;
  paymentStatus: string;
  refundStatus: string;
  entitlementStatus: string;
  expiresAt?: string;
  createdAt: string;
}

interface AnalyticsData {
  totalCapturedRevenuePaise: number;
  platformCommissionPaise: number;
  teacherEarningsPaise: number;
  refundsTotalPaise: number;
  netPlatformRevenuePaise: number;
  successfulPaymentsCount: number;
  failedPaymentsCount: number;
  pendingOrdersCount: number;
  activeEntitlementsCount: number;
  dailyRevenue: Array<{ date: string; amountPaise: number; count: number }>;
  transactionsLedger: TransactionLedgerItem[];
}

export default function AdminPaymentsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedScope, setSelectedScope] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // Detail Modal State
  const [selectedTx, setSelectedTx] = useState<TransactionLedgerItem | null>(null);

  const fetchAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchTerm) params.set('search', searchTerm);
      if (selectedScope !== 'all') params.set('scope', selectedScope);
      if (selectedStatus !== 'all') params.set('status', selectedStatus);

      const res = await fetch(`/api/admin/payments/analytics?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to fetch payment analytics.');
      }
      setData(json.analytics);
    } catch (err: any) {
      setError(err.message || 'Error loading payment data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [selectedScope, selectedStatus]);

  // Client-side quick filter fallback
  const filteredTransactions = useMemo(() => {
    if (!data?.transactionsLedger) return [];
    let list = data.transactionsLedger;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      list = list.filter(
        (t) =>
          t.studentName.toLowerCase().includes(q) ||
          t.studentEmail.toLowerCase().includes(q) ||
          t.teacherName.toLowerCase().includes(q) ||
          t.contentTitle.toLowerCase().includes(q) ||
          (t.razorpayPaymentId && t.razorpayPaymentId.toLowerCase().includes(q)) ||
          (t.orderId && t.orderId.toLowerCase().includes(q)) ||
          t.id.toLowerCase().includes(q)
      );
    }

    if (selectedScope !== 'all') {
      list = list.filter((t) => t.scope === selectedScope);
    }

    if (selectedStatus !== 'all') {
      list = list.filter((t) => t.paymentStatus === selectedStatus);
    }

    return list;
  }, [data?.transactionsLedger, searchTerm, selectedScope, selectedStatus]);

  // Export CSV
  const exportCSV = () => {
    if (!filteredTransactions.length) return;

    const headers = [
      'Transaction ID',
      'Date',
      'Razorpay Payment ID',
      'Order ID',
      'Student Name',
      'Student Email',
      'Student ID',
      'Teacher Name',
      'Teacher ID',
      'Content Title',
      'Scope',
      'Duration',
      'Gross Amount (INR)',
      'Platform Commission 20% (INR)',
      'Teacher Allocation 80% (INR)',
      'Payment Status',
      'Refund Status',
      'Entitlement Status',
      'Expiry Date',
    ];

    const rows = filteredTransactions.map((tx) => [
      `"${tx.id}"`,
      `"${new Date(tx.createdAt).toISOString()}"`,
      `"${tx.razorpayPaymentId || ''}"`,
      `"${tx.orderId || ''}"`,
      `"${tx.studentName.replace(/"/g, '""')}"`,
      `"${tx.studentEmail}"`,
      `"${tx.studentId}"`,
      `"${tx.teacherName.replace(/"/g, '""')}"`,
      `"${tx.teacherId}"`,
      `"${tx.contentTitle.replace(/"/g, '""')}"`,
      `"${tx.scope}"`,
      `"${tx.duration}"`,
      (tx.grossAmountPaise / 100).toFixed(2),
      (tx.platformCommissionPaise / 100).toFixed(2),
      (tx.teacherSharePaise / 100).toFixed(2),
      `"${tx.paymentStatus}"`,
      `"${tx.refundStatus}"`,
      `"${tx.entitlementStatus}"`,
      `"${tx.expiresAt ? new Date(tx.expiresAt).toISOString() : ''}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `platform_monetization_transactions_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalCapturedRevenueRupees = data
    ? (data.totalCapturedRevenuePaise / 100).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
      })
    : '0.00';

  const platformCommissionRupees = data
    ? (data.platformCommissionPaise / 100).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
      })
    : '0.00';

  const teacherEarningsRupees = data
    ? (data.teacherEarningsPaise / 100).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
      })
    : '0.00';

  const refundsTotalRupees = data
    ? (data.refundsTotalPaise / 100).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
      })
    : '0.00';

  const netPlatformRevenueRupees = data
    ? (data.netPlatformRevenuePaise / 100).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
      })
    : '0.00';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[var(--border-soft)] dark:border-white/10">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="ui-eyebrow text-xs px-2.5 py-0.5 rounded-lg border border-[var(--border-soft)] bg-emerald-100 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300">
              Razorpay Connected
            </span>
            <span className="ui-eyebrow text-xs px-2.5 py-0.5 rounded-lg border border-[var(--border-soft)] bg-[var(--card-tint-1)] text-[var(--text-dark)] dark:bg-neutral-800 dark:text-white">
              20% Platform Commission Active
            </span>
          </div>
          <h1 className="page-title-lilita text-2xl sm:text-3xl tracking-tight text-[var(--text-dark)] dark:text-white">
            Payment Analytics & Transactions
          </h1>
          <p className="page-subheading text-xs sm:text-sm dark:text-neutral-400 mt-1">
            Real-time ledger of Channel, Subject, and Chapter paid subscriptions, 20% platform commissions, educator payouts, and student entitlements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={exportCSV}
            disabled={!filteredTransactions.length}
            className="flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={fetchAnalytics}
            disabled={loading}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>

          <Link href="/admin/pricing">
            <Button size="sm" variant="outline" className="flex items-center gap-1.5">
              <span>Platform Pricing</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border-2 border-red-600 bg-red-50 dark:bg-red-950/40 text-xs font-bold text-red-800 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Captured Gross Sales"
          value={`₹${totalCapturedRevenueRupees}`}
          subtitle={`${data?.successfulPaymentsCount || 0} successful orders`}
          icon={CreditCard}
          iconColor="text-emerald-700 dark:text-emerald-400"
          iconBgColor="bg-emerald-100 dark:bg-emerald-950/80"
        />
        <StatCard
          title="Platform Commission (20%)"
          value={`₹${platformCommissionRupees}`}
          subtitle={`Net: ₹${netPlatformRevenueRupees} after refunds`}
          icon={Percent}
          iconColor="text-[var(--primary)] dark:text-[var(--primary-light)]"
          iconBgColor="bg-[var(--card-tint-1)] dark:bg-[#2A1068]"
        />
        <StatCard
          title="Teacher Allocations (80%)"
          value={`₹${teacherEarningsRupees}`}
          subtitle="Educator earnings share"
          icon={Wallet}
          iconColor="text-[var(--blue-soft)] dark:text-[#60A5FA]"
          iconBgColor="bg-[var(--card-tint-1)] dark:bg-[#2A1068]"
        />
        <StatCard
          title="Active Paid Entitlements"
          value={(data?.activeEntitlementsCount || 0).toString()}
          subtitle={`${data?.refundsTotalPaise ? `₹${refundsTotalRupees} refunded` : '0 active refunds'}`}
          icon={ShieldCheck}
          iconColor="text-amber-700 dark:text-amber-400"
          iconBgColor="bg-amber-100 dark:bg-amber-950/80"
        />
      </div>

      {/* Revenue Trend Chart */}
      {data && data.dailyRevenue && data.dailyRevenue.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <SimpleTrendChart
              data={data.dailyRevenue.map((d) => ({
                date: d.date,
                count: Math.round(d.amountPaise / 100),
              }))}
              title="Daily Captured Revenue Trend"
              subtitle="Daily volume in rupees (₹)"
              mode="single"
            />
          </CardContent>
        </Card>
      )}

      {/* Filters & Search Bar */}
      <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--text-dark)] dark:text-neutral-400 z-10" />
          <input
            type="text"
            placeholder="Search student, teacher, order or ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="neo-input w-full pl-9 pr-3 py-2 text-xs text-[var(--text-dark)] dark:text-neutral-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-400">
            <Filter className="w-3.5 h-3.5" />
            <span>Scope:</span>
          </div>
          <select
            value={selectedScope}
            onChange={(e) => setSelectedScope(e.target.value)}
            className="neo-input text-xs py-1.5 px-2.5 text-[var(--text-dark)] dark:text-neutral-100"
          >
            <option value="all">All Levels</option>
            <option value="channel">Channel Only</option>
            <option value="subject">Subject Only</option>
            <option value="chapter">Chapter (Unit) Only</option>
          </select>

          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 ml-2">
            <span>Status:</span>
          </div>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="neo-input text-xs py-1.5 px-2.5 text-[var(--text-dark)] dark:text-neutral-100"
          >
            <option value="all">All Statuses</option>
            <option value="captured">Captured</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
      </div>

      {/* Live Transactions Table */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3 border-b border-[var(--border-soft)] dark:border-white/10 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm tracking-tight flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[var(--primary)]" />
              <span>Financial Ledger & Paid Entitlements</span>
            </CardTitle>
            <CardDescription className="text-xs dark:text-neutral-400 mt-0.5">
              Live database records detailing student payments, educator allocations, 20% platform cut, and entitlement statuses.
            </CardDescription>
          </div>
          <span className="text-xs text-[var(--text-dark)] dark:text-neutral-300 font-mono font-bold">
            {filteredTransactions.length} records found
          </span>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-white dark:bg-neutral-900/60 text-[var(--text-dark)] dark:text-neutral-200 text-[11px] uppercase tracking-wider font-ui font-semibold border-b border-[var(--border-soft)]">
                <tr>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">Educator</th>
                  <th className="py-3 px-3">Content / Scope</th>
                  <th className="py-3 px-3">Duration</th>
                  <th className="py-3 px-3">Gross Sale</th>
                  <th className="py-3 px-3">Platform 20%</th>
                  <th className="py-3 px-3">Teacher 80%</th>
                  <th className="py-3 px-3">Payment</th>
                  <th className="py-3 px-3">Entitlement</th>
                  <th className="py-3 px-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-[var(--border-soft)] dark:divide-white/10">
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={11} className="py-4 px-4">
                        <div className="h-6 rounded-lg bg-neutral-100 dark:bg-neutral-800 w-full" />
                      </td>
                    </tr>
                  ))
                ) : filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-neutral-500">
                      <Receipt className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white">No transaction records match filter</p>
                      <p className="page-body text-xs dark:text-neutral-400 mt-1">
                        Try adjusting search term, scope level, or status filters.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => {
                    const grossRupees = (tx.grossAmountPaise / 100).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                    });
                    const platformRupees = (tx.platformCommissionPaise / 100).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                    });
                    const teacherRupees = (tx.teacherSharePaise / 100).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                    });
                    const dateStr = new Date(tx.createdAt).toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    });

                    const durationLabel =
                      tx.duration === '12_months'
                        ? '12 Mo'
                        : tx.duration === '6_months'
                        ? '6 Mo'
                        : '1 Mo';

                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-[var(--card-tint-1)]/40 dark:hover:bg-neutral-900/40 transition-colors"
                      >
                        <td className="py-3 px-3 text-neutral-600 dark:text-neutral-400 whitespace-nowrap text-xs font-medium">
                          {dateStr}
                        </td>

                        <td className="py-3 px-3">
                          <p className="font-bold text-[var(--text-dark)] dark:text-white truncate max-w-[140px]">
                            {tx.studentName}
                          </p>
                          <p className="text-[11px] text-neutral-500 font-mono truncate max-w-[140px]">
                            {tx.studentEmail}
                          </p>
                        </td>

                        <td className="py-3 px-3">
                          <p className="font-bold text-[var(--text-dark)] dark:text-neutral-200 truncate max-w-[120px]">
                            {tx.teacherName}
                          </p>
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={`text-[9px] uppercase font-extrabold px-1.5 py-0 ${
                                tx.scope === 'channel'
                                  ? 'text-[var(--primary)] bg-[var(--card-tint-1)] dark:bg-[#3B1590]'
                                  : tx.scope === 'subject'
                                  ? 'text-blue-800 bg-blue-50 dark:bg-blue-950/40'
                                  : 'text-emerald-800 bg-emerald-50 dark:bg-emerald-950/40'
                              }`}
                            >
                              {tx.scope}
                            </Badge>
                            <span className="text-xs font-medium text-[var(--text-dark)] dark:text-neutral-200 truncate max-w-[120px]">
                              {tx.contentTitle}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-3 text-xs font-bold text-[var(--text-dark)] dark:text-neutral-300">
                          {durationLabel}
                        </td>

                        <td className="py-3 px-3 font-black text-[var(--text-dark)] dark:text-white whitespace-nowrap">
                          ₹{grossRupees}
                        </td>

                        <td className="py-3 px-3 font-bold text-[var(--primary)] dark:text-[var(--primary-light)] whitespace-nowrap">
                          ₹{platformRupees}
                        </td>

                        <td className="py-3 px-3 font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          ₹{teacherRupees}
                        </td>

                        <td className="py-3 px-3">
                          <Badge
                            variant={
                              tx.paymentStatus === 'captured'
                                ? 'success'
                                : tx.paymentStatus === 'failed'
                                ? 'error'
                                : 'warning'
                            }
                            className="text-[10px] font-extrabold uppercase tracking-wider"
                          >
                            {tx.paymentStatus}
                          </Badge>
                        </td>

                        <td className="py-3 px-3">
                          <Badge
                            variant={tx.entitlementStatus === 'active' ? 'success' : 'outline'}
                            className="text-[10px] font-extrabold uppercase tracking-wider"
                          >
                            {tx.entitlementStatus}
                          </Badge>
                        </td>

                        <td className="py-3 px-3 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSelectedTx(tx)}
                            className="h-7 w-7 p-0"
                            title="View Transaction Details"
                          >
                            <Eye className="w-3.5 h-3.5 text-[var(--text-dark)] dark:text-neutral-300 hover:text-[var(--primary)]" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Transaction Details Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-2xl neo-container p-6 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setSelectedTx(null)}
              className="absolute top-4 right-4 rounded-lg text-[var(--text-dark)] dark:text-neutral-200 hover:bg-[var(--card-tint-1)] p-1.5"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 bg-[var(--card-tint-1)] dark:bg-neutral-800 rounded-xl border border-[var(--border-soft)] text-[var(--text-dark)] dark:text-white">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <h3 className="card-title-fredoka text-lg tracking-tight text-[var(--text-dark)] dark:text-white">
                  Transaction Audit & Financial Details
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">
                  ID: {selectedTx.id}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
              {/* Financial Allocation Box */}
              <div className="p-4 neo-card-secondary space-y-2">
                <span className="text-[11px] font-extrabold text-neutral-500 uppercase tracking-wider">
                  Financial Reconciliation
                </span>
                <div className="flex justify-between items-center text-sm pt-1">
                  <span className="text-neutral-600 dark:text-neutral-400">Gross Sale Amount:</span>
                  <span className="font-black text-[var(--text-dark)] dark:text-white">
                    ₹{(selectedTx.grossAmountPaise / 100).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-[var(--primary)] dark:text-[var(--primary-light)] font-bold">
                    Platform Commission (20%):
                  </span>
                  <span className="font-bold text-[var(--primary)] dark:text-[var(--primary-light)]">
                    ₹{(selectedTx.platformCommissionPaise / 100).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm border-t border-[var(--border-soft)] dark:border-white/10 pt-1.5">
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                    Educator Net Share (80%):
                  </span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    ₹{(selectedTx.teacherSharePaise / 100).toFixed(2)}
                  </span>
                </div>
                <p className="text-[10px] text-neutral-500 pt-1">
                  Exact minor unit reconciliation: {selectedTx.platformCommissionPaise} + {selectedTx.teacherSharePaise} = {selectedTx.grossAmountPaise} paise.
                </p>
              </div>

              {/* Entitlement & Scope Box */}
              <div className="p-4 neo-card-secondary space-y-2">
                <span className="text-[11px] font-extrabold text-neutral-500 uppercase tracking-wider">
                  Purchased Entitlement
                </span>
                <div className="text-xs space-y-1.5 pt-1">
                  <div className="flex justify-between">
                    <span className="text-neutral-600 dark:text-neutral-400">Access Level:</span>
                    <Badge variant="outline" className="uppercase text-[10px] font-extrabold">
                      {selectedTx.scope}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600 dark:text-neutral-400">Item Title:</span>
                    <span className="font-bold text-[var(--text-dark)] dark:text-neutral-200 truncate max-w-[180px]">
                      {selectedTx.contentTitle}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600 dark:text-neutral-400">Duration:</span>
                    <span className="font-bold text-[var(--text-dark)] dark:text-neutral-300">
                      {selectedTx.duration.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600 dark:text-neutral-400">Expiry Date:</span>
                    <span className="font-mono font-semibold text-[var(--text-dark)] dark:text-neutral-300">
                      {selectedTx.expiresAt
                        ? new Date(selectedTx.expiresAt).toLocaleDateString('en-IN', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })
                        : 'Active / Not set'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Student & Teacher Identities */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
              <div className="p-3.5 rounded-xl border border-[var(--border-soft)] bg-white dark:bg-neutral-800 space-y-1">
                <span className="ui-eyebrow text-[11px] text-neutral-500 tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  <span>Student Information</span>
                </span>
                <p className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white pt-1">
                  {selectedTx.studentName}
                </p>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">{selectedTx.studentEmail}</p>
                <p className="text-[10px] text-neutral-500 font-mono">ID: {selectedTx.studentId}</p>
              </div>

              <div className="p-3.5 rounded-xl border border-[var(--border-soft)] bg-white dark:bg-neutral-800 space-y-1">
                <span className="ui-eyebrow text-[11px] text-neutral-500 tracking-wider flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Educator Payee</span>
                </span>
                <p className="card-title-fredoka text-sm text-[var(--text-dark)] dark:text-white pt-1">
                  {selectedTx.teacherName}
                </p>
                <p className="text-[10px] text-neutral-500 font-mono">ID: {selectedTx.teacherId}</p>
              </div>
            </div>

            {/* Payment Provider Identifiers */}
            <div className="p-3.5 bg-white dark:bg-neutral-800/40 rounded-xl border border-[var(--border-soft)] text-xs font-mono space-y-1">
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Razorpay Payment ID:</span>
                <span className="text-[var(--text-dark)] dark:text-white font-bold">{selectedTx.razorpayPaymentId || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Razorpay Order ID:</span>
                <span className="text-[var(--text-dark)] dark:text-neutral-300">{selectedTx.razorpayOrderId || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Internal Order ID:</span>
                <span className="text-[var(--text-dark)] dark:text-neutral-300">{selectedTx.orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Recorded At:</span>
                <span className="text-[var(--text-dark)] dark:text-neutral-300">{new Date(selectedTx.createdAt).toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <Button variant="outline" onClick={() => setSelectedTx(null)} size="sm">
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
