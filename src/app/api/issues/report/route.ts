import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { IssueService } from '@/lib/issue-service';

const VALID_PHOTO_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function isValidEmailOrPhone(contact: string): boolean {
  const trimmed = contact.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (emailRegex.test(trimmed)) return true;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 && /^[+\d\s\-().]+$/.test(trimmed);
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const reporterName = String(formData.get('reporterName') || '').trim();
    const reporterContact = String(formData.get('reporterContact') || '').trim();
    const description = String(formData.get('description') || '').trim();
    const pagePathRaw = formData.get('pagePath');
    const pagePath = typeof pagePathRaw === 'string' ? pagePathRaw.trim().slice(0, 250) : null;
    const photoEntry = formData.get('photo');

    if (reporterName.length < 2 || reporterName.length > 120) {
      return NextResponse.json(
        { error: 'Please enter your name (2–120 characters).' },
        { status: 400 }
      );
    }

    if (!isValidEmailOrPhone(reporterContact)) {
      return NextResponse.json(
        { error: 'Please provide a valid email address or phone number.' },
        { status: 400 }
      );
    }

    if (description.length < 5 || description.length > 3000) {
      return NextResponse.json(
        { error: 'Please describe the issue in at least 5 characters.' },
        { status: 400 }
      );
    }

    let photoBuffer: Buffer | null = null;
    let photoMimeType: string | null = null;
    let photoOriginalName: string | null = null;

    if (photoEntry instanceof File && photoEntry.size > 0) {
      if (!VALID_PHOTO_MIMES.has(photoEntry.type)) {
        return NextResponse.json(
          { error: 'Photo proof must be a PNG, JPEG, WEBP, or GIF image.' },
          { status: 400 }
        );
      }
      if (photoEntry.size > MAX_PHOTO_BYTES) {
        return NextResponse.json(
          { error: 'Photo proof must be smaller than 5 MB.' },
          { status: 400 }
        );
      }
      photoBuffer = Buffer.from(await photoEntry.arrayBuffer());
      photoMimeType = photoEntry.type;
      photoOriginalName = photoEntry.name;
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
      { error: err instanceof Error ? err.message : 'Failed to submit issue report.' },
      { status: 500 }
    );
  }
}
