'use client';

import React, { useState, useEffect, useRef } from 'react';
import NextImage from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import {
  BANNER_PLACEMENT_LIST,
  BannerPlacement,
  getBannerSpec,
  resolveExplicitBannerPlacement,
} from '@/lib/banner-placement';
import {
  Image as ImageIcon,
  Plus,
  Edit2,
  Trash2,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Home,
  LogIn,
  Maximize2,
} from 'lucide-react';
import { BannerItem } from '@/types';

export function BannerManager() {
  const supabase = createClient();

  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Modal states
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedBanner, setSelectedBanner] = useState<BannerItem | null>(null);

  // Form states (Description & Display Order removed per requirements)
  const [formTitle, setFormTitle] = useState('');
  const [formPlacement, setFormPlacement] = useState<BannerPlacement>('home');
  const [formButtonText, setFormButtonText] = useState('Explore Platform');
  const [formButtonLink, setFormButtonLink] = useState('#features');
  const [formEnableCta, setFormEnableCta] = useState<boolean>(true);
  const [formIsActive, setFormIsActive] = useState<boolean>(true);
  const [formFile, setFormFile] = useState<File | null>(null);
  const [formPreview, setFormPreview] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectPreviewUrlRef = useRef<string | null>(null);

  const activeSpec = getBannerSpec(formPlacement);

  const revokeObjectPreview = () => {
    if (objectPreviewUrlRef.current) {
      URL.revokeObjectURL(objectPreviewUrlRef.current);
      objectPreviewUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      revokeObjectPreview();
    };
  }, []);

  // Load banners on mount
  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const { data, error: fetchErr } = await supabase
          .from('banners')
          .select('*')
          .order('created_at', { ascending: false });

        if (!ignore) {
          if (fetchErr) {
            setError(fetchErr.message);
          } else {
            setBanners((data as BannerItem[]) || []);
          }
        }
      } catch (err: unknown) {
        if (!ignore) {
          setError(err instanceof Error ? err.message : 'Failed to fetch banners.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      ignore = true;
    };
  }, [supabase]);

  const fetchBanners = async () => {
    try {
      const { data, error: fetchErr } = await supabase
        .from('banners')
        .select('*')
        .order('created_at', { ascending: false });

      if (fetchErr) {
        setError(fetchErr.message);
      } else {
        setBanners((data as BannerItem[]) || []);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch banners.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    revokeObjectPreview();
    setFormTitle('');
    setFormPlacement('home');
    setFormButtonText('Explore Platform');
    setFormButtonLink('#features');
    setFormEnableCta(true);
    setFormIsActive(true);
    setFormFile(null);
    setFormPreview(null);
    setSelectedBanner(null);
  };

  const openAddModal = () => {
    resetForm();
    setError(null);
    setModalMode('add');
  };

  const openEditModal = (banner: BannerItem) => {
    revokeObjectPreview();
    setError(null);
    setSelectedBanner(banner);
    setFormTitle(banner.title);
    setFormPlacement(resolveExplicitBannerPlacement(banner) || 'home');
    setFormButtonText(banner.button_text || 'Explore Platform');
    setFormButtonLink(banner.button_link || '#features');
    setFormEnableCta(Boolean(banner.button_text && banner.button_text.trim() !== ''));
    setFormIsActive(banner.is_active);
    setFormPreview(banner.image_url);
    setFormFile(null);
    setModalMode('edit');
  };

  const closeFormModal = () => {
    setModalMode(null);
    resetForm();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    revokeObjectPreview();
    const url = URL.createObjectURL(file);
    objectPreviewUrlRef.current = url;
    setFormFile(file);
    setFormPreview(url);
  };

  const uploadBannerFile = async (file: File) => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
    const filePath = `uploads/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('banners')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Storage upload failed: ${uploadError.message}`);
    }

    const { data: publicUrlData } = supabase.storage.from('banners').getPublicUrl(filePath);
    return { imageUrl: publicUrlData.publicUrl, filePath };
  };

  const persistBannerPayload = async (
    mode: 'add' | 'edit',
    basePayload: Record<string, unknown>,
    targetId?: string
  ) => {
    const payload: Record<string, unknown> = {
      ...basePayload,
      placement: formPlacement,
      description: null,
    };

    const executeWrite = async (dataToWrite: Record<string, unknown>) => {
      if (mode === 'add') {
        return supabase.from('banners').insert(dataToWrite);
      }
      return supabase.from('banners').update(dataToWrite).eq('id', targetId!);
    };

    let res = await executeWrite(payload);

    // Strip optional CTA columns if schema doesn't expose them
    if (
      res.error &&
      (res.error.message.includes('button_text') || res.error.message.includes('button_link'))
    ) {
      delete payload.button_text;
      delete payload.button_link;
      res = await executeWrite(payload);
    }

    // Fallback to encoded placement marker in nullable `description` if `placement` column is absent
    if (res.error && res.error.message.includes('placement')) {
      delete payload.placement;
      payload.description = `[placement:${formPlacement}]`;
      res = await executeWrite(payload);
    }

    if (res.error) {
      throw new Error(res.error.message);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalMode) return;
    if (modalMode === 'add' && !formFile) {
      setError('Please select an image for the banner.');
      return;
    }
    if (!formTitle.trim()) {
      setError('Please provide a banner title.');
      return;
    }

    try {
      setFormSubmitting(true);
      setError(null);

      let finalImageUrl = selectedBanner?.image_url || '';
      let finalStoragePath = selectedBanner?.storage_path || null;

      if (formFile) {
        const uploaded = await uploadBannerFile(formFile);
        finalImageUrl = uploaded.imageUrl;
        finalStoragePath = uploaded.filePath;
      }

      const payload: Record<string, unknown> = {
        title: formTitle.trim(),
        image_url: finalImageUrl,
        storage_path: finalStoragePath,
        is_active: formIsActive,
        button_text: formEnableCta ? formButtonText || 'Explore Platform' : null,
        button_link: formEnableCta ? formButtonLink || '#features' : null,
      };

      if (modalMode === 'add') {
        payload.display_order = banners.length + 1;
        await persistBannerPayload('add', payload);
        setActionSuccess('Banner successfully created and uploaded!');
      } else if (selectedBanner) {
        payload.updated_at = new Date().toISOString();
        await persistBannerPayload('edit', payload, selectedBanner.id);

        if (
          formFile &&
          selectedBanner.storage_path &&
          selectedBanner.storage_path !== finalStoragePath
        ) {
          try {
            await supabase.storage.from('banners').remove([selectedBanner.storage_path]);
          } catch {
            // Non-blocking cleanup of previous banner object
          }
        }
        setActionSuccess('Banner updated successfully!');
      }

      closeFormModal();
      fetchBanners();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error saving banner.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const toggleActive = async (banner: BannerItem) => {
    try {
      const newStatus = !banner.is_active;
      setBanners((prev) =>
        prev.map((b) => (b.id === banner.id ? { ...b, is_active: newStatus } : b))
      );

      const { error: updateErr } = await supabase
        .from('banners')
        .update({ is_active: newStatus, updated_at: new Date().toISOString() })
        .eq('id', banner.id);

      if (updateErr) {
        throw new Error(updateErr.message);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
      fetchBanners();
    }
  };

  const handleDeleteBanner = async () => {
    if (!selectedBanner) return;

    try {
      setFormSubmitting(true);

      if (selectedBanner.storage_path) {
        try {
          await supabase.storage.from('banners').remove([selectedBanner.storage_path]);
        } catch {
          // Non-blocking storage removal
        }
      }

      const { error: deleteErr } = await supabase
        .from('banners')
        .delete()
        .eq('id', selectedBanner.id);

      if (deleteErr) {
        throw new Error(deleteErr.message);
      }

      setActionSuccess('Banner removed successfully!');
      setIsDeleteOpen(false);
      resetForm();
      fetchBanners();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete banner.');
    } finally {
      setFormSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title-lilita text-2xl sm:text-3xl tracking-tight text-[var(--text-dark)] dark:text-white flex items-center gap-2.5">
            <ImageIcon className="w-6 h-6 text-[var(--primary)]" />
            Banner Management
          </h1>
          <p className="page-subheading text-sm dark:text-neutral-400 mt-1">
            Upload and control hero banners shown on the Home Page or Login Page.
          </p>
        </div>

        <Button
          onClick={openAddModal}
          variant="primary"
          size="md"
          className="flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add New Banner
        </Button>
      </div>

      {/* Alerts */}
      {actionSuccess && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 shadow-xs text-emerald-900 dark:text-emerald-200 text-sm font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            className="text-xs font-extrabold uppercase tracking-wider hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/40 rounded-xl border border-red-200 shadow-xs text-red-900 dark:text-red-200 text-sm font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs font-extrabold uppercase tracking-wider hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Banners Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i} variant="secondary" className="animate-pulse">
              <div className="h-44 bg-neutral-200 dark:bg-neutral-800 border-b border-[var(--border-soft)]" />
              <div className="p-5 space-y-3">
                <div className="h-5 bg-neutral-200 dark:bg-neutral-800 w-3/4" />
                <div className="h-4 bg-neutral-200 dark:bg-neutral-800 w-1/2" />
              </div>
            </Card>
          ))}
        </div>
      ) : banners.length === 0 ? (
        <Card className="text-center py-16 px-4">
          <div className="w-16 h-16 bg-[var(--card-tint-1)] dark:bg-neutral-800 rounded-2xl border border-[var(--border-soft)] shadow-sm flex items-center justify-center mx-auto mb-4">
            <ImageIcon className="w-8 h-8 text-[var(--text-dark)] dark:text-white" />
          </div>
          <h3 className="card-title-fredoka text-lg tracking-tight text-[var(--text-dark)] dark:text-white">
            No Banners Created Yet
          </h3>
          <p className="page-body text-sm dark:text-neutral-400 max-w-md mx-auto mt-1 mb-6">
            Add promotional banners for the Student Home Page or Login Page. Images are stored in Supabase Storage.
          </p>
          <Button onClick={openAddModal} variant="primary">
            <Plus className="w-4 h-4 mr-1.5" />
            Create Your First Banner
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {banners.map((banner) => {
            const placement = resolveExplicitBannerPlacement(banner);
            const spec = getBannerSpec(placement);
            return (
              <Card key={banner.id} className="flex flex-col justify-between transition-all overflow-hidden">
                <div>
                  {/* Banner Thumbnail */}
                  <div className="relative h-44 w-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden border-b border-[var(--border-soft)] group">
                    <NextImage
                      src={banner.image_url}
                      alt={banner.title}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      unoptimized
                    />
                    <div className="absolute top-3 left-3">
                      <Badge variant={banner.is_active ? 'success' : 'neutral'}>
                        {banner.is_active ? 'Active' : 'Disabled'}
                      </Badge>
                    </div>
                    <div className="absolute top-3 right-3">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border border-[var(--border-soft)] text-[11px] font-extrabold bg-white text-[var(--text-dark)] shadow-xs">
                        {placement === 'login' ? (
                          <LogIn className="w-3 h-3 text-[var(--primary)]" />
                        ) : (
                          <Home className="w-3 h-3 text-[var(--primary)]" />
                        )}
                        <span>{placement === 'login' ? 'Login Page' : 'Home Page'}</span>
                      </span>
                    </div>
                  </div>

                  {/* Banner Details (no description or order badges) */}
                  <div className="p-5 space-y-2">
                    <h3 className="card-title-fredoka text-lg tracking-tight text-[var(--text-dark)] dark:text-white line-clamp-1">
                      {banner.title}
                    </h3>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-body)] bg-[var(--card-tint-1)]/50 px-2.5 py-1 rounded-lg border border-[var(--border-soft)]">
                      <Maximize2 className="w-3 h-3 text-[var(--primary)]" />
                      <span>
                        Card Size: <strong className="text-[var(--text-dark)]">{spec.recommendedSize}</strong> ({spec.aspectRatioLabel})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="p-5 pt-3 flex items-center justify-between border-t border-[var(--border-soft)] dark:border-white/10 mt-1">
                  <button
                    type="button"
                    onClick={() => toggleActive(banner)}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-dark)] dark:text-neutral-300 hover:text-[var(--primary)] cursor-pointer"
                  >
                    {banner.is_active ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        Disable
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        Enable
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditModal(banner)}
                      className="p-2 h-8 w-8"
                      title="Edit Banner"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setSelectedBanner(banner);
                        setIsDeleteOpen(true);
                      }}
                      className="p-2 h-8 w-8 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      title="Delete Banner"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ADD / EDIT BANNER MODAL */}
      <Dialog
        isOpen={modalMode !== null}
        onClose={closeFormModal}
        title={modalMode === 'edit' ? 'Edit Banner' : 'Add New Banner'}
        description={
          modalMode === 'edit'
            ? 'Choose where the banner appears, verify its card size, or replace the image.'
            : 'Choose where to show this banner, verify the required card size, and upload your image.'
        }
        maxWidth="xl"
      >
        <form onSubmit={handleSaveBanner} className="space-y-4">
          {/* Where Visible Selector + Target Card Size */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300 block">
              Where to Visible (Required)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Banner visibility location">
              {BANNER_PLACEMENT_LIST.map((option) => {
                const selected = formPlacement === option.id;
                const Icon = option.id === 'login' ? LogIn : Home;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setFormPlacement(option.id)}
                    className={`p-3.5 rounded-xl border border-[var(--border-soft)] text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
                      selected
                        ? 'bg-[image:var(--grad-card)] border-[var(--primary)] shadow-sm'
                        : 'bg-[var(--card-bg)] hover:bg-[var(--card-tint-1)]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 nav-ui-action text-sm text-[var(--text-dark)] whitespace-nowrap">
                        <Icon className="w-4 h-4 text-[var(--primary)] shrink-0" />
                        {option.label}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border border-[var(--border-soft)] whitespace-nowrap shrink-0 ${
                          selected ? 'bg-[image:var(--grad-button)] text-white border-transparent' : 'bg-[var(--card-bg)] text-[var(--text-body)]'
                        }`}
                      >
                        {option.recommendedSize}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-[var(--text-body)] leading-snug">
                      {option.locationLabel} · {option.aspectRatioLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Required Card Size Callout + Image Picker */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-300">
                {modalMode === 'edit' ? 'Current / New Image' : 'Banner Image (Required)'}
              </label>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--text-dark)] bg-[var(--card-tint-1)]/50 px-2.5 py-1 rounded-lg border border-[var(--border-soft)]">
                <Maximize2 className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>
                  Card Size: {activeSpec.recommendedSize} ({activeSpec.aspectRatioLabel})
                </span>
              </span>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl border border-dashed border-[var(--border-soft)] hover:bg-[var(--card-tint-1)]/50 p-4 sm:p-5 text-center cursor-pointer transition-colors bg-white dark:bg-neutral-900/50"
            >
              {formPreview ? (
                <div className="space-y-2.5 flex flex-col items-center">
                  <div
                    className={`relative w-full ${
                      formPlacement === 'login' ? 'max-w-[260px]' : 'max-w-full'
                    } ${activeSpec.aspectClass} rounded-xl border border-[var(--border-soft)] overflow-hidden bg-neutral-950 flex items-center justify-center`}
                  >
                    <NextImage
                      src={formPreview}
                      alt="Banner preview"
                      fill
                      sizes="440px"
                      className="w-full h-full object-cover"
                      unoptimized
                    />
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-mono font-bold border border-white/25">
                      {activeSpec.recommendedSize}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--primary)] dark:text-[var(--primary-light)] font-bold">
                    Click to {modalMode === 'edit' ? 'replace image file' : 'change image'}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5 py-2">
                  <div className="w-10 h-10 bg-[var(--card-tint-1)] dark:bg-neutral-800 rounded-xl border border-[var(--border-soft)] flex items-center justify-center">
                    <UploadCloud className="w-5 h-5 text-[var(--text-dark)] dark:text-white" />
                  </div>
                  <span className="text-xs sm:text-sm font-bold text-[var(--text-dark)] dark:text-neutral-200">
                    Choose a banner file or drag &amp; drop here
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--text-body)]">
                    Target size for <strong>{activeSpec.label}</strong>: {activeSpec.recommendedSize} ({activeSpec.aspectRatioLabel})
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    PNG, JPG, or WEBP supported
                  </span>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          <Input
            label="Banner Title"
            required
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            placeholder="e.g. Empower Your Future with Edutech"
          />

          {/* Call To Action Controls */}
          <div className="space-y-3 p-4 neo-card-secondary">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-dark)] dark:text-neutral-200">
                Call-To-Action (CTA) Button
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[var(--primary)] dark:text-[var(--primary-light)]">
                <input
                  type="checkbox"
                  checked={formEnableCta}
                  onChange={(e) => setFormEnableCta(e.target.checked)}
                  className="w-4 h-4 accent-[var(--primary)]"
                />
                <span>Enable CTA Button</span>
              </label>
            </div>

            {formEnableCta && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <Input
                  label="Button CTA Label"
                  value={formButtonText}
                  onChange={(e) => setFormButtonText(e.target.value)}
                  placeholder="e.g. Explore Platform"
                />
                <Input
                  label="Button Destination URL / Route"
                  value={formButtonLink}
                  onChange={(e) => setFormButtonLink(e.target.value)}
                  placeholder="e.g. #features or /student?tab=channels"
                />
              </div>
            )}
          </div>

          {/* Live Proportional Card Preview */}
          <div className="p-4 bg-white dark:bg-neutral-900/80 rounded-xl border border-[var(--border-soft)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-dark)] dark:text-[var(--primary-light)] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>Live {activeSpec.label} Card Preview</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[var(--card-tint-1)] text-[var(--text-dark)] border border-[var(--border-soft)]">
                {activeSpec.recommendedSize} · {activeSpec.aspectRatioLabel}
              </span>
            </div>

            <div className="flex justify-center">
              <div
                className={`w-full ${
                  formPlacement === 'login' ? 'max-w-[280px]' : 'max-w-full'
                } neo-container overflow-hidden bg-white`}
              >
                <div
                  className={`relative w-full ${activeSpec.aspectClass} bg-gradient-to-br from-[#2E1070] via-[#7C3AED] to-[#C026D3] flex items-center justify-center`}
                >
                  {formPreview ? (
                    <NextImage
                      src={formPreview}
                      alt={formTitle || 'Live Banner Preview'}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <div className="p-4 text-center space-y-1">
                      <p className="card-title-fredoka text-xs sm:text-sm text-[var(--text-dark)] line-clamp-1">
                        {formTitle || 'Banner Image Frame'}
                      </p>
                      <p className="text-[10px] font-mono font-bold text-[var(--primary)]">
                        {activeSpec.recommendedSize}
                      </p>
                    </div>
                  )}
                </div>
                {formEnableCta && (
                  <div className="p-2.5 flex justify-end bg-white border-t border-[var(--border-soft)]">
                    <span className="inline-block px-3 py-1 rounded-lg text-[11px] font-extrabold text-white bg-[image:var(--grad-button)] shadow-xs">
                      {formButtonText || 'Explore Platform'} →
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Active Visibility Checkbox */}
          <div className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--border-soft)] bg-[var(--card-tint-1)]/50">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={formIsActive}
                onChange={(e) => setFormIsActive(e.target.checked)}
                className="w-4 h-4 accent-[var(--primary)]"
              />
              <span className="text-sm font-bold text-[var(--text-dark)] dark:text-neutral-300">
                Active (Visible on {activeSpec.label})
              </span>
            </label>
            <span className="text-[11px] font-semibold text-[var(--text-body)]">
              {activeSpec.recommendedSize}
            </span>
          </div>

          {/* Sticky action buttons flush with dialog bottom edge */}
          <div className="sticky -bottom-5 bg-white dark:bg-neutral-900 -mx-6 -mb-5 px-6 py-4 border-t border-[var(--border-soft)] dark:border-white/10 flex items-center justify-end gap-2.5 z-20">
            <Button
              type="button"
              variant="outline"
              onClick={closeFormModal}
              disabled={formSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={formSubmitting}>
              {modalMode === 'edit' ? 'Save Changes' : 'Upload & Save Banner'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* DELETE CONFIRMATION MODAL */}
      <Dialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Delete Banner"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-neutral-700 dark:text-neutral-300">
            Are you sure you want to delete banner &ldquo;
            <strong className="text-[var(--text-dark)] dark:text-white">
              {selectedBanner?.title}
            </strong>
            &rdquo;? This will remove the image from Supabase Storage and remove the record permanently.
          </p>
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              variant="outline"
              onClick={() => setIsDeleteOpen(false)}
              disabled={formSubmitting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteBanner}
              isLoading={formSubmitting}
            >
              Delete
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
