'use client';

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  GraduationCap,
  ShieldCheck,
  BookOpen,
  Award,
  Users,
  CheckCircle2,
} from 'lucide-react';

export function AboutEdutechSection() {
  const features = [
    {
      icon: Award,
      title: 'Verified Master Tutors',
      description: 'Handpicked subject matter experts with proven academic records and deep pedagogical training.',
    },
    {
      icon: BookOpen,
      title: 'Class 1 to 12 Curriculum',
      description: 'Rigorous topic-by-topic coverage across CBSE, ICSE, and State Boards with chapter assessments.',
    },
    {
      icon: GraduationCap,
      title: 'Interactive Video Lessons',
      description: 'Concept-rich video content, active problem solving, and structured homework feedback.',
    },
    {
      icon: Users,
      title: 'Transparent Progress',
      description: 'Real-time completion tracking, quiz analytics, and milestone reports visible to students and parents.',
    },
  ];

  return (
    <section className="w-full space-y-6 pt-4 pb-8">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <Badge variant="primary" className="mx-auto text-xs font-extrabold uppercase tracking-wider bg-[#FFEDD5] text-[#C2410C] border-[#FED7AA]">
          About Edutech
        </Badge>
        <h2 className="section-heading-fredoka text-2xl sm:text-3xl tracking-tight text-[#1F2937]">
          Redefining Daily Tuition for School <span className="funky">Excellence</span>
        </h2>
        <p className="font-subheading font-medium text-xs sm:text-sm text-[#6B7280] leading-relaxed">
          Edutech is India’s personalized learning companion connecting school students from Class 1 through Class 12 with dedicated, certified tutors for concept mastery and high-stakes exam preparation.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {features.map((f, i) => {
          const Icon = f.icon;
          return (
            <Card
              key={i}
              variant="secondary"
              className="p-6 space-y-3 hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all"
            >
              <div className="w-12 h-12 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] text-[#F97316] flex items-center justify-center shadow-sm">
                <Icon className="w-6 h-6" />
              </div>
              <h3 className="card-title-fredoka text-lg text-[#1F2937]">
                {f.title}
              </h3>
              <p className="page-body text-xs">
                {f.description}
              </p>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
