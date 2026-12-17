import React from 'react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  HeartHandshake,
  CheckCircle2,
  TrendingUp,
  Clock,
  Award,
  AlertCircle,
  Calendar,
  ArrowRight,
} from 'lucide-react';

export function ParentExperienceSection() {
  return (
    <section id="for-parents" className="py-16 sm:py-20 bg-[var(--page-bg)] dark:bg-[var(--bg-deep)] border-t border-[var(--border-soft)] transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Text Column */}
          <div className="lg:col-span-6 space-y-6">
            <div className="badge-verified landing-eyebrow inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--border-soft)] text-xs uppercase tracking-wider shadow-sm">
              <HeartHandshake className="w-3.5 h-3.5 text-[var(--primary)] dark:text-[var(--primary-light)]" />
              <span>Parent Transparency & Care</span>
            </div>

            <h2 className="text-[var(--text-dark)] dark:text-white">
              Know how your child is <span className="funky heading-accent-grad">doing.</span>
            </h2>

            <p className="landing-subheading dark:text-white/75">
              Never wonder what happened during tuition hours. Edutech provides parents with continuous, real-time insights into their child&apos;s academic journey, attendance, and test readiness.
            </p>

            {/* Feature List */}
            <div className="space-y-3 pt-2">
              {[
                'Learning Progress & Curriculum Milestones',
                'Class Attendance & Punctuality Logs',
                'Homework Submission & Teacher Remarks',
                'Weekly Test Performance & Ranked Percentiles',
                'Identification of Weak Chapters for Targeted Remediation',
              ].map((item, idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[var(--success)] shrink-0 mt-0.5" />
                  <span className="text-sm font-bold text-[var(--text-dark)] dark:text-white">
                    {item}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-4">
              <Link href="/signup">
                <Button variant="secondary" size="lg" className="flex items-center gap-2">
                  Register as Parent
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </div>

          {/* Right Column: Visual Dashboard Preview Card */}
          <div className="lg:col-span-6">
            <div className="relative">
              {/* Product Preview Badge */}
              <div className="absolute -top-3.5 right-4 z-20">
                <Badge variant="neutral" className="shadow-[0_6px_16px_-4px_var(--glow)] bg-[image:var(--grad-pill)] text-white border border-white/25 text-[11px] font-mono px-3 py-1">
                  Product Preview &bull; Visual Demo
                </Badge>
              </div>

              {/* Mock Parent Dashboard Card */}
              <Card className="overflow-hidden">
                {/* Mock Card Top Header */}
                <div className="p-6 rounded-t-[14px] border-b border-[var(--border-soft)] bg-[image:var(--grad-card)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--card-bg)] border border-[var(--border-soft)] flex items-center justify-center font-black text-xs text-[var(--primary)]">
                      PS
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[var(--text-body)] font-bold">Child Profile</p>
                      <h4 className="text-sm text-[var(--text-dark)] dark:text-white">
                        Pooja Sharma &bull; Class 12 (CBSE)
                      </h4>
                    </div>
                  </div>
                  <Badge variant="success" className="text-xs">
                    Term 2 On Track
                  </Badge>
                </div>

                <CardContent className="p-6 space-y-6">
                  {/* Key Metrics Grid (Progress 78%, Attendance 92%, Tests 81%) */}
                  <div className="grid grid-cols-3 gap-3 text-center">
                    {/* Progress 78% */}
                    <div className="neo-card-secondary p-4 bg-[var(--card-bg)] dark:bg-[#2A1068] space-y-1">
                      <div className="w-8 h-8 rounded-lg bg-[var(--card-tint-1)] border border-[var(--border-soft)] flex items-center justify-center mx-auto text-[var(--pink)] mb-1">
                        <TrendingUp className="w-4 h-4" />
                      </div>
                      <span className="text-2xl font-step font-bold text-[var(--text-dark)] dark:text-white block">
                        78%
                      </span>
                      <span className="text-[11px] font-bold text-[var(--text-body)] dark:text-white/75 uppercase tracking-wider block">
                        Progress
                      </span>
                    </div>

                    {/* Attendance 92% */}
                    <div className="neo-card-secondary p-4 bg-[var(--card-bg)] dark:bg-[#2A1068] space-y-1">
                      <div className="w-8 h-8 rounded-lg bg-[#DCFCE7] border border-[var(--border-soft)] flex items-center justify-center mx-auto text-[var(--success)] mb-1">
                        <Clock className="w-4 h-4" />
                      </div>
                      <span className="text-2xl font-step font-bold text-[var(--text-dark)] dark:text-white block">
                        92%
                      </span>
                      <span className="text-[11px] font-bold text-[var(--text-body)] dark:text-white/75 uppercase tracking-wider block">
                        Attendance
                      </span>
                    </div>

                    {/* Tests 81% */}
                    <div className="neo-card-secondary p-4 bg-[var(--card-bg)] dark:bg-[#2A1068] space-y-1">
                      <div className="w-8 h-8 rounded-lg bg-[#FEF9C3] border border-[var(--border-soft)] flex items-center justify-center mx-auto text-[var(--gold)] mb-1">
                        <Award className="w-4 h-4" />
                      </div>
                      <span className="text-2xl font-step font-bold text-[var(--text-dark)] dark:text-white block">
                        81%
                      </span>
                      <span className="text-[11px] font-bold text-[var(--text-body)] dark:text-white/75 uppercase tracking-wider block">
                        Tests Avg
                      </span>
                    </div>
                  </div>

                  {/* Recent Activity Mini-Feed */}
                  <div className="space-y-2.5 pt-2">
                    <span className="text-xs font-extrabold text-[var(--text-body)] dark:text-white/75 uppercase tracking-wider block">
                      Academic Updates:
                    </span>
                    <div className="neo-card-secondary p-3 bg-[var(--card-bg)] dark:bg-[#2A1068] flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
                        <span className="text-[var(--text-dark)] dark:text-white font-bold">
                          Completed Physics Mock Exam #4 (Scored 88/100)
                        </span>
                      </div>
                      <span className="badge-today text-[10px] font-bold px-2 py-0.5 rounded-full">Today</span>
                    </div>

                    <div className="neo-card-secondary p-3 bg-[var(--card-bg)] dark:bg-[#2A1068] flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <Calendar className="w-4 h-4 text-[var(--primary)] shrink-0" />
                        <span className="text-[var(--text-dark)] dark:text-white font-bold">
                          Attended Calculus Video Lesson (60 min)
                        </span>
                      </div>
                      <span className="badge-tomorrow text-[10px] font-bold px-2 py-0.5 rounded-full">Yesterday</span>
                    </div>

                    <div className="neo-card-secondary p-3 bg-[var(--card-bg)] dark:bg-[#2A1068] flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <AlertCircle className="w-4 h-4 text-[var(--magenta)] shrink-0" />
                        <span className="text-[var(--text-dark)] dark:text-white font-bold">
                          Mentor note: Revision recommended for Wave Optics
                        </span>
                      </div>
                      <span className="badge-tomorrow text-[10px] font-bold px-2 py-0.5 rounded-full">2 days ago</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
