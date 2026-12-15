import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  deleteStoredAttachmentIfUnused,
  readPrivateMediaAsset,
  savePrivateMediaAsset,
} from '@/lib/email-attachments';
import { canManageOrganizations } from '@/lib/permissions';
import { createSignedSupabaseFileUrl } from '@/lib/supabase/storage';
import { getDataBackendMode } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Banner asset id is required.' }, { status: 400 });
  }

  const asset = await readPrivateMediaAsset(id, {
    allowedBuckets: ['buildx-media'],
    allowedAssetKinds: ['org_banner', 'media_asset'],
  });
  if (!asset) {
    return NextResponse.json({ error: 'Organization banner not found.' }, { status: 404 });
  }

  if (req.nextUrl.searchParams.get('signed') === '1' && getDataBackendMode() === 'supabase') {
    const signedUrl = await createSignedSupabaseFileUrl(id, 120);
    return NextResponse.json({ signedUrl, expiresIn: 120, meta: asset.meta });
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

  if (!canManageOrganizations(auth.user)) {
    return NextResponse.json(
      { error: 'Only Super Admins and Admins can upload organization banners.' },
      { status: 403 },
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No banner image file uploaded.' }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const meta = await savePrivateMediaAsset({
      fileName: file.name || 'organization-banner.png',
      mimeType: file.type,
      buffer,
      allowPdf: false,
      assetKind: 'org_banner',
      uploadedById: auth.user.id,
    });

    return NextResponse.json(
      {
        id: meta.id,
        fileName: meta.fileName,
        bannerUrl: `/api/organizations/banner?id=${encodeURIComponent(meta.id)}`,
      },
      { status: 201 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Banner upload failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  if (!canManageOrganizations(auth.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Banner asset id is required.' }, { status: 400 });
  }
  const deleted = await deleteStoredAttachmentIfUnused(id);
  return NextResponse.json({ ok: deleted });
}
