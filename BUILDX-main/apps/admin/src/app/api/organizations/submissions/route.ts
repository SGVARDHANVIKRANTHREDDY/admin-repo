import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import {
  listOrganizationSubmissions,
  reviewOrganizationSubmission,
} from '@/lib/organizations';
import { canApproveOrganizationSubmissions } from '@/lib/permissions';
import type { OrganizationApprovalStatus } from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const orgId = req.nextUrl.searchParams.get('organizationId')?.trim() || undefined;
  const status = (req.nextUrl.searchParams.get('status')?.trim() || 'All') as
    | OrganizationApprovalStatus
    | 'All';

  const submissions = await listOrganizationSubmissions(auth.user, {
    organizationId: orgId,
    status,
  });
  return NextResponse.json({ submissions });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  if (!canApproveOrganizationSubmissions(auth.user)) {
    return NextResponse.json(
      { error: 'Only Super Admin accounts can approve or reject submissions.' },
      { status: 403 },
    );
  }

  try {
    const body = (await req.json()) as {
      submissionId?: string;
      decision?: 'Approved' | 'Rejected';
      reason?: string;
    };
    if (!body.submissionId || (body.decision !== 'Approved' && body.decision !== 'Rejected')) {
      return NextResponse.json(
        { error: 'submissionId and decision (Approved | Rejected) are required.' },
        { status: 400 },
      );
    }

    const submission = await reviewOrganizationSubmission(
      {
        submissionId: body.submissionId,
        decision: body.decision,
        reason: body.reason,
      },
      auth.user,
    );
    return NextResponse.json({ submission });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to process review decision.';
    const status =
      msg.toLowerCase().includes('self-approval') || msg.toLowerCase().includes('only super admin')
        ? 403
        : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
