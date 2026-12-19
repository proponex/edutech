'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { performFullLogout } from '@/lib/auth-logout';
import { NavbarWaveBackdrop } from '@/components/layout/navbar-wave-backdrop';
import { useScrolledNavbar } from '@/components/layout/use-scrolled-navbar';
import { AccountProfileModal } from '@/components/shared/AccountProfileModal';
import {
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { Profile } from '@/types';

const ADMIN_NAV_TABS = [
  { name: 'Income', href: '/admin' },
  { name: 'Payment Analytics', href: '/admin/analytics' },
  { name: 'Users', href: '/admin/users' },
  { name: 'Banner Management', href: '/admin/banners' },
  { name: 'Issues', href: '/admin/issues' },
] as const;

function isAdminTabActive(href: string, pathname: string): boolean {
  if (href === '/admin') {
    return (
      pathname === '/admin' ||
      pathname.startsWith('/admin/income') ||
      pathname.startsWith('/admin/earnings') ||
      pathname.startsWith('/admin/withdrawals')
    );
  }
  if (href === '/admin/analytics') {
    return (
      pathname.startsWith('/admin/analytics') ||
      pathname.startsWith('/admin/payments') ||
      pathname.startsWith('/admin/enrollments')
    );
  }
  if (href === '/admin/users') {
    return (
      pathname.startsWith('/admin/users') ||
      pathname.startsWith('/admin/students') ||
      pathname.startsWith('/admin/teachers') ||
      pathname.startsWith('/admin/parents')
    );
  }
  if (href === '/admin/banners') {
    return pathname.startsWith('/admin/banners');
  }
  if (href === '/admin/issues') {
    return pathname.startsWith('/admin/issues');
  }
  return pathname === href;
}

function AdminNavPills({
  pathname,
  mobile = false,
  onNavigate,
}: {
  pathname: string;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav
      aria-label={mobile ? 'Mobile admin navigation' : 'Admin portal sections'}
      className={
        mobile
          ? 'flex flex-col gap-1.5 p-2 rounded-2xl nav-glass-container'
          : 'hidden lg:flex items-center gap-1 xl:gap-1.5 p-1 rounded-full nav-glass-container'
      }
    >
      {ADMIN_NAV_TABS.map((tab) => {
        const isActive = isAdminTabActive(tab.href, pathname);
        const sizeClass = mobile
          ? 'px-4 py-2.5 text-center text-sm'
          : 'px-3 xl:px-3.5 py-1 text-xs xl:text-[13px] whitespace-nowrap';

        return isActive ? (
          <Link
            key={tab.name}
            href={tab.href}
            onClick={onNavigate}
            className={`nav-tubelight-pill inline-flex items-center justify-center rounded-full ${sizeClass} nav-ui-action transition-all duration-150 cursor-pointer`}
          >
            <span aria-hidden="true" className="nav-tubelight-bar" />
            <span aria-hidden="true" className="nav-tubelight-wash" />
            <span className="nav-tubelight-label">{tab.name}</span>
          </Link>
        ) : (
          <Link
            key={tab.name}
            href={tab.href}
            onClick={onNavigate}
            className={`inline-flex items-center justify-center rounded-full ${sizeClass} nav-ui-action nav-glass-pill-idle transition-all duration-150 cursor-pointer`}
          >
            {tab.name}
          </Link>
        );
      })}
    </nav>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isScrolled = useScrolledNavbar();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [adminProfileOpen, setAdminProfileOpen] = useState(false);
  const adminMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (adminMenuRef.current && !adminMenuRef.current.contains(event.target as Node)) {
        setAdminMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Authentication & Role Check
  useEffect(() => {
    let isMounted = true;

    async function checkAdmin() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        // Not logged in on protected admin route -> redirect to landing page login
        if (!user) {
          router.replace('/?auth=login#hero-login');
          return;
        }

        // Verify admin role
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        if (error || !data || data.role !== 'admin') {
          await performFullLogout('/?auth=login#hero-login');
          return;
        }

        if (isMounted) {
          setProfile(data as Profile);
          setLoading(false);
        }
      } catch {
        router.replace('/?auth=login#hero-login');
        if (isMounted) setLoading(false);
      }
    }

    checkAdmin();

    return () => {
      isMounted = false;
    };
  }, [router, supabase]);

  const handleLogout = async () => {
    await performFullLogout('/?auth=login#hero-login');
  };

  // Loading state: Show clean centered loading screen without rendering dashboard shell
  if (loading || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center dashboard-background font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#F97316] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-bold uppercase tracking-wider text-[#1F2937] dark:text-neutral-300">
            Verifying Admin Authorization...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col dashboard-background text-[#1F2937] font-sans">
      {/* Top Navbar */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 w-full border-b border-[#3D3D3D] bg-[#2A2A2A] text-white transition-shadow duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
          isScrolled
            ? 'shadow-[0_12px_32px_-8px_rgba(0,0,0,0.36)]'
            : 'shadow-[0_6px_20px_-6px_rgba(0,0,0,0.24)]'
        }`}
      >
        <div className="relative w-full">
          <NavbarWaveBackdrop isRounded={false} />

          <div className="h-16 flex items-center justify-between gap-3 relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
            {/* Brand Logo */}
            <Link href="/admin" className="flex items-center gap-2.5 shrink-0 group">
              <div className="w-9 h-9 bg-white/10 backdrop-blur-md text-white rounded-xl border border-white/25 shadow-sm flex items-center justify-center shrink-0 group-hover:bg-white/16 group-hover:border-[#6B6B6B] transition-colors">
                <ShieldCheck className="w-4.5 h-4.5 text-white" />
              </div>
              <div className="flex flex-col leading-tight">
                <span className="brand-wordmark text-lg tracking-tight text-white">
                  EDUTECH
                </span>
                <span className="brand-tagline text-[9px] uppercase text-[#F97316]">
                  Admin Dashboard
                </span>
              </div>
            </Link>

            {/* Center Tab Selector Pill Bar */}
            <AdminNavPills pathname={pathname} />

            {/* Right Section: Admin Profile Icon Dropdown */}
            <div className="hidden lg:flex items-center p-1 rounded-full nav-glass-container shrink-0">
              <div className="relative" ref={adminMenuRef}>
                <button
                  type="button"
                  onClick={() => setAdminMenuOpen((prev) => !prev)}
                  className={`relative w-8 h-8 rounded-full overflow-hidden border focus:outline-none focus:ring-2 focus:ring-white/40 transition-all shrink-0 flex items-center justify-center cursor-pointer ${
                    adminMenuOpen
                      ? 'bg-white text-[#171717] border-white ring-2 ring-white'
                      : 'text-[#F5F5F5] border-transparent hover:bg-white/10 hover:border-[#6B6B6B] hover:text-white'
                  }`}
                  aria-label="Open admin profile menu"
                  title="Admin Profile & Account"
                  aria-expanded={adminMenuOpen}
                  aria-haspopup="menu"
                >
                  {profile.photo_url ? (
                    <Image
                      src={profile.photo_url}
                      alt={profile.name || 'Admin'}
                      width={32}
                      height={32}
                      className="w-full h-full object-cover"
                      unoptimized
                    />
                  ) : (
                    <User className="w-4 h-4" />
                  )}
                </button>

                {adminMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-3 w-64 rounded-2xl bg-white border border-[#E5E7EB] shadow-[0_12px_32px_-8px_rgba(17,24,39,0.12)] py-2 z-[100] animate-in fade-in zoom-in-95 text-[#1F2937]"
                  >
                    <div className="px-4 py-2.5 border-b border-[#E5E7EB]">
                      <p className="font-section-heading text-sm font-bold text-[#1F2937] truncate">
                        {profile?.name || 'Administrator'}
                      </p>
                      <p className="text-xs text-[#6B7280] truncate font-mono">
                        {profile?.email}
                      </p>
                      <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-[#FFEDD5] text-[#C2410C] border border-[#FDBA74] uppercase tracking-wide">
                        <Sparkles className="w-3 h-3 text-[#F97316]" />
                        Financial Ledger Active
                      </span>
                    </div>

                    <div className="py-1 text-xs font-bold">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAdminMenuOpen(false);
                          setAdminProfileOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-[#FFF7ED] text-[#1F2937] transition-colors cursor-pointer text-left"
                      >
                        <User className="w-4 h-4 text-[#F97316]" />
                        <span>Profile</span>
                      </button>
                    </div>

                    <div className="pt-1 border-t border-[#E5E7EB]">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAdminMenuOpen(false);
                          handleLogout();
                        }}
                        className="w-full flex items-center gap-2 px-4 py-2 text-xs font-extrabold text-red-600 hover:bg-red-50 transition-colors cursor-pointer text-left"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile/Tablet Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              data-active={mobileMenuOpen ? 'true' : undefined}
              className="lg:hidden w-9 h-9 p-0 rounded-full nav-glass-btn flex items-center justify-center transition-all cursor-pointer"
              aria-label="Toggle admin navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          {/* Mobile/Tablet Dropdown Drawer (below 1024px) */}
          {mobileMenuOpen && (
            <div className="lg:hidden relative z-10 border-t border-white/15 bg-[#2A2A2A]/95 backdrop-blur-md text-white px-5 py-4 space-y-3">
              <AdminNavPills
                pathname={pathname}
                mobile
                onNavigate={() => setMobileMenuOpen(false)}
              />

              <div className="flex items-center justify-between gap-3 px-2 pt-2 border-t border-white/15">
                <div className="min-w-0">
                  <p className="text-xs font-black text-white truncate">
                    {profile?.name || 'Administrator'}
                  </p>
                  <p className="text-[11px] text-[#D4D4D4] truncate">{profile?.email}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAdminProfileOpen(true);
                }}
                className="nav-glass-btn rounded-xl w-full py-2 px-4 text-sm font-bold cursor-pointer flex items-center justify-center gap-2 transition-all"
              >
                <User className="w-4 h-4" />
                Profile
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="w-full py-2 px-4 rounded-xl border border-white/25 bg-white/12 text-white hover:bg-white hover:text-red-600 text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </header>
      <div className="h-[65px] w-full shrink-0" aria-hidden="true" />

      {/* Main Content Area (Full Width without Sidebar Offset) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-10 sm:pb-12">
        {children}
      </main>

      {profile && adminProfileOpen && (
        <AccountProfileModal
          key={profile.id}
          isOpen={adminProfileOpen}
          profile={profile}
          onClose={() => setAdminProfileOpen(false)}
          onProfileUpdated={(updated) => setProfile(updated)}
          onLogout={handleLogout}
          roleTable={null}
          subtitle="Update your administrator profile photo and contact info"
          badgeLabel="Verified Admin"
          photoHint="JPG, PNG, or WEBP shown on your admin account."
          roleFallback="Admin"
          eventName="admin-profile-updated"
          idPrefix="admin"
        />
      )}
    </div>
  );
}
