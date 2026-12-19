'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { createClient } from '@/lib/supabase/client';
import { TeacherPricingManager } from '@/components/teacher/TeacherPricingManager';
import { ChannelItem } from '@/types';
import { TeacherService } from '@/lib/teacher-service';
import { Loader2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

function TeacherMonetizationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedChannelId = searchParams.get('channelId') || undefined;
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [channels, setChannels] = useState<ChannelItem[]>([]);

  useEffect(() => {
    async function load() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          router.push('/');
          return;
        }

        const chs = await TeacherService.getTeacherChannels(user.id);
        setChannels(chs);
      } catch (err) {
        console.error('Error loading channels for monetization:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [router, supabase]);

  if (loading) {
    return (
      <div className="min-h-screen dashboard-background flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[#9677D9] animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen dashboard-background flex flex-col text-[#111111] dark:text-neutral-100">
      <Header />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Link
          href="/teacher"
          className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider font-display text-[#434343] hover:text-[#111111] dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          <span>Back to Teacher Dashboard</span>
        </Link>
        <TeacherPricingManager channels={channels} selectedChannelId={requestedChannelId} />
      </main>
      <Footer />
    </div>
  );
}

export default function TeacherMonetizationPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen dashboard-background flex flex-col">
          <Header />
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-[#9677D9] animate-spin" />
          </div>
        </div>
      }
    >
      <TeacherMonetizationContent />
    </Suspense>
  );
}
