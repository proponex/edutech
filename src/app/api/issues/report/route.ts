import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { IssueService } from '@/lib/issue-service';
import { checkRateLimit } from '@/lib/rate-limit';
import { detectImageType, getClientIp, isValidEmail, isValidPhone, sanitizeText } from '@/lib/validation';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit({
      key: `issues-report:ip:${ip}`,
      maxRequests: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many reports submitted. Please wait ${rate.retryAfterSeconds} seconds.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const formData = await req.formData();
    const reporterName = sanitizeText(formData.get('reporterName'), 120);
    const reporterContact = sanitizeText(formData.get('reporterContact'), 254);
    const description = sanitizeText(formData.get('description'), 3000);
    const pagePathRaw = formData.get('pagePath');
    const pagePath = typeof pagePathRaw === 'string' ? sanitizeText(pagePathRaw, 250) : null;
    const photoEntry = formData.get('photo');

    if (reporterName.length < 2) {
      return NextResponse.json(
        { error: 'Please enter your name (2–120 characters).' },
        { status: 400 }
      );
    }

    if (!isValidEmail(reporterContact) && !isValidPhone(reporterContact)) {
      return NextResponse.json(
        { error: 'Please provide a valid email address or phone number.' },
        { status: 400 }
      );
    }

    if (description.length < 5) {
      return NextResponse.json(
        { error: 'Please describe the issue in at least 5 characters.' },
        { status: 400 }
      );
    }

    let photoBuffer: Buffer | null = null;
    let photoMimeType: string | null = null;
    let photoOriginalName: string | null = null;

    if (photoEntry instanceof File && photoEntry.size > 0) {
      if (photoEntry.size > MAX_PHOTO_BYTES) {
        return NextResponse.json(
          { error: 'Photo proof must be smaller than 5 MB.' },
          { status: 400 }
        );
      }
      const candidateBuffer = Buffer.from(await photoEntry.arrayBuffer());
      // Verify actual magic bytes rather than trusting browser-supplied MIME type or extension
      const detected = detectImageType(candidateBuffer, { allowGif: true });
      if (!detected) {
        return NextResponse.json(
          { error: 'Invalid image file. Upload a genuine PNG, JPEG, WEBP, or GIF image.' },
          { status: 400 }
        );
      }
      photoBuffer = candidateBuffer;
      photoMimeType = detected.mime;
      photoOriginalName = `proof.${detected.ext}`;
    }

    // Best-effort identification if reporter has an active session (guests are always welcome)
    let reporterUserId: string | null = null;
    let reporterRole: string | null = 'guest';
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        reporterUserId = user.id;
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .maybeSingle();
        reporterRole = profile?.role || 'user';
      }
    } catch {
      // Allow anonymous / unauthenticated reporting
    }

    const created = await IssueService.createIssue({
      reporterName,
      reporterContact,
      description,
      pagePath,
      reporterUserId,
      reporterRole,
      photoBuffer,
      photoMimeType,
      photoOriginalName,
    });

    return NextResponse.json(
      {
        success: true,
        issue: {
          id: created.id,
          status: created.status,
          created_at: created.created_at,
          has_photo: Boolean(created.photo_url),
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    console.error('[API issues/report POST Error]:', err);
    return NextResponse.json(
      { error: 'Failed to submit issue report. Please try again.' },
      { status: 500 }
    );
  }
}
