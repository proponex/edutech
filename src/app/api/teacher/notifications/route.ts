import { NextRequest, NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { requireTeacher } from '@/lib/teacher-auth';
import { fetchTeacherNotifications } from '@/lib/teacher-notifications-service';

export const dynamic = 'force-dynamic';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
  Expires: '0',
};

function getDbClientForTeacher(userClient: Awaited<ReturnType<typeof createClient>>) {
  const hasServiceRole =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  return hasServiceRole ? createServiceClient() : userClient;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireTeacher();
    if (!auth.authorized) {
      return auth.response;
    }

    const userClient = await createClient();
    const {
      data: { user },
    } = await userClient.auth.getUser();

    if (!user || user.id !== auth.user.id) {
      return NextResponse.json(
        { error: 'Unauthorized: Teacher session mismatch.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const searchParams = (req.nextUrl ?? new URL(req.url)).searchParams;
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(searchParams.get('limit') || '10', 10) || 10));
    const category = searchParams.get('category');

    const metadata = (user.user_metadata || {}) as Record<string, unknown>;
    const readAt =
      typeof metadata.teacher_notifications_read_at === 'string'
        ? metadata.teacher_notifications_read_at
        : null;
    const readIds = Array.isArray(metadata.teacher_notifications_read_ids)
      ? metadata.teacher_notifications_read_ids.filter((v): v is string => typeof v === 'string')
      : [];

    const dbClient = getDbClientForTeacher(userClient);
    const result = await fetchTeacherNotifications({
      dbClient,
      teacherId: auth.user.id,
      readState: { readAt, readIds },
      page,
      limit,
      category,
    });

    return NextResponse.json(
      {
        success: true,
        ...result,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error: unknown) {
    console.error('[API teacher notifications GET error]:', error);
    return NextResponse.json(
      {
        error:
          (error as Error)?.message || 'Failed to retrieve teacher notifications.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireTeacher();
    if (!auth.authorized) {
      return auth.response;
    }

    const userClient = await createClient();
    const {
      data: { user },
    } = await userClient.auth.getUser();

    if (!user || user.id !== auth.user.id) {
      return NextResponse.json(
        { error: 'Unauthorized: Teacher session mismatch.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = body?.action === 'mark_read' ? 'mark_read' : 'mark_all_read';
    const notificationId =
      typeof body?.notificationId === 'string' ? body.notificationId.trim() : '';

    const dbClient = getDbClientForTeacher(userClient);
    const metadata = (user.user_metadata || {}) as Record<string, unknown>;
    const nowIso = new Date().toISOString();

    if (action === 'mark_read' && notificationId) {
      const existingReadIds = Array.isArray(metadata.teacher_notifications_read_ids)
        ? metadata.teacher_notifications_read_ids.filter((v): v is string => typeof v === 'string')
        : [];
      const nextReadIds = Array.from(new Set([...existingReadIds, notificationId])).slice(-200);

      const updates: PromiseLike<unknown>[] = [
        userClient.auth.updateUser({
          data: {
            teacher_notifications_read_ids: nextReadIds,
          },
        }),
      ];

      if (UUID_REGEX.test(notificationId)) {
        updates.push(
          dbClient
            .from('notifications')
            .update({ is_read: true })
            .eq('id', notificationId)
            .eq('user_id', auth.user.id)
        );
      }

      await Promise.allSettled(updates);

      return NextResponse.json(
        {
          success: true,
          action: 'mark_read',
          notificationId,
          timestamp: nowIso,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // mark_all_read
    await Promise.allSettled([
      userClient.auth.updateUser({
        data: {
          teacher_notifications_read_at: nowIso,
          teacher_notifications_read_ids: [],
        },
      }),
      dbClient
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', auth.user.id),
    ]);

    return NextResponse.json(
      {
        success: true,
        action: 'mark_all_read',
        unreadCount: 0,
        timestamp: nowIso,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error: unknown) {
    console.error('[API teacher notifications POST error]:', error);
    return NextResponse.json(
      {
        error:
          (error as Error)?.message || 'Failed to update teacher notification state.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
