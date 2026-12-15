'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Box,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  Layers,
  Network,
  ShieldCheck,
  Ticket,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ProjectApprovalDonutChart,
  ProjectSubmissionsLineChart,
} from '@/components/charts/DashboardCharts';
import { CampusBannerArtwork } from '@/components/common/UiPrimitives';
import { useBuildX } from '@/context/BuildXContext';
import {
  computeDashboardMetrics,
  computeDepartmentPerformance,
  computeProjectSubmissionsLast6Months,
} from '@/lib/analytics';
import type { AuditLogEntry } from '@/types/buildx';

function resolveActivityPresentation(entry: AuditLogEntry): {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  toneClass: string;
} {
  if (entry.action === 'Approved') {
    return {
      title: 'Project Verified',
      icon: CheckCircle2,
      toneClass: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80',
    };
  }
  if (
    entry.action === 'Ticket Assigned' ||
    entry.action === 'Ticket Created' ||
    entry.action === 'Ticket Resolved' ||
    entry.action === 'Ticket Closed' ||
    entry.action === 'Ticket Reopened' ||
    entry.action === 'Ticket Updated'
  ) {
    return {
      title: entry.action,
      icon: Ticket,
      toneClass: 'bg-blue-50 text-[#1a73e8] ring-1 ring-blue-200/80',
    };
  }
  if (entry.action === 'Account Updated') {
    const lower = entry.summary.toLowerCase();
    if (lower.includes('hod') || lower.includes('department')) {
      return {
        title: 'HOD Account Updated',
        icon: Users,
        toneClass: 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/80',
      };
    }
    if (lower.includes('student')) {
      return {
        title: lower.includes('created') ? 'New Student Registered' : 'Student Account Updated',
        icon: UserPlus,
        toneClass: 'bg-sky-50 text-sky-600 ring-1 ring-sky-200/80',
      };
    }
    return {
      title: 'Account Updated',
      icon: UserCheck,
      toneClass: 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/80',
    };
  }
  if (entry.action === 'Submitted') {
    return {
      title: 'Project Submitted',
      icon: FileCheck2,
      toneClass: 'bg-blue-50 text-[#1a73e8] ring-1 ring-blue-200/80',
    };
  }
  return {
    title: entry.action,
    icon: Activity,
    toneClass: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200/80',
  };
}

export function DashboardPage() {
  const { state, navigate } = useBuildX();
  const currentUser = state.currentUser;
  const roleId = currentUser?.role ?? 'super_admin';
  const [pendingOrgSubmissions, setPendingOrgSubmissions] = useState<
    Array<{ id: string; organizationId: string; organizationName?: string; title: string; submittedByName: string; submittedAt: string }>
  >([]);

  useEffect(() => {
    if (
      roleId !== 'super_admin' &&
      roleId !== 'organization_lead' &&
      roleId !== 'domain_lead'
    ) {
      return;
    }
    let active = true;
    fetch('/api/organizations/submissions?status=Pending%20Approval', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { submissions?: typeof pendingOrgSubmissions } | null) => {
        if (active && data?.submissions) {
          setPendingOrgSubmissions(data.submissions);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [roleId]);

  const metrics = computeDashboardMetrics(state);
  const submissionTrends = computeProjectSubmissionsLast6Months(state.projects);
  const deptPerformance = computeDepartmentPerformance(
    state.departments,
    state.projects,
  ).slice(0, 5);

  const roleHeadline =
    roleId === 'super_admin'
      ? 'Super Admin!'
      : roleId === 'admin'
        ? `${currentUser?.name ?? 'Admin'}!`
        : roleId === 'principal'
          ? `${currentUser?.name ?? 'Principal'}!`
          : roleId === 'hod'
            ? `${currentUser?.name ?? 'HOD'}!`
            : roleId === 'organization_lead' || roleId === 'domain_lead'
              ? `${currentUser?.name ?? 'Organization Lead'}!`
              : `${currentUser?.name ?? 'Student'}!`;

  const roleDescription =
    roleId === 'super_admin'
      ? 'Manage the entire Build-X platform, monitor activities, approve projects, review organization submissions, and oversee institutional operations across all departments.'
      : roleId === 'organization_lead' || roleId === 'domain_lead'
        ? `Manage ${currentUser?.organizationName ?? 'your assigned organization'} domains, executive team proposals, approval submissions, and hosted campus events.`
        : roleId === 'hod'
          ? `Oversee ${currentUser?.departmentCode ?? 'department'} project submissions, review statuses, and support tickets.`
          : roleId === 'principal'
            ? 'Monitor institutional project approvals, department performance, and verification governance across Build-X.'
            : 'Monitor Build-X platform activities, review project approvals, and manage institutional operations across departments.';

  if (roleId === 'organization_lead' || roleId === 'domain_lead') {
    const orgTarget = currentUser?.organizationId
      ? `/organizations/${currentUser.organizationId}`
      : '/organizations';
    return (
      <div className="space-y-5">
        <Card className="relative overflow-hidden rounded-2xl border border-blue-200/70 bg-gradient-to-r from-[#eef5ff] via-[#f5f9ff] to-[#e4efff] py-0 shadow-xs">
          <CampusBannerArtwork priority />
          <CardContent className="relative z-10 flex flex-col items-stretch justify-between gap-4 p-0 md:flex-row md:items-center">
            <div className="max-w-2xl px-6 py-6 sm:px-8 sm:py-7">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">
                Welcome, <span className="text-[#1a73e8]">{roleHeadline}</span>
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
                {roleDescription}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => navigate(orgTarget)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#165ec6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#124ea6]"
                >
                  <Network className="h-3.5 w-3.5" />
                  Open {currentUser?.organizationName || 'Organization Workspace'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/events')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-4 py-2 text-xs font-semibold text-[#165ec6] hover:bg-blue-50"
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  Manage Events
                </button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="border-slate-200/80 shadow-xs">
            <CardContent className="p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase">Assigned Organization</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {currentUser?.organizationName || 'Organization Scope'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {currentUser?.domainName ? `Domain Lead · ${currentUser.domainName}` : 'Main Organization Lead Console'}
              </p>
            </CardContent>
          </Card>
          <Card className="border-slate-200/80 shadow-xs">
            <CardContent className="p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase">Pending Approval Submissions</p>
              <p className="mt-1 text-2xl font-bold text-[#165ec6] tabular-nums">
                {pendingOrgSubmissions.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Awaiting Super Admin review
              </p>
            </CardContent>
          </Card>
          <Card className="border-slate-200/80 shadow-xs">
            <CardContent className="p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase">Upcoming Events</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {state.eventStats?.upcomingEvents ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Events visible in your workspace
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-900">
              Recent Organization Submissions ({pendingOrgSubmissions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-2">
            {pendingOrgSubmissions.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No pending leadership or domain submissions. Submit additions inside your Organization Workspace.
              </p>
            ) : (
              pendingOrgSubmissions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{sub.title}</p>
                    <p className="text-slate-500">Submitted by {sub.submittedByName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(orgTarget)}
                    className="rounded-lg bg-blue-50 px-3 py-1.5 font-semibold text-[#165ec6] hover:bg-blue-100"
                  >
                    View
                  </button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const kpiCards = [
    {
      label: 'Total Students',
      value: metrics.totalStudentsDisplay.toLocaleString('en-US'),
      icon: Users,
      href: '/students',
    },
    {
      label: 'Departments',
      value: String(metrics.totalDepartments),
      icon: Layers,
      href: '/departments',
    },
    {
      label: 'Total HODs',
      value: String(metrics.assignedHods),
      icon: UserCheck,
      href: '/departments',
    },
    {
      label: 'Principal Accounts',
      value: String(metrics.totalPrincipals),
      icon: GraduationCap,
      href: '/principals',
    },
    {
      label: 'Total Projects',
      value: String(metrics.totalProjectsDisplay),
      icon: Box,
      href: '/projects',
    },
    {
      label: 'Pending Approvals',
      value: String(metrics.pendingApprovals),
      icon: ShieldCheck,
      href: '/projects',
    },
  ];

  const recentAuditItems = state.auditLogs.slice(0, 4);

  return (
    <div className="space-y-5">
      {/* B. Welcome Hero Banner */}
      <Card className="relative overflow-hidden rounded-2xl border border-blue-200/70 bg-gradient-to-r from-[#eef5ff] via-[#f5f9ff] to-[#e4efff] py-0 shadow-xs">
        <CampusBannerArtwork priority />
        <CardContent className="relative z-10 flex flex-col items-stretch justify-between gap-4 p-0 md:flex-row md:items-center">
          <div className="max-w-2xl px-6 py-6 sm:px-8 sm:py-7">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">
              Welcome,{' '}
              <span className="text-[#1a73e8]">{roleHeadline}</span>{' '}
              <span aria-hidden="true">👑</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
              {roleDescription}
            </p>
          </div>
        </CardContent>
      </Card>

      {roleId === 'super_admin' && pendingOrgSubmissions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/70 px-5 py-3.5 text-xs">
          <div className="flex items-center gap-2.5">
            <Network className="h-4 w-4 text-amber-700 shrink-0" />
            <div>
              <p className="font-semibold text-slate-900">
                {pendingOrgSubmissions.length} Pending Organization Approval Submission(s)
              </p>
              <p className="text-slate-600">
                Latest: {pendingOrgSubmissions[0]?.title} ({pendingOrgSubmissions[0]?.organizationName})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/organizations/${pendingOrgSubmissions[0]?.organizationId ?? ''}`)}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
          >
            Review Now <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* C. Six Dashboard Metric Cards */}
      <section
        aria-label="Platform overview metrics"
        className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6"
      >
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => navigate(card.href)}
              className="group flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition-all duration-150 hover:border-blue-300 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-[#1a73e8] cursor-pointer"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1a73e8] ring-1 ring-blue-100 transition-colors group-hover:bg-[#1a73e8] group-hover:text-white">
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-2xl font-bold leading-none tracking-tight text-slate-900 tabular-nums">
                  {card.value}
                </p>
                <p className="mt-1.5 truncate text-xs font-medium text-slate-500">
                  {card.label}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* D & E. Project Approval Overview + Project Submissions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="rounded-2xl border-slate-200/80 bg-white shadow-xs lg:col-span-5">
          <CardHeader className="flex flex-row items-center gap-2.5 pb-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1a73e8]">
              <Layers className="h-4 w-4" />
            </span>
            <CardTitle className="font-display text-base font-bold text-slate-900">
              Project Approval Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-1">
            <ProjectApprovalDonutChart pipeline={metrics.pipeline} />
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200/80 bg-white shadow-xs lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1a73e8]">
                <TrendingUp className="h-4 w-4" />
              </span>
              <CardTitle className="font-display text-base font-bold text-slate-900">
                Project Submissions{' '}
                <span className="font-normal text-slate-500">(Last 6 Months)</span>
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-1">
            <ProjectSubmissionsLineChart data={submissionTrends} />
          </CardContent>
        </Card>
      </div>

      {/* F & G. Department Performance + Recent Platform Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Department Performance */}
        <Card className="rounded-2xl border-slate-200/80 bg-white shadow-xs lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1a73e8]">
                <Building2 className="h-4 w-4" />
              </span>
              <CardTitle className="font-display text-base font-bold text-slate-900">
                Department Performance
              </CardTitle>
            </div>
            <button
              type="button"
              onClick={() => navigate('/departments')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1a73e8] hover:underline cursor-pointer"
            >
              View Details
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </CardHeader>

          <CardContent className="pt-1">
            <div className="overflow-x-auto">
              <Table className="text-xs">
                <TableHeader>
                  <TableRow className="border-slate-100 hover:bg-transparent">
                    <TableHead className="px-2 text-xs font-medium text-slate-500">
                      Department
                    </TableHead>
                    <TableHead className="px-2 text-xs font-medium text-slate-500">
                      Projects
                    </TableHead>
                    <TableHead className="px-2 text-xs font-medium text-slate-500">
                      Verified Rate
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deptPerformance.map((dept) => (
                    <TableRow
                      key={dept.id}
                      onClick={() => navigate('/departments')}
                      className="border-slate-100 transition-colors hover:bg-blue-50/40 cursor-pointer"
                    >
                      <TableCell
                        title={dept.name}
                        className="px-2 py-3 font-bold text-slate-900"
                      >
                        {dept.code}
                      </TableCell>
                      <TableCell className="px-2 py-3 font-medium text-slate-700 tabular-nums">
                        {dept.projectsCount}
                      </TableCell>
                      <TableCell className="px-2 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-2.5 w-full max-w-[180px] overflow-hidden rounded-full bg-blue-100/80">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                              style={{ width: `${dept.verifiedRate}%` }}
                            />
                          </div>
                          <span className="w-10 shrink-0 text-right font-semibold text-slate-800 tabular-nums">
                            {dept.verifiedRate}%
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Recent Platform Activity */}
        <Card className="rounded-2xl border-slate-200/80 bg-white shadow-xs lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1a73e8]">
                <Activity className="h-4 w-4" />
              </span>
              <CardTitle className="font-display text-base font-bold text-slate-900">
                Recent Platform Activity
              </CardTitle>
            </div>
            <button
              type="button"
              onClick={() => navigate('/logs')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1a73e8] hover:underline cursor-pointer"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </CardHeader>

          <CardContent className="pt-1">
            {recentAuditItems.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {recentAuditItems.map((entry) => {
                  const pres = resolveActivityPresentation(entry);
                  const Icon = pres.icon;
                  return (
                    <li
                      key={entry.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${pres.toneClass}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-slate-900">
                            {pres.title}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                            {entry.summary}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                        {entry.timestamp}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul className="divide-y divide-slate-100">
                {state.activities.slice(0, 4).map((act) => (
                  <li
                    key={act.id}
                    className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#1a73e8] ring-1 ring-blue-200/80">
                        <Activity className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-slate-900">
                          {act.actor}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                          {act.action} {act.target}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {act.timeLabel}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
