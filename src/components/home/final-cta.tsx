import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Sparkles, ArrowRight, CheckCircle2 } from 'lucide-react';

export function FinalCTASection() {
  return (
    <section className="py-20 bg-[var(--page-bg)] dark:bg-[var(--bg-deep)] border-t border-[var(--border-soft)] transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
        <div className="badge-verified landing-eyebrow inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--border-soft)] text-xs uppercase tracking-wider shadow-sm">
          <Sparkles className="w-4 h-4 text-[var(--primary)] dark:text-[var(--primary-light)]" />
          <span>Transform Your Academic Performance</span>
        </div>

        <h2 className="text-[var(--text-dark)] dark:text-white max-w-2xl mx-auto">
          Ready to get <span className="funky heading-accent-grad">started?</span>
        </h2>

        <p className="landing-subheading dark:text-white/75 max-w-2xl mx-auto">
          Join thousands of students and parents across Tamil Nadu State Board, CBSE, and ICSE schools experiencing the benefits of modern digital tuition.
        </p>

        {/* Action Buttons: Explore Programs, Sign Up */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <Link href="/#programs">
            <Button variant="outline" size="lg">
              Explore Programs
            </Button>
          </Link>
          <Link href="/signup">
            <Button variant="primary" size="lg" className="flex items-center gap-2">
              Sign Up for Free
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>

        {/* Assurance items */}
        <div className="flex flex-wrap items-center justify-center gap-6 pt-6 text-xs font-bold text-[var(--text-body)] dark:text-white/75">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--success)]" />
            Kindergarten through Class 12
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--success)]" />
            Video & Recorded Tuitions
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--success)]" />
            Weekly Parent Progress Reports
          </span>
        </div>
      </div>
    </section>
  );
}
