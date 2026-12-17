import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Compass, Tv, FileText, Rocket } from 'lucide-react';

const STEPS = [
  {
    step: '01',
    title: 'Choose',
    subtitle: 'Find Your Program',
    description: 'Select your grade from Kindergarten to Class 12, pick your board curriculum, and enroll in your customized tuition track.',
    icon: Compass,
    badgeColor: 'bg-[var(--primary)] text-white',
  },
  {
    step: '02',
    title: 'Learn',
    subtitle: 'Attend Video & Recorded Classes',
    description: 'Join daily sessions with experienced tuition teachers and re-watch topic videos whenever you need to revise.',
    icon: Tv,
    badgeColor: 'bg-[var(--magenta)] text-white',
  },
  {
    step: '03',
    title: 'Practice',
    subtitle: 'Solve Homework & Mock Tests',
    description: 'Solidify your learning with daily problem sheets, weekend chapter tests, and receive immediate teacher feedback on errors.',
    icon: FileText,
    badgeColor: 'bg-[var(--blue-soft)] text-white',
  },
  {
    step: '04',
    title: 'Grow',
    subtitle: 'Track Progress & Excel',
    description: 'Monitor milestone reports, eliminate weak areas with targeted mentor help, and step confidently into your school and board exams.',
    icon: Rocket,
    badgeColor: 'bg-[image:var(--grad-button)] text-white',
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-16 sm:py-20 bg-[var(--card-bg)] dark:bg-[var(--bg-deep)] border-t border-[var(--border-soft)] transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Heading */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <Badge variant="secondary" className="mx-auto">
            Structured Learning Path
          </Badge>
          <h2 className="text-[var(--text-dark)] dark:text-white">
            How It <span className="funky heading-accent-grad">Works</span>
          </h2>
          <p className="landing-subheading dark:text-white/75">
            A proven 4-step framework engineered to take students from foundational comprehension to exam mastery.
          </p>
        </div>

        {/* 4 Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <Card
                key={item.step}
                className="relative flex flex-col justify-between hover:-translate-y-0.5 transition-transform"
              >
                <CardContent className="p-7 space-y-4">
                  {/* Step Number & Icon */}
                  <div className="flex items-center justify-between">
                    <span className={`w-10 h-10 rounded-xl border border-white/20 flex items-center justify-center font-step font-bold text-sm shadow-sm ${item.badgeColor}`}>
                      {item.step}
                    </span>
                    <div className="w-10 h-10 rounded-xl border border-[var(--border-soft)] bg-[var(--card-tint-1)] dark:bg-[#2A1068] flex items-center justify-center">
                      <Icon className="w-5 h-5 text-[var(--primary)] dark:text-[var(--primary-light)]" />
                    </div>
                  </div>

                  <div>
                    <h3 className="landing-card-title text-[var(--text-dark)] dark:text-white">
                      {item.title}
                    </h3>
                    <h4 className="landing-eyebrow text-xs text-[var(--primary)] dark:text-[var(--primary-light)] mt-0.5 uppercase tracking-wider">
                      {item.subtitle}
                    </h4>
                    <p className="landing-body dark:text-white/75 mt-3">
                      {item.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
