import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  deleteStoredAttachmentIfUnused,
  readPrivateMediaAsset,
  savePrivateMediaAsset,
} from '@/lib/email-attachments';
import { canManageCertificateTemplates } from '@/lib/permissions';
import { extractPptxSlideBackground } from '@/lib/pptx-template-parser';
import { createSignedSupabaseFileUrl } from '@/lib/supabase/storage';
import { getDataBackendMode } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  if (auth.user.role === 'student') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Asset id is required.' }, { status: 400 });
  }

  const asset = await readPrivateMediaAsset(id, {
    allowedBuckets: ['buildx-private', 'buildx-media'],
    allowedAssetKinds: ['cert_background', 'media_asset'],
  });
  if (!asset) {
    return NextResponse.json({ error: 'Template asset not found.' }, { status: 404 });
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

  if (!canManageCertificateTemplates(auth.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No background file uploaded.' }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const originalMeta = await savePrivateMediaAsset({
      fileName: file.name || 'certificate-bg.png',
      mimeType: file.type,
      buffer,
      allowPdf: true,
      allowPptx: true,
      assetKind: 'cert_background',
      uploadedById: auth.user.id,
    });

    if (originalMeta.fileName.toLowerCase().endsWith('.pptx')) {
      const pptx = await extractPptxSlideBackground(buffer, originalMeta.fileName);
      const effectiveId = pptx.extractedAssetId ?? originalMeta.id;
      const effectiveMime = pptx.extractedMimeType ?? originalMeta.mimeType;
      const previewUrl =
        pptx.extractedPreviewUrl ??
        `/api/certificates/templates/assets?id=${encodeURIComponent(effectiveId)}`;
      return NextResponse.json(
        {
          id: effectiveId,
          originalAssetId: originalMeta.id,
          fileName: originalMeta.fileName,
          mimeType: effectiveMime,
          previewUrl,
          backgroundColor: pptx.backgroundColor,
          detectedTextRuns: pptx.detectedTextRuns,
          note: pptx.note,
        },
        { status: 201 },
      );
    }

    return NextResponse.json(
      {
        id: originalMeta.id,
        fileName: originalMeta.fileName,
        mimeType: originalMeta.mimeType,
        previewUrl: `/api/certificates/templates/assets?id=${encodeURIComponent(originalMeta.id)}`,
      },
      { status: 201 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Asset upload failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  if (!canManageCertificateTemplates(auth.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Asset id is required.' }, { status: 400 });
  }
  const deleted = await deleteStoredAttachmentIfUnused(id);
  return NextResponse.json({ ok: deleted });
}
