import { NextRequest, NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { requireParent } from '@/lib/parent-auth';
import { extractReadStateFromMetadata } from '@/lib/notifications-shared';
import { fetchParentNotifications } from '@/lib/parent-notifications-service';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
  Expires: '0',
};

const READ_METADATA_PREFIX = 'parent_notifications';

function getDbClientForParent(userClient: Awaited<ReturnType<typeof createClient>>) {
  const hasServiceRole =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  return hasServiceRole ? createServiceClient() : userClient;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireParent();
    if (!auth.authorized) {
      return auth.response;
    }

    const userClient = await createClient();
    const {
      data: { user },
    } = await userClient.auth.getUser();

    if (!user || user.id !== auth.user.id) {
      return NextResponse.json(
        { error: 'Unauthorized: Parent session mismatch.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const searchParams = (req.nextUrl ?? new URL(req.url)).searchParams;
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(searchParams.get('limit') || '10', 10) || 10));
    const category = searchParams.get('category');

    const readState = extractReadStateFromMetadata(user.user_metadata, READ_METADATA_PREFIX);
    const dbClient = getDbClientForParent(userClient);

    const result = await fetchParentNotifications({
      dbClient,
      parentId: auth.user.id,
      readState,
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
    console.error('[API parent notifications GET error]:', error);
    return NextResponse.json(
      {
        error:
          (error as Error)?.message || 'Failed to retrieve parent notifications.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireParent();
    if (!auth.authorized) {
      return auth.response;
    }

    const userClient = await createClient();
    const {
      data: { user },
    } = await userClient.auth.getUser();

    if (!user || user.id !== auth.user.id) {
      return NextResponse.json(
        { error: 'Unauthorized: Parent session mismatch.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = body?.action === 'mark_read' ? 'mark_read' : 'mark_all_read';
    const notificationId =
      typeof body?.notificationId === 'string' ? body.notificationId.trim() : '';

    const existing = extractReadStateFromMetadata(user.user_metadata, READ_METADATA_PREFIX);
    const nowIso = new Date().toISOString();

    if (action === 'mark_read' && notificationId) {
      const nextReadIds = Array.from(
        new Set([...(existing.readIds || []), notificationId])
      ).slice(-200);

      await userClient.auth.updateUser({
        data: {
          parent_notifications_read_ids: nextReadIds,
        },
      });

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

    await userClient.auth.updateUser({
      data: {
        parent_notifications_read_at: nowIso,
        parent_notifications_read_ids: [],
      },
    });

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
    console.error('[API parent notifications POST error]:', error);
    return NextResponse.json(
      {
        error:
          (error as Error)?.message || 'Failed to update parent notification state.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
