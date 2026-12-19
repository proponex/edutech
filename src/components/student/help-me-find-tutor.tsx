'use client';

import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sparkles,
  Clock,
  Radio,
  Languages,
  GraduationCap,
  Building2,
  BookOpen,
  RotateCcw,
  Check,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { ClassItem, BoardItem } from '@/types';

export interface TutorFinderFilters {
  dailyStudyTime: string;
  preferredLanguage: string;
  classId: string;
  className: string;
  boardId: string;
  boardName: string;
  languageWantedToLearn: string;
}

interface HelpMeFindMyTutorProps {
  allClasses: ClassItem[];
  allBoards: BoardItem[];
  currentFilters: Partial<TutorFinderFilters>;
  onFilterChange: (filters: TutorFinderFilters) => void;
  compact?: boolean;
}

const STUDY_TIMES = ['< 1 hr', '1–2 hrs', '2–3 hrs', '3+ hrs'];
const TUTOR_LANGUAGES = ['English', 'Tamil', 'Hindi', 'Marathi', 'Hinglish'];
const LEARN_LANGUAGES = ['English', 'Hindi', 'Sanskrit', 'French', 'German', 'Spanish', 'Tamil'];

export function HelpMeFindMyTutor({
  allClasses,
  allBoards,
  currentFilters,
  onFilterChange,
  compact = false,
}: HelpMeFindMyTutorProps) {
  const [dailyStudyTime, setDailyStudyTime] = useState<string>(currentFilters.dailyStudyTime || '1–2 hrs');
  const [preferredLanguage, setPreferredLanguage] = useState<string>(currentFilters.preferredLanguage || 'English');
  const [classId, setClassId] = useState<string>(currentFilters.classId || (allClasses[0]?.id || ''));
  const [boardId, setBoardId] = useState<string>(currentFilters.boardId || (allBoards[0]?.id || ''));
  const [languageWantedToLearn, setLanguageWantedToLearn] = useState<string>(currentFilters.languageWantedToLearn || 'English');

  const [activeStep, setActiveStep] = useState<number>(0);

  const applyChanges = (updates: Partial<TutorFinderFilters>) => {
    const updatedClassId = updates.classId ?? classId;
    const updatedBoardId = updates.boardId ?? boardId;
    const updatedClassName = allClasses.find((c) => c.id === updatedClassId)?.name || '';
    const updatedBoardName = allBoards.find((b) => b.id === updatedBoardId)?.name || '';

    const newFilters: TutorFinderFilters = {
      dailyStudyTime: updates.dailyStudyTime ?? dailyStudyTime,
      preferredLanguage: updates.preferredLanguage ?? preferredLanguage,
      classId: updatedClassId,
      className: updatedClassName,
      boardId: updatedBoardId,
      boardName: updatedBoardName,
      languageWantedToLearn: updates.languageWantedToLearn ?? languageWantedToLearn,
    };

    onFilterChange(newFilters);
  };

  const handleReset = () => {
    const defaultClassId = allClasses[0]?.id || '';
    const defaultBoardId = allBoards[0]?.id || '';
    setDailyStudyTime('1–2 hrs');
    setPreferredLanguage('English');
    setClassId(defaultClassId);
    setBoardId(defaultBoardId);
    setLanguageWantedToLearn('English');
    setActiveStep(0);

    applyChanges({
      dailyStudyTime: '1–2 hrs',
      preferredLanguage: 'English',
      classId: defaultClassId,
      boardId: defaultBoardId,
      languageWantedToLearn: 'English',
    });
  };

  const steps = [
    {
      id: 'daily_study_time',
      title: 'Daily Study Time',
      subtitle: 'How much time do you plan to study outside school?',
      icon: Clock,
    },
    {
      id: 'preferred_tutor_language',
      title: 'Preferred Tutor Language',
      subtitle: 'In which language would you like the tutor to explain concepts?',
      icon: Languages,
    },
    {
      id: 'class',
      title: 'Your Class / Grade',
      subtitle: 'Select your current academic standard (Class 1 – 12)',
      icon: GraduationCap,
    },
    {
      id: 'board',
      title: 'Education Board',
      subtitle: 'Select your school syllabus pattern',
      icon: Building2,
    },
    {
      id: 'language_wanted_to_learn',
      title: 'Language Wanted to Learn',
      subtitle: 'Specific target language or focus subject',
      icon: BookOpen,
    },
  ];

  const currentStep = steps[activeStep];
  const StepIcon = currentStep.icon;

  return (
    <Card className="neo-container">
      <CardContent className="p-6 sm:p-8 space-y-6">
        {/* Header with Title & Reset Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge className="text-xs uppercase tracking-wider font-extrabold bg-[#FFEDD5] text-[#EA580C] border border-[#FED7AA]">
                Smart Tutor Match
              </Badge>
              <span className="text-xs font-semibold text-[#6B7280]">
                Question {activeStep + 1} of {steps.length}
              </span>
            </div>
            <h2 className="section-heading-fredoka text-2xl sm:text-3xl text-[#1F2937] tracking-tight flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#F97316]" />
              <span>Help Me Find My <span className="funky">Tutor</span></span>
            </h2>
            <p className="font-subheading font-medium text-xs sm:text-sm text-[#475569]">
              Answer 5 quick preferences to find teacher channels tailored to your exact learning needs.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleReset}
            className="text-xs flex items-center gap-1.5 self-start sm:self-center"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset All
          </Button>
        </div>

        {/* Step Progress Pills */}
        <div className="grid grid-cols-5 gap-2 w-full">
          {steps.map((st, idx) => {
            const isDone = idx < activeStep;
            const isCurrent = idx === activeStep;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setActiveStep(idx)}
                className={`h-2.5 rounded-full border transition-all cursor-pointer ${isCurrent
                    ? 'bg-[#EA580C] border-[#EA580C]'
                    : isDone
                      ? 'bg-[#FB923C] border-[#F97316]'
                      : 'bg-[#FFF7ED] border-[#E5E7EB]'
                  }`}
                title={`Go to Question ${idx + 1}: ${st.title}`}
              />
            );
          })}
        </div>

        {/* Active Question Box */}
        <div className="neo-card-secondary p-5 sm:p-6 bg-white space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl border border-[#FED7AA] bg-[#FFEDD5] text-[#EA580C] flex items-center justify-center shrink-0">
              <StepIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="card-title-fredoka text-base sm:text-lg text-[#1F2937]">
                {currentStep.title}
              </h3>
              <p className="page-body text-xs">
                {currentStep.subtitle}
              </p>
            </div>
          </div>

          {/* Options Renderer based on active question */}
          <div className="pt-2">
            {/* 1. Daily Study Time */}
            {activeStep === 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {STUDY_TIMES.map((time) => {
                  const isSelected = dailyStudyTime === time;
                  return (
                    <button
                      key={time}
                      type="button"
                      onClick={() => {
                        setDailyStudyTime(time);
                        applyChanges({ dailyStudyTime: time });
                      }}
                      className={`p-3.5 rounded-xl border text-sm font-extrabold transition-all cursor-pointer flex items-center justify-between ${isSelected
                          ? 'bg-[#F97316] border-[#EA580C] text-white shadow-xs'
                          : 'bg-white border-[#E5E7EB] text-[#1F2937] hover:bg-[#FFF7ED] hover:border-[#FED7AA] shadow-xs'
                        }`}
                    >
                      <span>{time}</span>
                      {isSelected && <Check className="w-4 h-4 text-white" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 2. Preferred Tutor Language */}
            {activeStep === 1 && (
              <div className="flex flex-wrap gap-2.5">
                {TUTOR_LANGUAGES.map((lang) => {
                  const isSelected = preferredLanguage.toLowerCase() === lang.toLowerCase();
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        setPreferredLanguage(lang);
                        applyChanges({ preferredLanguage: lang });
                      }}
                      className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center gap-2 ${isSelected
                          ? 'bg-[#F97316] border-[#EA580C] text-white shadow-xs'
                          : 'bg-white border-[#E5E7EB] text-[#1F2937] hover:bg-[#FFF7ED] hover:border-[#FED7AA] shadow-xs'
                        }`}
                    >
                      <span>{lang}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 3. Class (Class 1 to 12) */}
            {activeStep === 2 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 gap-2">
                {allClasses
                  .slice()
                  .sort((a, b) => a.display_order - b.display_order)
                  .map((cls) => {
                    const isSelected = classId === cls.id;
                    const shortName = cls.name.replace('Class ', 'C');
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => {
                          setClassId(cls.id);
                          applyChanges({ classId: cls.id });
                        }}
                        className={`py-2 px-1.5 rounded-xl border text-xs font-extrabold transition-all cursor-pointer text-center truncate ${isSelected
                            ? 'bg-[#F97316] border-[#EA580C] text-white shadow-xs'
                            : 'bg-white border-[#E5E7EB] text-[#1F2937] hover:bg-[#FFF7ED] hover:border-[#FED7AA]'
                          }`}
                        title={cls.name}
                      >
                        {cls.name === 'Kindergarten' ? 'KG' : shortName}
                      </button>
                    );
                  })}
              </div>
            )}

            {/* 4. Board */}
            {activeStep === 3 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {allBoards.map((b) => {
                  const isSelected = boardId === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setBoardId(b.id);
                        applyChanges({ boardId: b.id });
                      }}
                      className={`p-3.5 rounded-xl border text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center justify-between text-left ${isSelected
                          ? 'bg-[#F97316] border-[#EA580C] text-white shadow-xs'
                          : 'bg-white border-[#E5E7EB] text-[#1F2937] hover:bg-[#FFF7ED] hover:border-[#FED7AA] shadow-xs'
                        }`}
                    >
                      <div className="truncate">
                        <span className="block truncate">{b.name}</span>
                        {b.code && (
                          <span className="text-[11px] opacity-75 font-mono">{b.code}</span>
                        )}
                      </div>
                      {isSelected && <Check className="w-4 h-4 shrink-0 text-white ml-2" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 5. Language Wanted to Learn */}
            {activeStep === 4 && (
              <div className="flex flex-wrap gap-2.5">
                {LEARN_LANGUAGES.map((lang) => {
                  const isSelected = languageWantedToLearn.toLowerCase() === lang.toLowerCase();
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        setLanguageWantedToLearn(lang);
                        applyChanges({ languageWantedToLearn: lang });
                      }}
                      className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-extrabold transition-all cursor-pointer flex items-center gap-2 ${isSelected
                          ? 'bg-[#F97316] border-[#EA580C] text-white shadow-xs'
                          : 'bg-white border-[#E5E7EB] text-[#1F2937] hover:bg-[#FFF7ED] hover:border-[#FED7AA] shadow-xs'
                        }`}
                    >
                      <span>{lang}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Wizard Navigation: Back & Next */}
          <div className="flex items-center justify-between pt-3 border-t border-[#E5E7EB]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={activeStep === 0}
              onClick={() => setActiveStep((prev) => Math.max(0, prev - 1))}
              className="text-xs flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </Button>

            <span className="text-xs text-[#6B7280] hidden sm:inline">
              Selected: <strong className="text-[#1F2937]">{allClasses.find((c) => c.id === classId)?.name || 'Class'}</strong> •{' '}
              <strong className="text-[#1F2937]">{preferredLanguage}</strong>
            </span>

            {activeStep < steps.length - 1 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => setActiveStep((prev) => Math.min(steps.length - 1, prev + 1))}
                className="text-xs flex items-center gap-1"
              >
                Next Step
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const target = document.getElementById('results-section');
                  if (target) target.scrollIntoView({ behavior: 'smooth' });
                }}
                className="text-xs flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                View Matched Tutors
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
