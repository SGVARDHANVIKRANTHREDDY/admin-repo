import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  createOrganizationRecord,
  listOrganizations,
  type CreateOrUpdateOrganizationInput,
} from '@/lib/organizations';
import { canCreateOrganization } from '@/lib/permissions';
import { listOrganizationsFromSupabase } from '@/lib/queries/organizations';
import { getDataBackendMode } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const organizations =
      getDataBackendMode() === 'supabase'
        ? await listOrganizationsFromSupabase(auth.user)
        : await listOrganizations(auth.user);
    return NextResponse.json({ organizations });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to load organizations.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  if (!canCreateOrganization(auth.user)) {
    return NextResponse.json(
      { error: 'Only Super Admin accounts can create organizations.' },
      { status: 403 },
    );
  }

  try {
    const body = (await req.json()) as CreateOrUpdateOrganizationInput;
    const organization = await createOrganizationRecord(body, auth.user);
    return NextResponse.json({ organization }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to create organization.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
