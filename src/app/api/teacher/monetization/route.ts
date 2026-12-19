import { NextRequest, NextResponse } from 'next/server';
import { requireTeacher } from '@/lib/teacher-auth';
import { MonetizationService } from '@/lib/monetization-service';

export async function GET(req: NextRequest) {
  const auth = await requireTeacher();
  if (!auth.authorized) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(req.url);
    const dateRange = searchParams.get('dateRange') || undefined;
    const scope = (searchParams.get('scope') as any) || undefined;
    const duration = (searchParams.get('duration') as any) || undefined;

    const overview = await MonetizationService.getTeacherMonetizationOverview(auth.user.id, {
      dateRange,
      scope,
      duration,
    });

    return NextResponse.json({ success: true, overview });
  } catch (err: any) {
    console.error('[API Teacher Monetization Overview Error]:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to fetch teacher monetization overview.' },
      { status: 500 }
    );
  }
}
