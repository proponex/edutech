import { NextRequest, NextResponse } from 'next/server';
import { requireStudent } from '@/lib/student-auth';
import { PaymentService } from '@/lib/payment-service';
import { generatePurchaseInvoicePdf } from '@/lib/invoice-pdf';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
  Expires: '0',
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  const auth = await requireStudent();
  if (!auth.authorized) {
    return auth.response;
  }

  try {
    const { orderId } = await context.params;
    const trimmedOrderId = decodeURIComponent(orderId || '').trim();

    if (!trimmedOrderId) {
      return NextResponse.json(
        { error: 'Valid purchase order ID is required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const invoiceData = await PaymentService.getStudentInvoiceDetails({
      studentId: auth.user.id,
      orderId: trimmedOrderId,
      studentName: auth.profile.name,
      studentEmail: auth.profile.email,
    });

    if (!invoiceData) {
      return NextResponse.json(
        { error: 'Purchase record not found for this student account.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    if (invoiceData.status !== 'paid' && invoiceData.status !== 'captured') {
      return NextResponse.json(
        { error: 'Invoice is only available for completed purchases.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const pdfBuffer = generatePurchaseInvoicePdf(invoiceData);
    const safeFileRef = invoiceData.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '');

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="EduTech-${safeFileRef}.pdf"`,
        'Content-Length': String(pdfBuffer.length),
        'X-Invoice-Number': invoiceData.invoiceNumber,
      },
    });
  } catch (error: unknown) {
    console.error('[API student invoice GET error]:', error);
    return NextResponse.json(
      {
        error:
          (error as Error)?.message || 'Failed to generate purchase invoice.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
