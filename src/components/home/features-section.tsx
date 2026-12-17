'use client';

import React from 'react';
import Image from 'next/image';
import {
  Video,
  BarChart3,
  Layers,
  Users2,
  FileCheck2,
  Sparkles,
  Clock,
  BookOpen,
  Award,
} from 'lucide-react';

const ASSETS = {
  hdVideoLesson: '/images/hd_video_lesson_transparent.png',
  stackedBooksMini: '/images/hero_books_transparent.png',
};

export function FeaturesSection() {
  return (
    <section className="scroll-mt-24 pt-20 lg:pt-28 pb-0 relative overflow-hidden" id="features">

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 pb-4">
        <div className="text-center max-w-3xl mx-auto mb-16 lg:mb-20 space-y-4">
          <div className="landing-eyebrow inline-flex items-center gap-2 px-4 py-1.5 rounded-full badge-verified text-xs uppercase tracking-wider border shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>EVERYTHING YOU NEED</span>
          </div>
          <h2 className="text-[var(--text-dark)]">
            Built for Students, Parents &amp; <span className="funky heading-accent-grad">Teachers</span>
          </h2>
          <p className="landing-subheading">
            Every feature is designed around the real needs of K–12 learners — from watching lessons and practising quizzes to parents tracking progress at a glance.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-7 lg:gap-8">
          {/* Feature Card 1: HD Video Lessons with 3D Realistic Study Illustration */}
          <div className="md:col-span-12 lg:col-span-8 neo-container overflow-hidden p-8 sm:p-10 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:border-[var(--primary-light)] hover:shadow-[0_14px_32px_var(--glow)] group">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center mb-8">
              <div className="sm:col-span-8 space-y-4">
                <div className="w-12 h-12 rounded-xl bg-[image:var(--grad-card)] border border-[var(--border-soft)] text-[var(--primary)] flex items-center justify-center shadow-sm transition-transform duration-200">
                  <Video className="w-6 h-6 text-[var(--primary)]" />
                </div>
                <h3 className="landing-card-title text-[var(--text-dark)]">
                  Crystal-Clear HD Video Lessons
                </h3>
                <p className="landing-body">
                  Watch chapter-wise video lessons in stunning HD clarity. Pause, rewind, and replay at your own pace — with adjustable speed for focused revision before every exam.
                </p>
              </div>

              {/* 3D HD Video Lesson Illustration with 100% Transparent Background */}
              <div className="sm:col-span-4 flex justify-center">
                <div className="relative w-48 sm:w-56 aspect-[680/497] group-hover:scale-105 transition-transform duration-300">
                  <Image
                    src={ASSETS.hdVideoLesson}
                    alt="3D Educational HD Video Lesson Tablet with Play Controls and Formulas"
                    fill
                    sizes="(max-width: 640px) 192px, 224px"
                    className="object-contain drop-shadow-xl filter contrast-[1.02]"
                    unoptimized
                  />
                </div>
              </div>
            </div>

            {/* Interactive Mock Video Player Pill */}
            <div className="rounded-xl bg-[var(--input-bg)] border border-[var(--border-soft)] p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-soft)] text-xs">
                <div className="flex items-center gap-2 font-extrabold text-[var(--text-dark)]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)]" />
                  <span>Class 10 CBSE · Quadratic Equations &amp; Polynomials</span>
                </div>
                <span className="text-[11px] font-extrabold badge-verified border px-2.5 py-0.5 rounded-lg uppercase">
                  HD Lesson
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-body)]">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5 font-bold text-[var(--text-dark)]">
                    <Clock className="w-3.5 h-3.5 text-[var(--primary)]" />
                    38 mins
                  </span>
                  <span className="flex items-center gap-1.5 font-bold text-[var(--text-dark)]">
                    <BookOpen className="w-3.5 h-3.5 text-[var(--primary)]" />
                    Chapter 4
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--card-bg)] border border-[var(--border-soft)] text-[11px] font-extrabold text-[var(--text-dark)]">
                    1.25× Speed
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--card-bg)] border border-[var(--border-soft)] text-[11px] font-extrabold text-[var(--text-dark)]">
                    Crystal HD
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Feature Card 2: Dedicated Parent Dashboard */}
          <div className="md:col-span-6 lg:col-span-4 neo-container overflow-hidden p-8 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:border-[var(--primary-light)] hover:shadow-[0_14px_32px_var(--glow)] group">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[image:var(--grad-card)] border border-[var(--border-soft)] text-[var(--primary)] flex items-center justify-center shadow-sm">
                <BarChart3 className="w-6 h-6 text-[var(--primary)]" />
              </div>
              <h3 className="landing-card-title text-[var(--text-dark)]">
                Dedicated Parent Dashboard
              </h3>
              <p className="landing-body">
                Stay completely in the loop. See which chapters your child completed, how they scored on quizzes, and where they need extra support — all from one place.
              </p>
            </div>
            <div className="mt-8 p-4 rounded-xl bg-[var(--input-bg)] border border-[var(--border-soft)] shadow-sm space-y-3">
              <div className="flex items-center justify-between text-xs font-extrabold text-[var(--text-dark)]">
                <span>Weekly Study Target</span>
                <span className="text-[var(--pink)] font-black">92% Achieved</span>
              </div>
              <div className="w-full h-2.5 rounded-full overflow-hidden border border-[var(--border-soft)] progress-track">
                <div className="w-[92%] h-full progress-bar-b rounded-full" />
              </div>
              <p className="text-[11px] text-[var(--text-body)] font-medium">
                6 of 7 chapter quizzes completed this week with high accuracy.
              </p>
            </div>
          </div>

          {/* Feature Card 3: Full School Curriculum Coverage with 3D Stack Accent (IMAGE_6) */}
          <div className="md:col-span-6 lg:col-span-4 neo-container overflow-hidden p-8 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:border-[var(--primary-light)] hover:shadow-[0_14px_32px_var(--glow)] group">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-[image:var(--grad-card)] border border-[var(--border-soft)] text-[var(--primary)] flex items-center justify-center shadow-sm">
                  <Layers className="w-6 h-6 text-[var(--primary)]" />
                </div>
                <div className="relative w-14 h-14 aspect-square transition-transform duration-300 group-hover:scale-110">
                  <Image
                    src={ASSETS.stackedBooksMini}
                    alt="Stacked 3D colorful books"
                    fill
                    sizes="56px"
                    className="object-contain filter drop-shadow-md"
                    unoptimized
                  />
                </div>
              </div>
              <h3 className="landing-card-title text-[var(--text-dark)]">
                Full School Curriculum Coverage
              </h3>
              <p className="landing-body">
                All subjects, all classes — from foundational concepts to board-exam mastery. Full alignment with CBSE, ICSE, and State Board syllabi.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="px-3 py-1 rounded-lg bg-[var(--card-tint-1)] border border-[var(--border-soft)] text-xs font-extrabold text-[var(--text-dark)]">CBSE</span>
              <span className="px-3 py-1 rounded-lg bg-[var(--card-tint-1)] border border-[var(--border-soft)] text-xs font-extrabold text-[var(--text-dark)]">ICSE</span>
              <span className="px-3 py-1 rounded-lg bg-[var(--card-tint-1)] border border-[var(--border-soft)] text-xs font-extrabold text-[var(--text-dark)]">State Board</span>
              <span className="px-3 py-1 rounded-lg bg-[var(--card-tint-1)] border border-[var(--border-soft)] text-xs font-extrabold text-[var(--text-dark)]">Board Coaching</span>
            </div>
          </div>

          {/* Feature Card 4: Qualified Subject Teachers */}
          <div className="md:col-span-6 lg:col-span-4 neo-container overflow-hidden p-8 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:border-[var(--primary-light)] hover:shadow-[0_14px_32px_var(--glow)] group">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[image:var(--grad-card)] border border-[var(--border-soft)] text-[var(--primary)] flex items-center justify-center shadow-sm">
                <Users2 className="w-6 h-6 text-[var(--primary)]" />
              </div>
              <h3 className="landing-card-title text-[var(--text-dark)]">
                Qualified Subject Teachers
              </h3>
              <p className="landing-body">
                Learn from verified teachers with proven track records in board exam preparation. Direct guidance, personal feedback, and subject mentoring built in.
              </p>
            </div>
            <div className="mt-6 flex items-center gap-3 p-3.5 rounded-xl bg-[var(--input-bg)] border border-[var(--border-soft)] shadow-sm">
              <div className="w-8 h-8 rounded-lg bg-[var(--success)] text-white flex items-center justify-center text-xs font-bold shrink-0">
                ✓
              </div>
              <span className="text-xs font-extrabold text-[var(--text-dark)]">
                100% Background-Checked Academic Faculty
              </span>
            </div>
          </div>

          {/* Feature Card 5: Practice & Test Yourself */}
          <div className="md:col-span-6 lg:col-span-4 neo-container overflow-hidden p-8 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:border-[var(--primary-light)] hover:shadow-[0_14px_32px_var(--glow)] group">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[image:var(--grad-card)] border border-[var(--border-soft)] text-[var(--primary)] flex items-center justify-center shadow-sm">
                <FileCheck2 className="w-6 h-6 text-[var(--primary)]" />
              </div>
              <h3 className="landing-card-title text-[var(--text-dark)]">
                Practice &amp; Test Yourself
              </h3>
              <p className="landing-body">
                Reinforce every lesson with chapter quizzes, timed test series, and formula revision cards — with instant scoring to know exactly where you stand.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between text-xs font-extrabold text-[var(--text-dark)] card-header-tint px-4 py-3 rounded-xl border border-[var(--border-soft)] shadow-sm">
              <span>Instant Scoring &amp; Review</span>
              <Award className="w-4 h-4 text-[var(--gold)]" />
            </div>
          </div>
        </div>
      </div>

      {/* Section Bottom Divider into Footer */}
      <div className="relative z-10 w-full pointer-events-none select-none mt-16 lg:mt-20 -mb-1 overflow-hidden">
        <svg
          className="w-[105%] -ml-[2.5%] h-14 sm:h-20 lg:h-24"
          fill="none"
          preserveAspectRatio="none"
          viewBox="0 0 1440 96"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0,32 C320,70 640,-10 960,42 C1200,75 1360,20 1440,32 L1440,96 L0,96 Z"
            fill="var(--primary)"
            className="animate-wave-flow"
          />
          <path
            d="M0,48 C240,15 520,75 800,38 C1080,8 1280,60 1440,48 L1440,96 L0,96 Z"
            fill="var(--bg-purple)"
            className="animate-wave-flow-reverse"
          />
          <path
            d="M0,60 C360,20 720,80 1080,40 C1260,20 1380,50 1440,55 L1440,96 L0,96 Z"
            fill="var(--bg-deep)"
            className="animate-wave-flow-slow"
          />
        </svg>
      </div>
    </section>
  );
}
