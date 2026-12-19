'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/badge';
import { GraduationCap, Menu, X, LogOut, LayoutDashboard, User, Bell, HelpCircle, ChevronDown } from 'lucide-react';
import { Profile } from '@/types';
import { StudentNotificationsPopover } from '@/components/layout/student-notifications-popover';
import { TeacherNotificationsPopover } from '@/components/teacher/TeacherNotificationsPopover';
import { ParentNotificationsPopover } from '@/components/parent/ParentNotificationsPopover';
import { NavbarWaveBackdrop } from '@/components/layout/navbar-wave-backdrop';
import { useScrolledNavbar } from '@/components/layout/use-scrolled-navbar';
import { performFullLogout } from '@/lib/auth-logout';
import { TeacherProfileModal } from '@/components/teacher/TeacherProfileModal';
import { ParentProfileModal } from '@/components/parent/ParentProfileModal';
import { ParentSupportModal } from '@/components/parent/ParentSupportModal';

type HeaderAuthSession = {
  user?: {
    id: string;
    email?: string;
    user_metadata?: {
      role?: string;
      name?: string;
    };
  } | null;
} | null;

let cachedHeaderProfile: Profile | null = null;

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const isScrolled = useScrolledNavbar();
  const pathnameRef = useRef(pathname);
  const [supabase] = useState(() => createClient());
  const [profile, setProfile] = useState<Profile | null>(() =>
    typeof window !== 'undefined' ? cachedHeaderProfile : null
  );
  const [loading, setLoading] = useState<boolean>(() =>
    typeof window !== 'undefined' ? !cachedHeaderProfile : true
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [teacherMenuOpen, setTeacherMenuOpen] = useState(false);
  const [teacherProfileOpen, setTeacherProfileOpen] = useState(false);
  const [studentMenuOpen, setStudentMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsUnreadCount, setNotificationsUnreadCount] = useState(0);
  const [parentMenuOpen, setParentMenuOpen] = useState(false);
  const [parentProfileOpen, setParentProfileOpen] = useState(false);
  const [parentSupportOpen, setParentSupportOpen] = useState(false);
  const studentMenuRef = useRef<HTMLDivElement>(null);
  const teacherMenuRef = useRef<HTMLDivElement>(null);
  const parentMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const authRequestIdRef = useRef(0);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (studentMenuRef.current && !studentMenuRef.current.contains(event.target as Node)) {
        setStudentMenuOpen(false);
      }
      if (teacherMenuRef.current && !teacherMenuRef.current.contains(event.target as Node)) {
        setTeacherMenuOpen(false);
      }
      if (parentMenuRef.current && !parentMenuRef.current.contains(event.target as Node)) {
        setParentMenuOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const clearCached = () => {
      cachedHeaderProfile = null;
      setProfile(null);
    };
    const handleTeacherUpdated = (event: Event) => {
      const updated = (event as CustomEvent<Profile>).detail;
      if (updated) {
        cachedHeaderProfile = updated;
        setProfile(updated);
      }
    };
    const handleOpenTeacherProfile = () => {
      setTeacherMenuOpen(false);
      setTeacherProfileOpen(true);
    };
    const handleParentUpdated = (event: Event) => {
      const updated = (event as CustomEvent<Profile>).detail;
      if (updated) {
        cachedHeaderProfile = updated;
        setProfile(updated);
      }
    };
    const handleOpenParentProfile = () => {
      setParentMenuOpen(false);
      setParentProfileOpen(true);
    };
    window.addEventListener('edutech-clear-profile-cache', clearCached);
    window.addEventListener('teacher-profile-updated', handleTeacherUpdated);
    window.addEventListener('open-teacher-profile', handleOpenTeacherProfile);
    window.addEventListener('parent-profile-updated', handleParentUpdated);
    window.addEventListener('open-parent-profile', handleOpenParentProfile);
    return () => {
      window.removeEventListener('edutech-clear-profile-cache', clearCached);
      window.removeEventListener('teacher-profile-updated', handleTeacherUpdated);
      window.removeEventListener('open-teacher-profile', handleOpenTeacherProfile);
      window.removeEventListener('parent-profile-updated', handleParentUpdated);
      window.removeEventListener('open-parent-profile', handleOpenParentProfile);
    };
  }, []);

  const isLandingRoute = pathname === '/';
  const isTeacherRoute = pathname?.startsWith('/teacher') ?? false;
  const isStudentRoute = pathname?.startsWith('/student') ?? false;
  const isParentRoute = pathname?.startsWith('/parent') ?? false;
  const isTeacher = !isLandingRoute && (profile?.role === 'teacher' || (!profile && isTeacherRoute));
  const isStudent = !isLandingRoute && (profile?.role === 'student' || (!profile && isStudentRoute));
  const isParent = !isLandingRoute && (profile?.role === 'parent' || (!profile && isParentRoute));

  useEffect(() => {
    let mounted = true;

    async function loadUser(session: HeaderAuthSession, explicitSignedOut = false) {
      const requestId = ++authRequestIdRef.current;

      if (!session?.user) {
        if (mounted && requestId === authRequestIdRef.current) {
          if (explicitSignedOut) {
            cachedHeaderProfile = null;
            setProfile(null);
          }
          setLoading(false);
        }
        return;
      }

      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();

        if (!mounted || requestId !== authRequestIdRef.current) return;

        if (data && !error) {
          let mergedProfile = { ...data };

          if (data.role === 'teacher') {
            const { data: tData } = await supabase.from('teachers').select('*').eq('id', session.user.id).single();
            if (tData) mergedProfile = { ...mergedProfile, ...tData };
          } else if (data.role === 'student') {
            const { data: sData } = await supabase.from('students').select('*').eq('id', session.user.id).single();
            if (sData) mergedProfile = { ...mergedProfile, ...sData };
          }

          if (!mounted || requestId !== authRequestIdRef.current) return;
          cachedHeaderProfile = mergedProfile as Profile;
          setProfile(mergedProfile as Profile);
        } else if (cachedHeaderProfile?.id === session.user.id) {
          // Preserve verified user profile across transient Supabase query blips
          setProfile(cachedHeaderProfile);
        } else {
          const metaRole = session.user.user_metadata?.role;
          const activePath = pathnameRef.current;
          const inferredRole =
            metaRole === 'teacher' || metaRole === 'student' || metaRole === 'parent' || metaRole === 'admin'
              ? metaRole
              : activePath?.startsWith('/teacher')
              ? 'teacher'
              : activePath?.startsWith('/parent')
              ? 'parent'
              : 'student';
          const resilientProfile = {
            id: session.user.id,
            email: session.user.email || '',
            name: session.user.user_metadata?.name || session.user.email?.split('@')[0] || 'User',
            role: inferredRole,
          } as Profile;
          cachedHeaderProfile = resilientProfile;
          setProfile(resilientProfile);
        }
      } catch {
        if (mounted && requestId === authRequestIdRef.current && cachedHeaderProfile?.id === session.user.id) {
          setProfile(cachedHeaderProfile);
        }
      } finally {
        if (mounted && requestId === authRequestIdRef.current) {
          setLoading(false);
        }
      }
    }

    // 1. Check initial session
    supabase.auth
      .getSession()
      .then((res: { data: { session: HeaderAuthSession }; error?: unknown }) => {
        if (!mounted) return;
        const hasSessionError = Boolean(res?.error);
        loadUser(res?.data?.session, !hasSessionError && !res?.data?.session);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    // 2. Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event: string, session: HeaderAuthSession) => {
      if (mounted) {
        loadUser(session, event === 'SIGNED_OUT');
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  // Fetch unread notifications count for authenticated students, teachers & parents
  useEffect(() => {
    if (isLandingRoute || (!isStudent && !isTeacher && !isParent) || !profile?.id) return;
    let ignore = false;
    async function checkUnread() {
      try {
        const endpoint = isTeacher
          ? '/api/teacher/notifications?page=1&limit=1'
          : isParent
          ? '/api/parent/notifications?page=1&limit=1'
          : '/api/student/notifications?page=1&limit=1';
        const res = await fetch(endpoint, {
          cache: 'no-store',
        });
        if (res.ok && !ignore) {
          const data = await res.json();
          if (data?.unreadCount !== undefined) {
            setNotificationsUnreadCount(data.unreadCount);
          }
        }
      } catch {
        // fail silently
      }
    }
    checkUnread();
    return () => {
      ignore = true;
    };
  }, [isLandingRoute, isStudent, isTeacher, isParent, profile?.id]);

  const [activeLandingHref, setActiveLandingHref] = useState<string>('/#home');

  const handleLogout = async () => {
    cachedHeaderProfile = null;
    setProfile(null);
    setTeacherMenuOpen(false);
    setStudentMenuOpen(false);
    setParentMenuOpen(false);
    setNotificationsOpen(false);
    await performFullLogout('/?auth=login#hero-login');
  };

  const getDashboardUrl = () => {
    if (!profile) return '/';
    switch (profile.role) {
      case 'admin':
        return '/admin';
      case 'teacher':
        return '/teacher';
      case 'parent':
        return '/parent';
      case 'student':
        return '/student';
      default:
        return '/';
    }
  };

  const handleStudentProfileClick = () => {
    if (typeof window !== 'undefined') {
      if (window.location.pathname === '/student') {
        window.dispatchEvent(new CustomEvent('open-student-profile'));
      } else {
        router.push('/student?openProfile=true');
      }
    }
  };

  // Portal or landing navigation links
  const navLinks = isLandingRoute
    ? [
        { name: 'Home', href: '/#home' },
        { name: 'How It Works', href: '/#how-it-works' },
        { name: 'Features', href: '/#features' },
      ]
    : isTeacher
    ? [
        { name: 'Overview', href: '/teacher?tab=overview' },
        { name: 'Students', href: '/teacher?tab=students' },
        { name: 'Analysis', href: '/teacher?tab=analysis' },
        { name: 'Monetization', href: '/teacher?tab=monetization' },
      ]
    : isStudent
    ? [
        { name: 'Home', href: '/student' },
        { name: 'Channels', href: '/student?tab=channels' },
        { name: 'Analysis', href: '/student?tab=analysis' },
        { name: 'Subscription', href: '/student/payments' },
      ]
    : isParent
    ? [
        { name: 'Overview', href: '/parent?tab=overview' },
        { name: 'Child Analysis', href: '/parent?tab=analysis' },
      ]
    : [];

  const brandLink = isLandingRoute
    ? '/'
    : isTeacher
    ? '/teacher'
    : isStudent
    ? '/student'
    : isParent
    ? '/parent'
    : '/';

  return (
    <>
    <header
      className={`fixed top-0 left-0 right-0 z-50 w-full border-b border-[#3D3D3D] bg-[#2A2A2A] text-white transition-shadow duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
        isScrolled
          ? 'shadow-[0_12px_32px_-8px_rgba(0,0,0,0.36)]'
          : 'shadow-[0_6px_20px_-6px_rgba(0,0,0,0.24)]'
      }`}
    >
      <div className="relative w-full">
        <NavbarWaveBackdrop isRounded={false} />
        <div className="h-16 flex items-center justify-between relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-8">
        {/* Brand Logo */}
        <Link href={brandLink} className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl border border-white/25 shadow-sm flex items-center justify-center text-white bg-white/10 backdrop-blur-md group-hover:bg-white/16 group-hover:border-[#6B6B6B] transition-colors">
            <GraduationCap className="w-4.5 h-4.5 text-white" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="brand-wordmark text-lg tracking-tight text-white">
              EDUTECH
            </span>
            <span className="brand-tagline text-[9px] uppercase text-[#F97316]">
              {isStudent
                ? 'Student Portal'
                : isTeacher
                ? 'Teacher Portal'
                : isParent
                ? 'Parent Portal'
                : profile?.role === 'admin'
                ? 'Admin Portal'
                : 'Digital Classroom'}
            </span>
          </div>
        </Link>

        {/* Center Nav Links */}
        <NavLinksWrapper
          navLinks={navLinks}
          isLanding={isLandingRoute}
          isTeacher={isTeacher}
          isStudent={isStudent}
          activeLandingHref={activeLandingHref}
          onLandingSelect={setActiveLandingHref}
        />

        {/* Right Section: For Teachers: Bell + Profile Photo. For Students: Bell + Profile Dropdown. For Others: Auth */}
        <div className="hidden sm:flex items-center gap-3">

          {!loading && profile ? (
            isTeacher ? (
              /* Teacher Header: Notifications Bell + Profile Avatar inside Glassy Container */
              <div className="flex items-center gap-1.5 p-1 rounded-full nav-glass-container">
                <div className="relative" ref={notificationsRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationsOpen(!notificationsOpen);
                      setTeacherMenuOpen(false);
                    }}
                    className={`relative w-8 h-8 rounded-full flex items-center justify-center border transition-all duration-150 cursor-pointer ${
                      notificationsOpen
                        ? 'bg-white text-[#171717] border-white shadow-xs'
                        : 'text-[#F5F5F5] border-transparent hover:bg-white/10 hover:border-[#6B6B6B] hover:text-white'
                    }`}
                    title="Notifications"
                    aria-label="View teacher notifications"
                  >
                    <Bell className="w-4 h-4 stroke-[2.25]" />
                    {notificationsUnreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full border border-white/80 bg-[#171717] text-white text-[10px] font-black flex items-center justify-center">
                        {notificationsUnreadCount > 9 ? '9+' : notificationsUnreadCount}
                      </span>
                    )}
                  </button>

                  <TeacherNotificationsPopover
                    isOpen={notificationsOpen}
                    onClose={() => setNotificationsOpen(false)}
                    onUnreadCountChange={(count) => setNotificationsUnreadCount(count)}
                  />
                </div>

                <div className="relative" ref={teacherMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherMenuOpen(!teacherMenuOpen);
                      setNotificationsOpen(false);
                    }}
                    className={`relative w-8 h-8 rounded-full overflow-hidden border focus:outline-none focus:ring-2 focus:ring-white/40 transition-all shrink-0 flex items-center justify-center cursor-pointer ${
                      teacherMenuOpen
                        ? 'bg-white text-[#171717] border-white ring-2 ring-white'
                        : 'text-[#F5F5F5] border-transparent hover:bg-white/10 hover:border-[#6B6B6B] hover:text-white'
                    }`}
                    title="Teacher Profile & Account"
                    aria-label="Open teacher profile menu"
                  >
                  {profile.photo_url ? (
                    <Image
                      src={profile.photo_url}
                      alt={profile.name || 'Teacher'}
                      width={32}
                      height={32}
                      className="w-full h-full object-cover"
                      unoptimized
                    />
                  ) : (
                    <User className="w-4 h-4" />
                  )}
                </button>

                {/* Dropdown Menu */}
                {teacherMenuOpen && (
                  <div className="absolute right-0 mt-3 w-64 rounded-2xl bg-white border border-[#E5E7EB] shadow-[0_12px_32px_-8px_rgba(17,24,39,0.12)] py-2 z-[100] animate-in fade-in zoom-in-95 text-[#1F2937]">
                    <div className="px-4 py-2.5 border-b border-[#E5E7EB]">
                      <p className="font-section-heading text-sm font-bold text-[#1F2937] truncate">
                        {profile.name || 'Educator'}
                      </p>
                      <p className="text-xs text-[#6B7280] truncate font-mono">
                        {profile.email}
                      </p>
                      <span className="inline-block mt-1.5 px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#FFEDD5] text-[#C2410C] border border-[#FDBA74] uppercase tracking-wide">
                        Teacher Portal
                      </span>
                    </div>
                    <div className="py-1 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          setTeacherMenuOpen(false);
                          setTeacherProfileOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-[#FFF7ED] text-[#1F2937] transition-colors text-left cursor-pointer"
                      >
                        <User className="w-4 h-4 text-[#F97316]" />
                        Profile
                      </button>
                    </div>
                      <div className="pt-1 border-t border-[#E5E7EB]">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2 px-4 py-2 text-xs font-extrabold text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer text-left"
                        >
                          <LogOut className="w-4 h-4" />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : isStudent ? (
              /* Prepnx Student Header: Bell + Dropdown Avatar inside Glassy Container */
              <div className="flex items-center gap-1.5 p-1 rounded-full nav-glass-container">
                {/* Notifications Dropdown with Paginated View All Updates */}
                <div className="relative" ref={notificationsRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationsOpen(!notificationsOpen);
                      setStudentMenuOpen(false);
                    }}
                    className={`relative w-8 h-8 rounded-full flex items-center justify-center border transition-all duration-150 cursor-pointer ${
                      notificationsOpen
                        ? 'bg-white text-[#171717] border-white shadow-xs'
                        : 'text-[#F5F5F5] border-transparent hover:bg-white/10 hover:border-[#6B6B6B] hover:text-white'
                    }`}
                    title="Notifications"
                    aria-label="View notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {notificationsUnreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full border border-white/80 bg-[#171717] text-white text-[10px] font-black flex items-center justify-center">
                        {notificationsUnreadCount > 9 ? '9+' : notificationsUnreadCount}
                      </span>
                    )}
                  </button>

                  <StudentNotificationsPopover
                    isOpen={notificationsOpen}
                    onClose={() => setNotificationsOpen(false)}
                    onUnreadCountChange={(count) => setNotificationsUnreadCount(count)}
                  />
                </div>

                {/* Profile Menu Dropdown */}
                <div className="relative" ref={studentMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setStudentMenuOpen(!studentMenuOpen);
                      setNotificationsOpen(false);
                    }}
                    className={`flex items-center gap-1.5 p-0.5 pr-2 rounded-full border transition-all duration-150 cursor-pointer group ${
                      studentMenuOpen
                        ? 'bg-white text-[#171717] border-white shadow-xs'
                        : 'text-[#F5F5F5] border-transparent hover:bg-white/10 hover:border-[#6B6B6B] hover:text-white'
                    }`}
                    title="Student Profile & Menu"
                    aria-label="Open student menu"
                  >
                    <div className="relative w-7 h-7 rounded-full overflow-hidden border border-white/25 group-hover:border-[#6B6B6B] flex items-center justify-center bg-[#404040] shrink-0">
                      {profile.photo_url ? (
                        <Image
                          src={profile.photo_url}
                          alt={profile.name || 'Student'}
                          width={28}
                          height={28}
                          className="w-full h-full object-cover"
                          unoptimized
                        />
                      ) : (
                        <User className="w-4 h-4" />
                      )}
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 transition-colors" />
                  </button>

                  {studentMenuOpen && (
                    <div className="absolute right-0 mt-3 w-64 rounded-2xl bg-white border border-[#E5E7EB] shadow-[0_12px_32px_-8px_rgba(17,24,39,0.12)] py-2 z-[100] animate-in fade-in zoom-in-95 text-[#1F2937]">
                      <div className="px-4 py-2.5 border-b border-[#E5E7EB]">
                        <p className="font-section-heading text-sm font-bold text-[#1F2937] truncate">
                          {profile.name || 'Prepnx Student'}
                        </p>
                        <p className="text-xs text-[#6B7280] truncate font-mono">
                          {profile.email}
                        </p>
                        <span className="inline-block mt-1.5 px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#FFEDD5] text-[#C2410C] border border-[#FDBA74] uppercase tracking-wide">
                          Student Portal
                        </span>
                      </div>

                      <div className="py-1 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => {
                            setStudentMenuOpen(false);
                            handleStudentProfileClick();
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-[#FFF7ED] text-[#1F2937] transition-colors text-left cursor-pointer"
                        >
                          <User className="w-4 h-4 text-[#F97316]" />
                          My Profile
                        </button>
                        <Link
                          href="/#help-center"
                          onClick={() => setStudentMenuOpen(false)}
                          className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-[#FFF7ED] text-[#1F2937] transition-colors text-left cursor-pointer"
                        >
                          <HelpCircle className="w-4 h-4 text-[#F97316]" />
                          Help &amp; Support
                        </Link>
                      </div>

                      <div className="pt-1 border-t border-[#E5E7EB]">
                        <button
                          type="button"
                          onClick={() => {
                            setStudentMenuOpen(false);
                            handleLogout();
                          }}
                          className="w-full flex items-center gap-2 px-4 py-2 text-xs font-extrabold text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer text-left"
                        >
                          <LogOut className="w-4 h-4" />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : isParent ? (
              /* Parent Header: Notifications Bell + Profile Icon Dropdown inside Glassy Container */
              <div className="flex items-center gap-1.5 p-1 rounded-full nav-glass-container">
                <div className="relative" ref={notificationsRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationsOpen(!notificationsOpen);
                      setParentMenuOpen(false);
                    }}
                    className={`relative w-8 h-8 rounded-full flex items-center justify-center border transition-all duration-150 cursor-pointer ${
                      notificationsOpen
                        ? 'bg-white text-[#171717] border-white shadow-xs'
                        : 'text-[#F5F5F5] border-transparent hover:bg-white/10 hover:border-[#6B6B6B] hover:text-white'
                    }`}
                    title="Notifications"
                    aria-label="View parent notifications"
                    aria-expanded={notificationsOpen}
                  >
                    <Bell className="w-4 h-4 stroke-[2.25]" />
                    {notificationsUnreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full border border-white/80 bg-[#171717] text-white text-[10px] font-black flex items-center justify-center">
                        {notificationsUnreadCount > 9 ? '9+' : notificationsUnreadCount}
                      </span>
                    )}
                  </button>

                  <ParentNotificationsPopover
                    isOpen={notificationsOpen}
                    onClose={() => setNotificationsOpen(false)}
                    onUnreadCountChange={(count) => setNotificationsUnreadCount(count)}
                  />
                </div>

                <div className="relative" ref={parentMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setParentMenuOpen((prev) => !prev);
                      setNotificationsOpen(false);
                    }}
                    className={`relative w-8 h-8 rounded-full overflow-hidden border focus:outline-none focus:ring-2 focus:ring-white/40 transition-all shrink-0 flex items-center justify-center cursor-pointer ${
                      parentMenuOpen
                        ? 'bg-white text-[#171717] border-white ring-2 ring-white'
                        : 'text-[#F5F5F5] border-transparent hover:bg-white/10 hover:border-[#6B6B6B] hover:text-white'
                    }`}
                    title="Parent Profile & Support"
                    aria-label="Open parent profile menu"
                    aria-expanded={parentMenuOpen}
                    aria-haspopup="menu"
                  >
                    {profile.photo_url ? (
                      <Image
                        src={profile.photo_url}
                        alt={profile.name || 'Parent'}
                        width={32}
                        height={32}
                        className="w-full h-full object-cover"
                        unoptimized
                      />
                    ) : (
                      <User className="w-4 h-4" />
                    )}
                  </button>

                  {parentMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-3 w-64 rounded-2xl bg-white border border-[#E5E7EB] shadow-[0_12px_32px_-8px_rgba(17,24,39,0.12)] py-2 z-[100] animate-in fade-in zoom-in-95 text-[#1F2937]"
                    >
                      <div className="px-4 py-2.5 border-b border-[#E5E7EB]">
                        <p className="font-section-heading text-sm font-bold text-[#1F2937] truncate">
                          {profile.name || 'Parent Account'}
                        </p>
                        <p className="text-xs text-[#6B7280] truncate font-mono">
                          {profile.email}
                        </p>
                      </div>
                      <div className="py-1 text-xs font-bold">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setParentMenuOpen(false);
                            setParentProfileOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-[#FFF7ED] text-[#1F2937] transition-colors text-left cursor-pointer"
                        >
                          <User className="w-4 h-4 text-[#F97316]" />
                          Profile
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setParentMenuOpen(false);
                            setParentSupportOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-[#FFF7ED] text-[#1F2937] transition-colors text-left cursor-pointer"
                        >
                          <HelpCircle className="w-4 h-4 text-[#F97316]" />
                          Support
                        </button>
                      </div>
                      <div className="pt-1 border-t border-[#E5E7EB]">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2 px-4 py-2 text-xs font-extrabold text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer text-left"
                        >
                          <LogOut className="w-4 h-4" />
                          Logout
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 p-1 rounded-full nav-glass-container">
                <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-white/15 text-white border border-white/25 capitalize">
                  {profile.role}
                </span>
                <Link href={getDashboardUrl()}>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold nav-glass-pill-idle transition-all cursor-pointer"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    Dashboard
                  </button>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="nav-ui-action inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs nav-glass-pill-idle transition-all cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Logout
                </button>
              </div>
            )
          ) : (isLandingRoute || (!loading && !isStudentRoute && !isTeacherRoute && !isParentRoute)) ? (
            <div className="flex items-center gap-1.5 p-1 rounded-full nav-glass-container">
              <Link
                href="/#hero-login"
                className="inline-flex items-center justify-center rounded-full px-3.5 py-1 text-xs sm:text-[13px] nav-ui-action nav-glass-pill-idle transition-all cursor-pointer"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center justify-center rounded-full border border-white bg-white hover:bg-[#E5E5E5] px-3.5 py-1 text-xs sm:text-[13px] nav-ui-action text-[#171717] shadow-xs transition-all cursor-pointer"
              >
                Create Account
              </Link>
            </div>
          ) : (
            <div className="w-9 h-9 bg-white/20 animate-pulse rounded-full border border-white/25" />
          )}
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            data-active={mobileMenuOpen ? 'true' : undefined}
            className="w-9 h-9 p-0 rounded-full nav-glass-btn flex items-center justify-center transition-all cursor-pointer"
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5 stroke-[2.5]" />
            ) : (
              <Menu className="w-5 h-5 stroke-[2.5]" />
            )}
          </button>
        </div>
      </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden relative z-10 border-t border-white/15 px-5 py-4 space-y-3 bg-[#2A2A2A]/95 backdrop-blur-md text-white">
          <NavLinksWrapper
            navLinks={navLinks}
            isLanding={isLandingRoute}
            isTeacher={isTeacher}
            isStudent={isStudent}
            activeLandingHref={activeLandingHref}
            onLandingSelect={setActiveLandingHref}
            mobile
            onNavigate={() => setMobileMenuOpen(false)}
          />
          <div className="pt-3 border-t border-white/15 flex flex-col gap-2">
            {profile ? (
              <>
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="text-sm font-medium text-[#D4D4D4]">
                    Logged in as <strong className="text-white">{profile.name}</strong>
                  </span>
                  {!isParent && (
                    <Badge variant="neutral" className="capitalize bg-white/15 text-white border-white/25">
                      {profile.role}
                    </Badge>
                  )}
                </div>
                {isStudent ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleStudentProfileClick();
                    }}
                    className="nav-glass-btn rounded-xl w-full py-2.5 px-4 text-sm font-bold transition-all cursor-pointer"
                  >
                    View Student Profile
                  </button>
                ) : isTeacher ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setTeacherProfileOpen(true);
                    }}
                    className="nav-glass-btn rounded-xl w-full py-2.5 px-4 text-sm font-bold transition-all cursor-pointer"
                  >
                    Profile
                  </button>
                ) : isParent ? (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setParentProfileOpen(true);
                      }}
                      className="nav-glass-btn rounded-xl w-full py-2.5 px-4 text-sm font-bold cursor-pointer flex items-center justify-center gap-2 transition-all"
                    >
                      <User className="w-4 h-4" />
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setParentSupportOpen(true);
                      }}
                      className="nav-glass-btn rounded-xl w-full py-2.5 px-4 text-sm font-bold cursor-pointer flex items-center justify-center gap-2 transition-all"
                    >
                      <HelpCircle className="w-4 h-4" />
                      Support
                    </button>
                  </div>
                ) : (
                  <Link
                    href={getDashboardUrl()}
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full inline-flex items-center justify-center rounded-xl border border-white bg-white hover:bg-[#E5E5E5] py-2.5 px-4 text-sm font-bold text-[#171717] transition-all"
                  >
                    Go to Dashboard
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-white/25 bg-white/12 text-white hover:bg-white hover:text-red-600 text-sm font-bold transition-all cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </>
            ) : isStudent ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleStudentProfileClick();
                }}
                className="nav-glass-btn rounded-xl w-full py-2.5 px-4 text-sm font-bold cursor-pointer transition-all"
              >
                View Student Profile
              </button>
            ) : (isLandingRoute || (!loading && !isTeacherRoute && !isParentRoute)) ? (
              <div className="flex gap-2 p-1 rounded-2xl nav-glass-container">
                <Link
                  href="/#hero-login"
                  className="flex-1 inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm nav-ui-action nav-glass-pill-idle transition-all"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="flex-1 inline-flex items-center justify-center rounded-xl border border-white bg-white hover:bg-[#E5E5E5] px-4 py-2.5 text-sm nav-ui-action text-[#171717] shadow-xs transition-all"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Create Account
                </Link>
              </div>
            ) : null}
          </div>
        </div>
        )}
      </div>
    </header>
    <div className="h-[65px] w-full shrink-0" aria-hidden="true" />
    {isTeacher && profile && teacherProfileOpen && (
      <TeacherProfileModal
        key={profile.id}
        isOpen={teacherProfileOpen}
        profile={profile}
        onClose={() => setTeacherProfileOpen(false)}
        onProfileUpdated={(updated) => {
          cachedHeaderProfile = updated;
          setProfile(updated);
        }}
        onLogout={handleLogout}
      />
    )}
    {isParent && profile && parentProfileOpen && (
      <ParentProfileModal
        key={profile.id}
        isOpen={parentProfileOpen}
        profile={profile}
        onClose={() => setParentProfileOpen(false)}
        onProfileUpdated={(updated) => {
          cachedHeaderProfile = updated;
          setProfile(updated);
        }}
        onLogout={handleLogout}
      />
    )}
    {isParent && profile && parentSupportOpen && (
      <ParentSupportModal
        isOpen={parentSupportOpen}
        onClose={() => setParentSupportOpen(false)}
      />
    )}
    </>
  );
}

function getNavContainerClass(mobile: boolean): string {
  return mobile
    ? 'flex flex-col gap-1.5 p-2 rounded-2xl nav-glass-container'
    : 'hidden md:flex items-center gap-1.5 p-1 rounded-full nav-glass-container';
}

function NavLinksWrapper({
  navLinks,
  isLanding = false,
  isTeacher,
  isStudent = false,
  activeLandingHref = '/#home',
  onLandingSelect,
  mobile = false,
  onNavigate,
}: {
  navLinks: { name: string; href: string }[];
  isLanding?: boolean;
  isTeacher: boolean;
  isStudent?: boolean;
  activeLandingHref?: string;
  onLandingSelect?: (href: string) => void;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  if (navLinks.length === 0) {
    return null;
  }

  return (
    <Suspense
      fallback={
        <nav className={getNavContainerClass(mobile)}>
          {navLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              onClick={onNavigate}
              className={
                mobile
                  ? 'px-4 py-2.5 rounded-full text-sm nav-ui-action nav-glass-pill-idle transition-all duration-150'
                  : 'px-4 py-1.5 rounded-full text-sm nav-ui-action nav-glass-pill-idle transition-all duration-150'
              }
            >
              {link.name}
            </Link>
          ))}
        </nav>
      }
    >
      <NavLinksContent
        navLinks={navLinks}
        isLanding={isLanding}
        isTeacher={isTeacher}
        isStudent={isStudent}
        activeLandingHref={activeLandingHref}
        onLandingSelect={onLandingSelect}
        mobile={mobile}
        onNavigate={onNavigate}
      />
    </Suspense>
  );
}

function NavLinksContent({
  navLinks,
  isLanding = false,
  isTeacher,
  isStudent = false,
  activeLandingHref = '/#home',
  onLandingSelect,
  mobile = false,
  onNavigate,
}: {
  navLinks: { name: string; href: string }[];
  isLanding?: boolean;
  isTeacher: boolean;
  isStudent?: boolean;
  activeLandingHref?: string;
  onLandingSelect?: (href: string) => void;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawTabParam = searchParams?.get('tab') || '';
  const currentTab = rawTabParam || 'overview';
  const normalizedTeacherTab =
    pathname === '/teacher/monetization' ||
    pathname === '/teacher/earnings' ||
    rawTabParam === 'monetization' ||
    rawTabParam === 'pricing' ||
    rawTabParam === 'earnings' ||
    rawTabParam === 'payout'
      ? 'monetization'
      : rawTabParam === 'students'
      ? 'students'
      : rawTabParam === 'analysis'
      ? 'analysis'
      : 'overview';

  const checkIsActive = (link: { name: string; href: string }) => {
    if (isLanding) {
      return activeLandingHref === link.href;
    }
    const linkTab = link.href.includes('tab=') ? link.href.split('tab=')[1] : null;
    if (isTeacher) {
      return normalizedTeacherTab === (linkTab || 'overview');
    }
    if (isStudent) {
      if (link.name === 'Home') {
        return pathname === '/student' && (!searchParams?.get('tab') || currentTab === 'home');
      }
      if (linkTab) {
        return currentTab === linkTab;
      }
      if (link.href.includes('payments')) {
        return pathname === '/student/payments' || currentTab === 'payments' || currentTab === 'subscription';
      }
    }
    if (linkTab) {
      return currentTab === linkTab;
    }
    return pathname === link.href;
  };

  const renderTabLink = (link: { name: string; href: string }, isMobileLayout: boolean) => {
    const isActive = checkIsActive(link);
    const sizeClasses = isMobileLayout ? 'px-4 py-2.5 text-center text-sm' : 'px-4 py-1 text-xs sm:text-[13px]';

    if (isActive) {
      return (
        <Link
          key={link.name}
          href={link.href}
          onClick={() => {
            if (isLanding && onLandingSelect) onLandingSelect(link.href);
            if (isMobileLayout && onNavigate) onNavigate();
          }}
          className={`nav-tubelight-pill inline-flex items-center justify-center rounded-full ${sizeClasses} nav-ui-action transition-all duration-150 cursor-pointer`}
        >
          <span aria-hidden="true" className="nav-tubelight-bar" />
          <span aria-hidden="true" className="nav-tubelight-wash" />
          <span className="nav-tubelight-label">{link.name}</span>
        </Link>
      );
    }

    return (
      <Link
        key={link.name}
        href={link.href}
        onClick={() => {
          if (isLanding && onLandingSelect) onLandingSelect(link.href);
          if (isMobileLayout && onNavigate) onNavigate();
        }}
        className={`inline-flex items-center justify-center rounded-full ${sizeClasses} nav-ui-action nav-glass-pill-idle transition-all duration-150 cursor-pointer`}
      >
        {link.name}
      </Link>
    );
  };

  return (
    <nav className={getNavContainerClass(mobile)}>
      {navLinks.map((link) => renderTabLink(link, mobile))}
    </nav>
  );
}
