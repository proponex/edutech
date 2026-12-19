'use client';

import React from 'react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { HeroSplitSection } from '@/components/home/hero-split-section';
import { HowItWorksSection } from '@/components/home/how-it-works-section';
import { FeaturesSection } from '@/components/home/features-section';
import { JoinCommunitySection } from '@/components/home/JoinCommunitySection';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col text-[#1F2937] selection:bg-[#FFEDD5] selection:text-[#C2410C] public-landing">
      <Header />
      <main className="flex-1">
        {/* 1. HERO: PROMOTIONAL BANNER (LEFT) + LOGIN PANEL (RIGHT) */}
        <HeroSplitSection />

        {/* 2. HOW IT WORKS (4 CLEAR STEPS) */}
        <HowItWorksSection />

        {/* 3. FEATURES (SUPPORTED PLATFORM CAPABILITIES IN EDITORIAL BENTO GRID) */}
        <FeaturesSection />

        {/* 4. JOIN OUR COMMUNITY (ROLE ENROLLMENT PORTALS) */}
        <JoinCommunitySection />
      </main>

      {/* 5. FOOTER */}
      <Footer tone="dashboard" />
    </div>
  );
}
