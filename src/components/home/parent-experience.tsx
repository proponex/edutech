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
    <section id="for-parents" className="py-16 sm:py-20 bg-[#FBF9F2] dark:bg-neutral-950 border-t-4 border-[#111111] dark:border-neutral-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Text Column */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EEE8FF] dark:bg-secondary-950/80 border-2 border-[#111111] dark:border-secondary-700 text-[#111111] dark:text-secondary-300 text-xs font-extrabold uppercase tracking-wider shadow-[3px_3px_0_#111111]">
              <HeartHandshake className="w-3.5 h-3.5 text-[#111111] dark:text-secondary-400" />
              <span>Parent Transparency & Care</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#111111] dark:text-white font-display leading-tight">
              Know how your child is doing.
            </h2>

            <p className="text-base sm:text-lg text-neutral-700 dark:text-neutral-300 leading-relaxed font-medium">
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
                  <CheckCircle2 className="w-5 h-5 text-secondary-600 shrink-0 mt-0.5" />
                  <span className="text-sm font-bold text-[#111111] dark:text-neutral-200">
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
                <Badge variant="neutral" className="shadow-[3px_3px_0_#A394C5] bg-[#111111] text-white border-2 border-[#111111] text-[11px] font-mono px-3 py-1">
                  Product Preview &bull; Visual Demo
                </Badge>
              </div>

              {/* Mock Parent Dashboard Card */}
              <Card className="overflow-hidden">
                {/* Mock Card Top Header */}
                <div className="p-6 rounded-t-[14px] border-b-2 border-[#111111] dark:border-neutral-700 bg-white dark:bg-neutral-900 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-secondary-950/80 border-2 border-[#111111] dark:border-secondary-700 flex items-center justify-center font-black text-xs text-[#111111] dark:text-secondary-300">
                      PS
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-neutral-700 dark:text-neutral-400 font-bold">Child Profile</p>
                      <h4 className="text-sm font-black font-display text-[#111111] dark:text-white">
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
                    <div className="neo-card-secondary p-4 bg-white dark:bg-neutral-950/60 space-y-1">
                      <div className="w-8 h-8 rounded-lg bg-[#EEE8FF] dark:bg-primary-950/80 border-2 border-[#111111] flex items-center justify-center mx-auto text-[#111111] dark:text-primary-400 mb-1">
                        <TrendingUp className="w-4 h-4" />
                      </div>
                      <span className="text-2xl font-black text-[#111111] dark:text-white font-display block">
                        78%
                      </span>
                      <span className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                        Progress
                      </span>
                    </div>

                    {/* Attendance 92% */}
                    <div className="neo-card-secondary p-4 bg-white dark:bg-neutral-950/60 space-y-1">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-secondary-950/80 border-2 border-[#111111] flex items-center justify-center mx-auto text-emerald-700 dark:text-secondary-400 mb-1">
                        <Clock className="w-4 h-4" />
                      </div>
                      <span className="text-2xl font-black text-[#111111] dark:text-white font-display block">
                        92%
                      </span>
                      <span className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                        Attendance
                      </span>
                    </div>

                    {/* Tests 81% */}
                    <div className="neo-card-secondary p-4 bg-white dark:bg-neutral-950/60 space-y-1">
                      <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-accent-950/80 border-2 border-[#111111] flex items-center justify-center mx-auto text-amber-700 dark:text-accent-400 mb-1">
                        <Award className="w-4 h-4" />
                      </div>
                      <span className="text-2xl font-black text-[#111111] dark:text-white font-display block">
                        81%
                      </span>
                      <span className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider block">
                        Tests Avg
                      </span>
                    </div>
                  </div>

                  {/* Recent Activity Mini-Feed */}
                  <div className="space-y-2.5 pt-2">
                    <span className="text-xs font-extrabold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider block">
                      Academic Updates:
                    </span>
                    <div className="neo-card-secondary p-3 bg-white dark:bg-neutral-900/60 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="text-[#111111] dark:text-neutral-200 font-bold">
                          Completed Physics Mock Exam #4 (Scored 88/100)
                        </span>
                      </div>
                      <span className="text-neutral-600 dark:text-neutral-400 text-[10px] font-bold">Today</span>
                    </div>

                    <div className="neo-card-secondary p-3 bg-white dark:bg-neutral-900/60 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <Calendar className="w-4 h-4 text-primary-600 shrink-0" />
                        <span className="text-[#111111] dark:text-neutral-200 font-bold">
                          Attended Calculus Video Lesson (60 min)
                        </span>
                      </div>
                      <span className="text-neutral-600 dark:text-neutral-400 text-[10px] font-bold">Yesterday</span>
                    </div>

                    <div className="neo-card-secondary p-3 bg-white dark:bg-neutral-900/60 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span className="text-[#111111] dark:text-neutral-200 font-bold">
                          Mentor note: Revision recommended for Wave Optics
                        </span>
                      </div>
                      <span className="text-neutral-600 dark:text-neutral-400 text-[10px] font-bold">2 days ago</span>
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
