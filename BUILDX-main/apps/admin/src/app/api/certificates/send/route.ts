import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { sendCertificatesByIds } from '@/lib/certificates';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as { certificateIds?: string[] };
    const ids = Array.isArray(body.certificateIds) ? body.certificateIds : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: 'Select at least one certificate to send.' }, { status: 400 });
    }
    const result = await sendCertificatesByIds(ids, auth.user);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send certificates.';
    const status = message.toLowerCase().includes('permission') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
