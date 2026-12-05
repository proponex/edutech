import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { IssueService, IssueStatus } from '@/lib/issue-service';

const VALID_STATUSES = new Set<IssueStatus>(['open', 'in_progress', 'resolved']);

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return auth.response;
  }

  try {
    const issues = await IssueService.listIssues();
    return NextResponse.json({
      success: true,
      issues,
    });
  } catch (err: unknown) {
    console.error('[API admin/issues GET Error]:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load reported issues.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return auth.response;
  }

  try {
    const body = await req.json().catch(() => ({}));
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const status = body.status as IssueStatus;
    const adminNotes =
      typeof body.adminNotes === 'string' || body.adminNotes === null ? body.adminNotes : undefined;

    if (!id) {
      return NextResponse.json({ error: 'Issue id is required.' }, { status: 400 });
    }
    if (!VALID_STATUSES.has(status)) {
      return NextResponse.json(
        { error: 'Status must be "open", "in_progress", or "resolved".' },
        { status: 400 }
      );
    }

    const updated = await IssueService.updateIssueStatus({
      id,
      status,
      adminNotes,
      adminId: auth.user.id,
    });

    return NextResponse.json({
      success: true,
      issue: updated,
    });
  } catch (err: unknown) {
    console.error('[API admin/issues PATCH Error]:', err);
    const message = err instanceof Error ? err.message : 'Failed to update issue status.';
    return NextResponse.json(
      { error: message },
      { status: message.includes('not found') ? 404 : 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return auth.response;
  }

  try {
    const url = new URL(req.url);
    let id = url.searchParams.get('id') || '';
    if (!id) {
      const body = await req.json().catch(() => ({}));
      id = typeof body.id === 'string' ? body.id.trim() : '';
    }

    if (!id) {
      return NextResponse.json({ error: 'Issue id is required.' }, { status: 400 });
    }

    await IssueService.deleteIssue(id);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error('[API admin/issues DELETE Error]:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete issue report.' },
      { status: 500 }
    );
  }
}
