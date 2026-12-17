'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  DollarSign,
  Tag,
  BookOpen,
  Layers,
  Save,
  CheckCircle2,
  AlertCircle,
  Eye,
  Edit3,
  Loader2,
  Tv,
  Check,
  ShieldAlert,
  X,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  ChannelItem,
  ScopePricingConfig,
  MonetizationScope,
  SubscriptionDuration,
} from '@/types';

interface TeacherPricingManagerProps {
  channels: ChannelItem[];
  selectedChannelId?: string;
  onChannelChange?: (channelId: string) => void;
}

export function TeacherPricingManager({
  channels,
  selectedChannelId,
  onChannelChange,
}: TeacherPricingManagerProps) {
  const [activeChannelId, setActiveChannelId] = useState<string>(
    selectedChannelId || channels[0]?.id || ''
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Pricing State for Active Channel
  const [channelPricing, setChannelPricing] = useState<ScopePricingConfig | null>(null);
  const [subjectsPricing, setSubjectsPricing] = useState<ScopePricingConfig[]>([]);
  const [chaptersPricing, setChaptersPricing] = useState<ScopePricingConfig[]>([]);

  // Form State for Channel Pricing
  const [channelIsPaid, setChannelIsPaid] = useState(true);
  const [channelMonthlyRupees, setChannelMonthlyRupees] = useState('499');
  const [channelSixMonthRupees, setChannelSixMonthRupees] = useState('2499');
  const [channelYearlyRupees, setChannelYearlyRupees] = useState('3999');
  const [savingChannel, setSavingChannel] = useState(false);

  // Edit Modal State (For Subject or Chapter)
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ScopePricingConfig | null>(null);
  const [modalIsPaid, setModalIsPaid] = useState(true);
  const [modalMonthlyRupees, setModalMonthlyRupees] = useState('299');
  const [modalSixMonthRupees, setModalSixMonthRupees] = useState('1499');
  const [modalYearlyRupees, setModalYearlyRupees] = useState('2499');
  const [savingModal, setSavingModal] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Preview Mode Toggle
  const [showStudentPreview, setShowStudentPreview] = useState(false);

  // Synchronize active channel if props change
  useEffect(() => {
    if (selectedChannelId && selectedChannelId !== activeChannelId) {
      setActiveChannelId(selectedChannelId);
    }
  }, [selectedChannelId, activeChannelId]);

  // Load Pricing Data for Active Channel
  const loadPricingData = useCallback(async (channelId: string) => {
    if (!channelId) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/monetization/pricing?channelId=${channelId}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch channel pricing.');
      }

      setChannelPricing(data.channelPricing || null);
      setSubjectsPricing(data.subjectsPricing || []);
      setChaptersPricing(data.chaptersPricing || []);

      if (data.channelPricing) {
        setChannelIsPaid(data.channelPricing.is_paid);
        setChannelMonthlyRupees(String(data.channelPricing.monthly_paise / 100));
        setChannelSixMonthRupees(String(data.channelPricing.six_month_paise / 100));
        setChannelYearlyRupees(String(data.channelPricing.yearly_paise / 100));
      }
    } catch (err: any) {
      console.error('[TeacherPricingManager Error]:', err);
      setError(err.message || 'Error loading pricing data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeChannelId) {
      loadPricingData(activeChannelId);
    }
  }, [activeChannelId, loadPricingData]);

  const handleSelectChannel = (id: string) => {
    setActiveChannelId(id);
    if (onChannelChange) onChannelChange(id);
  };

  // Section A: Save Channel Pricing
  const handleSaveChannelPricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChannelId) return;

    setSavingChannel(true);
    setError(null);
    setSaveSuccess(null);

    try {
      const mPaise = channelIsPaid ? Math.round(parseFloat(channelMonthlyRupees || '0') * 100) : 0;
      const sPaise = channelIsPaid ? Math.round(parseFloat(channelSixMonthRupees || '0') * 100) : 0;
      const yPaise = channelIsPaid ? Math.round(parseFloat(channelYearlyRupees || '0') * 100) : 0;

      const res = await fetch('/api/monetization/pricing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel_id: activeChannelId,
          scope: 'channel',
          is_paid: channelIsPaid,
          monthly_paise: mPaise,
          six_month_paise: sPaise,
          yearly_paise: yPaise,
          reason: 'Teacher updated channel subscription pricing',
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save channel pricing.');
      }

      setSaveSuccess('Channel subscription pricing saved successfully.');
      loadPricingData(activeChannelId);
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to save channel pricing.');
    } finally {
      setSavingChannel(false);
    }
  };

  // Open Edit Modal for Subject or Chapter
  const openEditModal = (target: ScopePricingConfig) => {
    setEditTarget(target);
    setModalIsPaid(target.is_paid);
    setModalMonthlyRupees(String((target.monthly_paise || 29900) / 100));
    setModalSixMonthRupees(String((target.six_month_paise || 149900) / 100));
    setModalYearlyRupees(String((target.yearly_paise || 249900) / 100));
    setModalError(null);
    setEditModalOpen(true);
  };

  // Save Modal Pricing (Subject or Chapter)
  const handleSaveModalPricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !activeChannelId) return;

    setSavingModal(true);
    setModalError(null);

    try {
      const mPaise = modalIsPaid ? Math.round(parseFloat(modalMonthlyRupees || '0') * 100) : 0;
      const sPaise = modalIsPaid ? Math.round(parseFloat(modalSixMonthRupees || '0') * 100) : 0;
      const yPaise = modalIsPaid ? Math.round(parseFloat(modalYearlyRupees || '0') * 100) : 0;

      const res = await fetch('/api/monetization/pricing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel_id: activeChannelId,
          scope: editTarget.scope,
          subject_name: editTarget.subject_name || null,
          unit_id: editTarget.unit_id || null,
          is_paid: modalIsPaid,
          monthly_paise: mPaise,
          six_month_paise: sPaise,
          yearly_paise: yPaise,
          reason: `Teacher updated ${editTarget.scope} pricing`,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Failed to update ${editTarget.scope} pricing.`);
      }

      setEditModalOpen(false);
      setSaveSuccess(`${editTarget.title} pricing updated successfully.`);
      loadPricingData(activeChannelId);
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch (err: any) {
      setModalError(err.message || 'Failed to save pricing.');
    } finally {
      setSavingModal(false);
    }
  };

  const selectedChannel = channels.find((c) => c.id === activeChannelId);

  return (
    <div className="space-y-8">
      {/* Top Header & Channel Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[var(--border-soft)] dark:border-white/10">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="badge-verified text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border border-[var(--border-soft)]">
              Monetization Center
            </span>
          </div>
          <h2 className="section-heading-fredoka text-2xl sm:text-4xl tracking-tight text-[var(--text-dark)] dark:text-white">
            Course, Subject &amp; Chapter <span className="funky">Pricing</span>
          </h2>
          <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] dark:text-neutral-400 mt-1">
            Configure independent subscription pricing tiers for full channel access, individual subjects, and specific chapters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Channel Selector */}
          {channels.length > 1 && (
            <div className="flex items-center gap-2">
              <label className="text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-dark)]">Channel:</label>
              <select
                value={activeChannelId}
                onChange={(e) => handleSelectChannel(e.target.value)}
                className="neo-input px-3 py-1.5 text-xs font-bold"
              >
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <Button
            size="sm"
            variant={showStudentPreview ? 'primary' : 'outline'}
            onClick={() => setShowStudentPreview(!showStudentPreview)}
            className="flex items-center gap-1.5"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showStudentPreview ? 'Hide Pricing Preview' : 'Preview Your Pricing'}</span>
          </Button>
        </div>
      </div>

      {/* Global Alerts */}
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 rounded-xl border border-[var(--border-soft)] text-xs font-bold text-red-800 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {saveSuccess && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-[var(--border-soft)] text-xs text-emerald-900 dark:text-emerald-200 font-extrabold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* STUDENT PRICING PREVIEW BANNER */}
      {showStudentPreview && selectedChannel && (
        <div className="neo-container p-6 bg-white text-[var(--text-dark)] space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs ui-eyebrow uppercase tracking-wider text-[var(--primary)] flex items-center gap-1.5">
              <Eye className="w-4 h-4" /> Live Earnings Pricing Preview
            </span>
            <Badge variant="outline" className="text-[var(--text-dark)] border-[var(--border-soft)] text-[10px] bg-white">
              {selectedChannel.name}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 neo-card-secondary bg-white space-y-1">
              <span className="text-xs text-[var(--text-body)] font-bold">Channel Monthly</span>
              <div className="kpi-number text-2xl text-[var(--text-dark)]">
                ₹{channelIsPaid ? channelMonthlyRupees : '0.00 (Free)'}
              </div>
              <p className="text-[11px] text-[var(--text-body)]">All subjects & chapters included</p>
            </div>

            <div className="p-4 neo-card-secondary bg-white space-y-1">
              <span className="text-xs text-[var(--text-body)] font-bold">Channel 6 Months</span>
              <div className="kpi-number text-2xl text-[var(--text-dark)]">
                ₹{channelIsPaid ? channelSixMonthRupees : '0.00 (Free)'}
              </div>
              <p className="text-[11px] text-[var(--text-body)]">180 calendar days access</p>
            </div>

            <div className="p-4 neo-card-secondary bg-white space-y-1">
              <span className="text-xs text-[var(--text-body)] font-bold">Channel 12 Months</span>
              <div className="kpi-number text-2xl text-[var(--text-dark)]">
                ₹{channelIsPaid ? channelYearlyRupees : '0.00 (Free)'}
              </div>
              <p className="text-[11px] text-[var(--text-body)]">365 calendar days access</p>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-20 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[var(--primary)] animate-spin" />
        </div>
      ) : (
        <div className="space-y-10">
          {/* ======================================================================= */}
          {/* SECTION A: CHANNEL-LEVEL PRICING */}
          {/* ======================================================================= */}
          <Card className="neo-container overflow-hidden">
            <CardHeader className="rounded-t-[14px] bg-white dark:bg-neutral-900/50 border-b border-[var(--border-soft)] dark:border-white/10 p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Tv className="w-5 h-5 text-[var(--primary)]" />
                    <CardTitle className="card-title-fredoka text-xl text-[var(--text-dark)] dark:text-white">
                      Section A: Channel Subscription Pricing
                    </CardTitle>
                  </div>
                  <CardDescription className="text-xs sm:text-sm font-medium text-[var(--text-body)]">
                    Configure the master subscription price for{' '}
                    <strong className="text-[var(--text-dark)] dark:text-white">
                      {selectedChannel?.name || 'this channel'}
                    </strong>
                    . Students who purchase this gain access to all subjects, units, and paid videos in this channel.
                  </CardDescription>
                </div>

                <Badge
                  variant={channelIsPaid ? 'success' : 'outline'}
                  className="self-start sm:self-center text-xs px-3 py-1"
                >
                  {channelIsPaid ? 'Paid Channel Access Enabled' : 'Free Channel Access'}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-6 sm:p-8 space-y-6">
              <form onSubmit={handleSaveChannelPricing} className="space-y-6">
                {/* Enable/Disable Paid Access Toggle */}
                <div className="flex items-center justify-between p-4 bg-white dark:bg-neutral-950 rounded-xl border border-[var(--border-soft)]">
                  <div>
                    <label className="text-sm font-ui font-semibold text-[var(--text-dark)] dark:text-white cursor-pointer">
                      Enable Paid Channel Access
                    </label>
                    <p className="text-xs font-medium text-[var(--text-body)]">
                      When disabled, all published channel videos remain completely free for all students.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={channelIsPaid}
                    onChange={(e) => setChannelIsPaid(e.target.checked)}
                    className="w-5 h-5 text-[var(--primary)] cursor-pointer"
                  />
                </div>

                {/* Price Duration Grid */}
                {channelIsPaid && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300">
                        Monthly Earning (₹)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--text-body)]">
                          ₹
                        </span>
                        <Input
                          type="number"
                          min="1"
                          max="50000"
                          step="1"
                          required
                          value={channelMonthlyRupees}
                          onChange={(e) => setChannelMonthlyRupees(e.target.value)}
                          className="pl-8 text-sm font-bold"
                          placeholder="1000"
                        />
                      </div>
                      <p className="text-[11px] font-medium text-[var(--text-body)]">Renews every 1 calendar month</p>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300">
                        6-Month Earning (₹)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--text-body)]">
                          ₹
                        </span>
                        <Input
                          type="number"
                          min="1"
                          max="50000"
                          step="1"
                          required
                          value={channelSixMonthRupees}
                          onChange={(e) => setChannelSixMonthRupees(e.target.value)}
                          className="pl-8 text-sm font-bold"
                          placeholder="2499"
                        />
                      </div>
                      <p className="text-[11px] font-medium text-[var(--text-body)]">Renews every 6 calendar months</p>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300">
                        12-Month Earning (₹)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--text-body)]">
                          ₹
                        </span>
                        <Input
                          type="number"
                          min="1"
                          max="50000"
                          step="1"
                          required
                          value={channelYearlyRupees}
                          onChange={(e) => setChannelYearlyRupees(e.target.value)}
                          className="pl-8 text-sm font-bold"
                          placeholder="3999"
                        />
                      </div>
                      <p className="text-[11px] font-medium text-[var(--text-body)]">Renews every 12 calendar months</p>
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={savingChannel}
                    className="flex items-center gap-2 px-6"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingChannel ? 'Saving Changes...' : 'Save Channel Pricing'}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* ======================================================================= */}
          {/* SECTION B: SUBJECT-LEVEL PRICING */}
          {/* ======================================================================= */}
          <Card className="neo-container overflow-hidden">
            <CardHeader className="rounded-t-[14px] bg-white dark:bg-neutral-900/50 border-b border-[var(--border-soft)] dark:border-white/10 p-6 sm:p-8">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[var(--primary)]" />
                  <CardTitle className="card-title-fredoka text-xl text-[var(--text-dark)] dark:text-white">
                    Section B: Subject Subscription Pricing
                  </CardTitle>
                </div>
                <CardDescription className="text-xs sm:text-sm font-medium text-[var(--text-body)]">
                  Set independent prices for individual subjects in this channel. A student purchasing a subject receives access to all chapters and videos within that specific subject only.
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {subjectsPricing.length === 0 ? (
                <div className="p-8 text-center text-xs font-bold text-[var(--text-body)]">
                  No distinct academic subjects created in this channel yet. Create units with subject names to configure subject pricing.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-white dark:bg-neutral-950 text-[var(--text-dark)] text-[11px] uppercase tracking-wider font-black border-b border-[var(--border-soft)] dark:border-white/10">
                      <tr>
                        <th className="py-3 px-6">Subject Name</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Monthly Earning</th>
                        <th className="py-3 px-4">6 Months Earning</th>
                        <th className="py-3 px-4">12 Months Earning</th>
                        <th className="py-3 px-6 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                      {subjectsPricing.map((subj) => (
                        <tr
                          key={subj.title}
                          className="hover:bg-neutral-50/50 dark:hover:bg-neutral-900/40 transition-colors"
                        >
                          <td className="py-4 px-6 font-bold text-neutral-900 dark:text-white">
                            {subj.title}
                          </td>
                          <td className="py-4 px-4">
                            <Badge variant={subj.is_paid ? 'success' : 'outline'} className="text-[11px]">
                              {subj.is_paid ? 'Paid' : 'Free'}
                            </Badge>
                          </td>
                          <td className="py-4 px-4 font-mono">
                            {subj.is_paid ? (
                              <div className="font-bold text-neutral-900 dark:text-white">
                                ₹{(subj.monthly_paise / 100).toLocaleString('en-IN')}
                              </div>
                            ) : (
                              <span className="text-neutral-400">Free</span>
                            )}
                          </td>
                          <td className="py-4 px-4 font-mono">
                            {subj.is_paid ? (
                              <div className="font-bold text-neutral-900 dark:text-white">
                                ₹{(subj.six_month_paise / 100).toLocaleString('en-IN')}
                              </div>
                            ) : (
                              <span className="text-neutral-400">Free</span>
                            )}
                          </td>
                          <td className="py-4 px-4 font-mono">
                            {subj.is_paid ? (
                              <div className="font-bold text-neutral-900 dark:text-white">
                                ₹{(subj.yearly_paise / 100).toLocaleString('en-IN')}
                              </div>
                            ) : (
                              <span className="text-neutral-400">Free</span>
                            )}
                          </td>
                          <td className="py-4 px-6 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditModal(subj)}
                              className="text-xs font-bold flex items-center gap-1.5 ml-auto"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit Pricing</span>
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* ======================================================================= */}
          {/* SECTION C: CHAPTER-LEVEL PRICING */}
          {/* ======================================================================= */}
          <Card className="neo-container overflow-hidden">
            <CardHeader className="rounded-t-[14px] bg-white dark:bg-neutral-900/50 border-b border-[var(--border-soft)] dark:border-white/10 p-6 sm:p-8">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-emerald-700" />
                  <CardTitle className="card-title-fredoka text-xl text-[var(--text-dark)] dark:text-white">
                    Section C: Chapter (Unit) Subscription Pricing
                  </CardTitle>
                </div>
                <CardDescription className="text-xs sm:text-sm font-medium text-[var(--text-body)]">
                  Monetize individual chapters separately. A chapter subscription grants access only to the selected chapter unless the student has an active broader subject or channel subscription.
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {chaptersPricing.length === 0 ? (
                <div className="p-8 text-center text-xs font-bold text-[var(--text-body)]">
                  No curriculum units (chapters) created in this channel yet. Go to your Channel Studio to add units.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-white dark:bg-neutral-950 text-[var(--text-dark)] text-[11px] uppercase tracking-wider font-black border-b border-[var(--border-soft)] dark:border-white/10">
                      <tr>
                        <th className="py-3 px-6">Chapter Title</th>
                        <th className="py-3 px-4">Parent Subject</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Monthly Earning</th>
                        <th className="py-3 px-4">6 Months Earning</th>
                        <th className="py-3 px-4">12 Months Earning</th>
                        <th className="py-3 px-6 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                      {chaptersPricing.map((chap) => (
                        <tr
                          key={chap.unit_id || chap.title}
                          className="hover:bg-neutral-50/50 dark:hover:bg-neutral-900/40 transition-colors"
                        >
                          <td className="py-4 px-6 font-bold text-neutral-900 dark:text-white">
                            {chap.title}
                          </td>
                          <td className="py-4 px-4 text-xs font-semibold text-neutral-500">
                            {chap.subject_name || 'General'}
                          </td>
                          <td className="py-4 px-4">
                            <Badge variant={chap.is_paid ? 'success' : 'outline'} className="text-[11px]">
                              {chap.is_paid ? 'Paid' : 'Free'}
                            </Badge>
                          </td>
                          <td className="py-4 px-4 font-mono">
                            {chap.is_paid ? (
                              <div className="font-bold text-neutral-900 dark:text-white">
                                ₹{(chap.monthly_paise / 100).toLocaleString('en-IN')}
                              </div>
                            ) : (
                              <span className="text-neutral-400">Free</span>
                            )}
                          </td>
                          <td className="py-4 px-4 font-mono">
                            {chap.is_paid ? (
                              <div className="font-bold text-neutral-900 dark:text-white">
                                ₹{(chap.six_month_paise / 100).toLocaleString('en-IN')}
                              </div>
                            ) : (
                              <span className="text-neutral-400">Free</span>
                            )}
                          </td>
                          <td className="py-4 px-4 font-mono">
                            {chap.is_paid ? (
                              <div className="font-bold text-neutral-900 dark:text-white">
                                ₹{(chap.yearly_paise / 100).toLocaleString('en-IN')}
                              </div>
                            ) : (
                              <span className="text-neutral-400">Free</span>
                            )}
                          </td>
                          <td className="py-4 px-6 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditModal(chap)}
                              className="text-xs font-bold flex items-center gap-1.5 ml-auto"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit Pricing</span>
                            </Button>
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
      )}

      {/* EDIT PRICING MODAL (FOR SUBJECT OR CHAPTER) */}
      {editModalOpen && editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="neo-container overflow-hidden flex flex-col max-w-lg w-full max-h-[90vh]">
            <div className="shrink-0 flex items-center justify-between gap-4 px-6 pt-6 pb-3 sm:px-8 sm:pt-8 border-b border-[var(--border-soft)] dark:border-white/10 bg-white rounded-t-[14px]">
              <div className="min-w-0">
                <span className="text-[11px] ui-eyebrow uppercase tracking-wider text-[var(--primary)] dark:text-[var(--primary-light)] block">
                  Edit {editTarget.scope} Pricing
                </span>
                <h3 className="card-title-fredoka text-xl text-[var(--text-dark)] dark:text-white truncate">
                  {editTarget.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="shrink-0 w-8 h-8 rounded-lg border border-[var(--border-soft)] bg-white flex items-center justify-center text-[var(--text-dark)] hover:bg-[var(--card-tint-1)] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 sm:px-8 sm:py-6 space-y-5">

            {modalError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 rounded-xl border border-[var(--border-soft)] text-xs font-bold text-red-800 dark:text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveModalPricing} className="space-y-4">
              {/* Paid / Free Toggle */}
              <div className="flex items-center justify-between p-3.5 bg-white dark:bg-neutral-950 rounded-xl border border-[var(--border-soft)]">
                <div>
                  <label className="text-xs font-ui font-semibold text-[var(--text-dark)] dark:text-white cursor-pointer">
                    Enable Paid Access
                  </label>
                  <p className="text-[11px] font-medium text-[var(--text-body)]">
                    If disabled, content in this {editTarget.scope} is free.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={modalIsPaid}
                  onChange={(e) => setModalIsPaid(e.target.checked)}
                  className="w-5 h-5 text-[var(--primary)] cursor-pointer"
                />
              </div>

              {/* Durations */}
              {modalIsPaid && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300">
                      Monthly Earning (₹)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--text-body)]">
                        ₹
                      </span>
                      <Input
                        type="number"
                        min="1"
                        max="50000"
                        step="1"
                        required
                        value={modalMonthlyRupees}
                        onChange={(e) => setModalMonthlyRupees(e.target.value)}
                        className="pl-8 text-sm font-bold"
                        placeholder="1000"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300">
                      6-Month Earning (₹)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--text-body)]">
                        ₹
                      </span>
                      <Input
                        type="number"
                        min="1"
                        max="50000"
                        step="1"
                        required
                        value={modalSixMonthRupees}
                        onChange={(e) => setModalSixMonthRupees(e.target.value)}
                        className="pl-8 text-sm font-bold"
                        placeholder="2499"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs ui-eyebrow uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300">
                      12-Month Earning (₹)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--text-body)]">
                        ₹
                      </span>
                      <Input
                        type="number"
                        min="1"
                        max="50000"
                        step="1"
                        required
                        value={modalYearlyRupees}
                        onChange={(e) => setModalYearlyRupees(e.target.value)}
                        className="pl-8 text-sm font-bold"
                        placeholder="3999"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditModalOpen(false)}
                  disabled={savingModal}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={savingModal}>
                  {savingModal ? 'Saving...' : 'Save Pricing'}
                </Button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
