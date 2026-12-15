import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { isStudentAssociatedWithProject } from '@/lib/permissions';
import { appendProjectComment, getPublicBuildXState } from '@/lib/server-store';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await context.params;

  try {
    const body = (await req.json()) as { text?: string };
    const text = String(body.text ?? '').trim();
    if (!text) {
      return NextResponse.json({ error: 'Comment text is required.' }, { status: 400 });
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
        { error: 'HOD accounts can only comment on projects in their own department.' },
        { status: 403 },
      );
    }
    if (
      auth.user.role === 'student' &&
      !isStudentAssociatedWithProject(auth.user, project)
    ) {
      return NextResponse.json(
        { error: 'You can only comment on your own project submissions.' },
        { status: 403 },
      );
    }

    const state = await appendProjectComment(id, text, auth.user);
    if (!state) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }
    return NextResponse.json({ state });
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}
