import {
  clipNotificationText,
  isNotificationRead,
  paginateNotificationItems,
  type NotificationReadState,
} from './notifications-shared';

export type ParentNotificationType = 'quiz_attempt' | 'request_accepted';

export interface ParentNotificationItem {
  id: string;
  type: ParentNotificationType;
  icon: string;
  title: string;
  message: string;
  created_at: string;
  link: string;
  tag: string;
  is_read: boolean;
  student_id: string;
}

export interface ParentRelationRecord {
  id: string;
  parent_id: string;
  student_id: string;
  status?: string | null;
  relationship_type?: string | null;
  responded_at?: string | null;
  updated_at?: string | null;
  created_at: string;
}

export interface ParentQuizAttemptRecord {
  id: string;
  student_id: string;
  quiz_id: string;
  score?: number | null;
  total_marks?: number | null;
  correct_count?: number | null;
  wrong_count?: number | null;
  is_completed?: boolean | null;
  submitted_at: string;
}

export interface ParentQuizMetadata {
  id: string;
  title?: string | null;
  subject_name?: string | null;
  total_marks?: number | null;
}

export interface ParentNotificationsDataset {
  parentId: string;
  relations: ParentRelationRecord[];
  quizAttempts: ParentQuizAttemptRecord[];
  quizzes: ParentQuizMetadata[];
  studentNames?: Record<string, string>;
  readState?: NotificationReadState;
}

/**
 * Normalizes `parent_students` connection status across both explicit `status`
 * column values and encoded `[status:<state>]` strings in `relationship_type`.
 */
export function parseParentRelationStatus(
  row: Pick<ParentRelationRecord, 'status' | 'relationship_type'>
): 'pending' | 'accepted' | 'rejected' | 'cancelled' {
  if (
    row.status &&
    (row.status === 'pending' ||
      row.status === 'accepted' ||
      row.status === 'rejected' ||
      row.status === 'cancelled')
  ) {
    return row.status;
  }
  const relType = row.relationship_type || '';
  if (relType.includes('accepted')) return 'accepted';
  if (relType.includes('rejected')) return 'rejected';
  if (relType.includes('cancelled')) return 'cancelled';
  if (relType.includes('pending')) return 'pending';
  return 'pending';
}

function parseRelationshipLabel(relType?: string | null): string {
  if (!relType) return 'Guardian';
  return relType.replace(/\[status:[a-zA-Z]+\]/, '').trim() || 'Guardian';
}

/**
 * Pure builder enforcing strict per-parent isolation and scope:
 * ONLY produces notifications for:
 *  1. Accepted connection requests belonging exclusively to `parentId`
 *  2. Quiz/test attempts belonging exclusively to those accepted linked children
 * All other parents, unaccepted students, and unrelated platform notices are excluded.
 */
export function buildParentNotifications(dataset: ParentNotificationsDataset): {
  allNotifications: ParentNotificationItem[];
  unreadCount: number;
  countsByType: Record<'all' | ParentNotificationType, number>;
} {
  const { parentId } = dataset;
  if (!parentId) {
    return {
      allNotifications: [],
      unreadCount: 0,
      countsByType: { all: 0, quiz_attempt: 0, request_accepted: 0 },
    };
  }

  // Strictly only ACCEPTED relationships owned by THIS parent
  const acceptedRelations = (dataset.relations || []).filter(
    (rel) => rel && rel.parent_id === parentId && parseParentRelationStatus(rel) === 'accepted'
  );
  const acceptedStudentIds = new Set(
    acceptedRelations.map((rel) => rel.student_id).filter(Boolean)
  );

  const studentNames = dataset.studentNames || {};
  const quizMap = new Map((dataset.quizzes || []).map((q) => [q.id, q]));

  const readAtMs = dataset.readState?.readAt
    ? new Date(dataset.readState.readAt).getTime()
    : null;
  const validReadAtMs = readAtMs !== null && !Number.isNaN(readAtMs) ? readAtMs : null;
  const readIdsSet = new Set(dataset.readState?.readIds || []);

  const items: ParentNotificationItem[] = [];

  // 1. Student accepted this parent's link request
  for (const rel of acceptedRelations) {
    if (!rel.student_id) continue;
    const studentName = studentNames[rel.student_id] || 'Your child';
    const relLabel = parseRelationshipLabel(rel.relationship_type).toLowerCase();
    const createdAt = rel.responded_at || rel.updated_at || rel.created_at;
    if (!createdAt) continue;

    const id = `parent-req-accepted-${rel.id}`;
    items.push({
      id,
      type: 'request_accepted',
      icon: '🤝',
      title: `Request Accepted: ${studentName}`,
      message: clipNotificationText(
        `${studentName} accepted your ${relLabel} connection request. You can now monitor their tests and progress.`
      ),
      created_at: createdAt,
      link: `/parent?tab=analysis&child=${rel.student_id}`,
      tag: 'Request Accepted',
      student_id: rel.student_id,
      is_read: isNotificationRead(id, createdAt, false, validReadAtMs, readIdsSet),
    });
  }

  // 2. Linked child attended/completed a test (strictly scoped to acceptedStudentIds)
  for (const attempt of dataset.quizAttempts || []) {
    if (!attempt || !attempt.student_id || !acceptedStudentIds.has(attempt.student_id)) {
      continue;
    }

    const studentName = studentNames[attempt.student_id] || 'Your child';
    const quizMeta = attempt.quiz_id ? quizMap.get(attempt.quiz_id) : undefined;
    const quizTitle = quizMeta?.title?.trim() || 'Subject Assessment Test';
    const subjectSuffix = quizMeta?.subject_name ? ` (${quizMeta.subject_name})` : '';
    const createdAt = attempt.submitted_at;
    if (!createdAt) continue;

    const score = Number(attempt.score ?? 0);
    const totalMarks = Number(attempt.total_marks ?? quizMeta?.total_marks ?? 0);
    const pct = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

    const scoreMessage =
      attempt.is_completed === false
        ? `${studentName} started "${quizTitle}"${subjectSuffix}.`
        : totalMarks > 0
        ? `${studentName} completed "${quizTitle}"${subjectSuffix} — Scored ${score}/${totalMarks} (${pct}%).`
        : `${studentName} completed "${quizTitle}"${subjectSuffix}.`;

    const id = `parent-quiz-attempt-${attempt.id}`;
    items.push({
      id,
      type: 'quiz_attempt',
      icon: '📝',
      title: clipNotificationText(`${studentName} Attended Test: ${quizTitle}`, 90),
      message: clipNotificationText(scoreMessage),
      created_at: createdAt,
      link: `/parent?tab=analysis&child=${attempt.student_id}`,
      tag: 'Test Attempt',
      student_id: attempt.student_id,
      is_read: isNotificationRead(id, createdAt, false, validReadAtMs, readIdsSet),
    });
  }

  // Deduplicate and sort newest first
  const deduped = new Map<string, ParentNotificationItem>();
  for (const item of items) {
    if (!deduped.has(item.id)) {
      deduped.set(item.id, item);
    }
  }

  const sorted = Array.from(deduped.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const countsByType: Record<'all' | ParentNotificationType, number> = {
    all: sorted.length,
    quiz_attempt: sorted.filter((i) => i.type === 'quiz_attempt').length,
    request_accepted: sorted.filter((i) => i.type === 'request_accepted').length,
  };

  const unreadCount = sorted.filter((i) => !i.is_read).length;

  return {
    allNotifications: sorted,
    unreadCount,
    countsByType,
  };
}

/**
 * Fetches strictly-isolated notifications for the authenticated parent from Supabase.
 */
export async function fetchParentNotifications(params: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  dbClient: any;
  parentId: string;
  readState?: NotificationReadState;
  page?: number;
  limit?: number;
  category?: string | null;
}) {
  const { dbClient, parentId, readState } = params;

  // 1. Fetch parent-student links strictly for THIS parent
  const { data: relRows } = await dbClient
    .from('parent_students')
    .select('id, parent_id, student_id, status, relationship_type, responded_at, updated_at, created_at')
    .eq('parent_id', parentId)
    .order('created_at', { ascending: false });

  const relations = ((relRows || []) as ParentRelationRecord[]).filter(
    (rel) => rel && rel.parent_id === parentId
  );

  const acceptedStudentIds = Array.from(
    new Set(
      relations
        .filter((rel) => parseParentRelationStatus(rel) === 'accepted')
        .map((rel) => rel.student_id)
        .filter(Boolean)
    )
  );

  let quizAttempts: ParentQuizAttemptRecord[] = [];
  let quizzes: ParentQuizMetadata[] = [];
  const studentNames: Record<string, string> = {};

  if (acceptedStudentIds.length > 0) {
    // 2. Fetch quiz attempts and student names strictly for accepted children of THIS parent
    const [attemptsRes, profilesRes] = await Promise.allSettled([
      dbClient
        .from('student_quiz_attempts')
        .select('id, student_id, quiz_id, score, total_marks, correct_count, wrong_count, is_completed, submitted_at')
        .in('student_id', acceptedStudentIds)
        .order('submitted_at', { ascending: false })
        .limit(50),
      dbClient
        .from('profiles')
        .select('id, name')
        .in('id', acceptedStudentIds),
    ]);

    if (attemptsRes.status === 'fulfilled' && Array.isArray(attemptsRes.value?.data)) {
      quizAttempts = attemptsRes.value.data as ParentQuizAttemptRecord[];
    }

    if (profilesRes.status === 'fulfilled' && Array.isArray(profilesRes.value?.data)) {
      for (const p of profilesRes.value.data as Array<{ id: string; name?: string | null }>) {
        if (p?.id && p?.name) {
          studentNames[p.id] = p.name;
        }
      }
    }

    // 3. Batch fetch quiz metadata referenced by those attempts
    const quizIds = Array.from(new Set(quizAttempts.map((qa) => qa.quiz_id).filter(Boolean)));
    if (quizIds.length > 0) {
      try {
        const { data: quizRows } = await dbClient
          .from('quizzes')
          .select('id, title, subject_name, total_marks')
          .in('id', quizIds);
        if (Array.isArray(quizRows)) {
          quizzes = quizRows as ParentQuizMetadata[];
        }
      } catch {
        // Fallback to default quiz title label
      }
    }
  }

  const { allNotifications, unreadCount, countsByType } = buildParentNotifications({
    parentId,
    relations,
    quizAttempts,
    quizzes,
    studentNames,
    readState,
  });

  const validCategory: ParentNotificationType | null =
    params.category === 'quiz_attempt' || params.category === 'request_accepted'
      ? params.category
      : null;

  const filtered = validCategory
    ? allNotifications.filter((item) => item.type === validCategory)
    : allNotifications;

  const paginated = paginateNotificationItems(filtered, params.page, params.limit);

  return {
    ...paginated,
    unreadCount,
    countsByType,
  };
}
