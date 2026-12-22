import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  createProjectRequest,
  listProjectRequestsForViewer,
  type CreateProjectRequestInput,
} from '@/lib/project-requests';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const requests = await listProjectRequestsForViewer(auth.user);
  return NextResponse.json({ requests });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as CreateProjectRequestInput;
    const request = await createProjectRequest(body, auth.user);
    return NextResponse.json({ request }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to submit project request.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
