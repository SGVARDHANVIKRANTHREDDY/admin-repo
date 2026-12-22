import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { applyProjectDecision, getPublicBuildXState } from '@/lib/server-store';
import type { ProjectStatus } from '@/types/buildx';

const ALLOWED_STATUSES: ProjectStatus[] = [
  'Revision Required',
  'Approved',
  'Rejected',
];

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
      status?: ProjectStatus;
      note?: string;
      emailSubject?: string;
      emailBody?: string;
      templateId?: string;
    };
    if (!body.status || !ALLOWED_STATUSES.includes(body.status)) {
      return NextResponse.json({ error: 'Invalid project status.' }, { status: 400 });
    }
    const cleanNote = body.note?.trim() ?? '';
    if (
      (body.status === 'Rejected' || body.status === 'Revision Required') &&
      !cleanNote
    ) {
      return NextResponse.json(
        {
          error:
            body.status === 'Rejected'
              ? 'Please enter the reason for rejection before sending.'
              : 'Please enter what revisions are needed before continuing.',
        },
        { status: 400 },
      );
    }

    const currentState = await getPublicBuildXState(auth.user);
    const project = currentState.projects.find((p) => p.id === id);
    if (!project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }
    if (
      auth.user.role === 'hod' &&
      auth.user.departmentCode &&
      project.departmentCode !== auth.user.departmentCode
    ) {
      return NextResponse.json(
        { error: 'HOD accounts can only review projects within their assigned department.' },
        { status: 403 },
      );
    }

    const result = await applyProjectDecision(
      id,
      body.status,
      cleanNote || undefined,
      auth.user,
      {
        subject: body.emailSubject,
        body: body.emailBody,
        templateId: body.templateId,
      },
    );
    if (!result) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid request body.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
