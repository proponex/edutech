import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { AdminService } from '@/lib/admin-service';
import { isValidUuid, sanitizeText, validatePaisePrice } from '@/lib/validation';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.authorized) return auth.response;

  try {
    const plans = await AdminService.getPricingPlans();
    return NextResponse.json({ plans });
  } catch (error: any) {
    console.error('[API /api/admin/pricing GET] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch pricing plans' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.authorized) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));
    const { item_type, item_id, title, amount_paise, currency, is_free, is_active, effective_from, reason } = body;

    if (!item_type || !isValidUuid(item_id) || typeof title !== 'string' || !title.trim() || typeof is_free !== 'boolean') {
      return NextResponse.json(
        { error: 'Valid item_type, item_id (UUID), title, and is_free are required fields.' },
        { status: 400 }
      );
    }

    if (!['course', 'exam', 'channel', 'subject', 'chapter'].includes(item_type)) {
      return NextResponse.json({ error: 'Invalid item_type.' }, { status: 400 });
    }

    let finalPaise = 0;
    if (!is_free) {
      const check = validatePaisePrice(amount_paise, { allowZero: false });
      if (!check.valid) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      finalPaise = check.paise;
    }

    const plan = await AdminService.upsertPricingPlan(
      {
        item_type,
        item_id,
        title: sanitizeText(title, 160),
        amount_paise: finalPaise,
        currency: typeof currency === 'string' && currency.trim() ? currency.trim().toUpperCase().slice(0, 3) : 'INR',
        is_free,
        is_active: is_active ?? true,
        effective_from,
        reason: reason ? sanitizeText(reason, 300) : undefined,
      },
      auth.user.id
    );

    return NextResponse.json({ success: true, plan });
  } catch (error: unknown) {
    console.error('[API /api/admin/pricing POST] Error:', error);
    return NextResponse.json(
      { error: 'Failed to save pricing plan.' },
      { status: 500 }
    );
  }
}
