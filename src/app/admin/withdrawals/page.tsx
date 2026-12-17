'use client';

import React from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  ArrowDownToLine,
  ArrowRight,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  Lock,
} from 'lucide-react';

export default function AdminWithdrawalsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[var(--border-soft)] dark:border-white/10">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="ui-eyebrow text-xs px-2.5 py-0.5 rounded-lg border border-[var(--border-soft)] bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300">
              Future Disbursement Workflow
            </span>
          </div>
          <h1 className="page-title-lilita text-2xl sm:text-3xl tracking-tight text-[var(--text-dark)] dark:text-white">
            Withdrawal Management
          </h1>
          <p className="page-subheading text-xs sm:text-sm dark:text-neutral-400 mt-1">
            Teacher payout request review, banking verification, and disbursement approval workflows.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/admin/earnings">
            <Button size="sm" variant="outline" className="flex items-center gap-1.5">
              <span>Teacher Earnings</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Notice Card */}
      <Card variant="secondary" className="bg-white dark:bg-amber-950/20">
        <CardContent className="p-6 flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl border border-[var(--border-soft)] bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
            <ArrowDownToLine className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="section-heading-fredoka text-base tracking-tight text-[var(--text-dark)] dark:text-white">
              Payout Approval Workflow Prepared for Phase 2
            </h2>
            <p className="page-body text-xs dark:text-neutral-400 leading-relaxed">
              When RazorpayX or banking transfer APIs are connected, teachers can request withdrawals from their cleared earnings. Administrators will review bank details, approve or reject requests with audit logging, and initiate automated transfers.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Withdrawal Workflow Stages */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 neo-card-secondary space-y-2">
          <div className="flex items-center gap-2">
            <span className="kpi-number w-6 h-6 rounded-lg border border-[var(--border-soft)] bg-blue-100 text-blue-900 dark:bg-blue-950/80 dark:text-blue-300 flex items-center justify-center text-xs">
              1
            </span>
            <span className="card-title-fredoka text-xs text-[var(--text-dark)] dark:text-white">Request Filed</span>
          </div>
          <p className="page-body text-[11px] dark:text-neutral-400 leading-relaxed">
            Teacher submits withdrawal request for eligible balance above the minimum threshold.
          </p>
        </div>

        <div className="p-4 neo-card-secondary space-y-2">
          <div className="flex items-center gap-2">
            <span className="kpi-number w-6 h-6 rounded-lg border border-[var(--border-soft)] bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 flex items-center justify-center text-xs">
              2
            </span>
            <span className="card-title-fredoka text-xs text-[var(--text-dark)] dark:text-white">Admin Review</span>
          </div>
          <p className="page-body text-[11px] dark:text-neutral-400 leading-relaxed">
            Super Admin verifies banking IFSC/UPI credentials and validates balance clearance.
          </p>
        </div>

        <div className="p-4 neo-card-secondary space-y-2">
          <div className="flex items-center gap-2">
            <span className="kpi-number w-6 h-6 rounded-lg border border-[var(--border-soft)] badge-verified flex items-center justify-center text-xs">
              3
            </span>
            <span className="card-title-fredoka text-xs text-[var(--text-dark)] dark:text-white">Disbursement</span>
          </div>
          <p className="page-body text-[11px] dark:text-neutral-400 leading-relaxed">
            RazorpayX automated transfer or manual NEFT/RTGS batch transfer initiated.
          </p>
        </div>

        <div className="p-4 neo-card-secondary space-y-2">
          <div className="flex items-center gap-2">
            <span className="kpi-number w-6 h-6 rounded-lg border border-[var(--border-soft)] bg-emerald-100 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300 flex items-center justify-center text-xs">
              4
            </span>
            <span className="card-title-fredoka text-xs text-[var(--text-dark)] dark:text-white">Reconciliation</span>
          </div>
          <p className="page-body text-[11px] dark:text-neutral-400 leading-relaxed">
            Bank reference number stored in audit ledger and teacher balance marked settled.
          </p>
        </div>
      </div>
    </div>
  );
}
