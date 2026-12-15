import { NextRequest, NextResponse } from 'next/server';
import { filterProjects } from '@/lib/analytics';
import { requireAuth } from '@/lib/api-guard';
import { isStudentAssociatedWithProject } from '@/lib/permissions';
import { createProjectSubmissionOnServer, getPublicBuildXState } from '@/lib/server-store';
import type { ProjectStatus } from '@/types/buildx';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;

  const state = await getPublicBuildXState(auth.user);
  const { searchParams } = req.nextUrl;
  const status = (searchParams.get('status') ?? 'All') as 'All' | ProjectStatus;
  const q = searchParams.get('q') ?? '';
  const dept = searchParams.get('dept') ?? 'all';
  const category = searchParams.get('category') ?? 'all';

  let scopedProjects = state.projects;
  if (auth.user.role === 'student') {
    scopedProjects = scopedProjects.filter((p) =>
      isStudentAssociatedWithProject(auth.user, p),
    );
  } else if (auth.user.role === 'hod' && auth.user.departmentCode) {
    scopedProjects = scopedProjects.filter(
      (p) => p.departmentCode === auth.user.departmentCode,
    );
  }

  const projects = filterProjects(scopedProjects, status, q, dept, category);
  return NextResponse.json({ projects, total: projects.length });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, { requireOrigin: true });
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await req.json()) as {
      title?: string;
      category?: string;
      departmentCode?: string;
      supervisor?: string;
      abstract?: string;
      documentName?: string;
      documentSummary?: string;
    };

    const title = String(body.title ?? '').trim();
    const departmentCode = String(body.departmentCode ?? auth.user.departmentCode ?? '').trim();
    const abstract = String(body.abstract ?? '').trim();

    if (title.length < 4) {
      return NextResponse.json(
        { error: 'Project title must be at least 4 characters.' },
        { status: 400 },
      );
    }
    if (!departmentCode) {
      return NextResponse.json({ error: 'Department code is required.' }, { status: 400 });
    }
    if (abstract.length < 15) {
      return NextResponse.json(
        { error: 'Project abstract must be at least 15 characters.' },
        { status: 400 },
      );
    }

    const result = await createProjectSubmissionOnServer(
      {
        title,
        category: String(body.category ?? 'Engineering'),
        departmentCode,
        supervisor: body.supervisor ? String(body.supervisor) : undefined,
        abstract,
        documentName: body.documentName ? String(body.documentName) : undefined,
        documentSummary: body.documentSummary ? String(body.documentSummary) : undefined,
      },
      auth.user,
    );

    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Invalid project submission payload.' }, { status: 400 });
  }
}
