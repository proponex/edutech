'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles, Users } from 'lucide-react';
import {
  FloatingBook,
  FloatingGraduationCap,
  FloatingLaptop,
} from '@/components/home/floating-illustrations';
import {
  ParentChildIllustration,
  StudentBooksIllustration,
  TeacherStudentsIllustration,
} from '@/components/home/community-role-graphics';

interface RoleCardConfig {
  id: 'parent' | 'teacher' | 'student';
  badge: string;
  description: string;
  buttonLabel: string;
  href: string;
  cardClassName: string;
  badgeClassName: string;
  buttonClassName: string;
}

const COMMUNITY_ROLES: RoleCardConfig[] = [
  {
    id: 'parent',
    badge: 'PARENT',
    description: "Stay connected with your child's learning journey.",
    buttonLabel: 'Register as Parent',
    href: '/register/parent',
    cardClassName:
      'bg-[#FFF7ED]/80 border-[#FED7AA] hover:border-[#F97316] hover:bg-[#FFF7ED] hover:shadow-[0_14px_30px_-8px_rgba(249,115,22,0.18)]',
    badgeClassName: 'bg-white border-[#FED7AA] text-[#C2410C]',
    buttonClassName:
      'bg-white border-[#FDBA74] text-[#EA580C] group-hover:bg-[#F97316] group-hover:text-white group-hover:border-[#EA580C]',
  },
  {
    id: 'teacher',
    badge: 'TEACHER',
    description: 'Inspire, teach and shape future generations.',
    buttonLabel: 'Register as Teacher',
    href: '/register/teacher',
    cardClassName:
      'bg-[#F9FAFB] border-[#E5E7EB] hover:border-[#F97316] hover:bg-white hover:shadow-[0_14px_30px_-8px_rgba(17,24,39,0.12)]',
    badgeClassName: 'bg-white border-[#D1D5DB] text-[#1F2937]',
    buttonClassName:
      'bg-[#2A2A2A] border-[#1F2937] text-white group-hover:bg-[#F97316] group-hover:border-[#EA580C]',
  },
  {
    id: 'student',
    badge: 'STUDENT',
    description: 'Discover, learn and achieve your goals.',
    buttonLabel: 'Register as Student',
    href: '/register/student',
    cardClassName:
      'bg-white border-[#E5E7EB] hover:border-[#F97316] hover:bg-[#FFF7ED]/50 hover:shadow-[0_14px_30px_-8px_rgba(249,115,22,0.18)]',
    badgeClassName: 'bg-[#FFEDD5] border-[#FDBA74] text-[#EA580C]',
    buttonClassName:
      'bg-[#F97316] border-[#EA580C] text-white group-hover:bg-[#EA580C]',
  },
];

function RoleIllustration({ roleId }: { roleId: RoleCardConfig['id'] }) {
  if (roleId === 'parent') return <ParentChildIllustration size={56} />;
  if (roleId === 'teacher') return <TeacherStudentsIllustration size={56} />;
  return <StudentBooksIllustration size={56} />;
}

/**
 * "Join Our Community" two-column landing section placed right above the Footer.
 * Introduces PrepNx Acad's three-role ecosystem and links directly to /register/{role}.
 */
export function JoinCommunitySection() {
  return (
    <section
      id="join-community"
      aria-label="Join Our Community"
      className="relative overflow-x-clip py-20 lg:py-24 bg-gradient-to-b from-[#FFF7ED] via-[#FFFBF7] to-white border-t border-[#FED7AA]/50"
    >
      {/* Subtle decorative ambient accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        <div className="absolute -top-20 -left-20 w-72 h-72 rounded-full bg-[#FFEDD5]/60 blur-3xl" />
        <div className="absolute -bottom-24 right-0 w-80 h-80 rounded-full bg-[#FED7AA]/30 blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* LEFT COLUMN: Community Introduction */}
          <div className="lg:col-span-6 space-y-6">
            <div className="landing-eyebrow inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-[#EA580C] text-xs uppercase tracking-wider border border-[#FED7AA] shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
              <span>BE PART OF SOMETHING BIGGER</span>
            </div>

            <h2 className="text-[#1F2937]">
              Your Journey to <span className="funky">Success</span> Starts Here.
            </h2>

            <p className="landing-subheading max-w-xl">
              Every great learning journey begins with the right community. Whether you&apos;re a student ready to explore, a parent supporting your child&apos;s future, or a teacher inspiring the next generation, there&apos;s a place for you at PrepNx Acad.
            </p>

            {/* Attractive CTA Banner Callout */}
            <div className="neo-card-secondary bg-gradient-to-r from-[#FFF7ED] to-white border-[#FED7AA] p-5 flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#F97316] border border-[#EA580C] text-white flex items-center justify-center shadow-sm shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="font-section-heading font-bold text-base sm:text-lg text-[#1F2937]">
                  One Platform. Three Roles. Endless Possibilities.
                </p>
                <p className="text-xs font-medium text-[#6B7280] mt-0.5">
                  Connected dashboards built seamlessly for learners, families, and educators.
                </p>
              </div>
            </div>

            {/* Subtle Decorative Educational Graphics Trio */}
            <div
              aria-hidden="true"
              className="hidden sm:grid grid-cols-3 gap-3.5 pt-2"
            >
              <div className="rounded-2xl bg-white/90 border border-[#E5E7EB] p-3.5 shadow-xs flex items-center gap-3">
                <FloatingBook size={40} className="shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#EA580C]">
                    Learn
                  </span>
                  <span className="block text-xs font-bold text-[#1F2937] truncate">
                    K–12 Lessons
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-white/90 border border-[#E5E7EB] p-3.5 shadow-xs flex items-center gap-3">
                <FloatingLaptop size={40} className="shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#EA580C]">
                    Teach
                  </span>
                  <span className="block text-xs font-bold text-[#1F2937] truncate">
                    Live &amp; Recorded
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-white/90 border border-[#E5E7EB] p-3.5 shadow-xs flex items-center gap-3">
                <FloatingGraduationCap size={40} className="shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#EA580C]">
                    Guide
                  </span>
                  <span className="block text-xs font-bold text-[#1F2937] truncate">
                    Parent Sync
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Enrollment Selection Card */}
          <div className="lg:col-span-6">
            <div className="neo-container bg-white p-6 sm:p-8 lg:p-9 space-y-6">
              <div className="space-y-1.5">
                <h3 className="landing-card-title text-2xl sm:text-3xl text-[#1F2937]">
                  Join PrepNx Acad
                </h3>
                <p className="landing-body text-sm sm:text-base text-[#475569]">
                  Choose how you&apos;d like to be part of our learning community.
                </p>
              </div>

              {/* Three Individual Role Cards */}
              <div className="space-y-4">
                {COMMUNITY_ROLES.map((roleItem) => (
                  <Link
                    key={roleItem.id}
                    href={roleItem.href}
                    className={`group block rounded-2xl border p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${roleItem.cardClassName}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-4 min-w-0">
                        <div className="shrink-0 rounded-2xl overflow-hidden border border-[#E5E7EB] shadow-xs group-hover:scale-105 transition-transform duration-200">
                          <RoleIllustration roleId={roleItem.id} />
                        </div>

                        <div className="space-y-1 min-w-0">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider ${roleItem.badgeClassName}`}
                          >
                            {roleItem.badge}
                          </span>
                          <p className="text-xs sm:text-sm font-medium text-[#334155] leading-snug">
                            {roleItem.description}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-extrabold whitespace-nowrap shadow-xs transition-all shrink-0 self-start sm:self-center ${roleItem.buttonClassName}`}
                      >
                        <span>{roleItem.buttonLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
