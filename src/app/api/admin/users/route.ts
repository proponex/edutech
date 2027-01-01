import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { AdminFinanceService } from '@/lib/admin-finance-service';
import { createClient } from '@supabase/supabase-js';
import { clampInt, isValidUserStatus, isValidUuid } from '@/lib/validation';

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return auth.response;
  }

  try {
    const url = new URL(req.url);
    const roleParam = url.searchParams.get('role') || 'student';
    const role = (['student', 'teacher', 'parent'].includes(roleParam) ? roleParam : 'student') as
      | 'student'
      | 'teacher'
      | 'parent';
    const search = url.searchParams.get('search')?.slice(0, 100) || undefined;
    const statusFilter = url.searchParams.get('status') || undefined;
    const page = clampInt(url.searchParams.get('page'), 1, 10_000, 1);
    const limit = clampInt(url.searchParams.get('limit'), 1, 100, 10);

    const data = await AdminFinanceService.getUsersDashboardData({
      role,
      search,
      statusFilter,
      page,
      limit,
    });

    return NextResponse.json({
      success: true,
      ...data,
    });
  } catch (err: unknown) {
    console.error('[API admin/users Error]:', err);
    return NextResponse.json(
      { error: 'Failed to fetch users dashboard data.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return auth.response;
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { userId, status } = body;

    if (!isValidUuid(userId) || !isValidUserStatus(status)) {
      return NextResponse.json(
        { error: 'Valid userId (UUID) and status (active, suspended, or inactive) are required.' },
        { status: 400 }
      );
    }

    if (userId === auth.user.id && status !== 'active') {
      return NextResponse.json(
        { error: 'Administrators cannot suspend or deactivate their own account.' },
        { status: 400 }
      );
    }

    const supabase = getAdminClient();
    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from('profiles')
      .update({
        status,
        updated_at: nowIso,
      })
      .eq('id', userId);

    if (error) {
      throw new Error(error.message);
    }

    // Best-effort audit log entry for administrative status mutation
    try {
      await supabase.from('audit_logs').insert({
        admin_id: auth.user.id,
        action: 'update_user_status',
        target_type: 'profile',
        target_id: userId,
        details: { new_status: status },
        created_at: nowIso,
      });
    } catch {
      // Do not fail completed action if audit schema differs
    }

    return NextResponse.json({
      success: true,
      message: `User status updated to ${status}.`,
    });
  } catch (err: unknown) {
    console.error('[API admin/users PATCH Error]:', err);
    return NextResponse.json(
      { error: 'Failed to update user status.' },
      { status: 500 }
    );
  }
}
