import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { AdminService } from '@/lib/admin-service';
import { clampInt } from '@/lib/validation';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.authorized) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('courseId') || undefined;
    const status = searchParams.get('status') || undefined;
    const page = clampInt(searchParams.get('page'), 1, 10_000, 1);
    const limit = clampInt(searchParams.get('limit'), 1, 100, 15);

    const result = await AdminService.getEnrollments({ courseId, status, page, limit });
    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error('[API /api/admin/enrollments] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch enrollments.' },
      { status: 500 }
    );
  }
}
