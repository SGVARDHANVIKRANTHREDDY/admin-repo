import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  createCertificateTemplate,
  listCertificateTemplates,
} from '@/lib/certificates';
import { canManageCertificateTemplates } from '@/lib/permissions';
import type { CertificateTemplateElement } from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  return NextResponse.json({ templates: await listCertificateTemplates() });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  if (!canManageCertificateTemplates(auth.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      description?: string;
      backgroundAssetId?: string;
      backgroundFileName?: string;
      backgroundMimeType?: string;
      backgroundPreviewUrl?: string;
      widthPt?: number;
      heightPt?: number;
      elements?: CertificateTemplateElement[];
    };

    const template = await createCertificateTemplate(
      {
        name: body.name ?? '',
        description: body.description ?? '',
        backgroundAssetId: body.backgroundAssetId,
        backgroundFileName: body.backgroundFileName,
        backgroundMimeType: body.backgroundMimeType,
        backgroundPreviewUrl: body.backgroundPreviewUrl,
        widthPt: body.widthPt,
        heightPt: body.heightPt,
        elements: Array.isArray(body.elements) ? body.elements : [],
      },
      auth.user,
    );
    return NextResponse.json({ template }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create template.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
