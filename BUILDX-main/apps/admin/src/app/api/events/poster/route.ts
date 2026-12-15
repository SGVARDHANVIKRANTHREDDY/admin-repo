import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  deleteStoredAttachmentIfUnused,
  readPrivateMediaAsset,
  savePrivateMediaAsset,
} from '@/lib/email-attachments';
import { canManageEventPoster } from '@/lib/permissions';
import { getEventById } from '@/lib/events';
import { createSignedSupabaseFileUrl } from '@/lib/supabase/storage';
import { getDataBackendMode } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Asset id is required.' }, { status: 400 });
  }

  if (req.nextUrl.searchParams.get('signed') === '1' && getDataBackendMode() === 'supabase') {
    const asset = await readPrivateMediaAsset(id, {
      allowedBuckets: ['buildx-media'],
      allowedAssetKinds: ['event_poster', 'media_asset'],
    });
    if (!asset) return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
    const signedUrl = await createSignedSupabaseFileUrl(id, 120);
    return NextResponse.json({ signedUrl, expiresIn: 120, meta: asset.meta });
  }

  const asset = await readPrivateMediaAsset(id, {
    allowedBuckets: ['buildx-media'],
    allowedAssetKinds: ['event_poster', 'media_asset'],
  });
  if (!asset) {
    return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(asset.buffer), {
    status: 200,
    headers: {
      'Content-Type': asset.meta.mimeType,
      'Cache-Control': 'private, max-age=3600',
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const formData = await req.formData();
    const eventId = formData.get('eventId');
    const orgId = formData.get('organizationId');
    const targetEvent = typeof eventId === 'string' && eventId ? await getEventById(eventId) : null;
    if (
      !canManageEventPoster(
        auth.user,
        targetEvent,
        typeof orgId === 'string' ? orgId : undefined,
      )
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No image file uploaded.' }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const meta = await savePrivateMediaAsset({
      fileName: file.name || 'poster.png',
      mimeType: file.type,
      buffer,
      allowPdf: false,
      assetKind: 'event_poster',
      uploadedById: auth.user.id,
    });

    return NextResponse.json(
      {
        id: meta.id,
        fileName: meta.fileName,
        posterUrl: `/api/events/poster?id=${encodeURIComponent(meta.id)}`,
      },
      { status: 201 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Poster upload failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  const eventId = req.nextUrl.searchParams.get('eventId')?.trim();
  const orgId = req.nextUrl.searchParams.get('organizationId')?.trim();
  const targetEvent = eventId ? await getEventById(eventId) : null;
  if (!canManageEventPoster(auth.user, targetEvent, orgId)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Asset id is required.' }, { status: 400 });
  }
  const deleted = await deleteStoredAttachmentIfUnused(id);
  return NextResponse.json({ ok: deleted });
}
