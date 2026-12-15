import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { buildCertificatesZipBuffer } from '@/lib/certificates';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as { certificateIds?: string[] };
    const ids = Array.isArray(body.certificateIds) ? body.certificateIds : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: 'Select at least one certificate to download.' }, { status: 400 });
    }

    const { zipBuffer } = await buildCertificatesZipBuffer(ids, auth.user);
    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="buildx-certificates-${Date.now()}.zip"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to build certificate ZIP archive.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
