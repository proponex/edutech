import { NextRequest, NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import Mux from '@mux/mux-node';

const mux = new Mux({
  tokenId: process.env.MUX_TOKEN_ID!,
  tokenSecret: process.env.MUX_TOKEN_SECRET!,
});

export async function POST(request: NextRequest) {
  try {
    // 1. Verify Supabase authentication
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized.' },
        { status: 401 }
      );
    }

    // 2. Verify role is teacher or admin
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || (profile.role !== 'teacher' && profile.role !== 'admin')) {
      return NextResponse.json(
        { error: 'Forbidden: Only teachers or admins can delete video assets.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { mux_asset_id, mux_upload_id } = body;

    if (!mux_asset_id && !mux_upload_id) {
      return NextResponse.json(
        { error: 'Either mux_asset_id or mux_upload_id is required.' },
        { status: 400 }
      );
    }

    const isAdmin = profile.role === 'admin';
    const serviceClient = createServiceClient();

    // 3. Verify ownership of every requested Mux resource before calling Mux API
    if (mux_upload_id) {
      if (typeof mux_upload_id !== 'string' || !mux_upload_id.trim()) {
        return NextResponse.json({ error: 'Invalid mux_upload_id.' }, { status: 400 });
      }
      if (!isAdmin) {
        const { data: ownedVideo } = await serviceClient
          .from('videos')
          .select('id, channels!inner(teacher_id)')
          .eq('mux_upload_id', mux_upload_id.trim())
          .maybeSingle();

        const teacherId = (ownedVideo?.channels as unknown as { teacher_id?: string } | null)?.teacher_id;
        if (!ownedVideo || teacherId !== user.id) {
          return NextResponse.json(
            { error: 'Forbidden: You do not own this upload session.' },
            { status: 403 }
          );
        }
      }
    }

    if (mux_asset_id) {
      if (typeof mux_asset_id !== 'string' || !mux_asset_id.trim()) {
        return NextResponse.json({ error: 'Invalid mux_asset_id.' }, { status: 400 });
      }
      if (!isAdmin) {
        const { data: ownedVideo } = await serviceClient
          .from('videos')
          .select('id, channels!inner(teacher_id)')
          .eq('mux_asset_id', mux_asset_id.trim())
          .maybeSingle();

        const teacherId = (ownedVideo?.channels as unknown as { teacher_id?: string } | null)?.teacher_id;
        if (!ownedVideo || teacherId !== user.id) {
          return NextResponse.json(
            { error: 'Forbidden: You do not own this video asset.' },
            { status: 403 }
          );
        }
      }
    }

    // Cancel direct upload if requested
    if (mux_upload_id) {
      try {
        await mux.video.uploads.cancel(mux_upload_id.trim());
        console.log(`[MUX] Cancelled direct upload session: ${mux_upload_id.trim()}`);
      } catch (uploadErr) {
        console.warn(`[MUX] Could not cancel upload ${mux_upload_id}:`, uploadErr);
      }
    }

    // Delete asset if requested
    if (mux_asset_id) {
      try {
        await mux.video.assets.delete(mux_asset_id.trim());
        console.log(`[MUX] Deleted asset: ${mux_asset_id.trim()}`);
      } catch (assetErr) {
        console.warn(`[MUX] Could not delete asset ${mux_asset_id}:`, assetErr);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    console.error('[MUX] Error in delete/cancel:', err);
    return NextResponse.json(
      { error: (err as Error).message || 'Failed to clean up Mux resource.' },
      { status: 500 }
    );
  }
}
