import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { switchRolePreviewOnServer } from '@/lib/server-store';
import type { RoleId } from '@/types/buildx';

const ALLOWED_ROLES: RoleId[] = ['super_admin', 'admin', 'principal', 'hod', 'student'];

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true, allowedRoles: ['super_admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as { roleId?: RoleId };
    if (!body.roleId || !ALLOWED_ROLES.includes(body.roleId)) {
      return NextResponse.json({ error: 'Invalid role ID.' }, { status: 400 });
    }
    const state = await switchRolePreviewOnServer(body.roleId);
    return NextResponse.json({ state });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
