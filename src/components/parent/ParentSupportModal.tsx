'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Check, Copy, HelpCircle, Mail, ShieldCheck, X } from 'lucide-react';

interface ParentSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SUPPORT_EMAIL = 'support@edutech.internal';

export function ParentSupportModal({ isOpen, onClose }: ParentSupportModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyEmail = () => {
    navigator.clipboard?.writeText(SUPPORT_EMAIL).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="parent-support-title"
        className="neo-container w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 bg-white"
      >
        {/* Header */}
        <div className="shrink-0 px-6 py-4 rounded-t-[14px] border-b border-[var(--border-soft)] bg-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)] flex items-center justify-center text-[var(--primary)] shrink-0">
              <HelpCircle className="w-5 h-5 stroke-[2.25]" />
            </div>
            <div className="min-w-0">
              <h2
                id="parent-support-title"
                className="section-heading-fredoka text-xl text-[var(--text-dark)] truncate"
              >
                Parent Support
              </h2>
              <p className="font-subheading text-xs font-medium text-[var(--text-body)] truncate">
                Assistance for guardian accounts &amp; student linking
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close support dialog"
            className="w-9 h-9 shrink-0 rounded-xl border border-[var(--border-soft)] bg-white text-[var(--text-dark)] hover:bg-[var(--card-tint-1)] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto text-xs text-[var(--text-dark)]">
          <div className="p-4 rounded-xl border border-[var(--border-soft)] bg-[var(--input-bg)] space-y-2">
            <div className="flex items-center gap-2 ui-eyebrow text-sm">
              <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
              <span>Quick Help Guide</span>
            </div>
            <ul className="space-y-1.5 text-[var(--text-body)] font-medium leading-relaxed list-disc pl-4">
              <li>Use <strong>Add Child</strong> and enter your child&apos;s Student ID (e.g. <span className="font-mono font-bold text-[var(--text-dark)]">ED-2026-000001</span>).</li>
              <li>Your child must approve the link request from their Student Dashboard notifications or Parent Linking section.</li>
              <li>Once approved, course progress, video completion, and quiz scores sync in real time.</li>
            </ul>
          </div>

          <div className="p-4 rounded-xl border border-[var(--border-soft)] bg-white space-y-3">
            <div className="ui-eyebrow uppercase tracking-wider text-[11px] text-[var(--text-body)]">
              Direct Support Contact
            </div>
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--border-soft)] bg-[var(--input-bg)]">
              <span className="font-mono font-bold text-xs text-[var(--text-dark)] truncate">
                {SUPPORT_EMAIL}
              </span>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="px-2.5 py-1 rounded-lg border border-[var(--border-soft)] bg-white hover:bg-[var(--card-tint-1)] font-extrabold text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=EduTech%20Parent%20Portal%20Support`}
              className="neo-button w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2"
            >
              <Mail className="w-4 h-4" />
              <span>Contact Support via Email</span>
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-6 py-3.5 rounded-b-[14px] border-t border-[var(--border-soft)] bg-white flex justify-end">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
