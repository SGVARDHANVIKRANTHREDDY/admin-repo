import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  listCertificatesForUser,
  renderCertificatePdfById,
} from '@/lib/certificates';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const accessibleIds = new Set((await listCertificatesForUser(auth.user)).map((c) => c.id));
  if (!accessibleIds.has(id)) {
    return NextResponse.json({ error: 'Certificate not found or access denied.' }, { status: 404 });
  }

  try {
    const rendered = await renderCertificatePdfById(id);
    if (!rendered) {
      return NextResponse.json({ error: 'Certificate not found.' }, { status: 404 });
    }
    const disposition = req.nextUrl.searchParams.get('inline') === '1' ? 'inline' : 'attachment';
    return new NextResponse(new Uint8Array(rendered.buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${disposition}; filename="${rendered.cert.certificateCode}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to render PDF.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
