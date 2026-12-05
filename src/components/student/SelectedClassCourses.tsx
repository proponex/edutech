'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lock,
  Search,
  Sparkles,
  Unlock,
  User,
  X,
} from 'lucide-react';
import {
  ClassChannelWithMeta,
  filterClassChannelsByQuery,
} from '@/components/student/bookshelf-theme';

interface SelectedClassCoursesProps {
  classNameTitle: string;
  courses: ClassChannelWithMeta[];
  loading: boolean;
}

/**
 * Displays courses belonging strictly to the selected class directly below
 * the 3D semicircular rotating bookshelf, preserving existing card metadata and Explore Course routing.
 */
export function SelectedClassCourses({
  classNameTitle,
  courses,
  loading,
}: SelectedClassCoursesProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const trimmedQuery = searchQuery.trim();

  const filteredCourses = useMemo(
    () => filterClassChannelsByQuery(courses, searchQuery),
    [courses, searchQuery]
  );

  return (
    <div className="neo-card-secondary bg-white p-5 sm:p-6 lg:p-7 space-y-5">
      {/* Header + Class-Scoped Channel Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b-2 border-[#111111]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EEE8FF] border-2 border-[#111111] flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 text-[#111111]" />
          </div>
          <div>
            <h3 className="font-display text-lg sm:text-xl font-black text-[#111111] tracking-tight">
              Courses for {classNameTitle}
            </h3>
            <p className="text-xs text-[#434343] font-normal">
              Verified educator channels and structured syllabus modules for {classNameTitle}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
          <div className="relative flex items-center w-full sm:w-64 lg:w-72 rounded-xl border-2 border-[#111111] bg-white shadow-[3px_3px_0_#111111] focus-within:shadow-[3px_3px_0_#9677D9] transition-shadow">
            <Search className="w-4 h-4 text-[#6244A6] ml-3 shrink-0" aria-hidden="true" />
            <input
              type="text"
              role="searchbox"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${classNameTitle} channels...`}
              aria-label={`Search channels for ${classNameTitle}`}
              className="w-full px-2.5 py-2 text-xs sm:text-sm font-medium bg-transparent text-[#111111] placeholder:text-[#6B6B6B] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear channel search"
                className="p-1 mr-1.5 rounded-lg text-[#434343] hover:text-[#111111] hover:bg-[#EEE8FF] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <span className="inline-flex items-center justify-center px-3 py-2 rounded-lg text-xs font-extrabold bg-[#EEE8FF] text-[#111111] border-2 border-[#111111] shrink-0 self-start sm:self-auto">
            {loading
              ? 'Loading…'
              : trimmedQuery
              ? `${filteredCourses.length} of ${courses.length} ${
                  courses.length === 1 ? 'Course' : 'Courses'
                }`
              : `${courses.length} ${courses.length === 1 ? 'Course' : 'Courses'}`}
          </span>
        </div>
      </div>

      {/* Loading Skeleton State */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pb-2">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="neo-card-secondary overflow-hidden bg-white p-6 space-y-4 animate-pulse"
            >
              <div className="h-2 -mx-6 -mt-6 mb-4 bg-[#EEE8FF] border-b-2 border-[#111111]" />
              <div className="flex items-center justify-between">
                <div className="w-14 h-14 rounded-xl bg-[#F1F0EA] border-2 border-[#111111]" />
                <div className="w-20 h-6 rounded-lg bg-[#F1F0EA] border border-[#111111]" />
              </div>
              <div className="space-y-2">
                <div className="h-5 w-3/4 rounded-md bg-[#F1F0EA]" />
                <div className="h-3.5 w-1/2 rounded-md bg-[#F1F0EA]" />
                <div className="h-10 w-full rounded-lg bg-[#F1F0EA]" />
              </div>
              <div className="h-10 w-full rounded-xl bg-[#111111]/10 border-2 border-[#111111]" />
            </div>
          ))}
        </div>
      ) : filteredCourses.length > 0 ? (
        /* Course Cards Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pb-2">
          {filteredCourses.map((course) => {
            const primarySubject =
              course.specializations && course.specializations.length > 0
                ? course.specializations.slice(0, 2).join(' · ')
                : 'Full Syllabus';
            const minRupees =
              typeof course.minStudentMonthlyPaise === 'number' &&
              course.minStudentMonthlyPaise > 0
                ? Math.round(course.minStudentMonthlyPaise / 100).toLocaleString('en-IN')
                : null;

            return (
              <div
                key={course.id}
                className="group relative neo-card-secondary overflow-hidden bg-white p-6 sm:p-7 flex flex-col justify-between hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_#9677D9] transition-[transform,box-shadow] duration-150"
              >
                {/* Top Flush Accent Bar */}
                <div className="h-2 -mx-6 -mt-6 sm:-mx-7 sm:-mt-7 mb-5 bg-[#9677D9] border-b-2 border-[#111111]" />

                <div className="space-y-4">
                  {/* Header: Thumbnail/Icon & Subscription/Access Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-14 h-14 rounded-xl bg-[#EEE8FF] border-2 border-[#111111] text-[#111111] flex items-center justify-center shadow-[3px_3px_0_#111111] overflow-hidden shrink-0">
                      {course.photo_url ? (
                        <div className="relative w-full h-full">
                          <Image
                            src={course.photo_url}
                            alt={course.name}
                            fill
                            className="object-cover"
                            unoptimized
                          />
                        </div>
                      ) : (
                        <BookOpen className="w-7 h-7 text-[#111111]" />
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold bg-white text-[#111111] border-2 border-[#111111]">
                        {classNameTitle}
                      </span>

                      {course.isSubscribed ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-[#111111]">
                          <Unlock className="w-3 h-3 text-emerald-700" />
                          Subscribed
                        </span>
                      ) : course.hasPaidPlan ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-[#EEE8FF] text-[#111111] border border-[#111111]">
                          <Lock className="w-3 h-3 text-[#6244A6]" />
                          {minRupees ? `From ₹${minRupees}/mo` : 'Paid Access'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider bg-white text-[#111111] border border-[#111111]">
                          <Sparkles className="w-3 h-3 text-[#6244A6]" />
                          Open Preview
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Course Title, Teacher Name, Subject & Description */}
                  <div className="space-y-1.5">
                    <h4 className="font-display text-lg sm:text-xl font-black text-[#111111] group-hover:text-[#6244A6] transition-colors line-clamp-1">
                      {course.name}
                    </h4>

                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#434343]">
                      <span className="inline-flex items-center gap-1 text-[#111111]">
                        <User className="w-3.5 h-3.5 text-[#6244A6]" />
                        {course.teacherName || 'Prepnx Faculty'}
                      </span>
                      <span aria-hidden="true">&bull;</span>
                      <span className="px-2 py-0.5 rounded-lg border border-[#111111]/40 bg-white text-[11px] font-extrabold text-[#111111]">
                        {primarySubject}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-[#434343] font-normal pt-1 line-clamp-2 leading-relaxed">
                      {course.description ||
                        'Comprehensive video lectures, chapter notes, and practice tests designed for academic excellence.'}
                    </p>
                  </div>

                  {/* Feature Highlights */}
                  <div className="flex items-center gap-3 pt-1 text-xs font-bold text-[#434343]">
                    <span className="flex items-center gap-1 text-[#111111]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#6244A6]" />
                      Structured Syllabus
                    </span>
                    <span aria-hidden="true">&bull;</span>
                    <span>HD Video Lessons</span>
                  </div>
                </div>

                {/* Bottom Action Button (Preserves Existing Explore Course Navigation) */}
                <div className="pt-6">
                  <Link
                    href={`/channels/${course.id}`}
                    className="neo-button w-full py-3 px-5 text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer group/btn"
                  >
                    <span>Explore Course</span>
                    <ArrowRight className="w-4 h-4 text-white group-hover/btn:translate-x-1 transition-transform stroke-[2.5]" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : courses.length > 0 && trimmedQuery ? (
        /* Empty Search Match State strictly scoped to selected class */
        <div className="w-full bg-white rounded-2xl p-8 sm:p-10 border-2 border-dashed border-[#111111] text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EEE8FF] border-2 border-[#111111] text-[#111111] flex items-center justify-center mx-auto shadow-[4px_4px_0_#111111]">
            <Search className="w-7 h-7 text-[#111111]" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h4 className="font-display text-lg sm:text-xl font-black text-[#111111]">
              No channels found for &ldquo;{trimmedQuery}&rdquo; in {classNameTitle}.
            </h4>
            <p className="text-xs sm:text-sm text-[#434343] leading-relaxed">
              Only channels assigned to {classNameTitle} appear here. Try searching another channel name or clear the filter.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="neo-button-secondary inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear Search</span>
            </button>
          </div>
        </div>
      ) : (
        /* Clean Empty State when NO courses exist for selected class */
        <div className="w-full bg-white rounded-2xl p-8 sm:p-12 border-2 border-dashed border-[#111111] text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#EEE8FF] border-2 border-[#111111] text-[#111111] flex items-center justify-center mx-auto shadow-[4px_4px_0_#111111]">
            <BookOpen className="w-8 h-8 text-[#111111]" />
          </div>
          <div className="space-y-2 max-w-md mx-auto">
            <h4 className="font-display text-xl sm:text-2xl font-black text-[#111111]">
              No courses currently available for {classNameTitle}.
            </h4>
            <p className="text-xs sm:text-sm text-[#434343] leading-relaxed">
              Our master educators are actively preparing high-definition video lessons and test series for {classNameTitle}. Please check back shortly or explore our other active channels.
            </p>
          </div>
          <div className="pt-3">
            <Link
              href="/student?tab=channels"
              className="neo-button inline-flex items-center gap-2 px-6 py-3 text-xs sm:text-sm cursor-pointer group/btn"
            >
              <span>Browse All Active Channels</span>
              <ArrowRight className="w-4 h-4 text-white transition-transform" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
