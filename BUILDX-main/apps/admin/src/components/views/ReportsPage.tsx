'use client';

import { DepartmentDownload } from '@/components/reports/DepartmentDownload';
import React, { useMemo, useState, useSyncExternalStore } from 'react';
import {
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useBuildX } from '@/context/BuildXContext';
import {
  computeDashboardMetrics,
  computeDepartmentPerformance,
  computeProjectSubmissionsLast6Months,
} from '@/lib/analytics';
import {
  ApprovalBarChart,
  ProjectApprovalDonutChart,
  ProjectSubmissionsLineChart,
  RegistrationsAreaChart,
} from '@/components/charts/DashboardCharts';
import {
  PageHeroBanner,
  StatusTag,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';

const emptySubscribe = () => () => {};
const getClientDateSnapshot = () => new Date().toLocaleDateString();
const getServerDateSnapshot = () => '';

type ReportsTab = 'overview' | 'projects' | 'students' | 'departments';

export function ReportsPage() {
  const { state, showToast } = useBuildX();
  const [activeTab, setActiveTab] = useState<ReportsTab>('overview');
  const [dateRange, setDateRange] = useState<'30d' | '6m' | '1y'>('6m');
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);

  const generatedDate = useSyncExternalStore(
    emptySubscribe,
    getClientDateSnapshot,
    getServerDateSnapshot,
  );

  const metrics = computeDashboardMetrics(state);
  const submissionTrends = useMemo(
    () => computeProjectSubmissionsLast6Months(state.projects),
    [state.projects],
  );
  const deptPerformance = useMemo(
    () => computeDepartmentPerformance(state.departments, state.projects),
    [state.departments, state.projects],
  );

  const rangeMetrics = useMemo(() => {
    if (dateRange === '30d') return state.monthlyMetrics.slice(-2);
    return state.monthlyMetrics;
  }, [state.monthlyMetrics, dateRange]);

  const deptSummaryRows = useMemo(() => {
    return state.departments.map((d) => {
      const inCycle = state.projects.filter((p) => p.departmentCode === d.code);
      const approved = inCycle.filter((p) => p.status === 'Approved').length;
      const pct = inCycle.length > 0 ? Math.round((approved / inCycle.length) * 100) : null;
      return {
        ...d,
        inCycleCount: inCycle.length,
        approvedCount: approved,
        approvedLabel: pct === null ? '—' : `${approved} (${pct}%)`,
      };
    });
  }, [state.departments, state.projects]);

  const triggerServerExport = (
    type: 'registrations' | 'approvals' | 'departments',
    toastMsg: string,
  ) => {
    const a = document.createElement('a');
    a.href = `/api/reports/export?type=${type}&range=${dateRange}`;
    a.download = `buildx-${type}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(toastMsg);
  };

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title="Reports & Analytics"
        description="Analyze platform activity, project outcomes, student enrollment, and department verification performance."
        illustrationSrc="/assets/icon_layers_stack.png"
        illustrationAlt="Analytics Overview"
        actions={
          <>
            <Select
              value={dateRange}
              onValueChange={(v) => v && setDateRange(v as '30d' | '6m' | '1y')}
            >
              <SelectTrigger aria-label="Report date range" className="h-9 w-36 rounded-xl bg-white text-xs">
                <SelectValue>
                  {dateRange === '30d'
                    ? 'Last 30 days'
                    : dateRange === '6m'
                      ? 'Last 6 months'
                      : 'Academic year'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30d">Last 30 days</SelectItem>
                <SelectItem value="6m">Last 6 months</SelectItem>
                <SelectItem value="1y">Academic year</SelectItem>
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="outline"
              onClick={() => setPdfPreviewOpen(true)}
              className="gap-1.5 bg-white text-xs"
            >
              <FileText className="h-3.5 w-3.5" />
              PDF Summary
            </Button>

            <Button
              type="button"
              onClick={() =>
                triggerServerExport(
                  activeTab === 'students'
                    ? 'registrations'
                    : activeTab === 'projects'
                      ? 'approvals'
                      : 'departments',
                  'Downloaded Build-X analytics CSV report.',
                )
              }
              className="gap-1.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              Export Report
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden py-0">
        <div className="px-5 pt-2">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ReportsTab)}>
            <TabsList>
              <TabsTrigger value="overview">
                <BarChart3 className="h-3.5 w-3.5" />
                Overview
              </TabsTrigger>
              <TabsTrigger value="projects">
                <FolderKanban className="h-3.5 w-3.5" />
                Projects
              </TabsTrigger>
              <TabsTrigger value="students">
                <Users className="h-3.5 w-3.5" />
                Students
              </TabsTrigger>
              <TabsTrigger value="departments">
                <Building2 className="h-3.5 w-3.5" />
                Departments
              </TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-5 p-5">
              <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
                <SummaryStatCard
                  label="Total Students"
                  value={metrics.totalStudentsDisplay.toLocaleString('en-US')}
                  sublabel={`Across ${metrics.activeDepartments} active depts`}
                  icon={Users}
                  tone="blue"
                />
                <SummaryStatCard
                  label="Total Projects"
                  value={metrics.totalProjectsDisplay}
                  sublabel={`${state.projects.length} in current cycle`}
                  icon={FolderKanban}
                  tone="indigo"
                />
                <SummaryStatCard
                  label="Verified Projects"
                  value={metrics.pipeline.Approved}
                  sublabel={`${metrics.approvalRatePercent}% approval rate`}
                  icon={CheckCircle2}
                  tone="emerald"
                />
                <SummaryStatCard
                  label="Pending Approvals"
                  value={metrics.pendingApprovals}
                  sublabel={`${metrics.pipeline['Under Review']} under review`}
                  icon={Clock}
                  tone="amber"
                />
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <Card className="lg:col-span-7">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-sm font-bold text-slate-900">
                      Project Trends (Last 6 Months)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Submitted projects grouped chronologically by month
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ProjectSubmissionsLineChart data={submissionTrends} />
                  </CardContent>
                </Card>

                <Card className="lg:col-span-5">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-sm font-bold text-slate-900">
                      Project Status Distribution
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Current review cycle breakdown
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ProjectApprovalDonutChart pipeline={metrics.pipeline} />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="projects" className="space-y-5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900">
                    Project Approval Outcomes
                  </h2>
                  <p className="text-xs text-slate-500">
                    Monthly verified, pending, and rejected submissions
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    triggerServerExport('approvals', 'Downloaded project approval report.')
                  }
                  className="gap-1.5 text-xs"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Export Project Approvals CSV
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <Card className="lg:col-span-7">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-sm font-bold text-slate-900">
                      Monthly Approval Breakdown
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ApprovalBarChart data={rangeMetrics} />
                  </CardContent>
                </Card>

                <Card className="lg:col-span-5">
                  <CardHeader className="pb-2">
                    <CardTitle className="font-display text-sm font-bold text-slate-900">
                      Pipeline Health
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    {(Object.entries(metrics.pipeline) as [string, number][]).map(([status, cnt]) => (
                      <div
                        key={status}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#f8faff] px-3.5 py-2.5"
                      >
                        <StatusTag status={status} />
                        <span className="font-display text-sm font-bold text-slate-900 tabular-nums">
                          {cnt}
                        </span>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="students" className="space-y-5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900">
                    Student Registrations &amp; Enrollment Growth
                  </h2>
                  <p className="text-xs text-slate-500">
                    New accounts onboarded over the selected timeframe
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    triggerServerExport(
                      'registrations',
                      'Downloaded student registration report.',
                    )
                  }
                  className="gap-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Registrations CSV
                </Button>
              </div>

              <Card>
                <CardContent className="pt-5">
                  <RegistrationsAreaChart data={rangeMetrics} />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="departments" className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900">
                    Department Performance &amp; Verification Rates
                  </h2>
                  <p className="text-xs text-slate-500">
                    Enrollment, project count, and verification completion across departments
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    triggerServerExport(
                      'departments',
                      'Downloaded department performance report.',
                    )
                  }
                  className="gap-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Departments CSV
                </Button>
              </div>

              <DepartmentDownload departments={state.departments} />

              <div className="overflow-hidden rounded-xl border border-slate-200/80">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="px-4">Department</TableHead>
                      <TableHead className="px-4">HOD</TableHead>
                      <TableHead className="px-4 text-right">Students</TableHead>
                      <TableHead className="px-4 text-right">Projects</TableHead>
                      <TableHead className="px-4 text-right">Approved</TableHead>
                      <TableHead className="px-4">Verified Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {deptSummaryRows.map((row) => {
                      const perf = deptPerformance.find((p) => p.id === row.id);
                      const rate = perf?.verifiedRate ?? 0;
                      return (
                        <TableRow key={row.id}>
                          <TableCell className="px-4 py-3 font-semibold text-slate-900">
                            {row.code} · {row.name}
                          </TableCell>
                          <TableCell className="px-4 py-3 text-slate-600">
                            {row.hodName ?? 'Unassigned'}
                          </TableCell>
                          <TableCell className="px-4 py-3 text-right font-mono text-slate-900 tabular-nums">
                            {row.studentCount}
                          </TableCell>
                          <TableCell className="px-4 py-3 text-right font-mono text-slate-900 tabular-nums">
                            {row.projectCount}
                          </TableCell>
                          <TableCell className="px-4 py-3 text-right font-mono font-semibold text-[#1d4ed8] tabular-nums">
                            {row.approvedLabel}
                          </TableCell>
                          <TableCell className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="h-2 w-24 overflow-hidden rounded-full bg-blue-100/80">
                                <div
                                  className="h-full rounded-full bg-emerald-500"
                                  style={{ width: `${rate}%` }}
                                />
                              </div>
                              <span className="font-semibold text-slate-700 tabular-nums">
                                {rate}%
                              </span>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </Card>

      {/* PDF Summary Modal */}
      <Dialog open={pdfPreviewOpen} onOpenChange={setPdfPreviewOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {state.settings.general.platformName} Executive Analytics Summary
            </DialogTitle>
            <DialogDescription>
              Academic Year {state.settings.general.academicYear}
              {generatedDate ? ` · Generated ${generatedDate}` : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-blue-200/70 bg-[#eef5ff] p-3">
                <p className="text-slate-500">Enrolled</p>
                <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
                  {metrics.totalStudentsDisplay.toLocaleString('en-US')}
                </p>
              </div>
              <div className="rounded-xl border border-blue-200/70 bg-[#eef5ff] p-3">
                <p className="text-slate-500">Projects</p>
                <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
                  {metrics.totalProjectsDisplay}
                </p>
              </div>
              <div className="rounded-xl border border-blue-200/70 bg-[#eef5ff] p-3">
                <p className="text-slate-500">Approval rate</p>
                <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
                  {metrics.approvalRatePercent}%
                </p>
              </div>
              <div className="rounded-xl border border-blue-200/70 bg-[#eef5ff] p-3">
                <p className="text-slate-500">Pending</p>
                <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
                  {metrics.pendingApprovals}
                </p>
              </div>
            </div>
            <p className="text-slate-600">
              This institutional report summarizes enrollment, departmental project output, and
              current-cycle approval outcomes across {state.departments.length} departments.
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPdfPreviewOpen(false)}>
              Close
            </Button>
            <Button
              type="button"
              onClick={() => {
                window.print();
                setPdfPreviewOpen(false);
              }}
            >
              Print / Save PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
