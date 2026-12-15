import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { revokeCertificateById } from '@/lib/certificates';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  try {
    const body = (await req.json()) as { reason?: string };
    const certificate = await revokeCertificateById(id, body.reason ?? '', auth.user);
    return NextResponse.json({ certificate });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to revoke certificate.';
    const status = message.toLowerCase().includes('permission') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
