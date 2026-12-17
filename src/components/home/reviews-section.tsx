import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MessageSquareQuote } from 'lucide-react';

export function ReviewsSection() {
  return (
    <section className="py-16 sm:py-20 bg-[var(--page-bg)] dark:bg-[var(--bg-deep)] border-t border-[var(--border-soft)] transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <Badge variant="secondary" className="mx-auto">
            Community & Reviews
          </Badge>
          <h2 className="text-[var(--text-dark)] dark:text-white">
            Student &amp; Parent <span className="funky heading-accent-grad">Stories</span>
          </h2>
          <p className="landing-subheading dark:text-white/75">
            Real feedback from learners across Kindergarten through Class 12.
          </p>
        </div>

        {/* Tasteful Coming Soon / Development Verified State */}
        <Card>
          <CardContent className="p-8 sm:p-12 text-center space-y-6">
            <div className="w-14 h-14 rounded-xl bg-[var(--card-tint-1)] dark:bg-[#2A1068] border border-[var(--border-soft)] shadow-sm flex items-center justify-center mx-auto text-[var(--primary)] dark:text-[var(--primary-light)]">
              <MessageSquareQuote className="w-7 h-7" />
            </div>

            <div className="max-w-lg mx-auto space-y-2">
              <Badge variant="neutral" className="text-xs font-mono">
                Verified Reviews &bull; Opening for 2026–27
              </Badge>
              <h3 className="landing-card-title text-[var(--text-dark)] dark:text-white">
                Term Assessments & Stories Launching Soon
              </h3>
              <p className="landing-body dark:text-white/75">
                We believe in genuine, verified academic outcomes. Following the conclusion of current quarterly exams, authenticated parent reviews and student score progression reports will be published here.
              </p>
            </div>

            {/* Quality Commitment Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-[var(--border-soft)] text-left">
              <div className="neo-card-secondary p-4 bg-[var(--card-bg)] dark:bg-[#2A1068] space-y-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--primary)] dark:text-[var(--primary-light)] block">
                  100% Verified
                </span>
                <p className="text-xs text-[var(--text-body)] dark:text-white/75">
                  Reviews submitted only by active enrolled students and verified guardians.
                </p>
              </div>

              <div className="neo-card-secondary p-4 bg-[var(--card-bg)] dark:bg-[#2A1068] space-y-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--magenta)] block">
                  Outcome-Based
                </span>
                <p className="text-xs text-[var(--text-body)] dark:text-white/75">
                  Real academic score improvements tracked across school tests.
                </p>
              </div>

              <div className="neo-card-secondary p-4 bg-[var(--card-bg)] dark:bg-[#2A1068] space-y-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--blue-soft)] dark:text-[var(--primary-light)] block">
                  Transparent Care
                </span>
                <p className="text-xs text-[var(--text-body)] dark:text-white/75">
                  Direct parent feedback on teaching quality and mentorship support.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
