'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Download,
  Eye,
  GraduationCap,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input-primitives';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useBuildX } from '@/context/BuildXContext';
import type { AuditActionType, AuditLogEntry, AuditLogScope } from '@/types/buildx';
import {
  type AuditTimelinePreset,
  countAuditLogScopes,
  filterAuditLogs,
} from '@/lib/analytics';
import {
  AvatarMonogram,
  EmptyState,
  PageHeroBanner,
  Pagination,
  StatusTag,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';

const PAGE_SIZE = 10;

const ACTION_OPTIONS: ('all' | AuditActionType)[] = [
  'all',
  'Approved',
  'Rejected',
  'Revision Required',
  'Under Review',
  'Submitted',
  'Comment Added',
  'Project Updated',
  'Account Updated',
  'Settings Updated',
  'Email Sent',
  'Access & Roles',
  'Ticket Created',
  'Ticket Assigned',
  'Ticket Updated',
  'Ticket Resolved',
  'Ticket Closed',
  'Ticket Reopened',
];

function formatScopeLabel(scope: AuditLogScope): string {
  if (scope === 'student') return 'Student Logs';
  if (scope === 'admin') return 'Admin Logs';
  return 'Principal & HOD Logs';
}

export function AuditLogsPage() {
  const { state, navigate, showToast } = useBuildX();
  const [scopeTab, setScopeTab] = useState<'all' | AuditLogScope>('all');
  const [leadershipRole, setLeadershipRole] = useState<'all' | 'Principal' | 'HOD'>('all');
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | AuditActionType>('all');
  const [projectId, setProjectId] = useState('all');
  const [departmentCode, setDepartmentCode] = useState('all');
  const [timelinePreset, setTimelinePreset] = useState<AuditTimelinePreset>('all');
  const [fromDate, setFromDate] = useState('');
  const [fromTime, setFromTime] = useState('');
  const [toDate, setToDate] = useState('');
  const [toTime, setToTime] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);

  const scopeCounts = useMemo(() => countAuditLogScopes(state.auditLogs), [state.auditLogs]);

  const filtered = useMemo(
    () =>
      filterAuditLogs(state.auditLogs, {
        scope: scopeTab,
        leadershipRole,
        query,
        action: actionFilter,
        projectId,
        departmentCode,
        timelinePreset,
        fromDate,
        fromTime,
        toDate,
        toTime,
        sortOrder,
      }),
    [
      state.auditLogs,
      scopeTab,
      leadershipRole,
      query,
      actionFilter,
      projectId,
      departmentCode,
      timelinePreset,
      fromDate,
      fromTime,
      toDate,
      toTime,
      sortOrder,
    ],
  );

  const hasActiveFilters = Boolean(
    query.trim() ||
      actionFilter !== 'all' ||
      projectId !== 'all' ||
      departmentCode !== 'all' ||
      timelinePreset !== 'all' ||
      fromDate ||
      fromTime ||
      toDate ||
      toTime ||
      (scopeTab === 'principal_hod' && leadershipRole !== 'all') ||
      sortOrder !== 'newest',
  );

  const resetAllFilters = () => {
    setLeadershipRole('all');
    setQuery('');
    setActionFilter('all');
    setProjectId('all');
    setDepartmentCode('all');
    setTimelinePreset('all');
    setFromDate('');
    setFromTime('');
    setToDate('');
    setToTime('');
    setSortOrder('newest');
    setPage(1);
  };

  const handleExportCsv = () => {
    const params = new URLSearchParams({
      scope: scopeTab,
      leadershipRole,
      q: query,
      action: actionFilter,
      projectId,
      departmentCode,
      timelinePreset,
      fromDate,
      fromTime,
      toDate,
      toTime,
      sortOrder,
    });
    const a = document.createElement('a');
    a.href = `/api/logs/export?${params.toString()}`;
    a.download = `buildx-audit-logs-${scopeTab}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Exported ${filtered.length} audit log record(s) to CSV.`);
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectedProjectLabel =
    projectId === 'all'
      ? 'All projects'
      : (() => {
          const found = state.projects.find((p) => p.id === projectId);
          return found ? `${found.code} — ${found.title}` : 'Selected project';
        })();

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title="Audit Logs"
        description="Track and monitor project approvals, student updates, ticket workflows, and system actions across all roles."
        actions={
          <>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                onClick={resetAllFilters}
                className="gap-1.5 bg-white text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
            <Button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="gap-1.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </>
        }
      />

      <section
        aria-label="Audit summary"
        className="grid grid-cols-2 gap-3.5 xl:grid-cols-4"
      >
        <SummaryStatCard
          label="Total Audit Events"
          value={scopeCounts.all}
          sublabel="Across all roles"
          icon={Activity}
          tone="blue"
          active={scopeTab === 'all'}
          onClick={() => {
            setScopeTab('all');
            setPage(1);
          }}
        />
        <SummaryStatCard
          label="Approvals & Rejections"
          value={scopeCounts.approvals + scopeCounts.rejections}
          sublabel={`${scopeCounts.approvals} approved · ${scopeCounts.rejections} rejected`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <SummaryStatCard
          label="Student Logs"
          value={scopeCounts.student}
          sublabel="Submissions & uploads"
          icon={GraduationCap}
          tone="indigo"
          active={scopeTab === 'student'}
          onClick={() => {
            setScopeTab('student');
            setPage(1);
          }}
        />
        <SummaryStatCard
          label="Admin & Leadership"
          value={scopeCounts.admin + scopeCounts.principal_hod}
          sublabel={`${scopeCounts.admin} admin · ${scopeCounts.principal_hod} leadership`}
          icon={ShieldCheck}
          tone="amber"
          active={scopeTab === 'admin'}
          onClick={() => {
            setScopeTab('admin');
            setPage(1);
          }}
        />
      </section>

      <Card className="overflow-hidden py-0">
        {/* Role Scope Tabs + Leadership Filter */}
        <div className="flex flex-col gap-3 px-5 pt-2 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            value={scopeTab}
            onValueChange={(v) => {
              if (v) {
                setScopeTab(v as 'all' | AuditLogScope);
                setPage(1);
              }
            }}
          >
            <TabsList>
              <TabsTrigger value="all">
                All Logs
                <span className="rounded-full bg-[#e6f0ff] px-2 py-0.5 text-[11px] font-semibold text-[#1d4ed8] tabular-nums">
                  {scopeCounts.all}
                </span>
              </TabsTrigger>
              <TabsTrigger value="student">
                Student Logs
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                  {scopeCounts.student}
                </span>
              </TabsTrigger>
              <TabsTrigger value="admin">
                Admin Logs
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                  {scopeCounts.admin}
                </span>
              </TabsTrigger>
              <TabsTrigger value="principal_hod">
                Principal &amp; HOD Logs
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                  {scopeCounts.principal_hod}
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {scopeTab === 'principal_hod' && (
            <div
              role="group"
              aria-label="Filter Principal or HOD logs"
              className="inline-flex items-center gap-1 self-start rounded-xl border border-slate-200 bg-[#f4f7fc] p-1 sm:self-auto"
            >
              {(['all', 'Principal', 'HOD'] as const).map((roleOpt) => {
                const active = leadershipRole === roleOpt;
                const label =
                  roleOpt === 'all'
                    ? 'All Leadership'
                    : roleOpt === 'Principal'
                      ? 'Principals'
                      : 'HODs';
                return (
                  <button
                    key={roleOpt}
                    type="button"
                    onClick={() => {
                      setLeadershipRole(roleOpt);
                      setPage(1);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#1d4ed8] shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="space-y-3 border-b border-slate-100 px-5 py-4">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 lg:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                aria-label="Search audit logs"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by user, action, or details..."
                className="h-9 rounded-xl border-slate-200 bg-[#f8faff] pl-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={timelinePreset}
                onValueChange={(v) => {
                  if (v) {
                    setTimelinePreset(v as AuditTimelinePreset);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger aria-label="Filter by timeline" className="h-9 w-36 rounded-xl bg-white text-xs">
                  <SelectValue>
                    {timelinePreset === 'all'
                      ? 'All time'
                      : timelinePreset === '24h'
                        ? 'Last 24 hours'
                        : timelinePreset === '7d'
                          ? 'Last 7 days'
                          : timelinePreset === '30d'
                            ? 'Last 30 days'
                            : 'Custom range'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All time</SelectItem>
                  <SelectItem value="24h">Last 24 hours</SelectItem>
                  <SelectItem value="7d">Last 7 days</SelectItem>
                  <SelectItem value="30d">Last 30 days</SelectItem>
                  <SelectItem value="custom">Custom range</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={actionFilter}
                onValueChange={(v) => {
                  if (v) {
                    setActionFilter(v as 'all' | AuditActionType);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger aria-label="Filter by action" className="h-9 w-40 rounded-xl bg-white text-xs">
                  <SelectValue>{actionFilter === 'all' ? 'All Actions' : actionFilter}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {ACTION_OPTIONS.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt === 'all' ? 'All Actions' : opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={projectId}
                onValueChange={(v) => {
                  if (v) {
                    setProjectId(v);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger aria-label="Filter by project" className="h-9 w-44 rounded-xl bg-white text-xs">
                  <SelectValue>{selectedProjectLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All projects</SelectItem>
                  {state.projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} — {p.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={departmentCode}
                onValueChange={(v) => {
                  if (v) {
                    setDepartmentCode(v);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger aria-label="Filter by department" className="h-9 w-32 rounded-xl bg-white text-xs">
                  <SelectValue>{departmentCode === 'all' ? 'All depts' : departmentCode}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All depts</SelectItem>
                  {state.departments.map((d) => (
                    <SelectItem key={d.id} value={d.code}>
                      {d.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={sortOrder}
                onValueChange={(v) => {
                  if (v) {
                    setSortOrder(v as 'newest' | 'oldest');
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger aria-label="Sort order" className="h-9 w-32 rounded-xl bg-white text-xs">
                  <SelectValue>
                    {sortOrder === 'newest' ? 'Newest first' : 'Oldest first'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest first</SelectItem>
                  <SelectItem value="oldest">Oldest first</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <CalendarClock className="h-3.5 w-3.5 text-[#1a73e8]" />
              <span>Date &amp; time window</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="audit-from-date" className="text-[11px] text-slate-500">
                  From
                </Label>
                <Input
                  id="audit-from-date"
                  type="date"
                  aria-label="From date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    if (e.target.value && timelinePreset === 'all') {
                      setTimelinePreset('custom');
                    }
                    setPage(1);
                  }}
                  className="h-8 w-36 bg-white font-mono text-xs tabular-nums"
                />
              </div>
              <Input
                id="audit-from-time"
                type="time"
                aria-label="From time"
                value={fromTime}
                onChange={(e) => {
                  setFromTime(e.target.value);
                  if (e.target.value && timelinePreset === 'all') {
                    setTimelinePreset('custom');
                  }
                  setPage(1);
                }}
                className="h-8 w-28 bg-white font-mono text-xs tabular-nums"
              />
              <div className="flex items-center gap-1.5">
                <Label htmlFor="audit-to-date" className="text-[11px] text-slate-500">
                  To
                </Label>
                <Input
                  id="audit-to-date"
                  type="date"
                  aria-label="To date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    if (e.target.value && timelinePreset === 'all') {
                      setTimelinePreset('custom');
                    }
                    setPage(1);
                  }}
                  className="h-8 w-36 bg-white font-mono text-xs tabular-nums"
                />
              </div>
              <Input
                id="audit-to-time"
                type="time"
                aria-label="To time"
                value={toTime}
                onChange={(e) => {
                  setToTime(e.target.value);
                  if (e.target.value && timelinePreset === 'all') {
                    setTimelinePreset('custom');
                  }
                  setPage(1);
                }}
                className="h-8 w-28 bg-white font-mono text-xs tabular-nums"
              />
              {(fromDate || fromTime || toDate || toTime) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFromDate('');
                    setFromTime('');
                    setToDate('');
                    setToTime('');
                    if (timelinePreset === 'custom') setTimelinePreset('all');
                    setPage(1);
                  }}
                  className="h-8 px-2 text-xs text-slate-600"
                >
                  Clear dates
                </Button>
              )}
            </div>
          </div>
        </div>

        {paginated.length === 0 ? (
          <EmptyState
            title="No audit events match your filters"
            description="Adjust the role section, timeline window, date or time range, or search query to inspect matching events."
            actionLabel="Reset all filters"
            onAction={resetAllFilters}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-5">User / Actor</TableHead>
                <TableHead className="px-4">Role</TableHead>
                <TableHead className="px-4">Action</TableHead>
                <TableHead className="px-4">Target / Project</TableHead>
                <TableHead className="px-4">Details</TableHead>
                <TableHead className="px-4">Date &amp; Time</TableHead>
                <TableHead className="px-5 text-right">Inspect</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((entry) => {
                const avatarTone =
                  entry.scope === 'student'
                    ? 'indigo'
                    : entry.scope === 'admin'
                      ? 'amber'
                      : 'emerald';
                return (
                  <TableRow key={entry.id}>
                    <TableCell className="px-5 py-3 align-top">
                      <div className="flex items-center gap-2.5">
                        <AvatarMonogram name={entry.actor} tone={avatarTone} size="sm" />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">{entry.actor}</p>
                          <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                            {entry.id}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3 align-top whitespace-nowrap">
                      <span className="font-medium text-slate-700">{entry.actorRole}</span>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {formatScopeLabel(entry.scope)}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 py-3 align-top">
                      <StatusTag status={entry.action} />
                      {entry.previousStatus && entry.newStatus && (
                        <p className="mt-1 text-[11px] text-slate-500 whitespace-nowrap">
                          {entry.previousStatus} → {entry.newStatus}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[220px] px-4 py-3 align-top">
                      {entry.projectId && entry.projectTitle ? (
                        <div>
                          <a
                            href={`/projects/${entry.projectId}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(`/projects/${entry.projectId}`);
                            }}
                            className="font-semibold text-slate-900 hover:text-[#1a73e8] hover:underline"
                          >
                            {entry.projectTitle}
                          </a>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                            {entry.projectCode}
                            {entry.departmentCode ? ` · ${entry.departmentCode}` : ''}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="font-medium text-slate-900">
                            {entry.affectedEntity ?? 'Platform Operation'}
                          </p>
                          {entry.departmentCode && (
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {entry.departmentCode}
                            </p>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[300px] px-4 py-3 align-top">
                      <p className="leading-relaxed text-slate-700">{entry.summary}</p>
                      {entry.reasonOrNote && (
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                          Note: {entry.reasonOrNote}
                        </p>
                      )}
                      {typeof entry.recipientsNotified === 'number' &&
                        entry.recipientsNotified > 0 && (
                          <p className="mt-1 text-[11px] font-medium text-[#1d4ed8] tabular-nums">
                            Email sent to {entry.recipientsNotified} recipient(s)
                          </p>
                        )}
                    </TableCell>
                    <TableCell className="px-4 py-3 align-top whitespace-nowrap">
                      <span className="font-mono text-xs text-slate-600 tabular-nums">
                        {entry.timestamp}
                      </span>
                    </TableCell>
                    <TableCell className="px-5 py-3 align-top text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Inspect ${entry.id}`}
                        onClick={() => setSelectedLog(entry)}
                        className="gap-1.5 text-xs whitespace-nowrap"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        <Pagination
          page={safePage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          itemLabel="audit events"
          onPageChange={setPage}
        />
      </Card>

      <Dialog open={Boolean(selectedLog)} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <DialogContent className="sm:max-w-xl">
          {selectedLog && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between gap-2 pr-6">
                  <span>Audit Event {selectedLog.id}</span>
                  <StatusTag status={selectedLog.action} />
                </DialogTitle>
                <DialogDescription>
                  Recorded {selectedLog.timestamp} · {formatScopeLabel(selectedLog.scope)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-[#f8faff] p-3.5">
                  <div>
                    <p className="text-[11px] text-slate-500">Actor</p>
                    <p className="mt-0.5 font-semibold text-slate-900">{selectedLog.actor}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Role &amp; Section</p>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {selectedLog.actorRole} · {formatScopeLabel(selectedLog.scope)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Department</p>
                    <p className="mt-0.5 font-mono font-medium text-slate-800">
                      {selectedLog.departmentCode ?? 'Institution-wide'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Status transition</p>
                    <p className="mt-0.5 font-medium text-slate-800">
                      {selectedLog.previousStatus && selectedLog.newStatus
                        ? `${selectedLog.previousStatus} → ${selectedLog.newStatus}`
                        : selectedLog.newStatus ?? 'Recorded'}
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-[11px] font-medium text-slate-500">Summary</p>
                  <p className="rounded-xl border border-slate-200/80 bg-white p-3 leading-relaxed text-slate-800">
                    {selectedLog.summary}
                  </p>
                </div>

                {selectedLog.reasonOrNote && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-slate-500">
                      Reason / Reviewer Note
                    </p>
                    <p className="rounded-xl border border-slate-200/80 bg-white p-3 leading-relaxed text-slate-800">
                      {selectedLog.reasonOrNote}
                    </p>
                  </div>
                )}

                {selectedLog.projectId && selectedLog.projectTitle && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200/70 bg-[#eef5ff] p-3">
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-500">Linked Project</p>
                      <p className="truncate font-semibold text-slate-900">
                        {selectedLog.projectCode} — {selectedLog.projectTitle}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const target = `/projects/${selectedLog.projectId}`;
                        setSelectedLog(null);
                        navigate(target);
                      }}
                      className="shrink-0 gap-1.5 bg-white text-xs whitespace-nowrap"
                    >
                      Open project
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}

                {typeof selectedLog.recipientsNotified === 'number' &&
                  selectedLog.recipientsNotified > 0 && (
                    <p className="text-xs text-slate-600 tabular-nums">
                      Automated formal email dispatched to{' '}
                      <strong className="text-slate-900">{selectedLog.recipientsNotified}</strong>{' '}
                      recipient(s).
                    </p>
                  )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedLog(null)}
                  className="text-xs"
                >
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
