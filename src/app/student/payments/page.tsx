'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  CreditCard,
  Receipt,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  Calendar,
  Tv,
  ArrowRight,
  BookOpen,
  Sparkles,
  Download,
  Loader2,
} from 'lucide-react';
import { StudentPaymentHistoryItem, ChannelSubscription, ChannelItem, Profile } from '@/types';
import { LiveCountdownBadge } from '@/components/subscription/live-countdown-badge';

interface ActiveSubscriptionItem {
  subscription: ChannelSubscription;
  channel: ChannelItem | null;
  teacher: Profile | null;
  progress: { total: number; completed: number; percentage: number };
}

interface ExpiredSubscriptionItem {
  subscription: ChannelSubscription;
  channel: ChannelItem | null;
  teacher: Profile | null;
  expiredAt?: string;
}

export default function StudentPaymentsPage() {
  const router = useRouter();
  const [payments, setPayments] = useState<StudentPaymentHistoryItem[]>([]);
  const [subscriptions, setSubscriptions] = useState<ActiveSubscriptionItem[]>([]);
  const [expiredSubscriptions, setExpiredSubscriptions] = useState<ExpiredSubscriptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/student/payments', {
        cache: 'no-store',
      });
      if (res.status === 401) {
        router.push('/');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch payment history.');
      }
      setPayments(data.payments || []);
      setSubscriptions(data.subscriptions || []);
      setExpiredSubscriptions(data.expiredSubscriptions || []);
    } catch (err: any) {
      setError(err.message || 'Error loading transactions.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const handleDownloadInvoice = async (payment: StudentPaymentHistoryItem) => {
    setDownloadingInvoiceId(payment.id);
    setError(null);
    try {
      const res = await fetch(`/api/student/payments/${encodeURIComponent(payment.id)}/invoice`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || 'Failed to download invoice PDF.');
      }

      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const filenameMatch = disposition.match(/filename="?([^"]+)"?/i);
      const fallbackRef = (payment.orderId || payment.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(-8);
      const filename = filenameMatch?.[1] || `EduTech-Invoice-${fallbackRef}.pdf`;

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err: unknown) {
      setError((err as Error)?.message || 'Unable to download invoice.');
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  const totalSpentRupees = (
    payments
      .filter((p) => p.status === 'paid' || p.status === 'captured')
      .reduce((acc, curr) => acc + curr.amountPaise, 0) / 100
  ).toLocaleString('en-IN', { minimumFractionDigits: 2 });

  const activeSubscriptionsCount = subscriptions.length;

  const getDaysRemaining = (expiresAt?: string | null) => {
    if (!expiresAt) return null;
    const now = new Date();
    const expiry = new Date(expiresAt);
    const diffMs = expiry.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-[#241742] font-sans">
      <Header />

      <main className="flex-1 w-[92%] sm:w-[92%] md:w-[90%] max-w-[1440px] mx-auto py-8 space-y-8">
        {/* Breadcrumb & Navigation */}
        <div className="neo-container p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#564878] hover:text-[#241742] mb-2 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Student Dashboard</span>
            </Link>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#111111] font-display flex flex-wrap items-center gap-2.5">
              <span>My Subscriptions &amp; Purchases</span>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-[#EEE8FF] text-[#111111] font-extrabold border-2 border-[#111111]">
                Channel Subscriptions
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-[#564878] mt-1">
              Active channel access entitlements and transaction history verified by Razorpay.
            </p>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={fetchPayments}
            disabled={loading}
            className="flex items-center gap-1.5 self-start sm:self-center"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#9677D9]' : ''}`} />
            <span>Refresh</span>
          </Button>
        </div>

        {/* Global Error Banner */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border-2 border-[#111111] text-rose-900 font-bold text-xs sm:text-sm flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* DEDICATED RENEWAL REMINDER CARD (SHOWS WHEN EXPIRING IN <= 7 DAYS OR EXPIRED) */}
        {(() => {
          const urgentSub = subscriptions.find((item) => {
            const d = getDaysRemaining(item.subscription.expires_at);
            return d !== null && d <= 7;
          });
          if (!urgentSub || !urgentSub.channel) return null;

          const days = getDaysRemaining(urgentSub.subscription.expires_at);
          const isExpired = days !== null && days < 0;
          const expiryFormatted = urgentSub.subscription.expires_at
            ? new Date(urgentSub.subscription.expires_at).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })
            : 'End of Cycle';

          return (
            <div
              className={`neo-container p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 transition-all ${
                isExpired
                  ? 'text-[#111111]'
                  : 'text-[#111111]'
              }`}
            >
              <div className="flex items-start gap-4 min-w-0">
                <div
                  className={`w-12 h-12 rounded-xl border-2 border-[#111111] flex items-center justify-center shrink-0 ${
                    isExpired ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
                  }`}
                >
                  <Clock className="w-6 h-6 stroke-[2.2]" />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                        isExpired
                          ? 'bg-rose-200 text-rose-800'
                          : 'bg-amber-200 text-amber-900'
                      }`}
                    >
                      {isExpired ? 'Subscription Expired' : 'Expires Soon'}
                    </span>
                    <LiveCountdownBadge expiresAt={urgentSub.subscription.expires_at} variant="digital" />
                    <span className="text-xs text-[#564878] font-medium">
                      Valid until: {expiryFormatted}
                    </span>
                  </div>
                  <h3 className="text-xl font-black text-[#111111] truncate font-display">
                    {urgentSub.channel.name}
                    {urgentSub.subscription.subject_name ? ` • ${urgentSub.subscription.subject_name}` : ''}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#564878] max-w-xl leading-relaxed">
                    {isExpired
                      ? 'Your subscription cycle has expired. Complete payment now to reactivate instant streaming and quiz access.'
                      : 'Renew now to extend your existing plan duration. Early renewal never loses remaining days.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0 self-start md:self-center">
                <Link href={`/channels/${urgentSub.channel.id}?action=subscribe`}>
                  <Button
                    size="md"
                    className={`font-extrabold px-6 py-2.5 rounded-xl shadow-md text-white cursor-pointer ${
                      isExpired
                        ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                        : 'neo-button-secondary text-white'
                    }`}
                  >
                    <span>{isExpired ? 'Pay Now & Reactivate' : 'Renew Subscription'}</span>
                    <ArrowRight className="w-4 h-4 ml-1.5" />
                  </Button>
                </Link>
              </div>
            </div>
          );
        })()}

        {/* ========================================================================= */}
        {/* SECTION 1: ACTIVE SUBSCRIPTIONS CARDS                                     */}
        {/* ========================================================================= */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-[#111111] font-display flex items-center gap-2">
                <span>Active Subscriptions</span>
                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-[#EEE8FF] text-[#111111] border-2 border-[#111111]">
                  {subscriptions.length}
                </span>
              </h2>
              <p className="text-xs text-[#564878] font-medium">
                Each channel subscription provides verified access for the full plan duration purchased from the educator.
              </p>
            </div>
            <Link href="/student?tab=channels">
              <Button
                variant="outline"
                size="sm"
                className="text-xs"
              >
                Browse All Channels
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-56 neo-card-secondary p-6 animate-pulse space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-xl bg-[#F5F0FF] border-2 border-[#111111]/20" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 rounded bg-[#F5F0FF] w-3/4" />
                      <div className="h-3 rounded bg-[#F5F0FF] w-1/2" />
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[#F5F0FF] w-full" />
                  <div className="h-9 rounded-xl bg-[#F5F0FF] w-full" />
                </div>
              ))}
            </div>
          ) : subscriptions.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {subscriptions.map(({ subscription, channel, teacher, progress }) => {
                if (!channel) return null;
                const daysLeft = getDaysRemaining(subscription.expires_at);
                const expiryDateFormatted = subscription.expires_at
                  ? new Date(subscription.expires_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Active (28 days)';

                const isExpiringSoon = daysLeft !== null && daysLeft <= 3 && daysLeft >= 0;
                const isExpired = daysLeft !== null && daysLeft < 0;

                return (
                  <div
                    key={subscription.id}
                    className="neo-card-secondary p-6 flex flex-col justify-between space-y-5"
                  >
                    <div className="space-y-4">
                      {/* Top Channel Header */}
                      <div className="flex items-start gap-4">
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#EEE8FF] border-2 border-[#111111] shrink-0 flex items-center justify-center">
                          {teacher?.photo_url || channel.photo_url ? (
                            <Image
                              src={teacher?.photo_url || channel.photo_url!}
                              alt={teacher?.name || channel.name}
                              width={64}
                              height={64}
                              className="w-full h-full object-cover"
                              unoptimized
                            />
                          ) : (
                            <Tv className="w-8 h-8 text-[#9677D9]" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#F5F0FF] text-[#9677D9] border border-[#E3D8FF]">
                              {subscription.package_type ? subscription.package_type.replace(/_/g, ' ') : 'Full Channel'}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {subscription.duration === '12_months' || subscription.duration === '1_year'
                                ? 'Yearly Plan'
                                : subscription.duration === '6_months'
                                ? '6 Months Plan'
                                : subscription.duration === '28_days'
                                ? '28 Days Plan'
                                : 'Monthly Plan'}
                            </span>
                            <LiveCountdownBadge expiresAt={subscription.expires_at} variant="pill" />
                          </div>
                          <h3 className="text-base font-black text-[#111111] font-display truncate">
                            {channel.name}
                          </h3>
                          <p className="text-xs text-[#564878] truncate mt-0.5">
                            By {teacher?.name || 'Educator'}
                            {subscription.subject_name ? ` • ${subscription.subject_name}` : ''}
                          </p>
                        </div>
                      </div>

                      {/* Expiry Details Box */}
                      <div className="p-3.5 rounded-xl bg-white border-2 border-[#111111] space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#564878] font-medium flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#9677D9]" />
                            <span>Activated:</span>
                          </span>
                          <span className="font-bold text-[#241742]">
                            {subscription.starts_at ? new Date(subscription.starts_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Active'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs pt-1 border-t-2 border-[#111111]/15">
                          <span className="text-[#564878] font-medium flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#9677D9]" />
                            <span>Valid until:</span>
                          </span>
                          <span className="font-bold text-[#241742]">
                            {expiryDateFormatted}
                          </span>
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t-2 border-[#111111]/15">
                          <span className="text-[11px] font-semibold text-[#564878]">Time Remaining:</span>
                          <LiveCountdownBadge expiresAt={subscription.expires_at} variant="digital" />
                        </div>
                      </div>

                      {/* Learning Progress */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-[#564878]">Syllabus Progress</span>
                          <span className="text-[#241742] font-bold">
                            {progress?.percentage || 0}%
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-white border-2 border-[#111111] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#9677D9] transition-all duration-300"
                            style={{ width: `${Math.max(progress?.percentage || 0, 3)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-3 border-t border-[#EFECE4] flex items-center gap-2.5">
                      <Link href={`/channels/${channel.id}`} className="flex-1">
                        <Button
                          size="sm"
                          className="w-full py-2"
                        >
                          <span>Enter Classroom</span>
                          <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                        </Button>
                      </Link>
                      <Link href={`/channels/${channel.id}?action=subscribe`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="px-3 py-2 text-xs"
                          title="Renew or extend 28-day subscription"
                        >
                          Renew
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="neo-container p-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#EEE8FF] text-[#111111] border-2 border-[#111111] flex items-center justify-center mx-auto">
                <BookOpen className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-black text-[#111111] font-display">
                  No Active Channel Subscriptions
                </h3>
                <p className="text-xs sm:text-sm text-[#564878] max-w-md mx-auto leading-relaxed">
                  You do not have any active 28-day subscriptions yet. Browse teacher channels to unlock full subject chapters, study resources, and quizzes.
                </p>
              </div>
              <div className="pt-2 flex justify-center gap-3">
                <Link href="/student?tab=channels">
                  <Button size="md">
                    <Sparkles className="w-4 h-4 mr-2" />
                    Explore Channels
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* SECTION: EXPIRED SUBSCRIPTIONS (SEPARATE VIEW)                            */}
        {/* ========================================================================= */}
        {expiredSubscriptions.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-[#111111] font-display flex items-center gap-2">
                  <span>Expired Subscriptions</span>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white text-rose-700 border border-rose-200 shadow-2xs">
                    {expiredSubscriptions.length}
                  </span>
                </h2>
                <p className="text-xs text-[#564878] font-medium">
                  Previous subscription cycles. Renew at any time to restore full course access.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {expiredSubscriptions.map(({ subscription, channel, teacher, expiredAt }) => {
                if (!channel) return null;
                const expiredFormatted = expiredAt
                  ? new Date(expiredAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Cycle Ended';

                return (
                  <div
                    key={subscription.id}
                    className="neo-card-secondary p-6 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start gap-4">
                        <div className="w-14 h-14 rounded-xl overflow-hidden bg-rose-50 border-2 border-[#111111] shrink-0 flex items-center justify-center grayscale">
                          {channel.photo_url ? (
                            <Image
                              src={channel.photo_url}
                              alt={channel.name}
                              width={56}
                              height={56}
                              className="w-full h-full object-cover"
                              unoptimized
                            />
                          ) : (
                            <Tv className="w-6 h-6 text-rose-400" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                              Expired
                            </span>
                            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#F5F0FF] text-[#564878]">
                              {subscription.package_type ? subscription.package_type.replace(/_/g, ' ') : 'Channel'}
                            </span>
                          </div>
                          <h3 className="text-base font-black text-[#111111] font-display truncate">
                            {channel.name}
                          </h3>
                          <p className="text-xs text-[#564878] truncate">
                            By {teacher?.name || 'Educator'}
                            {subscription.subject_name ? ` • ${subscription.subject_name}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-rose-50/60 border-2 border-[#111111] text-xs font-bold flex items-center justify-between">
                        <span className="text-[#564878]">Access ended:</span>
                        <span className="font-bold text-rose-700">{expiredFormatted}</span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#EFECE4] flex items-center gap-2">
                      <Link href={`/channels/${channel.id}?action=subscribe`} className="w-full">
                        <Button
                          size="sm"
                          className="w-full py-2 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                          <span>Subscribe Again</span>
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SECTION 2: PURCHASE HISTORY & INVOICES TABLE                             */}
        {/* ========================================================================= */}
        <div className="neo-container overflow-hidden">
          <div className="border-b-[3px] border-[#111111] px-6 py-4.5 rounded-t-[14px] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#F5F0FF] border border-[#E3D8FF] text-[#9677D9] flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-lg font-black text-[#111111] font-display">
                  Purchases &amp; Invoices
                </h3>
                <p className="text-xs text-[#564878]">
                  Every payment is verified and cleared with an official Razorpay payment ID.
                </p>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FAF8FF] border-2 border-[#111111] text-[#111111] self-start sm:self-auto">
              {payments.length} {payments.length === 1 ? 'Record' : 'Records'}
            </span>
          </div>

          <div className="overflow-x-auto bg-white">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-white text-[#111111] text-[11px] uppercase tracking-wider font-black border-b-2 border-[#111111]">
                <tr>
                  <th className="py-3.5 px-5">Course / Item</th>
                  <th className="py-3.5 px-4">Package</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Payment ID / Order</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-5 text-right">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4] bg-white">
                {loading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={7} className="py-4 px-5">
                        <div className="h-6 bg-[#F5F0FF]/70 rounded w-full" />
                      </td>
                    </tr>
                  ))
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#564878]">
                      <Receipt className="w-8 h-8 mx-auto mb-2 opacity-40 text-[#9677D9]" />
                      <p className="font-semibold text-sm text-[#241742]">No payment records found</p>
                      <p className="text-xs text-[#564878] mt-1">
                        When you purchase a course or subscription package, the verified receipt will appear here.
                      </p>
                      <Link href="/student?tab=channels">
                        <Button size="sm" variant="outline" className="mt-4">
                          Browse Available Tutors
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => {
                    const amountFormatted = (p.amountPaise / 100).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                    });
                    const dateFormatted = new Date(p.paidAt).toLocaleDateString('en-IN', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    const isSuccess = p.status === 'paid' || p.status === 'captured';
                    const isFailed = p.status === 'failed';

                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-[#FAF9F5] transition-colors"
                      >
                        <td className="py-4 px-5 font-semibold text-[#241742]">
                          <div className="flex items-center gap-2">
                            <span>{p.itemTitle}</span>
                            <Link
                              href={`/channels/${p.itemId}`}
                              className="text-[#9677D9] hover:text-[#241742]"
                              title="View Course"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </td>

                        <td className="py-4 px-4 text-[#564878] font-medium">
                          <div className="capitalize font-semibold text-[#241742]">
                            {p.packageType ? p.packageType.replace(/_/g, ' ') : 'Standard'}
                          </div>
                          <div className="text-[11px] text-[#9677D9] font-bold">
                            {p.duration === '12_months' || p.duration === '1_year'
                              ? '1 Year Plan'
                              : p.duration === '6_months'
                              ? '6 Months Plan'
                              : p.duration === '28_days'
                              ? '28 Days Plan'
                              : 'Monthly Plan'}
                          </div>
                        </td>

                        <td className="py-4 px-4 font-extrabold text-[#241742]">
                          ₹{amountFormatted}
                        </td>

                        <td className="py-4 px-4 font-mono text-[11px] text-[#564878]">
                          <div className="text-[#241742] font-semibold">{p.razorpayPaymentId || 'N/A'}</div>
                          <div className="text-[10px] text-[#564878]">Ref: {p.orderId.slice(0, 14)}...</div>
                        </td>

                        <td className="py-4 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                              isSuccess
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : isFailed
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {isSuccess && <CheckCircle2 className="w-3 h-3 mr-1 text-[#10B981]" />}
                            {p.status}
                          </span>
                        </td>

                        <td className="py-4 px-4 text-[#564878] whitespace-nowrap text-xs">
                          {dateFormatted}
                        </td>

                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          {isSuccess ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleDownloadInvoice(p)}
                              disabled={downloadingInvoiceId === p.id}
                              aria-label={`Download invoice for ${p.itemTitle}`}
                              className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 h-8 bg-white hover:bg-[#EEE8FF] text-[#111111] border-2 border-[#111111] rounded-xl cursor-pointer"
                            >
                              {downloadingInvoiceId === p.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6244A6]" />
                              ) : (
                                <Download className="w-3.5 h-3.5 stroke-[2.25] text-[#6244A6]" />
                              )}
                              <span>
                                {downloadingInvoiceId === p.id ? 'Generating...' : 'Download'}
                              </span>
                            </Button>
                          ) : (
                            <span className="text-[11px] font-semibold text-[#564878]">
                              Unavailable
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
