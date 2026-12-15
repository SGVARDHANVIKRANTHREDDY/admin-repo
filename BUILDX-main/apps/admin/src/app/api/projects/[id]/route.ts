import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { isStudentAssociatedWithProject } from '@/lib/permissions';
import { getPublicBuildXState } from '@/lib/server-store';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await context.params;
  const state = await getPublicBuildXState(auth.user);
  const project = state.projects.find((p) => p.id === id);
  if (!project) {
    return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
  }
  if (
    auth.user.role === 'student' &&
    !isStudentAssociatedWithProject(auth.user, project)
  ) {
    return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
  }
  if (
    auth.user.role === 'hod' &&
    auth.user.departmentCode &&
    project.departmentCode !== auth.user.departmentCode
  ) {
    return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
  }
  return NextResponse.json({ project });
}
