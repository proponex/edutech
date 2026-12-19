'use client';

import React from 'react';
import Image from 'next/image';
import { UserPlus, Compass, Video, TrendingUp } from 'lucide-react';

const ASSETS = {
  floatingBook: '/images/hero_books_transparent.png',
};

const STEPS = [
  {
    number: '01',
    title: 'Create Your Account',
    description:
      'Sign up as a student, parent, or teacher in under two minutes. Set your class, board preference, and subject interests — and your personalised dashboard is ready.',
    icon: UserPlus,
  },
  {
    number: '02',
    title: 'Explore Your Subjects',
    description:
      'Browse your complete school syllabus chapter by chapter. Find exactly what you need — whether that\'s a single formula, a full unit, or an entire subject revision.',
    icon: Compass,
  },
  {
    number: '03',
    title: 'Watch & Learn at Your Pace',
    description:
      'Follow expert teacher explanations in crystal-clear video lessons. Rewatch any section, adjust playback speed, and take your time until every concept clicks.',
    icon: Video,
  },
  {
    number: '04',
    title: 'Track Growth & Progress',
    description:
      'Attempt chapter quizzes to test your understanding. See your scores, identify weak areas, and let parents stay informed — all automatically updated in real time.',
    icon: TrendingUp,
  },
];

export function HowItWorksSection() {
  return (
    <section className="scroll-mt-24 py-20 lg:py-28 relative overflow-hidden text-[#1F2937]" id="how-it-works">
      {/* =============================================================== */}
      {/* SOFT WARM ORANGE LAYERED SIDE WAVES BESIDE THE CARDS             */}
      {/* =============================================================== */}

      {/* Left Flank */}
      <div className="absolute left-0 top-0 bottom-0 w-44 sm:w-64 lg:w-80 pointer-events-none select-none overflow-hidden z-10">
        <svg
          className="h-full w-full animate-wave-flow"
          fill="none"
          preserveAspectRatio="none"
          viewBox="0 0 320 800"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M-80 0 C140 180 -40 380 160 520 C240 600 80 720 -80 800 Z"
            fill="#FFF7ED"
          />
          <path
            d="M-100 0 C120 120 20 280 180 440 C280 540 100 700 -100 800 Z"
            fill="#FFEDD5"
            className="animate-wave-flow-slow"
          />
          <path
            d="M-120 0 C80 160 -20 320 120 480 C200 580 40 720 -120 800 Z"
            fill="#FED7AA"
            className="animate-wave-flow-reverse"
          />
          <path
            d="M-140 0 C60 200 -30 360 80 520 C140 620 10 740 -140 800 Z"
            fill="#FB923C"
          />
        </svg>
      </div>

      {/* Right Flank */}
      <div className="absolute right-0 top-0 bottom-0 w-44 sm:w-64 lg:w-80 pointer-events-none select-none overflow-hidden z-10">
        <svg
          className="h-full w-full animate-wave-flow-reverse"
          fill="none"
          preserveAspectRatio="none"
          viewBox="0 0 320 800"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M400 0 C180 180 360 380 160 520 C80 600 240 720 400 800 Z"
            fill="#FFF7ED"
          />
          <path
            d="M420 0 C200 120 300 280 140 440 C40 540 220 700 420 800 Z"
            fill="#FFEDD5"
            className="animate-wave-flow-slow"
          />
          <path
            d="M440 0 C240 160 340 320 200 480 C120 580 280 720 440 800 Z"
            fill="#FED7AA"
            className="animate-wave-flow"
          />
          <path
            d="M460 0 C260 200 350 360 240 520 C180 620 310 740 460 800 Z"
            fill="#FB923C"
          />
        </svg>
      </div>

      {/* Floating 3D Accent Books */}
      <div className="absolute top-12 right-12 w-20 aspect-square opacity-70 pointer-events-none select-none hidden xl:block animate-float-slow z-20">
        <Image
          src={ASSETS.floatingBook}
          alt="Floating Book Decor"
          fill
          sizes="80px"
          className="object-contain drop-shadow-2xl"
          unoptimized
        />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-20">
        <div className="text-center max-w-3xl mx-auto mb-16 lg:mb-20 space-y-4">
          <div className="landing-eyebrow inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-[#EA580C] text-xs uppercase tracking-wider border border-[#FED7AA] shadow-sm">
            <span className="w-2 h-2 rounded-full bg-[#F97316]" />
            <span>HOW IT WORKS</span>
          </div>
          <h2 className="text-[#1F2937]">
            Your Path to Academic <span className="funky">Success</span>
          </h2>
          <p className="landing-subheading">
            Four simple steps from signing up to achieving the results you&apos;ve been working toward.
          </p>
        </div>

        {/* 4 SaaS Cards with High Contrast on Light Ground */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8 relative z-20 pb-3">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="group neo-container bg-white overflow-hidden p-7 sm:p-8 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_18px_36px_-10px_rgba(249,115,22,0.14)]"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <span className="landing-step-num text-[#1F2937]">
                      {step.number}
                    </span>
                    <div className="w-12 h-12 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#F97316] shadow-sm transition-all duration-200 group-hover:bg-[#F97316] group-hover:text-white group-hover:border-[#EA580C]">
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>

                  <h3 className="landing-card-title text-[#1F2937] mb-3">
                    {step.title}
                  </h3>

                  <p className="landing-body">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section Bottom Divider into Features */}
      <div className="relative z-10 w-full pointer-events-none select-none -mb-1 mt-16 lg:mt-24 overflow-hidden">
        <svg
          className="w-[105%] -ml-[2.5%] h-14 sm:h-20 lg:h-24"
          fill="none"
          preserveAspectRatio="none"
          viewBox="0 0 1440 100"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0,26 C360,82 720,4 1080,54 C1260,80 1380,32 1440,44 L1440,74 C1380,62 1260,100 1080,78 C720,30 360,100 0,54 Z"
            fill="#F97316"
            className="animate-wave-flow"
          />
          <path
            d="M0,42 C280,10 600,72 920,36 C1200,8 1360,56 1440,46 L1440,78 C1360,68 1200,32 920,62 C600,96 280,36 0,68 Z"
            fill="#FB923C"
            className="animate-wave-flow-reverse"
          />
          <path
            d="M0,56 C400,20 800,74 1200,38 C1320,28 1400,48 1440,54 L1440,84 C1400,76 1320,56 1200,66 C800,98 400,48 0,82 Z"
            fill="#FFEDD5"
            className="animate-wave-flow-slow"
          />
        </svg>
      </div>
    </section>
  );
}
