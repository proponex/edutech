import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { WithdrawalService } from '@/lib/withdrawal-service';
import { isValidSafeHttpUrl, sanitizeText } from '@/lib/validation';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || (profile.role !== 'teacher' && profile.role !== 'admin')) {
      return NextResponse.json({ error: 'Teacher access required.' }, { status: 403 });
    }

    const summary = await WithdrawalService.getTeacherWithdrawalSummary(user.id);
    return NextResponse.json({
      success: true,
      ...summary,
    });
  } catch (err: unknown) {
    console.error('[API teacher/withdrawals GET Error]:', err);
    return NextResponse.json(
      { error: 'Failed to retrieve withdrawal summary.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, status, onboarding_completed')
      .eq('id', user.id)
      .single();

    if (!profile || profile.status === 'suspended' || (profile.role !== 'teacher' && profile.role !== 'admin')) {
      return NextResponse.json({ error: 'Teacher access required.' }, { status: 403 });
    }
    if (profile.role === 'teacher' && profile.onboarding_completed === false) {
      return NextResponse.json({ error: 'Complete onboarding before requesting withdrawals.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const { amountPaise, paymentMethod, upiId, gpayNumber, qrImageUrl, notes } = body;

    const parsedAmount = Number(amountPaise);
    if (!Number.isInteger(parsedAmount) || parsedAmount < 100 || parsedAmount > 50_000_000) {
      return NextResponse.json(
        { error: 'Withdrawal amount must be an integer between ₹1 and ₹5,00,000.' },
        { status: 400 }
      );
    }

    if (qrImageUrl && !isValidSafeHttpUrl(qrImageUrl)) {
      return NextResponse.json(
        { error: 'Invalid QR image URL.' },
        { status: 400 }
      );
    }

    const request = await WithdrawalService.createWithdrawalRequest({
      teacherId: user.id,
      amountPaise: parsedAmount,
      paymentMethod: ['upi', 'gpay', 'qr_code', 'bank_transfer'].includes(paymentMethod)
        ? paymentMethod
        : 'upi',
      upiId: upiId ? sanitizeText(upiId, 100) : undefined,
      gpayNumber: gpayNumber ? sanitizeText(gpayNumber, 24) : undefined,
      qrImageUrl: qrImageUrl ? String(qrImageUrl).trim() : undefined,
      notes: notes ? sanitizeText(notes, 500) : undefined,
    });

    return NextResponse.json({
      success: true,
      message: 'Withdrawal request submitted successfully.',
      request,
    });
  } catch (err: unknown) {
    console.error('[API teacher/withdrawals POST Error]:', err);
    const message = err instanceof Error ? err.message : '';
    const isClientError =
      message.includes('exceeds') || message.includes('Minimum') || message.includes('destination');
    return NextResponse.json(
      { error: isClientError ? message : 'Failed to submit withdrawal request.' },
      { status: isClientError ? 400 : 500 }
    );
  }
}

