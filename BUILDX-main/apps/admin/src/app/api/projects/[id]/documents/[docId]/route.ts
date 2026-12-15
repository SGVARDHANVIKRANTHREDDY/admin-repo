import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/api-guard';
import { isStudentAssociatedWithProject } from '@/lib/permissions';
import { getPublicBuildXState } from '@/lib/server-store';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; docId: string }> },
) {
  const auth = await requireAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  const { id, docId } = await context.params;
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
  const doc = project.documents.find((d) => d.id === docId);
  if (!doc) {
    return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  }

  const content = [
    `BuildX Document Archive`,
    `Project: ${project.title} (${project.code})`,
    `Student: ${project.studentName} (${project.studentId})`,
    `Department: ${project.departmentName}`,
    `Supervisor: ${project.supervisor}`,
    `Document: ${doc.name} (${doc.sizeLabel}, ${doc.pages} pages)`,
    ``,
    `Executive Summary:`,
    doc.summary,
    ``,
    `Project Abstract:`,
    project.abstract,
  ].join('\n');

  const filename = doc.name.replace(/\.pdf$/i, '.txt').replace(/[^a-zA-Z0-9._-]/g, '_');
  return new NextResponse(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
