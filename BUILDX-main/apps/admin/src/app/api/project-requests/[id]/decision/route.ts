import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { decideProjectRequest } from '@/lib/project-requests';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, {
    requireOrigin: true,
    allowedRoles: ['super_admin', 'admin', 'principal', 'hod'],
  });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  try {
    const body = (await req.json()) as {
      decision?: 'Approved' | 'Rejected';
      note?: string;
    };
    if (body.decision !== 'Approved' && body.decision !== 'Rejected') {
      return NextResponse.json(
        { error: 'Decision must be Approved or Rejected.' },
        { status: 400 },
      );
    }

    const request = await decideProjectRequest(id, body.decision, auth.user, {
      note: body.note,
      originBaseUrl: req.nextUrl.origin,
    });
    return NextResponse.json({ request });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update project request.';
    const status = message.toLowerCase().includes('permission') ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
