import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { AdminService } from '@/lib/admin-service';
import { clampInt, isValidUuid } from '@/lib/validation';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.authorized) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.slice(0, 100) || undefined;
    const status = searchParams.get('status') || undefined;
    const page = clampInt(searchParams.get('page'), 1, 10_000, 1);
    const limit = clampInt(searchParams.get('limit'), 1, 100, 10);

    const result = await AdminService.getCourses({ search, status, page, limit });
    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error('[API /api/admin/courses] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch courses.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.authorized) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));
    const { courseId, is_active } = body;

    if (!isValidUuid(courseId) || typeof is_active !== 'boolean') {
      return NextResponse.json(
        { error: 'Valid courseId (UUID) and is_active (boolean) required.' },
        { status: 400 }
      );
    }

    const success = await AdminService.updateCoursePublication(
      courseId,
      is_active,
      auth.user.id
    );

    if (!success) {
      return NextResponse.json({ error: 'Failed to update course status' }, { status: 500 });
    }

    return NextResponse.json({ success: true, courseId, is_active });
  } catch (error: unknown) {
    console.error('[API /api/admin/courses PATCH] Error:', error);
    return NextResponse.json(
      { error: 'Failed to update course status.' },
      { status: 500 }
    );
  }
}
