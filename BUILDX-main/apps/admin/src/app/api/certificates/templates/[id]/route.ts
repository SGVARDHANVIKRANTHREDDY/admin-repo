import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  deleteCertificateTemplate,
  getCertificateTemplateById,
  updateCertificateTemplate,
} from '@/lib/certificates';
import { canManageCertificateTemplates } from '@/lib/permissions';
import type { CertificateTemplateElement } from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await context.params;
  const template = await getCertificateTemplateById(id);
  if (!template) {
    return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
  }
  return NextResponse.json({ template });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  if (!canManageCertificateTemplates(auth.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = (await req.json()) as Partial<{
      name: string;
      description: string;
      backgroundAssetId: string | null;
      backgroundFileName: string | null;
      backgroundMimeType: string | null;
      backgroundPreviewUrl: string | null;
      widthPt: number;
      heightPt: number;
      elements: CertificateTemplateElement[];
    }>;

    const template = await updateCertificateTemplate(id, body, auth.user);
    if (!template) {
      return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
    }
    return NextResponse.json({ template });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update template.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  if (!canManageCertificateTemplates(auth.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;
  const deleted = await deleteCertificateTemplate(id, auth.user);
  if (!deleted) {
    return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
