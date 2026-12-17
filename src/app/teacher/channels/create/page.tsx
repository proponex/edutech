'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/client';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Image as ImageIcon,
  Search,
  Sparkles,
  Tv,
  GraduationCap,
  Globe,
  BookOpen,
  Layers,
  AlertCircle,
  Loader2
} from 'lucide-react';
import {
  TeacherService,
  DEFAULT_LANGUAGES,
} from '@/lib/teacher-service';
import { ClassItem, BoardItem, ReferenceSubjectItem } from '@/types';

const TOTAL_STEPS = 5;

export default function CreateChannelPage() {
  const router = useRouter();
  const supabase = createClient();

  // Wizard Step (1 - 5) + Review Modal / State (Step 6)
  const [currentStep, setCurrentStep] = useState(1);
  const [isReviewing, setIsReviewing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdChannelId, setCreatedChannelId] = useState<string | null>(null);
  const [teacherId, setTeacherId] = useState<string | null>(null);

  // Available Reference Options
  const [availableClasses, setAvailableClasses] = useState<ClassItem[]>([]);
  const [availableBoards, setAvailableBoards] = useState<BoardItem[]>([]);
  const [availableSubjects, setAvailableSubjects] = useState<ReferenceSubjectItem[]>([]);

  // Form State
  const [channelName, setChannelName] = useState('');
  const [channelDescription, setChannelDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedSpecializations, setSelectedSpecializations] = useState<string[]>([]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(['English', 'Tamil']);
  const [selectedBoardIds, setSelectedBoardIds] = useState<string[]>([]);

  // Search filter states
  const [specializationSearch, setSpecializationSearch] = useState('');
  const [customSpecialization, setCustomSpecialization] = useState('');

  // Initial Auth & Reference Data
  useEffect(() => {
    let isMounted = true;
    async function initData() {
      try {
        setLoading(true);
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.push('/');
          return;
        }
        if (isMounted) setTeacherId(user.id);

        const [clsList, brdList, subjList] = await Promise.all([
          TeacherService.getClasses(),
          TeacherService.getBoards(),
          TeacherService.getReferenceSubjects(),
        ]);

        if (isMounted) {
          setAvailableClasses(clsList);
          setAvailableBoards(brdList);
          setAvailableSubjects(subjList);
        }
      } catch (err: unknown) {
        console.error('Error loading reference data', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    initData();
    return () => {
      isMounted = false;
    };
  }, [router, supabase]);

  // Specialization Filter
  const filteredSubjects = useMemo(() => {
    if (!specializationSearch.trim()) return availableSubjects;
    return availableSubjects.filter(s =>
      s.name.toLowerCase().includes(specializationSearch.toLowerCase())
    );
  }, [availableSubjects, specializationSearch]);

  // Toggle Handlers
  const selectClass = (id: string) => {
    setSelectedClassId(id);
  };

  const toggleSpecialization = (name: string) => {
    setSelectedSpecializations(prev =>
      prev.includes(name) ? prev.filter(s => s !== name) : [...prev, name]
    );
  };

  const addCustomSpecialization = () => {
    const trimmed = customSpecialization.trim();
    if (trimmed && !selectedSpecializations.includes(trimmed)) {
      setSelectedSpecializations(prev => [...prev, trimmed]);
      setCustomSpecialization('');
    }
  };

  const toggleLanguage = (lang: string) => {
    setSelectedLanguages(prev =>
      prev.includes(lang) ? prev.filter(l => l !== lang) : [...prev, lang]
    );
  };

  const toggleBoard = (id: string) => {
    setSelectedBoardIds(prev =>
      prev.includes(id) ? prev.filter(b => b !== id) : [...prev, id]
    );
  };

  // Step Validation (ONE CHANNEL = EXACTLY ONE CLASS)
  const canProceedFromStep = (step: number): boolean => {
    switch (step) {
      case 1:
        return channelName.trim().length >= 3 && channelDescription.trim().length >= 10;
      case 2:
        return !!selectedClassId;
      case 3:
        return selectedSpecializations.length > 0;
      case 4:
        return selectedLanguages.length > 0;
      case 5:
        return selectedBoardIds.length > 0;
      default:
        return true;
    }
  };

  const handleNext = () => {
    setErrorMsg(null);
    if (!canProceedFromStep(currentStep)) {
      if (currentStep === 1) {
        setErrorMsg('Please enter a channel name (min 3 characters) and description (min 10 characters).');
      } else if (currentStep === 2) {
        setErrorMsg('Please select exactly one class for this channel.');
      } else if (currentStep === 3) {
        setErrorMsg('Please select at least one subject specialization.');
      } else if (currentStep === 4) {
        setErrorMsg('Please select at least one teaching language.');
      } else if (currentStep === 5) {
        setErrorMsg('Please select at least one education board.');
      }
      return;
    }

    if (currentStep < TOTAL_STEPS) {
      setCurrentStep(prev => prev + 1);
    } else {
      setIsReviewing(true);
    }
  };

  const handleBack = () => {
    setErrorMsg(null);
    if (isReviewing) {
      setIsReviewing(false);
    } else if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
    } else {
      router.push('/teacher');
    }
  };

  // Image Upload helper (file to base64 preview)
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check file size (max 3MB)
    if (file.size > 3 * 1024 * 1024) {
      setErrorMsg('Image size should be less than 3MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPhotoUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Submission
  const handleCreateChannel = async () => {
    if (!teacherId) {
      setErrorMsg('User session not found. Please log in again.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const channel = await TeacherService.createChannel({
        teacherId,
        name: channelName.trim(),
        description: channelDescription.trim(),
        photoUrl: photoUrl || null,
        classId: selectedClassId,
        classIds: [selectedClassId],
        boardIds: selectedBoardIds,
        specializations: selectedSpecializations,
        languages: selectedLanguages,
      });

      setCreatedChannelId(channel.id);
    } catch (err: unknown) {
      console.error('Channel creation failed', err);
      setErrorMsg((err as Error).message || 'Failed to create channel. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Loading screen
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-neutral-100">
        <Header />
        <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-20 text-center">
          <Loader2 className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-3" />
          <p className="text-xs font-bold text-neutral-600 dark:text-neutral-400">Loading channel creation wizard...</p>
        </main>
      </div>
    );
  }

  // Success screen
  if (createdChannelId) {
    return (
      <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-neutral-100">
        <Header />
        <main className="flex-1 flex items-center justify-center p-6">
          <Card className="max-w-lg w-full text-center p-8">
            <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 rounded-2xl border border-[var(--border-soft)] shadow-sm flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h1 className="page-title-lilita text-3xl text-[var(--text-dark)] dark:text-white mb-2">
              Channel Created Successfully!
            </h1>
            <p className="page-body dark:text-neutral-400 text-sm mb-6">
              Your channel <span className="font-ui font-semibold text-emerald-700 dark:text-emerald-400">{channelName}</span> is now ready. You can start creating and structuring your curriculum with Videos, Quizzes, and Homework.
            </p>

            <div className="p-4 bg-white dark:bg-neutral-800/60 rounded-xl border border-[var(--border-soft)] dark:border-white/10 text-left mb-6 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400 font-semibold">Class:</span>
                <span className="font-bold text-[var(--text-dark)] dark:text-neutral-100">
                  {availableClasses.find(c => c.id === selectedClassId)?.name || 'Class Assigned'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400 font-semibold">Boards:</span>
                <span className="font-bold text-[var(--text-dark)] dark:text-neutral-100">
                  {selectedBoardIds.length} boards selected
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400 font-semibold">Specialization:</span>
                <span className="font-bold text-[var(--text-dark)] dark:text-neutral-100">
                  {selectedSpecializations.slice(0, 3).join(', ')}
                  {selectedSpecializations.length > 3 && ` +${selectedSpecializations.length - 3}`}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                asChild
                className="flex-1 py-6"
              >
                <Link href={`/teacher/channels/${createdChannelId}`}>
                  Go to Channel
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="py-6"
              >
                <Link href="/teacher">Teacher Dashboard</Link>
              </Button>
            </div>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col dashboard-background text-[var(--text-dark)] dark:text-neutral-100 font-sans">
      <Header />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10">
        {/* Top Navigation & Title */}
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center text-sm font-bold text-[var(--text-dark)] dark:text-neutral-300 hover:text-[var(--primary)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            {isReviewing ? 'Edit Details' : currentStep === 1 ? 'Cancel' : 'Back'}
          </button>
          <span className="text-xs font-extrabold uppercase tracking-wide px-3 py-1 bg-[var(--card-tint-1)] dark:bg-neutral-900 text-[var(--text-dark)] dark:text-neutral-200 rounded-xl border border-[var(--border-soft)] shadow-xs">
            {isReviewing ? 'Final Review' : `Step ${currentStep} of ${TOTAL_STEPS}`}
          </span>
        </div>

        {/* Wizard Progress Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between relative">
            <div className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-[var(--primary)]/20 w-full z-0" />
            <div
              className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-[image:var(--grad-button)] transition-all duration-300 z-0"
              style={{
                width: isReviewing ? '100%' : `${((currentStep - 1) / (TOTAL_STEPS - 1)) * 100}%`
              }}
            />

            {[1, 2, 3, 4, 5].map(stepNum => {
              const isCompleted = stepNum < currentStep || isReviewing;
              const isCurrent = stepNum === currentStep && !isReviewing;

              return (
                <div
                  key={stepNum}
                  className={`relative z-10 w-9 h-9 rounded-xl border border-[var(--border-soft)] flex items-center justify-center font-extrabold text-xs transition-all ${
                    isCompleted
                      ? 'bg-[image:var(--grad-button)] text-white border-transparent shadow-xs'
                      : isCurrent
                      ? 'bg-[var(--primary)] text-white border-transparent shadow-[0_6px_16px_-4px_var(--glow)]'
                      : 'bg-[var(--card-bg)] dark:bg-[#2A1068] text-[var(--text-body)]'
                  }`}
                >
                  {isCompleted ? <Check className="w-4 h-4" /> : stepNum}
                </div>
              );
            })}
          </div>

          <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mt-2 px-1">
            <span>Details</span>
            <span>Class</span>
            <span>Subject</span>
            <span>Language</span>
            <span>Boards</span>
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-950/30 rounded-xl border border-red-200 shadow-xs flex items-start gap-3 text-red-700 dark:text-red-400 text-sm font-semibold">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="flex-1">{errorMsg}</div>
          </div>
        )}

        {/* Form Container */}
        <Card>
          <CardContent className="p-6 sm:p-8">
            {/* STEP 1: CHANNEL DETAILS */}
            {currentStep === 1 && !isReviewing && (
              <div className="space-y-6">
                <div>
                  <h2 className="section-heading-fredoka text-2xl tracking-tight text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                    <Tv className="w-6 h-6 text-[var(--primary)]" />
                    <span>Channel <span className="funky">Details</span></span>
                  </h2>
                  <p className="font-subheading font-medium text-sm text-[var(--text-body)] dark:text-neutral-400 mt-1">
                    Set up your educational channel brand identity for students and parents.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="channelName">
                      Channel Name <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="channelName"
                      placeholder="e.g. Physics with Karthi, Concept Mathematics"
                      value={channelName}
                      onChange={e => setChannelName(e.target.value)}
                      className="h-12 text-base"
                    />
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">
                      Choose a descriptive name that students can easily recognise.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="channelDesc">
                      Channel Description <span className="text-red-500">*</span>
                    </Label>
                    <Textarea
                      id="channelDesc"
                      rows={4}
                      placeholder="Explain what you teach, your teaching methodology, experience, and the curriculum covered..."
                      value={channelDescription}
                      onChange={e => setChannelDescription(e.target.value)}
                      className="text-sm leading-relaxed"
                    />
                  </div>

                  <div className="space-y-2 pt-2">
                    <Label>
                      Profile / Channel Photo
                    </Label>
                    <div className="flex items-center gap-5">
                      <div className="relative w-20 h-20 overflow-hidden bg-[var(--card-tint-1)] dark:bg-neutral-800 rounded-2xl border border-[var(--border-soft)] flex items-center justify-center shrink-0">
                        {photoUrl ? (
                          <Image
                            src={photoUrl}
                            alt="Channel Preview"
                            fill
                            className="object-cover"
                            unoptimized
                          />
                        ) : (
                          <ImageIcon className="w-8 h-8 text-[var(--text-dark)] dark:text-neutral-300" />
                        )}
                      </div>
                      <div className="flex-1 space-y-2">
                        <label className="inline-block cursor-pointer">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoUpload}
                            className="hidden"
                          />
                          <span className="inline-flex items-center px-4 py-2 text-xs font-extrabold uppercase tracking-wide bg-white dark:bg-neutral-800 hover:bg-[var(--card-tint-1)] text-[var(--text-dark)] dark:text-neutral-200 transition-colors rounded-xl border border-[var(--border-soft)] shadow-sm">
                            Upload Photo
                          </span>
                        </label>
                        <p className="text-xs text-neutral-600 dark:text-neutral-400">
                          Recommended: 400x400 JPG, PNG or WEBP (max 3MB).
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: WHICH CLASS IS THIS CHANNEL FOR? (ONE CHANNEL = ONE CLASS) */}
            {currentStep === 2 && !isReviewing && (
              <div className="space-y-6">
                <div>
                  <h2 className="section-heading-fredoka text-2xl tracking-tight text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                    <GraduationCap className="w-6 h-6 text-[var(--primary)]" />
                    <span>Which <span className="funky">class</span> is this channel for?</span>
                  </h2>
                  <p className="font-subheading font-medium text-sm text-[var(--text-body)] dark:text-neutral-400 mt-1">
                    Select exactly one class. Each channel is dedicated to a single class.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {availableClasses.map(cls => {
                    const isSelected = selectedClassId === cls.id;
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => selectClass(cls.id)}
                        className={`p-4 text-left rounded-xl border border-[var(--border-soft)] transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'bg-[image:var(--grad-card)] border-[var(--primary)] dark:bg-[#3B1590] shadow-[0_6px_18px_-4px_var(--glow)]'
                            : 'bg-[var(--card-bg)] dark:bg-[#2A1068] shadow-sm hover:bg-[var(--card-tint-1)]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">Class</span>
                          <div
                            className={`w-5 h-5 rounded-lg border border-[var(--border-soft)] flex items-center justify-center text-xs transition-colors ${
                              isSelected
                                ? 'bg-[image:var(--grad-button)] text-white border-transparent'
                                : 'bg-white dark:bg-neutral-800'
                            }`}
                          >
                            {isSelected && <div className="w-2 h-2 bg-white" />}
                          </div>
                        </div>
                        <span className="font-ui font-semibold text-sm text-[var(--text-dark)] dark:text-white">
                          {cls.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedClassId && (
                  <div className="pt-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                    Selected: <span className="text-[var(--text-dark)] dark:text-white font-extrabold">{availableClasses.find(c => c.id === selectedClassId)?.name}</span>
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: SPECIALIZATION */}
            {currentStep === 3 && !isReviewing && (
              <div className="space-y-6">
                <div>
                  <h2 className="section-heading-fredoka text-2xl tracking-tight text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                    <BookOpen className="w-6 h-6 text-[var(--primary)]" />
                    <span>What are you <span className="funky">specialized</span> in?</span>
                  </h2>
                  <p className="font-subheading font-medium text-sm text-[var(--text-body)] dark:text-neutral-400 mt-1">
                    Search and pick your subject specializations. You can choose multiple subjects.
                  </p>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dark)] dark:text-neutral-400 z-10" />
                  <Input
                    placeholder="Search subject (e.g. Physics, Mathematics, Science)..."
                    value={specializationSearch}
                    onChange={e => setSpecializationSearch(e.target.value)}
                    className="pl-10 h-11 text-sm"
                  />
                </div>

                {/* Selected Specializations Chips */}
                {selectedSpecializations.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1 pb-2">
                    {selectedSpecializations.map(spec => (
                      <Badge
                        key={spec}
                        className="bg-[var(--card-tint-1)] dark:bg-neutral-800 text-[var(--text-dark)] dark:text-white rounded-xl border border-[var(--border-soft)] px-3 py-1 text-xs font-bold flex items-center gap-1.5"
                      >
                        {spec}
                        <button
                          type="button"
                          onClick={() => toggleSpecialization(spec)}
                          className="hover:text-red-600 text-[var(--text-dark)] dark:text-neutral-300 text-sm leading-none font-bold"
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}

                {/* Subject Options Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1 pb-1">
                  {filteredSubjects.map(sub => {
                    const isSelected = selectedSpecializations.includes(sub.name);
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => toggleSpecialization(sub.name)}
                        className={`p-3 text-left rounded-xl border border-[var(--border-soft)] text-sm font-bold transition-all flex items-center justify-between ${
                          isSelected
                            ? 'bg-[image:var(--grad-button)] text-white shadow-[0_6px_16px_-4px_var(--glow)]'
                            : 'bg-[var(--card-bg)] dark:bg-[#2A1068] text-[var(--text-dark)] dark:text-white hover:bg-[var(--card-tint-1)]'
                        }`}
                      >
                        <span className="truncate">{sub.name}</span>
                        {isSelected && <Check className="w-4 h-4 shrink-0 ml-1" />}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Subject Addition */}
                <div className="pt-3 border-t border-[var(--border-soft)] dark:border-white/10">
                  <Label className="text-xs font-bold text-neutral-600 dark:text-neutral-400 block mb-1.5">
                    Can&apos;t find your subject? Add custom subject:
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="e.g. Robotics, Vedic Maths, Astronomy"
                      value={customSpecialization}
                      onChange={e => setCustomSpecialization(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomSpecialization();
                        }
                      }}
                      className="h-10 text-sm"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={addCustomSpecialization}
                      className="font-bold h-10"
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: TEACHING LANGUAGE */}
            {currentStep === 4 && !isReviewing && (
              <div className="space-y-6">
                <div>
                  <h2 className="section-heading-fredoka text-2xl tracking-tight text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                    <Globe className="w-6 h-6 text-[var(--primary)]" />
                    <span>What <span className="funky">language</span> do you teach in?</span>
                  </h2>
                  <p className="font-subheading font-medium text-sm text-[var(--text-body)] dark:text-neutral-400 mt-1">
                    Select your medium(s) of instruction. You can select multiple languages.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {DEFAULT_LANGUAGES.map(lang => {
                    const isSelected = selectedLanguages.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleLanguage(lang)}
                        className={`p-4 text-left rounded-xl border border-[var(--border-soft)] transition-all flex items-center justify-between ${
                          isSelected
                            ? 'bg-[image:var(--grad-card)] border-[var(--primary)] dark:bg-[#3B1590] shadow-[0_6px_18px_-4px_var(--glow)]'
                            : 'bg-[var(--card-bg)] dark:bg-[#2A1068] shadow-sm hover:bg-[var(--card-tint-1)]/50'
                        }`}
                      >
                        <span className="font-ui font-semibold text-sm text-[var(--text-dark)] dark:text-white">
                          {lang}
                        </span>
                        <div
                          className={`w-5 h-5 rounded-lg border border-[var(--border-soft)] flex items-center justify-center text-xs ${
                            isSelected
                              ? 'bg-[image:var(--grad-button)] text-white border-transparent'
                              : 'bg-white dark:bg-neutral-800'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 5: BOARDS */}
            {currentStep === 5 && !isReviewing && (
              <div className="space-y-6">
                <div>
                  <h2 className="section-heading-fredoka text-2xl tracking-tight text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                    <Layers className="w-6 h-6 text-[var(--primary)]" />
                    <span>Which <span className="funky">boards</span> do you teach?</span>
                  </h2>
                  <p className="font-subheading font-medium text-sm text-[var(--text-body)] dark:text-neutral-400 mt-1">
                    Select the educational boards you cater to. Select all that apply.
                  </p>
                </div>

                <div className="space-y-3">
                  {availableBoards.map(brd => {
                    const isSelected = selectedBoardIds.includes(brd.id);
                    return (
                      <button
                        key={brd.id}
                        type="button"
                        onClick={() => toggleBoard(brd.id)}
                        className={`w-full p-4 text-left rounded-xl border border-[var(--border-soft)] transition-all flex items-center justify-between ${
                          isSelected
                            ? 'bg-[image:var(--grad-card)] border-[var(--primary)] dark:bg-[#3B1590] shadow-[0_6px_18px_-4px_var(--glow)]'
                            : 'bg-[var(--card-bg)] dark:bg-[#2A1068] shadow-sm hover:bg-[var(--card-tint-1)]/50'
                        }`}
                      >
                        <div>
                          <div className="font-ui font-semibold text-base text-[var(--text-dark)] dark:text-white">
                            {brd.name}
                          </div>
                          <div className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 mt-0.5">
                            Code: {brd.code}
                          </div>
                        </div>
                        <div
                          className={`w-6 h-6 rounded-lg border border-[var(--border-soft)] flex items-center justify-center text-xs ${
                            isSelected
                              ? 'bg-[image:var(--grad-button)] text-white border-transparent'
                              : 'bg-white dark:bg-neutral-800'
                          }`}
                        >
                          {isSelected && <Check className="w-4 h-4" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* FINAL REVIEW SCREEN */}
            {isReviewing && (
              <div className="space-y-6">
                <div>
                  <h2 className="section-heading-fredoka text-2xl tracking-tight text-[var(--text-dark)] dark:text-white flex items-center gap-2">
                    <Sparkles className="w-6 h-6 text-[var(--primary)]" />
                    <span>Review &amp; <span className="funky">Confirm</span> Channel</span>
                  </h2>
                  <p className="font-subheading font-medium text-sm text-[var(--text-body)] dark:text-neutral-400 mt-1">
                    Please double-check your channel information before publishing.
                  </p>
                </div>

                <div className="space-y-4 neo-card-secondary p-5">
                  {/* Channel Header Review */}
                  <div className="flex items-center gap-4 pb-4 border-b border-[var(--border-soft)] dark:border-white/10">
                    <div className="relative w-16 h-16 overflow-hidden bg-[var(--card-tint-1)] dark:bg-neutral-800 flex items-center justify-center shrink-0 rounded-2xl border border-[var(--border-soft)]">
                      {photoUrl ? (
                        <Image
                          src={photoUrl}
                          alt={channelName}
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <Tv className="w-7 h-7 text-[var(--text-dark)] dark:text-neutral-200" />
                      )}
                    </div>
                    <div>
                      <h3 className="card-title-fredoka text-lg tracking-tight text-[var(--text-dark)] dark:text-white">
                        {channelName}
                      </h3>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 mt-0.5">
                        {channelDescription}
                      </p>
                    </div>
                  </div>

                  {/* Class */}
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 block mb-1.5">
                      Class
                    </span>
                    <div>
                      {selectedClassId ? (
                        <Badge variant="secondary" className="text-xs font-bold px-3 py-1 bg-[var(--card-tint-1)] dark:bg-neutral-800 text-[var(--text-dark)] dark:text-white">
                          {availableClasses.find(c => c.id === selectedClassId)?.name}
                        </Badge>
                      ) : (
                        <span className="text-xs text-neutral-400">None selected</span>
                      )}
                    </div>
                  </div>

                  {/* Specializations */}
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 block mb-1.5">
                      Specializations
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedSpecializations.map(spec => (
                        <Badge key={spec} className="bg-[image:var(--grad-pill)] text-white text-xs">
                          {spec}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Languages */}
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 block mb-1.5">
                      Medium of Instruction
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedLanguages.map(l => (
                        <Badge key={l} variant="outline" className="text-xs">
                          {l}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Boards */}
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-500 block mb-1.5">
                      Boards
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {availableBoards
                        .filter(b => selectedBoardIds.includes(b.id))
                        .map(b => (
                          <Badge key={b.id} variant="secondary" className="text-xs">
                            {b.name}
                          </Badge>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Navigation Buttons */}
            <div className="mt-8 pt-6 border-t border-[var(--border-soft)] dark:border-white/10 flex items-center justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={submitting}
                className="px-5 h-11"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>

              {!isReviewing ? (
                <Button
                  type="button"
                  onClick={handleNext}
                  className="px-6 h-11"
                >
                  {currentStep === TOTAL_STEPS ? 'Review' : 'Next'}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleCreateChannel}
                  disabled={submitting}
                  className="px-8 h-11"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating Channel...
                    </>
                  ) : (
                    <>
                      Create Channel
                      <Sparkles className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
