import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { isStudentAssociatedWithProject } from '@/lib/permissions';
import { getPublicBuildXState, submitProjectRevisionOnServer } from '@/lib/server-store';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await context.params;

  try {
    const body = (await req.json()) as {
      documentName?: string;
      documentSummary?: string;
      revisionNote?: string;
    };

    const documentName = String(body.documentName ?? '').trim();
    const documentSummary = String(body.documentSummary ?? '').trim();
    const revisionNote = String(body.revisionNote ?? '').trim();

    if (!documentName) {
      return NextResponse.json({ error: 'Revised document filename is required.' }, { status: 400 });
    }
    if (!revisionNote) {
      return NextResponse.json({ error: 'Revision summary note is required.' }, { status: 400 });
    }

    const currentState = await getPublicBuildXState(auth.user);
    const project = currentState.projects.find((p) => p.id === id);
    if (!project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }
    if (
      auth.user.role === 'student' &&
      !isStudentAssociatedWithProject(auth.user, project)
    ) {
      return NextResponse.json(
        { error: 'You can only upload revisions for your own project.' },
        { status: 403 },
      );
    }

    const result = await submitProjectRevisionOnServer(
      id,
      {
        documentName,
        documentSummary: documentSummary || revisionNote,
        revisionNote,
      },
      auth.user,
    );

    if (!result) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: 'Invalid revision payload.' }, { status: 400 });
  }
}

