import { ChannelItem, ClassItem } from '@/types';

export interface BookColorPalette {
  name: string;
  coverBg: string;
  coverBand: string;
  spineBg: string;
  trimColor: string;
  innerCoverBg: string;
  accentBg: string;
}

/**
 * Curated educational library hardcover colour palette.
 * Deliberately rich, tactile, non-childish academic bindings.
 */
export const LIBRARY_BOOK_PALETTES: BookColorPalette[] = [
  {
    name: 'Deep Navy',
    coverBg: '#1B2A4A',
    coverBand: '#253963',
    spineBg: '#131E36',
    trimColor: '#E4C988',
    innerCoverBg: '#23355B',
    accentBg: '#2F4675',
  },
  {
    name: 'Burgundy',
    coverBg: '#5E202E',
    coverBand: '#782B3D',
    spineBg: '#461621',
    trimColor: '#EAD09B',
    innerCoverBg: '#6B2636',
    accentBg: '#8A3347',
  },
  {
    name: 'Forest Green',
    coverBg: '#1F3F32',
    coverBand: '#2B5544',
    spineBg: '#162E24',
    trimColor: '#DFCA93',
    innerCoverBg: '#274C3D',
    accentBg: '#346652',
  },
  {
    name: 'Warm Terracotta',
    coverBg: '#C2410C',
    coverBand: '#EA580C',
    spineBg: '#9A3412',
    trimColor: '#FED7AA',
    innerCoverBg: '#B45309',
    accentBg: '#F97316',
  },
  {
    name: 'Royal Blue',
    coverBg: '#224070',
    coverBand: '#2E5490',
    spineBg: '#182F54',
    trimColor: '#D6E2F5',
    innerCoverBg: '#2A4C82',
    accentBg: '#3B64A6',
  },
  {
    name: 'Teal',
    coverBg: '#1B4B50',
    coverBand: '#25646B',
    spineBg: '#13373B',
    trimColor: '#D2ECE7',
    innerCoverBg: '#22595F',
    accentBg: '#2E767E',
  },
  {
    name: 'Warm Brown',
    coverBg: '#4E3426',
    coverBand: '#674634',
    spineBg: '#38241A',
    trimColor: '#E7CEA9',
    innerCoverBg: '#5C3E2E',
    accentBg: '#7A5440',
  },
  {
    name: 'Charcoal',
    coverBg: '#272932',
    coverBand: '#3B3E4B',
    spineBg: '#1B1C23',
    trimColor: '#DEDEE8',
    innerCoverBg: '#313440',
    accentBg: '#484C5C',
  },
  {
    name: 'Saffron Ochre',
    coverBg: '#B45309',
    coverBand: '#D97706',
    spineBg: '#92400E',
    trimColor: '#FEF3C7',
    innerCoverBg: '#A16207',
    accentBg: '#F59E0B',
  },
  {
    name: 'Muted Crimson',
    coverBg: '#6E2E28',
    coverBand: '#873C35',
    spineBg: '#52201B',
    trimColor: '#ECD1B9',
    innerCoverBg: '#7A352E',
    accentBg: '#99473F',
  },
];

export type BookCoverMotif =
  | 'lighthouse'
  | 'arch'
  | 'compass'
  | 'orbit'
  | 'prism'
  | 'botanical'
  | 'waves'
  | 'peaks';

export const BOOK_COVER_MOTIFS: BookCoverMotif[] = [
  'lighthouse',
  'arch',
  'compass',
  'orbit',
  'prism',
  'botanical',
  'waves',
  'peaks',
];

export function getBookCoverMotif(_classItem: ClassItem, index: number): BookCoverMotif {
  return BOOK_COVER_MOTIFS[Math.abs(index) % BOOK_COVER_MOTIFS.length];
}

export function getBookPalette(_classItem: ClassItem, index: number): BookColorPalette {
  return LIBRARY_BOOK_PALETTES[Math.abs(index) % LIBRARY_BOOK_PALETTES.length];
}

export function getBookSpineTitle(className: string): string {
  const trimmed = (className || '').trim();
  const upper = trimmed.toUpperCase();
  if (upper === 'KINDERGARTEN') return 'KINDERGARTEN';
  return upper;
}

export function getAcademicSubtitle(className: string, displayOrder?: number): string {
  const lower = (className || '').toLowerCase();
  if (lower.includes('lkg') || lower.includes('ukg') || lower.includes('kinder') || lower.includes('pre')) {
    return 'Early Foundation';
  }
  const match = lower.match(/(\d+)/);
  const grade = match?.[1] ? parseInt(match[1], 10) : (displayOrder ?? 0);

  if (grade >= 1 && grade <= 5) return 'Primary Curriculum';
  if (grade >= 6 && grade <= 8) return 'Middle School';
  if (grade === 9 || grade === 10) return 'Board Foundation';
  if (grade === 11 || grade === 12) return 'Senior Secondary';
  return 'Prepnx Academic';
}

export function getVolumeNumber(classItem: ClassItem, index: number): string {
  const safeName = classItem?.name || '';
  const match = safeName.match(/(\d+)/);
  if (match?.[1]) return `VOL. ${match[1].padStart(2, '0')}`;
  if (safeName.toLowerCase().includes('lkg')) return 'VOL. K1';
  if (safeName.toLowerCase().includes('ukg')) return 'VOL. K2';
  if (safeName.toLowerCase().includes('kinder')) return 'VOL. KG';
  return `VOL. ${String(index + 1).padStart(2, '0')}`;
}

export interface ClassChannelWithMeta extends ChannelItem {
  teacherName?: string;
  minStudentMonthlyPaise?: number | null;
  hasPaidPlan?: boolean;
  isSubscribed?: boolean;
}

/**
 * Matches a Supabase channel record strictly to the selected ClassItem.
 * Supports primary channels.class_id, junction channel_classes, and normalized name checks.
 */
export function doesChannelMatchClass(
  channel: {
    class_id?: string | null;
    name?: string;
    class?: { id?: string; name?: string } | null;
    classes?: Array<{ id?: string; name?: string }> | null;
    channel_classes?: Array<{ class_id: string }> | null;
  },
  targetClass: ClassItem
): boolean {
  const targetId = targetClass.id;
  const targetNameNorm = targetClass.name.toLowerCase().trim();

  // 1. Direct primary ID or junction table match (authoritative)
  if (channel.class_id && channel.class_id === targetId) return true;
  if (channel.class?.id && channel.class.id === targetId) return true;
  if (channel.classes?.some((c) => c.id === targetId)) return true;
  if (channel.channel_classes?.some((cc) => cc.class_id === targetId)) return true;

  // If the channel explicitly declares class IDs that DO NOT match targetId, reject immediately
  const explicitClassIds = [
    ...(channel.class_id ? [channel.class_id] : []),
    ...(channel.class?.id ? [channel.class.id] : []),
    ...((channel.classes || []).map((c) => c.id).filter(Boolean) as string[]),
    ...((channel.channel_classes || []).map((cc) => cc.class_id).filter(Boolean)),
  ];
  if (explicitClassIds.length > 0) {
    // Also permit normalized class.name equivalence (e.g. legacy rows referencing another UUID for "Class 12")
    const chClassNameNorm = (channel.class?.name || '').toLowerCase().trim();
    if (chClassNameNorm && chClassNameNorm === targetNameNorm) return true;
    return false;
  }

  // 2. Fallback strictly when no explicit class ID exists
  const chClassName = (channel.class?.name || '').toLowerCase().trim();
  const chTitle = (channel.name || '').toLowerCase().trim();
  const numMatch = targetNameNorm.match(/class\s*(\d+)/i);
  if (numMatch) {
    const num = numMatch[1];
    const regex = new RegExp(`\\bclass\\s*${num}\\b`, 'i');
    return regex.test(chClassName) || regex.test(chTitle);
  }

  return chClassName === targetNameNorm;
}

/**
 * Filters an already class-scoped list of channels by channel name, teacher name,
 * specialization subjects, or description. Never searches outside the active class's channels.
 */
export function filterClassChannelsByQuery<T extends ClassChannelWithMeta>(
  channels: T[],
  query: string
): T[] {
  const normalized = (query || '').trim().toLowerCase();
  if (!normalized) return channels;

  return channels.filter((course) => {
    const nameMatch = (course.name || '').toLowerCase().includes(normalized);
    const teacherMatch = (course.teacherName || '').toLowerCase().includes(normalized);
    const specMatch = (course.specializations || []).some((spec) =>
      spec.toLowerCase().includes(normalized)
    );
    const descMatch = (course.description || '').toLowerCase().includes(normalized);
    return nameMatch || teacherMatch || specMatch || descMatch;
  });
}
