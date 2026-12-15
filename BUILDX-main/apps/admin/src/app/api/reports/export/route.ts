import { NextRequest, NextResponse } from 'next/server';
import { formatCsv } from '@/lib/analytics';
import { requireStaffAuth } from '@/lib/api-guard';
import { getPublicBuildXState } from '@/lib/server-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireStaffAuth(req);
  if (auth.errorResponse) return auth.errorResponse;
  const state = await getPublicBuildXState(auth.user);
  const { searchParams } = req.nextUrl;
  const type = searchParams.get('type') ?? 'departments';
  const range = searchParams.get('range') ?? '6m';
  const rangeMetrics =
    range === '30d' ? state.monthlyMetrics.slice(-2) : state.monthlyMetrics;

  if (type === 'registrations') {
    const csv = formatCsv(
      ['Month', 'New Student Accounts'],
      rangeMetrics.map((m) => [m.month, m.registrations]),
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="buildx-student-registrations.csv"',
      },
    });
  }

  if (type === 'approvals') {
    const csv = formatCsv(
      ['Month', 'Approved', 'Pending', 'Rejected'],
      rangeMetrics.map((m) => [m.month, m.approved, m.pending, m.rejected]),
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="buildx-project-approvals.csv"',
      },
    });
  }

  const rows = state.departments.map((d) => {
    const inCycle = state.projects.filter((p) => p.departmentCode === d.code);
    const approved = inCycle.filter((p) => p.status === 'Approved').length;
    const pct = inCycle.length > 0 ? Math.round((approved / inCycle.length) * 100) : null;
    const approvedLabel = pct === null ? '—' : `${approved} (${pct}%)`;
    return [
      d.code,
      d.name,
      d.hodName ?? 'Unassigned',
      d.studentCount,
      d.projectCount,
      inCycle.length,
      approvedLabel,
    ];
  });

  const csv = formatCsv(
    ['Code', 'Department', 'HOD', 'Students', 'Projects', 'In Cycle', 'Approved'],
    rows,
  );
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="buildx-department-summary.csv"',
    },
  });
}
