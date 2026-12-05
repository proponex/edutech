import fs from 'fs';
import path from 'path';
import type { TeacherWithdrawalRequest } from '@/types';

export type TeacherNotificationType = 'enrollment' | 'withdrawal' | 'review' | 'system';

export interface TeacherNotificationItem {
  id: string;
  type: TeacherNotificationType;
  icon: string;
  title: string;
  message: string;
  created_at: string;
  link: string;
  tag: string;
  is_read: boolean;
}

export interface TeacherNotificationReadState {
  readAt?: string | null;
  readIds?: string[];
}

export interface TeacherNotificationsDataset {
  teacherId: string;
  channels: Array<{ id: string; name: string; teacher_id: string }>;
  subscriptions: Array<{
    id: string;
    student_id: string;
    channel_id: string;
    package_type?: string | null;
    subject_name?: string | null;
    status?: string | null;
    starts_at?: string | null;
    created_at: string;
    order_id?: string | null;
  }>;
  entitlements: Array<{
    id: string;
    student_id: string;
    channel_id: string;
    teacher_id: string;
    scope?: string | null;
    subject_name?: string | null;
    status?: string | null;
    starts_at?: string | null;
    created_at: string;
    order_id?: string | null;
  }>;
  reviews: Array<{
    id: string;
    channel_id: string;
    student_id: string;
    rating: number;
    review_text: string;
    created_at: string;
  }>;
  withdrawals: Array<Partial<TeacherWithdrawalRequest> & { id: string; teacher_id: string }>;
  payouts?: Array<{
    id: string;
    teacher_id: string;
    amount_paise: number;
    utr_reference?: string | null;
    payment_method?: string | null;
    status?: string | null;
    completed_at?: string | null;
    created_at: string;
  }>;
  directNotifications?: Array<{
    id: string;
    user_id: string | null;
    title: string;
    message: string;
    type?: string | null;
    link?: string | null;
    tag?: string | null;
    icon?: string | null;
    is_read?: boolean;
    created_at: string;
  }>;
  studentNames?: Record<string, string>;
  readState?: TeacherNotificationReadState;
}

const WITHDRAWAL_FALLBACK_PATH = path.resolve(process.cwd(), '.withdrawal_requests_fallback.json');

function formatInrFromPaise(paise: number): string {
  return (Math.max(0, Number(paise) || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatMethodLabel(method?: string | null): string {
  switch (method) {
    case 'upi':
      return 'UPI';
    case 'gpay':
      return 'GPay';
    case 'bank_transfer':
      return 'Bank Transfer';
    default:
      return 'Payout';
  }
}

function formatEnrollmentScope(scopeOrPkg?: string | null, subjectName?: string | null): string {
  if (subjectName) {
    return `${subjectName} subject access`;
  }
  if (scopeOrPkg === 'chapter') return 'a chapter plan';
  if (scopeOrPkg === 'particular_class') return 'class access';
  if (scopeOrPkg === 'subject' || scopeOrPkg === 'class_subject') return 'subject access';
  return 'the full course';
}

function clipText(text: string, maxLen = 140): string {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1)}…`;
}

function normalizeDirectType(rawType?: string | null): TeacherNotificationType {
  if (rawType === 'enrollment' || rawType === 'withdrawal' || rawType === 'review') {
    return rawType;
  }
  return 'system';
}

function isNotificationRead(
  id: string,
  createdAt: string,
  explicitRead: boolean,
  readAtMs: number | null,
  readIdsSet: Set<string>
): boolean {
  if (explicitRead || readIdsSet.has(id)) {
    return true;
  }
  if (readAtMs !== null) {
    const ts = new Date(createdAt).getTime();
    if (!Number.isNaN(ts) && ts <= readAtMs) {
      return true;
    }
  }
  return false;
}

export function readWithdrawalFallbackForTeacher(teacherId: string): TeacherWithdrawalRequest[] {
  try {
    if (!fs.existsSync(WITHDRAWAL_FALLBACK_PATH)) {
      return [];
    }
    const raw = fs.readFileSync(WITHDRAWAL_FALLBACK_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((r) => r && r.teacher_id === teacherId) as TeacherWithdrawalRequest[];
  } catch {
    return [];
  }
}

/**
 * Pure notification builder enforcing strict per-teacher tenant isolation.
 * Every record is validated in-memory against `teacherId` and `ownedChannelIds`
 * so cross-teacher records or global broadcasts can never leak.
 */
export function buildTeacherNotifications(dataset: TeacherNotificationsDataset): {
  allNotifications: TeacherNotificationItem[];
  unreadCount: number;
  countsByType: Record<'all' | TeacherNotificationType, number>;
} {
  const { teacherId } = dataset;
  if (!teacherId) {
    return {
      allNotifications: [],
      unreadCount: 0,
      countsByType: { all: 0, enrollment: 0, withdrawal: 0, review: 0, system: 0 },
    };
  }

  // Strictly only channels owned by this teacher
  const ownedChannels = (dataset.channels || []).filter((c) => c.teacher_id === teacherId);
  const ownedChannelIds = new Set(ownedChannels.map((c) => c.id));
  const channelNameMap = new Map(ownedChannels.map((c) => [c.id, c.name || 'Your Channel']));
  const studentNames = dataset.studentNames || {};

  const readAtMs = dataset.readState?.readAt ? new Date(dataset.readState.readAt).getTime() : null;
  const validReadAtMs = readAtMs !== null && !Number.isNaN(readAtMs) ? readAtMs : null;
  const readIdsSet = new Set(dataset.readState?.readIds || []);

  const items: TeacherNotificationItem[] = [];
  const coveredOrderIds = new Set<string>();
  const coveredSubStudentChannelKeys = new Set<string>();

  // 1. Direct DB notifications addressed strictly to THIS teacher (NEVER global broadcasts)
  for (const row of dataset.directNotifications || []) {
    if (!row || row.user_id !== teacherId) continue;
    const id = String(row.id);
    items.push({
      id,
      type: normalizeDirectType(row.type),
      icon: row.icon || '🔔',
      title: row.title,
      message: row.message,
      created_at: row.created_at,
      link: row.link || '/teacher',
      tag: row.tag || 'Teacher Alert',
      is_read: isNotificationRead(id, row.created_at, Boolean(row.is_read), validReadAtMs, readIdsSet),
    });
  }

  // 2. Content entitlements (enrollments) strictly for this teacher
  for (const ent of dataset.entitlements || []) {
    if (!ent || ent.teacher_id !== teacherId) continue;
    if (ent.channel_id && !ownedChannelIds.has(ent.channel_id)) continue;
    if (ent.status === 'revoked') continue;

    if (ent.order_id) coveredOrderIds.add(ent.order_id);
    if (ent.student_id && ent.channel_id) {
      coveredSubStudentChannelKeys.add(`${ent.student_id}:${ent.channel_id}`);
    }

    const channelName = channelNameMap.get(ent.channel_id) || 'Your Channel';
    const studentName = studentNames[ent.student_id] || 'A student';
    const scopeLabel = formatEnrollmentScope(ent.scope, ent.subject_name);
    const createdAt = ent.starts_at || ent.created_at;
    const id = `enroll-ent-${ent.id}`;

    items.push({
      id,
      type: 'enrollment',
      icon: '🎓',
      title: `New Student Registered: ${studentName}`,
      message: `${studentName} enrolled in ${scopeLabel} on ${channelName}.`,
      created_at: createdAt,
      link: '/teacher?tab=students',
      tag: 'New Enrollment',
      is_read: isNotificationRead(id, createdAt, false, validReadAtMs, readIdsSet),
    });
  }

  // 3. Channel subscriptions strictly for channels owned by this teacher
  for (const sub of dataset.subscriptions || []) {
    if (!sub || !ownedChannelIds.has(sub.channel_id)) continue;
    if (sub.status === 'pending' || sub.status === 'cancelled') continue;
    if (sub.order_id && coveredOrderIds.has(sub.order_id)) continue;
    if (!sub.order_id && coveredSubStudentChannelKeys.has(`${sub.student_id}:${sub.channel_id}`)) {
      continue;
    }

    const channelName = channelNameMap.get(sub.channel_id) || 'Your Channel';
    const studentName = studentNames[sub.student_id] || 'A student';
    const scopeLabel = formatEnrollmentScope(sub.package_type, sub.subject_name);
    const createdAt = sub.starts_at || sub.created_at;
    const id = `enroll-sub-${sub.id}`;

    items.push({
      id,
      type: 'enrollment',
      icon: '🎓',
      title: `New Student Registered: ${studentName}`,
      message: `${studentName} registered for ${scopeLabel} in ${channelName}.`,
      created_at: createdAt,
      link: '/teacher?tab=students',
      tag: 'New Enrollment',
      is_read: isNotificationRead(id, createdAt, false, validReadAtMs, readIdsSet),
    });
  }

  // 4. Withdrawal request updates strictly owned by this teacher
  const coveredUtrs = new Set<string>();
  for (const wr of dataset.withdrawals || []) {
    if (!wr || wr.teacher_id !== teacherId) continue;
    if (wr.status !== 'completed' && wr.status !== 'processing' && wr.status !== 'rejected') {
      continue;
    }

    const amountStr = formatInrFromPaise(Number(wr.requested_amount_paise || 0));
    const methodLabel = formatMethodLabel(wr.payment_method);

    if (wr.status === 'completed') {
      if (wr.payout_reference) {
        coveredUtrs.add(String(wr.payout_reference).trim());
      }
      const createdAt = wr.completed_at || wr.updated_at || wr.created_at || new Date().toISOString();
      const destination = wr.upi_id || wr.gpay_number || methodLabel;
      const refText = wr.payout_reference ? ` (Ref: ${wr.payout_reference})` : '';
      const id = `withdraw-completed-${wr.id}`;

      items.push({
        id,
        type: 'withdrawal',
        icon: '✅',
        title: `Withdrawal Completed: ₹${amountStr}`,
        message: `Your payout of ₹${amountStr} to ${destination} has been completed${refText}.`,
        created_at: createdAt,
        link: '/teacher?tab=monetization',
        tag: 'Payout Completed',
        is_read: isNotificationRead(id, createdAt, false, validReadAtMs, readIdsSet),
      });
    } else if (wr.status === 'processing') {
      const createdAt = wr.updated_at || wr.created_at || new Date().toISOString();
      const id = `withdraw-processing-${wr.id}`;

      items.push({
        id,
        type: 'withdrawal',
        icon: '⏳',
        title: `Withdrawal Processing: ₹${amountStr}`,
        message: `Admin is processing your ₹${amountStr} ${methodLabel} withdrawal request.`,
        created_at: createdAt,
        link: '/teacher?tab=monetization',
        tag: 'Payout Update',
        is_read: isNotificationRead(id, createdAt, false, validReadAtMs, readIdsSet),
      });
    } else if (wr.status === 'rejected') {
      const createdAt = wr.updated_at || wr.created_at || new Date().toISOString();
      const id = `withdraw-rejected-${wr.id}`;
      const reasonText = wr.rejection_reason?.trim()
        ? `Reason: ${clipText(wr.rejection_reason, 100)}`
        : 'Your requested amount has been released back to your withdrawable balance.';

      items.push({
        id,
        type: 'withdrawal',
        icon: '⚠️',
        title: `Withdrawal Rejected: ₹${amountStr}`,
        message: reasonText,
        created_at: createdAt,
        link: '/teacher?tab=monetization',
        tag: 'Payout Update',
        is_read: isNotificationRead(id, createdAt, false, validReadAtMs, readIdsSet),
      });
    }
  }

  // 4b. Direct admin payouts (not already tied by UTR to a completed withdrawal request)
  for (const payout of dataset.payouts || []) {
    if (!payout || payout.teacher_id !== teacherId) continue;
    if (payout.status !== 'completed') continue;
    const utr = payout.utr_reference ? String(payout.utr_reference).trim() : '';
    if (utr && coveredUtrs.has(utr)) continue;

    const amountStr = formatInrFromPaise(Number(payout.amount_paise || 0));
    const methodLabel = formatMethodLabel(payout.payment_method);
    const createdAt = payout.completed_at || payout.created_at;
    const id = `payout-completed-${payout.id}`;

    items.push({
      id,
      type: 'withdrawal',
      icon: '✅',
      title: `Payout Disbursed: ₹${amountStr}`,
      message: `₹${amountStr} was disbursed via ${methodLabel}${utr ? ` (Ref: ${utr})` : ''}.`,
      created_at: createdAt,
      link: '/teacher?tab=monetization',
      tag: 'Payout Completed',
      is_read: isNotificationRead(id, createdAt, false, validReadAtMs, readIdsSet),
    });
  }

  // 5. Student reviews strictly for channels owned by this teacher
  for (const rev of dataset.reviews || []) {
    if (!rev || !ownedChannelIds.has(rev.channel_id)) continue;

    const channelName = channelNameMap.get(rev.channel_id) || 'Your Channel';
    const studentName = studentNames[rev.student_id] || 'A student';
    const ratingStr = Number(rev.rating || 5).toFixed(1);
    const reviewBody = rev.review_text ? clipText(rev.review_text, 120) : 'Left a star rating.';
    const id = `review-${rev.id}`;

    items.push({
      id,
      type: 'review',
      icon: '⭐',
      title: `New ${ratingStr}★ Review on ${channelName}`,
      message: `${studentName}: "${reviewBody}"`,
      created_at: rev.created_at,
      link: `/channels/${rev.channel_id}`,
      tag: 'Student Review',
      is_read: isNotificationRead(id, rev.created_at, false, validReadAtMs, readIdsSet),
    });
  }

  // Deduplicate and sort newest first
  const dedupedMap = new Map<string, TeacherNotificationItem>();
  for (const item of items) {
    if (!dedupedMap.has(item.id)) {
      dedupedMap.set(item.id, item);
    }
  }

  const sorted = Array.from(dedupedMap.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const countsByType: Record<'all' | TeacherNotificationType, number> = {
    all: sorted.length,
    enrollment: sorted.filter((i) => i.type === 'enrollment').length,
    withdrawal: sorted.filter((i) => i.type === 'withdrawal').length,
    review: sorted.filter((i) => i.type === 'review').length,
    system: sorted.filter((i) => i.type === 'system').length,
  };

  const unreadCount = sorted.filter((i) => !i.is_read).length;

  return {
    allNotifications: sorted,
    unreadCount,
    countsByType,
  };
}

/**
 * Fetches all strictly-isolated notification sources for a verified teacher from Supabase.
 */
export async function fetchTeacherNotifications(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  dbClient: any;
  teacherId: string;
  readState?: TeacherNotificationReadState;
  page?: number;
  limit?: number;
  category?: string | null;
}) {
  const { dbClient, teacherId, readState } = params;
  const page = Math.max(1, params.page || 1);
  const limit = Math.max(1, Math.min(50, params.limit || 10));

  // 1. Fetch channels strictly owned by this teacher
  const { data: channelsData } = await dbClient
    .from('channels')
    .select('id, name, teacher_id')
    .eq('teacher_id', teacherId);

  const ownedChannels = ((channelsData || []) as Array<{ id: string; name: string; teacher_id: string }>).filter(
    (c) => c.teacher_id === teacherId
  );
  const ownedChannelIds = ownedChannels.map((c) => c.id);

  // 2. Fetch isolated teacher sources in parallel
  const [
    directRes,
    entitlementsRes,
    withdrawalsRes,
    payoutsRes,
    subsRes,
    reviewsRes,
  ] = await Promise.allSettled([
    dbClient
      .from('notifications')
      .select('id, user_id, title, message, type, link, tag, icon, is_read, created_at')
      .eq('user_id', teacherId)
      .order('created_at', { ascending: false })
      .limit(30),
    dbClient
      .from('content_entitlements')
      .select('id, student_id, channel_id, teacher_id, scope, subject_name, status, starts_at, created_at, order_id')
      .eq('teacher_id', teacherId)
      .order('created_at', { ascending: false })
      .limit(50),
    dbClient
      .from('withdrawal_requests')
      .select('id, teacher_id, requested_amount_paise, payment_method, upi_id, gpay_number, status, rejection_reason, payout_reference, completed_at, created_at, updated_at')
      .eq('teacher_id', teacherId)
      .order('updated_at', { ascending: false })
      .limit(50),
    dbClient
      .from('teacher_payouts')
      .select('id, teacher_id, amount_paise, utr_reference, payment_method, status, completed_at, created_at')
      .eq('teacher_id', teacherId)
      .order('completed_at', { ascending: false })
      .limit(30),
    ownedChannelIds.length > 0
      ? dbClient
          .from('channel_subscriptions')
          .select('id, student_id, channel_id, package_type, subject_name, status, starts_at, created_at, order_id')
          .in('channel_id', ownedChannelIds)
          .order('created_at', { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [] }),
    ownedChannelIds.length > 0
      ? dbClient
          .from('channel_reviews')
          .select('id, channel_id, student_id, rating, review_text, created_at')
          .in('channel_id', ownedChannelIds)
          .order('created_at', { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [] }),
  ]);

  const directNotifications =
    directRes.status === 'fulfilled' && Array.isArray(directRes.value?.data)
      ? directRes.value.data
      : [];
  const entitlements =
    entitlementsRes.status === 'fulfilled' && Array.isArray(entitlementsRes.value?.data)
      ? entitlementsRes.value.data
      : [];
  const subscriptions =
    subsRes.status === 'fulfilled' && Array.isArray(subsRes.value?.data)
      ? subsRes.value.data
      : [];
  const reviews =
    reviewsRes.status === 'fulfilled' && Array.isArray(reviewsRes.value?.data)
      ? reviewsRes.value.data
      : [];
  const payouts =
    payoutsRes.status === 'fulfilled' && Array.isArray(payoutsRes.value?.data)
      ? payoutsRes.value.data
      : [];

  let withdrawals: Array<Partial<TeacherWithdrawalRequest> & { id: string; teacher_id: string }> = [];
  if (
    withdrawalsRes.status === 'fulfilled' &&
    !withdrawalsRes.value?.error &&
    Array.isArray(withdrawalsRes.value?.data)
  ) {
    withdrawals = withdrawalsRes.value.data;
  } else {
    withdrawals = readWithdrawalFallbackForTeacher(teacherId);
  }

  // 3. Batch resolve student display names for strictly filtered enrollments & reviews
  const studentIds = new Set<string>();
  for (const e of entitlements) {
    if (e?.teacher_id === teacherId && e?.student_id) studentIds.add(e.student_id);
  }
  const ownedChannelSet = new Set(ownedChannelIds);
  for (const s of subscriptions) {
    if (s?.channel_id && ownedChannelSet.has(s.channel_id) && s?.student_id) studentIds.add(s.student_id);
  }
  for (const r of reviews) {
    if (r?.channel_id && ownedChannelSet.has(r.channel_id) && r?.student_id) studentIds.add(r.student_id);
  }

  const studentNames: Record<string, string> = {};
  if (studentIds.size > 0) {
    try {
      const { data: profiles } = await dbClient
        .from('profiles')
        .select('id, name')
        .in('id', Array.from(studentIds));

      for (const p of (profiles || []) as Array<{ id: string; name?: string | null }>) {
        if (p?.id && p?.name) {
          studentNames[p.id] = p.name;
        }
      }
    } catch {
      // Fallback to 'A student' when profile lookup fails
    }
  }

  const { allNotifications, unreadCount, countsByType } = buildTeacherNotifications({
    teacherId,
    channels: ownedChannels,
    subscriptions,
    entitlements,
    reviews,
    withdrawals,
    payouts,
    directNotifications,
    studentNames,
    readState,
  });

  // 4. Apply optional category filter without changing global unreadCount
  const validCategory =
    params.category === 'enrollment' ||
    params.category === 'withdrawal' ||
    params.category === 'review'
      ? params.category
      : null;

  const filtered = validCategory
    ? allNotifications.filter((item) => item.type === validCategory)
    : allNotifications;

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * limit;
  const paginated = filtered.slice(startIndex, startIndex + limit);

  return {
    notifications: paginated,
    page: safePage,
    limit,
    total,
    totalPages,
    unreadCount,
    countsByType,
  };
}
