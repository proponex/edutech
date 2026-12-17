'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertCircle,
  CheckCircle2,
  Flag,
  ImagePlus,
  Trash2,
  X,
} from 'lucide-react';

interface ReportIssueModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const VALID_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function validateContact(value: string): boolean {
  const trimmed = value.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (emailRegex.test(trimmed)) return true;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 && /^[+\d\s\-().]+$/.test(trimmed);
}

export function ReportIssueModal({ isOpen, onClose }: ReportIssueModalProps) {
  const pathname = usePathname();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedIssueId, setSubmittedIssueId] = useState<string | null>(null);

  const clearPreviewUrl = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearPreviewUrl();
  }, []);

  // Pre-fill signed-in user info on first open without failing for guests
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active || !user) return;
        const { data: profile } = await supabase
          .from('profiles')
          .select('name, email, phone')
          .eq('id', user.id)
          .maybeSingle();
        if (!active) return;
        if (profile?.name) {
          setName((prev) => (prev.trim() ? prev : profile.name));
        }
        const preferredContact = profile?.email || user.email || profile?.phone || '';
        if (preferredContact) {
          setContact((prev) => (prev.trim() ? prev : preferredContact));
        }
      } catch {
        // Guest visitors keep empty editable inputs
      }
    })();
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, submitting]);

  if (!isOpen) return null;

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!VALID_IMAGE_TYPES.includes(file.type)) {
      setError('Photo proof must be a PNG, JPEG, WEBP, or GIF image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setError('Photo proof must be smaller than 5 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    clearPreviewUrl();
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPhotoFile(file);
    setPhotoPreview(url);
  };

  const handleRemovePhoto = () => {
    clearPreviewUrl();
    setPhotoFile(null);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const resetForm = () => {
    setDescription('');
    handleRemovePhoto();
    setError(null);
    setSubmittedIssueId(null);
  };

  const handleClose = () => {
    if (submitting) return;
    setError(null);
    setSubmittedIssueId(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!validateContact(contact)) {
      setError('Please enter a valid email address or phone number.');
      return;
    }
    if (description.trim().length < 5) {
      setError('Please describe the issue in at least 5 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('reporterName', name.trim());
      formData.append('reporterContact', contact.trim());
      formData.append('description', description.trim());
      formData.append('pagePath', pathname || '/');
      if (photoFile) {
        formData.append('photo', photoFile);
      }

      const res = await fetch('/api/issues/report', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Could not submit issue report. Please try again.');
      }

      setSubmittedIssueId(json.issue?.id || 'Submitted');
      handleRemovePhoto();
      setDescription('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unexpected error while submitting report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-issue-modal-title"
        className="neo-container w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden bg-white dark:bg-neutral-900 text-[var(--text-dark)] dark:text-neutral-100"
      >
        {/* Modal Header */}
        <div className="shrink-0 px-6 py-4 border-b border-[var(--border-soft)] dark:border-white/10 bg-white dark:bg-neutral-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--card-tint-1)] dark:bg-neutral-800 border border-[var(--border-soft)] flex items-center justify-center text-[var(--primary)] shrink-0">
              <Flag className="w-5 h-5 stroke-[2.25]" />
            </div>
            <div className="min-w-0">
              <h2
                id="report-issue-modal-title"
                className="section-heading-fredoka text-lg sm:text-xl tracking-tight text-[var(--text-dark)] dark:text-white truncate"
              >
                Report an Issue
              </h2>
              <p className="font-subheading text-xs font-medium text-[var(--text-body)] dark:text-neutral-400 truncate">
                Share bug details or feedback directly with the admin team
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close report issue modal"
            className="w-9 h-9 shrink-0 rounded-xl border border-[var(--border-soft)] bg-white dark:bg-neutral-800 text-[var(--text-dark)] dark:text-white hover:bg-[var(--card-tint-1)] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Body */}
        {submittedIssueId ? (
          <div className="p-6 sm:p-8 space-y-5 overflow-y-auto text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 border border-[var(--border-soft)] flex items-center justify-center text-emerald-700 dark:text-emerald-300 shadow-sm">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h3 className="card-title-fredoka text-lg text-[var(--text-dark)] dark:text-white">
                Issue Reported Successfully
              </h3>
              <p className="page-body text-xs sm:text-sm dark:text-neutral-300 max-w-sm mx-auto">
                Thank you for letting us know. Your issue has been logged in the Admin dashboard for review.
              </p>
              <div className="pt-1">
                <span className="inline-flex items-center px-3 py-1 rounded-lg border border-[var(--border-soft)] bg-[var(--input-bg)] dark:bg-neutral-800 font-mono text-[11px] font-extrabold text-[var(--text-dark)] dark:text-neutral-200">
                  Ref ID: {submittedIssueId.slice(0, 12)}
                </span>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                Report Another Issue
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={handleClose}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {error && (
              <div className="p-3 rounded-xl border-2 border-red-600 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 text-xs font-bold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <Input
              label="Your Name *"
              required
              placeholder="Enter your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={submitting}
            />

            <Input
              label="Email or Phone Number *"
              required
              placeholder="e.g. name@example.com or +91 98765 43210"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              helperText="So our support or admin team can follow up with you."
              disabled={submitting}
            />

            <div className="w-full flex flex-col gap-1.5">
              <label
                htmlFor="issue-description-input"
                className="text-sm font-ui font-semibold text-[var(--text-dark)] dark:text-neutral-200"
              >
                Issue Description *
              </label>
              <textarea
                id="issue-description-input"
                required
                rows={4}
                placeholder="Describe what went wrong, steps to reproduce, or what help you need..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-soft)] bg-[var(--card-bg)] dark:bg-[#2A1068] text-[var(--text-dark)] dark:text-white placeholder:text-[var(--text-body)]/60 focus:outline-none focus:border-[var(--primary)] focus:shadow-[0_0_0_3px_rgba(124,58,237,0.2)] transition-all resize-y min-h-[100px]"
              />
            </div>

            {/* Optional Photo Proof */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-ui font-semibold text-[var(--text-dark)] dark:text-neutral-200">
                  Photo Proof
                </label>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-lg border border-[var(--border-soft)] bg-[var(--card-tint-1)] dark:bg-neutral-800 text-[var(--primary)] dark:text-[var(--primary-light)]">
                  Optional
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handlePhotoSelect}
                className="sr-only"
                id="issue-photo-proof-upload"
                disabled={submitting}
              />

              {photoPreview && photoFile ? (
                <div className="p-3 rounded-xl border border-[var(--border-soft)] bg-[var(--input-bg)] dark:bg-neutral-800/60 space-y-2.5">
                  <div className="rounded-lg border border-[var(--border-soft)] overflow-hidden bg-white dark:bg-neutral-900 flex items-center justify-center max-h-44">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoPreview}
                      alt="Uploaded issue proof preview"
                      className="max-h-44 w-auto object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold truncate text-[var(--text-dark)] dark:text-neutral-200">
                      {photoFile.name} ({Math.max(1, Math.round(photoFile.size / 1024))} KB)
                    </span>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      disabled={submitting}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-soft)] bg-white hover:bg-rose-50 text-rose-700 font-extrabold text-[11px] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  htmlFor="issue-photo-proof-upload"
                  className="flex flex-col sm:flex-row items-center justify-center gap-3 p-4 rounded-xl border border-dashed border-[var(--border-soft)] bg-[var(--input-bg)] dark:bg-[#2A1068]/60 hover:border-[var(--primary-light)] hover:bg-[var(--card-tint-1)]/60 transition-colors cursor-pointer text-center sm:text-left"
                >
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-neutral-800 border border-[var(--border-soft)] flex items-center justify-center text-[var(--primary)] shrink-0">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-extrabold text-[var(--text-dark)] dark:text-white">
                      Click to attach screenshot or photo proof
                    </p>
                    <p className="text-[11px] text-[var(--text-body)] dark:text-neutral-400">
                      PNG, JPEG, WEBP, or GIF up to 5 MB (optional)
                    </p>
                  </div>
                </label>
              )}
            </div>

            {/* Flush Sticky Footer */}
            <div className="sticky -bottom-5 bg-white dark:bg-neutral-900 -mx-6 -mb-5 px-6 py-4 border-t border-[var(--border-soft)] dark:border-white/10 flex items-center justify-end gap-2.5 z-20">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClose}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
                Submit Issue
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
