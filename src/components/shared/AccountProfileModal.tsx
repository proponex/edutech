'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  AccountRoleTable,
  updateRoleAccountProfile,
  uploadAccountAvatar,
} from '@/lib/account-profile-service';
import { Profile } from '@/types';
import {
  Camera,
  CheckCircle2,
  LogOut,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';

export interface AccountProfileModalProps {
  isOpen: boolean;
  profile: Profile;
  onClose: () => void;
  onProfileUpdated: (updated: Profile) => void;
  onLogout: () => Promise<void> | void;
  roleTable: AccountRoleTable;
  subtitle: string;
  badgeLabel: string;
  photoHint: string;
  roleFallback: string;
  eventName: string;
  idPrefix: string;
  onUploadAvatar?: (userId: string, file: File) => Promise<string>;
  onSaveProfile?: (
    userId: string,
    updates: { name?: string; phone?: string | null; photo_url?: string | null }
  ) => Promise<Profile>;
}

/**
 * Shared light neo-brutalist profile edit modal used across Teacher and Parent portals.
 */
export function AccountProfileModal({
  isOpen,
  profile,
  onClose,
  onProfileUpdated,
  onLogout,
  roleTable,
  subtitle,
  badgeLabel,
  photoHint,
  roleFallback,
  eventName,
  idPrefix,
  onUploadAvatar,
  onSaveProfile,
}: AccountProfileModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [editName, setEditName] = useState(profile.name || '');
  const [editPhone, setEditPhone] = useState(profile.phone || '');
  const [editPhotoUrl, setEditPhotoUrl] = useState<string | null>(profile.photo_url || null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(profile.photo_url || null);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEscape);
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const objectUrl = URL.createObjectURL(file);
    previewUrlRef.current = objectUrl;
    setPhotoFile(file);
    setPhotoPreview(objectUrl);
  };

  const handleRemovePhoto = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPhotoFile(null);
    setPhotoPreview(null);
    setEditPhotoUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      setStatusMessage({ type: 'error', text: 'Full name is required.' });
      return;
    }

    setSaving(true);
    setStatusMessage(null);

    try {
      let finalPhotoUrl = editPhotoUrl;
      if (photoFile) {
        finalPhotoUrl = onUploadAvatar
          ? await onUploadAvatar(profile.id, photoFile)
          : await uploadAccountAvatar(profile.id, photoFile);
        setEditPhotoUrl(finalPhotoUrl);
      }

      const payload = {
        name: editName.trim(),
        phone: editPhone.trim() || null,
        photo_url: finalPhotoUrl,
      };
      const updated = onSaveProfile
        ? await onSaveProfile(profile.id, payload)
        : await updateRoleAccountProfile(profile.id, roleTable, payload);

      onProfileUpdated(updated);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(eventName, { detail: updated }));
      }

      setStatusMessage({ type: 'success', text: 'Profile updated successfully!' });
      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save profile changes.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${idPrefix}-profile-title`}
        className="neo-container w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Modal Header */}
        <div className="shrink-0 px-6 py-4 rounded-t-[14px] border-b border-[var(--border-soft)] bg-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)] flex items-center justify-center text-[var(--text-dark)] shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id={`${idPrefix}-profile-title`}
                className="section-heading-fredoka text-xl text-[var(--text-dark)] truncate"
              >
                My Profile
              </h2>
              <p className="font-subheading text-xs font-medium text-[var(--text-body)] truncate">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close profile dialog"
            className="w-9 h-9 shrink-0 rounded-xl border border-[var(--border-soft)] bg-white text-[var(--text-dark)] hover:bg-[var(--card-tint-1)] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 min-h-0">
          {statusMessage && (
            <div
              className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 border border-[var(--border-soft)] ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-950'
                  : 'bg-red-50 text-red-950'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Photo Picker */}
          <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl border border-[var(--border-soft)] bg-white">
            <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-[var(--card-tint-1)] border border-[var(--border-soft)] flex items-center justify-center shrink-0">
              {photoPreview ? (
                <Image
                  src={photoPreview}
                  alt={editName || roleFallback}
                  width={80}
                  height={80}
                  className="w-full h-full object-cover"
                  unoptimized
                />
              ) : (
                <User className="w-10 h-10 text-[var(--text-dark)]" />
              )}
            </div>

            <div className="space-y-2 text-center sm:text-left flex-1">
              <div className="text-xs font-semibold uppercase tracking-wider font-ui text-[var(--text-dark)]">
                Profile Photo
              </div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <input
                  ref={fileInputRef}
                  id={`${idPrefix}-photo-file`}
                  name={`${idPrefix}-photo-file`}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs flex items-center gap-1.5"
                >
                  <Camera className="w-4 h-4 text-[var(--text-dark)]" />
                  <span>{photoPreview ? 'Replace Photo' : 'Upload Photo'}</span>
                </Button>
                {photoPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemovePhoto}
                    className="text-xs text-red-600 hover:bg-red-50 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </Button>
                )}
              </div>
              <p className="text-[11px] font-medium text-[var(--text-body)]">{photoHint}</p>
            </div>
          </div>

          <form id={`${idPrefix}-profile-form`} onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full Name"
              id={`${idPrefix}-full-name`}
              name="name"
              type="text"
              required
              autoComplete="name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Enter your full name"
            />

            <Input
              label="Phone Number"
              id={`${idPrefix}-phone`}
              name="phone"
              type="tel"
              autoComplete="tel"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              placeholder="+91 9876543210"
            />

            <div className="p-4 rounded-xl border border-[var(--border-soft)] bg-white space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider font-ui text-[var(--text-dark)]">
                  <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
                  <span>Account Credentials</span>
                </div>
                <Badge variant="outline" className="text-[10px] font-bold bg-white">
                  {badgeLabel}
                </Badge>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`${idPrefix}-email`}
                  className="text-xs font-semibold uppercase tracking-wider font-ui text-[var(--text-dark)]"
                >
                  Email Address
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id={`${idPrefix}-email`}
                    name="email"
                    type="email"
                    disabled
                    readOnly
                    value={profile.email || ''}
                    className="neo-input w-full px-3.5 py-2 text-sm font-medium cursor-not-allowed"
                  />
                  <Badge variant="success" className="shrink-0 text-[10px] py-1 font-bold">
                    Verified
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-2.5 rounded-xl bg-white border border-[var(--border-soft)] space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-body)]">
                    Account Role
                  </span>
                  <p className="text-xs font-semibold text-[var(--text-dark)] font-ui capitalize">
                    {profile.role || roleFallback}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[var(--border-soft)] space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-body)]">
                    Status
                  </span>
                  <p className="text-xs font-semibold text-emerald-700 font-ui flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                    <span>{profile.status === 'suspended' ? 'Suspended' : 'Active'}</span>
                  </p>
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Fixed Modal Footer */}
        <div className="shrink-0 px-6 py-4 rounded-b-[14px] border-t border-[var(--border-soft)] bg-white flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onLogout}
            disabled={saving}
            className="text-xs text-red-600 hover:bg-red-50 flex items-center gap-1.5 font-bold"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </Button>
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </Button>
            <button
              type="submit"
              form={`${idPrefix}-profile-form`}
              disabled={saving}
              className="neo-button px-6 py-2.5 text-xs sm:text-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving Updates...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
