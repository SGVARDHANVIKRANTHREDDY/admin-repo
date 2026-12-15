'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  Inbox,
  LifeBuoy,
  Plus,
  RotateCcw,
  Search,
  Ticket as TicketIcon,
  UserCheck,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/controls';
import { Input } from '@/components/ui/input-primitives';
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
import {
  AvatarMonogram,
  EmptyState,
  PageHeroBanner,
  Pagination,
  StatusTag,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';
import { CreateTicketModal } from '@/components/tickets/CreateTicketModal';
import { useBuildX } from '@/context/BuildXContext';
import {
  STUDENT_SUPPORT_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_SOURCES,
  TICKET_STATUSES,
  TICKET_TYPES,
} from '@/lib/tickets-helpers';
import type {
  StorageHealthInfo,
  TicketPriority,
  TicketQueueTab,
  TicketRecord,
  TicketSource,
  TicketStatus,
  TicketSummaryStats,
  TicketType,
  UserAccount,
} from '@/types/buildx';

const PAGE_SIZE = 10;

const VALID_QUEUES: TicketQueueTab[] = [
  'all',
  'unassigned',
  'project-reviews',
  'student-support',
  'team-requests',
  'closed-revived',
];

const QUEUE_TITLES: Record<TicketQueueTab, string> = {
  all: 'Ticket Management',
  unassigned: 'Unassigned Tickets',
  'project-reviews': 'Project Review Tickets',
  'student-support': 'Student Support Tickets',
  'team-requests': 'Team Request Tickets',
  'closed-revived': 'Closed / Revived Tickets',
};

export function TicketsPage() {
  const { state, navigate, showToast, refreshState } = useBuildX();
  const searchParams = useSearchParams();
  const currentUser = state.currentUser;
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const isStudent = currentUser?.role === 'student';

  const rawQueueParam = searchParams.get('queue') as TicketQueueTab | null;
  const queue: TicketQueueTab =
    rawQueueParam && VALID_QUEUES.includes(rawQueueParam) ? rawQueueParam : 'all';

  const [closedSubTab, setClosedSubTab] = useState<'all' | 'Closed' | 'Reopened'>('all');
  const [query, setQuery] = useState('');
  const [ticketTypeFilter, setTicketTypeFilter] = useState<'all' | TicketType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TicketPriority>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TicketStatus>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | TicketSource>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [stats, setStats] = useState<TicketSummaryStats>(
    state.ticketStats ?? {
      total: 0,
      newCount: 0,
      unassigned: 0,
      assigned: 0,
      inProgress: 0,
      waitingForStudent: 0,
      resolved: 0,
      closed: 0,
      reopened: 0,
      projectReviews: 0,
      studentSupport: 0,
      teamRequests: 0,
    },
  );
  const [assignees, setAssignees] = useState<UserAccount[]>([]);
  const [storageHealth, setStorageHealth] = useState<StorageHealthInfo | null>(
    state.storageHealth ?? null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAssigneeId, setBulkAssigneeId] = useState<string>('');
  const [bulkAssigning, setBulkAssigning] = useState(false);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultType, setCreateDefaultType] = useState<'Student Support' | 'Team Request'>(
    'Student Support',
  );

  const buildTicketsUrl = useCallback(() => {
    const params = new URLSearchParams({
      queue,
      q: query,
      ticketType: ticketTypeFilter,
      category: categoryFilter,
      priority: priorityFilter,
      status: statusFilter,
      departmentCode: deptFilter,
      assignedAdminId: assigneeFilter,
      source: sourceFilter,
      fromDate,
      toDate,
      closedRevivedSubTab: closedSubTab,
    });
    return `/api/tickets?${params.toString()}`;
  }, [
    queue,
    query,
    ticketTypeFilter,
    categoryFilter,
    priorityFilter,
    statusFilter,
    deptFilter,
    assigneeFilter,
    sourceFilter,
    fromDate,
    toDate,
    closedSubTab,
  ]);

  const applyTicketsPayload = useCallback(
    (
      data: {
        tickets?: TicketRecord[];
        stats?: TicketSummaryStats;
        assignees?: UserAccount[];
        storageHealth?: StorageHealthInfo;
        error?: string;
      },
      ok: boolean,
    ) => {
      if (!ok) {
        setLoadError(data.error ?? 'Failed to load tickets.');
        return;
      }
      setLoadError(null);
      setTickets(data.tickets ?? []);
      if (data.stats) setStats(data.stats);
      if (data.assignees) {
        setAssignees(data.assignees);
        setBulkAssigneeId((prev) => prev || data.assignees![0]?.id || '');
      }
      if (data.storageHealth) setStorageHealth(data.storageHealth);
    },
    [],
  );

  const fetchTickets = useCallback(async () => {
    try {
      const res = await fetch(buildTicketsUrl(), { cache: 'no-store' });
      const data = (await res.json()) as {
        tickets?: TicketRecord[];
        stats?: TicketSummaryStats;
        assignees?: UserAccount[];
        storageHealth?: StorageHealthInfo;
        error?: string;
      };
      applyTicketsPayload(data, res.ok);
    } catch {
      setLoadError('Network error loading Ticket Management data.');
    } finally {
      setLoading(false);
    }
  }, [buildTicketsUrl, applyTicketsPayload]);

  useEffect(() => {
    let cancelled = false;
    fetch(buildTicketsUrl(), { cache: 'no-store' })
      .then(async (res) => ({
        ok: res.ok,
        data: (await res.json()) as {
          tickets?: TicketRecord[];
          stats?: TicketSummaryStats;
          assignees?: UserAccount[];
          storageHealth?: StorageHealthInfo;
          error?: string;
        },
      }))
      .then(({ ok, data }) => {
        if (!cancelled) applyTicketsPayload(data, ok);
      })
      .catch(() => {
        if (!cancelled) setLoadError('Network error loading Ticket Management data.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [buildTicketsUrl, applyTicketsPayload]);

  const projectMap = useMemo(
    () => new Map(state.projects.map((p) => [p.id, p])),
    [state.projects],
  );

  const totalPages = Math.max(1, Math.ceil(tickets.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = tickets.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const hasActiveFilters = Boolean(
    query.trim() ||
      ticketTypeFilter !== 'all' ||
      categoryFilter !== 'all' ||
      priorityFilter !== 'all' ||
      statusFilter !== 'all' ||
      deptFilter !== 'all' ||
      assigneeFilter !== 'all' ||
      sourceFilter !== 'all' ||
      fromDate ||
      toDate,
  );

  const resetFilters = () => {
    setQuery('');
    setTicketTypeFilter('all');
    setCategoryFilter('all');
    setPriorityFilter('all');
    setStatusFilter('all');
    setDeptFilter('all');
    setAssigneeFilter('all');
    setSourceFilter('all');
    setFromDate('');
    setToDate('');
    setClosedSubTab('all');
    setPage(1);
  };

  const handleBulkAssign = async () => {
    if (!isSuperAdmin || selectedIds.length === 0 || !bulkAssigneeId) return;
    setBulkAssigning(true);
    try {
      const res = await fetch('/api/tickets/bulk-assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketIds: selectedIds,
          assigneeId: bulkAssigneeId,
        }),
      });
      const data = (await res.json()) as { updatedCount?: number; error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Bulk assignment failed.', 'error');
        return;
      }
      showToast(`Assigned ${data.updatedCount ?? selectedIds.length} ticket(s).`);
      setSelectedIds([]);
      await Promise.all([fetchTickets(), refreshState()]);
    } catch {
      showToast('Network error assigning tickets.', 'error');
    } finally {
      setBulkAssigning(false);
    }
  };

  const handleQuickAssignSingle = async (ticketId: string, assigneeId: string) => {
    if (!isSuperAdmin || !assigneeId) return;
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assigneeId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to assign ticket.', 'error');
        return;
      }
      showToast('Ticket assigned successfully.');
      await Promise.all([fetchTickets(), refreshState()]);
    } catch {
      showToast('Network error assigning ticket.', 'error');
    }
  };

  const allOnPageSelected =
    paginated.length > 0 && paginated.every((t) => selectedIds.includes(t.id));

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title={isStudent ? 'My Support & Review Tickets' : QUEUE_TITLES[queue]}
        description={
          isStudent
            ? 'Submit platform support requests, request project team changes, and track your linked project review tickets.'
            : 'Manage linked Project Review tickets, Student Support issues, Team Requests, and escalations.'
        }
        illustrationSrc="/assets/icon_help_message.png"
        illustrationAlt="Ticket Management"
        actions={
          <>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                onClick={resetFilters}
                className="gap-1.5 bg-white text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCreateDefaultType('Team Request');
                setCreateModalOpen(true);
              }}
              className="gap-1.5 bg-white text-xs"
            >
              <Users className="h-3.5 w-3.5" />
              New Team Request
            </Button>
            <Button
              type="button"
              onClick={() => {
                setCreateDefaultType('Student Support');
                setCreateModalOpen(true);
              }}
              className="gap-1.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              {isStudent ? 'Report Issue' : 'Create Ticket'}
            </Button>
          </>
        }
      />

      {storageHealth && !storageHealth.isDurable && !isStudent && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Non-durable storage path detected</p>
            <p className="mt-0.5 leading-relaxed text-amber-800">{storageHealth.warning}</p>
          </div>
        </div>
      )}

      {/* 7 Ticket Summary Metric Cards (no duplicate queue tabs here; queues stay in sidebar) */}
      <section
        aria-label="Ticket summary metrics"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7"
      >
        <SummaryStatCard
          label="Total Tickets"
          value={stats.total}
          icon={TicketIcon}
          tone="blue"
          active={statusFilter === 'all' && assigneeFilter === 'all'}
          onClick={() => {
            setStatusFilter('all');
            setAssigneeFilter('all');
            setPage(1);
          }}
        />
        <SummaryStatCard
          label="New Tickets"
          value={stats.newCount}
          icon={Inbox}
          tone="indigo"
          active={statusFilter === 'New'}
          onClick={() => {
            setStatusFilter('New');
            setPage(1);
          }}
        />
        <SummaryStatCard
          label="Unassigned"
          value={stats.unassigned}
          icon={UserCheck}
          tone="amber"
          active={assigneeFilter === 'unassigned'}
          onClick={() => {
            setAssigneeFilter(assigneeFilter === 'unassigned' ? 'all' : 'unassigned');
            setPage(1);
          }}
        />
        <SummaryStatCard
          label="In Progress"
          value={stats.inProgress}
          icon={Clock}
          tone="blue"
          active={statusFilter === 'In Progress'}
          onClick={() => {
            setStatusFilter('In Progress');
            setPage(1);
          }}
        />
        <SummaryStatCard
          label="Waiting Student"
          value={stats.waitingForStudent}
          icon={LifeBuoy}
          tone="amber"
          active={statusFilter === 'Waiting for Student'}
          onClick={() => {
            setStatusFilter('Waiting for Student');
            setPage(1);
          }}
        />
        <SummaryStatCard
          label="Resolved"
          value={stats.resolved}
          icon={CheckCircle2}
          tone="emerald"
          active={statusFilter === 'Resolved'}
          onClick={() => {
            setStatusFilter('Resolved');
            setPage(1);
          }}
        />
        <SummaryStatCard
          label="Closed"
          value={stats.closed}
          icon={Archive}
          tone="slate"
          active={statusFilter === 'Closed'}
          onClick={() => {
            setStatusFilter('Closed');
            setPage(1);
          }}
        />
      </section>

      {queue === 'closed-revived' && (
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'Closed', 'Reopened'] as const).map((sub) => (
            <Button
              key={sub}
              type="button"
              size="sm"
              variant={closedSubTab === sub ? 'default' : 'outline'}
              onClick={() => {
                setClosedSubTab(sub);
                setPage(1);
              }}
              className="text-xs"
            >
              {sub === 'all'
                ? `All Closed & Revived (${stats.closed + stats.reopened})`
                : sub === 'Closed'
                  ? `Closed (${stats.closed})`
                  : `Reopened (${stats.reopened})`}
            </Button>
          ))}
        </div>
      )}

      {isSuperAdmin && selectedIds.length > 0 && (
        <Card className="border-blue-200/80 bg-[#eef5ff]">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p className="text-xs font-semibold text-[#1d4ed8]">
              {selectedIds.length} ticket(s) selected for assignment
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={bulkAssigneeId} onValueChange={(v) => v && setBulkAssigneeId(v)}>
                <SelectTrigger className="h-8 w-56 bg-white text-xs">
                  <SelectValue>
                    {(() => {
                      const a = assignees.find((u) => u.id === bulkAssigneeId);
                      return a ? `${a.name} (${a.departmentCode ?? 'All'})` : 'Select Admin…';
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {assignees.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} · {a.departmentScopes?.join(', ') || 'All Depts'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="sm"
                disabled={bulkAssigning || !bulkAssigneeId}
                onClick={handleBulkAssign}
                className="text-xs"
              >
                {bulkAssigning ? 'Assigning…' : 'Bulk Assign'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSelectedIds([])}
                className="bg-white text-xs"
              >
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden py-0">
        <div className="space-y-3 border-b border-slate-100 p-4 sm:px-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                aria-label="Search tickets"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search BX-TKT number, title, student, project, or admin..."
                className="h-9 rounded-xl border-slate-200 bg-[#f8faff] pl-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {queue === 'all' && (
                <Select
                  value={ticketTypeFilter}
                  onValueChange={(v) => {
                    if (v) {
                      setTicketTypeFilter(v as 'all' | TicketType);
                      setPage(1);
                    }
                  }}
                >
                  <SelectTrigger aria-label="Filter by ticket type" className="h-9 w-40 rounded-xl bg-white text-xs">
                    <SelectValue>
                      {ticketTypeFilter === 'all' ? 'All types' : ticketTypeFilter}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All types</SelectItem>
                    {TICKET_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {queue === 'student-support' && (
                <Select
                  value={categoryFilter}
                  onValueChange={(v) => {
                    if (v) {
                      setCategoryFilter(v);
                      setPage(1);
                    }
                  }}
                >
                  <SelectTrigger aria-label="Filter by issue category" className="h-9 w-48 rounded-xl bg-white text-xs">
                    <SelectValue>
                      {categoryFilter === 'all' ? 'All issue categories' : categoryFilter}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All issue categories</SelectItem>
                    {STUDENT_SUPPORT_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <Select
                value={priorityFilter}
                onValueChange={(v) => {
                  if (v) {
                    setPriorityFilter(v as 'all' | TicketPriority);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger aria-label="Filter by priority" className="h-9 w-36 rounded-xl bg-white text-xs">
                  <SelectValue>
                    {priorityFilter === 'all' ? 'All Priorities' : priorityFilter}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priorities</SelectItem>
                  {TICKET_PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  if (v) {
                    setStatusFilter(v as 'all' | TicketStatus);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger aria-label="Filter by status" className="h-9 w-44 rounded-xl bg-white text-xs">
                  <SelectValue>
                    {statusFilter === 'all' ? 'All Statuses' : statusFilter}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  {TICKET_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Select
              value={deptFilter}
              onValueChange={(v) => {
                if (v) {
                  setDeptFilter(v);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger aria-label="Filter by department" className="h-8 w-36 rounded-xl bg-white text-xs">
                <SelectValue>{deptFilter === 'all' ? 'All Departments' : deptFilter}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {state.departments.map((d) => (
                  <SelectItem key={d.id} value={d.code}>
                    {d.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {!isStudent && (
              <>
                <Select
                  value={assigneeFilter}
                  onValueChange={(v) => {
                    if (v) {
                      setAssigneeFilter(v);
                      setPage(1);
                    }
                  }}
                >
                  <SelectTrigger aria-label="Filter by assigned admin" className="h-8 w-44 rounded-xl bg-white text-xs">
                    <SelectValue>
                      {assigneeFilter === 'all'
                        ? 'All Assignees'
                        : assigneeFilter === 'unassigned'
                          ? 'Unassigned only'
                          : assignees.find((a) => a.id === assigneeFilter)?.name ?? 'Assignee'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Assignees</SelectItem>
                    <SelectItem value="unassigned">Unassigned only</SelectItem>
                    {assignees.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={sourceFilter}
                  onValueChange={(v) => {
                    if (v) {
                      setSourceFilter(v as 'all' | TicketSource);
                      setPage(1);
                    }
                  }}
                >
                  <SelectTrigger aria-label="Filter by source" className="h-8 w-40 rounded-xl bg-white text-xs">
                    <SelectValue>{sourceFilter === 'all' ? 'All Sources' : sourceFilter}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sources</SelectItem>
                    {TICKET_SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}

            <div className="flex items-center gap-1.5">
              <Input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 w-36 bg-white text-xs"
              />
              <span className="text-slate-400">to</span>
              <Input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 w-36 bg-white text-xs"
              />
            </div>

            <span className="ml-auto text-xs font-medium text-slate-500 tabular-nums">
              {tickets.length} ticket(s)
            </span>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">Loading tickets…</div>
        ) : loadError ? (
          <EmptyState
            title="Unable to load tickets"
            description={loadError}
            actionLabel="Retry"
            onAction={() => void fetchTickets()}
          />
        ) : paginated.length === 0 ? (
          <EmptyState
            title="No tickets match this queue"
            description="Adjust your filters or create a new ticket to get started."
            actionLabel={hasActiveFilters ? 'Reset filters' : 'Create Ticket'}
            onAction={() => {
              if (hasActiveFilters) {
                resetFilters();
              } else {
                setCreateModalOpen(true);
              }
            }}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {isSuperAdmin && (
                  <TableHead className="w-10 px-5">
                    <Checkbox
                      aria-label="Select all tickets on page"
                      checked={allOnPageSelected}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setSelectedIds((prev) =>
                            Array.from(new Set([...prev, ...paginated.map((t) => t.id)])),
                          );
                        } else {
                          const pageSet = new Set(paginated.map((t) => t.id));
                          setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
                        }
                      }}
                    />
                  </TableHead>
                )}
                <TableHead className="px-4">Ticket ID &amp; Title</TableHead>
                <TableHead className="px-4">Raised By</TableHead>
                <TableHead className="px-4">
                  {queue === 'project-reviews'
                    ? 'Linked Project'
                    : queue === 'team-requests'
                      ? 'Team Request'
                      : 'Type & Source'}
                </TableHead>
                <TableHead className="px-4">Priority</TableHead>
                <TableHead className="px-4">Status</TableHead>
                {queue === 'closed-revived' ? (
                  <TableHead className="px-4">Closure / Reopening Reason</TableHead>
                ) : (
                  <TableHead className="px-4">Assigned Admin</TableHead>
                )}
                <TableHead className="px-4">Updated</TableHead>
                {isSuperAdmin && queue === 'unassigned' && (
                  <TableHead className="px-5 text-right">Quick Assign</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((t) => {
                const linkedProj = t.projectId ? projectMap.get(t.projectId) : undefined;
                return (
                  <TableRow key={t.id}>
                    {isSuperAdmin && (
                      <TableCell className="px-5 py-3">
                        <Checkbox
                          aria-label={`Select ${t.ticketNumber}`}
                          checked={selectedIds.includes(t.id)}
                          onCheckedChange={(checked) => {
                            setSelectedIds((prev) =>
                              checked ? [...prev, t.id] : prev.filter((id) => id !== t.id),
                            );
                          }}
                        />
                      </TableCell>
                    )}

                    <TableCell className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={`/tickets/${t.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/tickets/${t.id}`);
                          }}
                          className="font-mono text-[11px] font-bold text-[#1d4ed8] hover:underline"
                        >
                          {t.ticketNumber}
                        </a>
                        {t.escalated && (
                          <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                            Escalated
                          </span>
                        )}
                      </div>
                      <a
                        href={`/tickets/${t.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/tickets/${t.id}`);
                        }}
                        className="mt-0.5 block max-w-xs truncate font-semibold text-slate-900 hover:text-[#1a73e8]"
                      >
                        {t.title}
                      </a>
                      <p className="mt-0.5 text-[11px] text-slate-500">{t.category}</p>
                    </TableCell>

                    <TableCell className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <AvatarMonogram name={t.requesterName} size="sm" tone="accent" />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">{t.requesterName}</p>
                          <p className="text-[11px] text-slate-500">
                            {t.departmentCode ?? 'General'}
                            {t.studentId ? ` · ${t.studentId}` : ''}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="px-4 py-3">
                      {queue === 'project-reviews' && linkedProj ? (
                        <div>
                          <a
                            href={`/projects/${linkedProj.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              navigate(`/projects/${linkedProj.id}`);
                            }}
                            className="font-semibold text-slate-900 hover:text-[#1a73e8] hover:underline"
                          >
                            {linkedProj.code} · {linkedProj.title}
                          </a>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span>Project:</span>
                            <StatusTag status={linkedProj.status} />
                          </div>
                        </div>
                      ) : queue === 'team-requests' && t.teamDetails ? (
                        <div>
                          <p className="font-semibold text-slate-900">
                            {t.teamDetails.requestType}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {t.projectCode ? `${t.projectCode} · ` : ''}
                            {t.teamDetails.targetMemberName ?? 'Team update'}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="font-medium text-slate-800">{t.ticketType}</p>
                          <p className="text-[11px] text-slate-500">{t.source}</p>
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="px-4 py-3">
                      <StatusTag status={t.priority} />
                    </TableCell>

                    <TableCell className="px-4 py-3">
                      <StatusTag status={t.status} />
                    </TableCell>

                    {queue === 'closed-revived' ? (
                      <TableCell className="max-w-xs px-4 py-3">
                        {t.resolutionReason && (
                          <p className="line-clamp-1 text-slate-700">
                            <span className="font-semibold">Closed:</span> {t.resolutionReason}
                          </p>
                        )}
                        {t.reopeningReason && (
                          <p className="mt-0.5 line-clamp-1 text-indigo-800">
                            <span className="font-semibold">Reopened:</span> {t.reopeningReason}
                          </p>
                        )}
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Closed by {t.closedByName ?? 'Admin'} · Owner:{' '}
                          {t.assignedAdminName ?? 'Unassigned'}
                        </p>
                      </TableCell>
                    ) : (
                      <TableCell className="px-4 py-3">
                        {t.assignedAdminName ? (
                          <div className="flex items-center gap-2">
                            <AvatarMonogram name={t.assignedAdminName} size="sm" tone="accent" />
                            <span className="font-medium text-slate-900">
                              {t.assignedAdminName}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                            Unassigned
                          </span>
                        )}
                      </TableCell>
                    )}

                    <TableCell className="px-4 py-3 font-mono text-[11px] text-slate-500 tabular-nums">
                      <div>{t.updatedAt}</div>
                      <div className="text-[10px] text-slate-400">Created {t.createdAt}</div>
                    </TableCell>

                    {isSuperAdmin && queue === 'unassigned' && (
                      <TableCell className="px-5 py-3 text-right">
                        <Select
                          value=""
                          onValueChange={(val) => {
                            if (val) void handleQuickAssignSingle(t.id, val);
                          }}
                        >
                          <SelectTrigger className="h-8 w-36 bg-white text-xs">
                            <SelectValue placeholder="Assign Admin…" />
                          </SelectTrigger>
                          <SelectContent>
                            {assignees.map((a) => (
                              <SelectItem key={a.id} value={a.id}>
                                {a.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        <Pagination
          page={safePage}
          totalPages={totalPages}
          totalItems={tickets.length}
          pageSize={PAGE_SIZE}
          itemLabel="tickets"
          onPageChange={setPage}
        />
      </Card>

      <CreateTicketModal
        open={createModalOpen}
        onOpenChange={setCreateModalOpen}
        defaultType={createDefaultType}
        assignees={assignees}
        onCreated={() => {
          void fetchTickets();
          void refreshState();
        }}
      />
    </div>
  );
}
