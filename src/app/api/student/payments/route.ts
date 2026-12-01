import { NextResponse } from 'next/server';
import { requireStudent } from '@/lib/student-auth';
import { PaymentService } from '@/lib/payment-service';
import { StudentService } from '@/lib/student-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireStudent();
  if (!auth.authorized) {
    return auth.response;
  }

  try {
    const [history, subsSummary] = await Promise.all([
      PaymentService.getStudentPaymentHistory(auth.user.id),
      StudentService.getStudentSubscriptionsSummary(auth.user.id),
    ]);

    return NextResponse.json(
      {
        success: true,
        payments: history,
        subscriptions: subsSummary.active || [],
        expiredSubscriptions: subsSummary.expired || [],
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, private',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (err: any) {
    console.error('[API student payments Error]:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to retrieve payment history.' },
      {
        status: 500,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        },
      }
    );
  }
}
