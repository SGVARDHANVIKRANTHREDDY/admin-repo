import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  addOrSubmitOrganizationMember,
  getOrganizationBundle,
  removeOrSubmitOrganizationMember,
  updateOrganizationRecord,
  updateOrSubmitOrganizationMember,
  type AddOrganizationMemberInput,
  type CreateOrUpdateOrganizationInput,
} from '@/lib/organizations';
import {
  canManageOrganizationDirect,
  canSubmitOrganizationChanges,
  canViewOrganization,
} from '@/lib/permissions';
import { getOrganizationBundleFromSupabase } from '@/lib/queries/organizations';
import { getDataBackendMode } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!canViewOrganization(auth.user, id)) {
    return NextResponse.json(
      { error: 'You do not have permission to view this organization.' },
      { status: 403 },
    );
  }

  const bundle =
    getDataBackendMode() === 'supabase'
      ? await getOrganizationBundleFromSupabase(id, auth.user)
      : await getOrganizationBundle(id, auth.user);
  if (!bundle) {
    return NextResponse.json({ error: 'Organization not found.' }, { status: 404 });
  }
  return NextResponse.json(bundle);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (
    !canManageOrganizationDirect(auth.user, id) &&
    !canSubmitOrganizationChanges(auth.user, id)
  ) {
    return NextResponse.json(
      { error: 'Permission denied for this organization.' },
      { status: 403 },
    );
  }

  try {
    const body = (await req.json()) as {
      action?: 'update_member' | 'update_org';
      memberId?: string;
      patch?: Partial<AddOrganizationMemberInput> & { status?: 'Active' | 'Inactive' | 'Removed' };
      asDraft?: boolean;
    } & Partial<CreateOrUpdateOrganizationInput>;

    if (body.action === 'update_member' && body.memberId) {
      const result = await updateOrSubmitOrganizationMember(
        id,
        body.memberId,
        body.patch ?? {},
        auth.user,
        { asDraft: Boolean(body.asDraft) },
      );
      const bundle =
    getDataBackendMode() === 'supabase'
      ? await getOrganizationBundleFromSupabase(id, auth.user)
      : await getOrganizationBundle(id, auth.user);
      return NextResponse.json({ ...result, bundle });
    }

    const orgPatch = body.action === 'update_org' && body.patch
      ? (body.patch as Partial<CreateOrUpdateOrganizationInput>)
      : (body as Partial<CreateOrUpdateOrganizationInput>);
    const result = await updateOrganizationRecord(id, orgPatch, auth.user);
    const bundle =
    getDataBackendMode() === 'supabase'
      ? await getOrganizationBundleFromSupabase(id, auth.user)
      : await getOrganizationBundle(id, auth.user);
    return NextResponse.json({ ...result, bundle });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to update organization.';
    const status = msg.toLowerCase().includes('permission') ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (
    !canManageOrganizationDirect(auth.user, id) &&
    !canSubmitOrganizationChanges(auth.user, id)
  ) {
    return NextResponse.json(
      { error: 'Permission denied to add members to this organization.' },
      { status: 403 },
    );
  }

  try {
    const body = (await req.json()) as AddOrganizationMemberInput & { asDraft?: boolean };
    const result = await addOrSubmitOrganizationMember(id, body, auth.user, {
      asDraft: Boolean(body.asDraft),
    });
    const bundle =
    getDataBackendMode() === 'supabase'
      ? await getOrganizationBundleFromSupabase(id, auth.user)
      : await getOrganizationBundle(id, auth.user);
    return NextResponse.json({ ...result, bundle }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to add member.';
    const status = msg.toLowerCase().includes('already registered') ? 409 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (
    !canManageOrganizationDirect(auth.user, id) &&
    !canSubmitOrganizationChanges(auth.user, id)
  ) {
    return NextResponse.json(
      { error: 'Permission denied to remove members from this organization.' },
      { status: 403 },
    );
  }

  const memberId = req.nextUrl.searchParams.get('memberId')?.trim();
  if (!memberId) {
    return NextResponse.json({ error: 'memberId query parameter is required.' }, { status: 400 });
  }

  try {
    const result = await removeOrSubmitOrganizationMember(id, memberId, auth.user);
    const bundle =
    getDataBackendMode() === 'supabase'
      ? await getOrganizationBundleFromSupabase(id, auth.user)
      : await getOrganizationBundle(id, auth.user);
    return NextResponse.json({ ...result, bundle });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to remove member.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
