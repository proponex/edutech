'use client';

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Star, MessageSquareQuote, TrendingUp } from 'lucide-react';

const DUMMY_TESTIMONIALS = [
  {
    id: 1,
    studentName: 'Aarav Sharma',
    grade: 'Class 12 • CBSE',
    subject: 'Physics',
    scoreJump: 'From 68% to 94%',
    rating: 5.0,
    quote:
      'The step-by-step concept videos and weekly doubt clearing transformed my mechanics and electromagnetism marks. Truly exceptional tuition.',
  },
  {
    id: 2,
    studentName: 'Diya Patel',
    grade: 'Class 10 • ICSE',
    subject: 'Mathematics',
    scoreJump: 'From 74% to 98%',
    rating: 5.0,
    quote:
      'My teacher explains every single theorem with practical examples. The chapter quizzes helped me master algebra and geometry with ease.',
  },
  {
    id: 3,
    studentName: 'Kavya Subramanian',
    grade: 'Class 11 • TN State Board',
    subject: 'Chemistry',
    scoreJump: 'From 62% to 91%',
    rating: 5.0,
    quote:
      'Organic chemistry was my biggest hurdle. With the dedicated unit notes and interactive practice assignments, I scored top marks in quarterly exams.',
  },
];

export function StudentTestimonialsSection() {
  return (
    <section className="w-full space-y-6 pt-4">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <Badge variant="secondary" className="mx-auto text-xs font-extrabold uppercase tracking-wider badge-verified">
          Verified Student Stories
        </Badge>
        <h2 className="section-heading-fredoka text-2xl sm:text-3xl tracking-tight text-[var(--text-dark)]">
          What Our Learners <span className="funky heading-accent-grad">Say</span>
        </h2>
        <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)]">
          Real feedback and score breakthroughs achieved with Edutech verified tutors.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {DUMMY_TESTIMONIALS.map((t) => (
          <Card
            key={t.id}
            variant="secondary"
            className="p-6 flex flex-col justify-between hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-[var(--gold)]">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-[var(--gold)] text-[var(--gold)]" />
                  ))}
                </div>
                <Badge variant="success" className="text-[11px] font-extrabold flex items-center gap-1 py-0.5">
                  <TrendingUp className="w-3 h-3" />
                  {t.scoreJump}
                </Badge>
              </div>

              <p className="page-body text-xs sm:text-sm italic">
                &ldquo;{t.quote}&rdquo;
              </p>
            </div>

            <div className="pt-4 mt-4 border-t border-[var(--border-soft)] flex items-center justify-between">
              <div>
                <span className="card-title-fredoka text-sm text-[var(--text-dark)] block">
                  {t.studentName}
                </span>
                <span className="text-xs text-[var(--text-body)] block">
                  {t.grade} • {t.subject}
                </span>
              </div>
              <div className="w-8 h-8 rounded-lg border border-[var(--border-soft)] bg-[var(--card-tint-1)] text-[var(--primary)] flex items-center justify-center">
                <MessageSquareQuote className="w-4 h-4" />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
