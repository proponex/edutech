import type { BannerItem } from '@/types';

export type BannerPlacement = 'home' | 'login';

export interface BannerPlacementSpec {
  id: BannerPlacement;
  label: string;
  locationLabel: string;
  recommendedSize: string;
  aspectRatioLabel: string;
  aspectClass: string;
  helperNote: string;
}

export const BANNER_PLACEMENT_SPECS: Record<BannerPlacement, BannerPlacementSpec> = {
  home: {
    id: 'home',
    label: 'Home Page',
    locationLabel: 'Student Dashboard Home',
    recommendedSize: '1280 × 400 px',
    aspectRatioLabel: '3.2 : 1 Wide Landscape',
    aspectClass: 'aspect-[3.2/1]',
    helperNote: 'Full-width hero banner shown at the top of the Student Home Page.',
  },
  login: {
    id: 'login',
    label: 'Login Page',
    locationLabel: 'Public Login & Landing Split Card',
    recommendedSize: '680 × 620 px',
    aspectRatioLabel: '11 : 10 Card',
    aspectClass: 'aspect-[11/10]',
    helperNote: 'Featured promotional card beside the Sign-In box on the Login Page.',
  },
};

export const BANNER_PLACEMENT_LIST: BannerPlacementSpec[] = [
  BANNER_PLACEMENT_SPECS.home,
  BANNER_PLACEMENT_SPECS.login,
];

/**
 * Resolves explicit banner visibility placement ('home' | 'login') from either
 * the dedicated `placement` DB column or legacy fallback metadata markers.
 */
export function resolveExplicitBannerPlacement(
  banner: Pick<BannerItem, 'placement' | 'description'> | null | undefined
): BannerPlacement | null {
  if (!banner) return null;
  if (banner.placement === 'home' || banner.placement === 'login') {
    return banner.placement;
  }
  const desc = banner.description || '';
  if (desc.includes('[placement:login]')) return 'login';
  if (desc.includes('[placement:home]')) return 'home';
  return null;
}

/**
 * Returns true if the banner is allowed to render on the given page target.
 * Untargeted legacy rows remain visible on both until updated; targeted banners
 * appear strictly on their configured page ('home' or 'login').
 */
export function doesBannerMatchPlacement(
  banner: Pick<BannerItem, 'placement' | 'description'> | null | undefined,
  target: BannerPlacement
): boolean {
  const explicit = resolveExplicitBannerPlacement(banner);
  if (!explicit) return true;
  return explicit === target;
}

export function getBannerSpec(placement: BannerPlacement | null | undefined): BannerPlacementSpec {
  return placement === 'login' ? BANNER_PLACEMENT_SPECS.login : BANNER_PLACEMENT_SPECS.home;
}
