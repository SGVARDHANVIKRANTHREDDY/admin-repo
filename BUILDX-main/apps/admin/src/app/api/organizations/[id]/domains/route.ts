import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  createOrSubmitDomain,
  getOrganizationBundle,
  updateOrSubmitDomain,
  type DomainUpsertInput,
} from '@/lib/organizations';
import {
  canManageOrganizationDomains,
  canViewOrganization,
} from '@/lib/permissions';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!canViewOrganization(auth.user, id)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const bundle = await getOrganizationBundle(id, auth.user);
  if (!bundle) {
    return NextResponse.json({ error: 'Organization not found.' }, { status: 404 });
  }
  return NextResponse.json({ domains: bundle.domains });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!canManageOrganizationDomains(auth.user, id)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as DomainUpsertInput & { asDraft?: boolean };
    const res = await createOrSubmitDomain(id, body, auth.user, {
      asDraft: Boolean(body.asDraft),
    });
    const bundle = await getOrganizationBundle(id, auth.user);
    return NextResponse.json({ ...res, bundle }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to create domain.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!canManageOrganizationDomains(auth.user, id)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      domainId?: string;
      name?: string;
      description?: string;
      status?: 'Active' | 'Inactive';
      leadMemberId?: string | null;
      asDraft?: boolean;
    };
    if (!body.domainId) {
      return NextResponse.json({ error: 'domainId is required.' }, { status: 400 });
    }
    const res = await updateOrSubmitDomain(
      id,
      body.domainId,
      {
        name: body.name,
        description: body.description,
        status: body.status,
        leadMemberId: body.leadMemberId ?? undefined,
      },
      auth.user,
      { asDraft: Boolean(body.asDraft) },
    );
    const bundle = await getOrganizationBundle(id, auth.user);
    return NextResponse.json({ ...res, bundle });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to update domain.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
