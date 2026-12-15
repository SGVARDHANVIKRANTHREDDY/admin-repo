import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { bulkMutateStudents, getPublicBuildXState } from '@/lib/server-store';
import type { AccountStatus } from '@/types/buildx';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true, allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as {
      ids?: string[];
      action?: 'status' | 'delete';
      status?: AccountStatus;
    };
    const ids = Array.isArray(body.ids) ? body.ids.filter((x) => typeof x === 'string') : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: 'No student IDs provided.' }, { status: 400 });
    }
    if (body.action === 'delete') {
      await bulkMutateStudents(ids, { type: 'delete' });
      const state = await getPublicBuildXState(auth.user);
      return NextResponse.json({ state });
    }
    if (
      body.action === 'status' &&
      body.status &&
      ['Active', 'Inactive', 'Suspended'].includes(body.status)
    ) {
      await bulkMutateStudents(ids, { type: 'status', status: body.status });
      const state = await getPublicBuildXState(auth.user);
      return NextResponse.json({ state });
    }
    return NextResponse.json({ error: 'Invalid bulk operation.' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}
