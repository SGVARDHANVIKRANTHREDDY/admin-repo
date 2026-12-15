'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  ListChecks,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import {
  PageHeroBanner,
  StatusTag,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label, Textarea } from '@/components/ui/input-primitives';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useBuildX } from '@/context/BuildXContext';
import type {
  EventRecord,
  EventTask,
  EventTaskPriority,
  EventTaskStatus,
  UserAccount,
} from '@/types/buildx';

export function EventTasksPage() {
  const router = useRouter();
  const { state, showToast } = useBuildX();
  const isSuperAdmin = state.currentUser?.role === 'super_admin';

  const [tasks, setTasks] = useState<EventTask[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [admins, setAdmins] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [assigneeFilter, setAssigneeFilter] = useState('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    eventId: '',
    title: '',
    description: '',
    assignedAdminId: '',
    priority: 'Normal' as EventTaskPriority,
    startDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date().toISOString().slice(0, 10),
  });

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/events/tasks', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as {
          tasks?: EventTask[];
          events?: EventRecord[];
          assignableAdmins?: UserAccount[];
        };
        setTasks(data.tasks ?? []);
        setEvents(data.events ?? []);
        setAdmins(data.assignableAdmins ?? []);
        if (!taskForm.eventId && (data.events?.length ?? 0) > 0) {
          setTaskForm((prev) => ({ ...prev, eventId: data.events![0].id }));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [taskForm.eventId]);

  useEffect(() => {
    let active = true;
    fetch('/api/events/tasks', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            tasks?: EventTask[];
            events?: EventRecord[];
            assignableAdmins?: UserAccount[];
          } | null,
        ) => {
          if (!active) return;
          if (data) {
            setTasks(data.tasks ?? []);
            setEvents(data.events ?? []);
            setAdmins(data.assignableAdmins ?? []);
            if ((data.events?.length ?? 0) > 0) {
              setTaskForm((prev) =>
                prev.eventId ? prev : { ...prev, eventId: data.events![0].id },
              );
            }
          }
          setLoading(false);
        },
      )
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const workloadByAdmin = useMemo(() => {
    const map = new Map<
      string,
      { name: string; total: number; open: number; overdue: number }
    >();
    for (const t of tasks) {
      const key = t.assignedAdminName || 'Unassigned';
      const cur = map.get(key) ?? { name: key, total: 0, open: 0, overdue: 0 };
      cur.total += 1;
      if (t.status !== 'Completed') cur.open += 1;
      if (t.status === 'Overdue') cur.overdue += 1;
      map.set(key, cur);
    }
    return Array.from(map.values());
  }, [tasks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (eventFilter !== 'ALL' && t.eventId !== eventFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (assigneeFilter !== 'ALL' && (t.assignedAdminId ?? '') !== assigneeFilter)
        return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.eventName ?? '').toLowerCase().includes(q) ||
        (t.assignedAdminName ?? '').toLowerCase().includes(q)
      );
    });
  }, [tasks, search, eventFilter, statusFilter, assigneeFilter]);

  const handleUpdateTask = async (
    task: EventTask,
    patch: { status?: EventTaskStatus; assignedAdminId?: string },
  ) => {
    const res = await fetch(`/api/events/${encodeURIComponent(task.eventId)}/tasks`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId: task.id, ...patch }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error ?? 'Failed to update task.', 'error');
      return;
    }
    showToast(`Updated "${task.title}".`, 'success');
    await loadTasks();
  };

  const handleCreateTask = async () => {
    if (!taskForm.eventId) {
      showToast('Select an event.', 'error');
      return;
    }
    const res = await fetch(`/api/events/${encodeURIComponent(taskForm.eventId)}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(taskForm),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error ?? 'Failed to assign task.', 'error');
      return;
    }
    showToast('Event task assigned.', 'success');
    setCreateOpen(false);
    setTaskForm((prev) => ({ ...prev, title: '', description: '' }));
    await loadTasks();
  };

  const overdueCount = tasks.filter((t) => t.status === 'Overdue').length;
  const openCount = tasks.filter((t) => t.status !== 'Completed').length;
  const completedCount = tasks.filter((t) => t.status === 'Completed').length;

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title="Event Team & Task Management"
        description="Coordinate event responsibilities across administrators, monitor workload balance, update milestones, and spot overdue deliverables."
        icon={ListChecks}
        backLabel="Back to All Events"
        onBack={() => router.push('/events')}
        illustrationSrc="/assets/campus_building_wide.png"
        actions={
          isSuperAdmin ? (
            <Button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Assign Event Task
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryStatCard label="Total Event Tasks" value={tasks.length} icon={ListChecks} tone="blue" />
        <SummaryStatCard label="Open / Active" value={openCount} icon={Clock} tone="indigo" />
        <SummaryStatCard label="Overdue Tasks" value={overdueCount} icon={AlertTriangle} tone="rose" />
        <SummaryStatCard label="Completed" value={completedCount} icon={CheckCircle2} tone="emerald" />
      </div>

      {/* Workload Summary Pills */}
      {workloadByAdmin.length > 0 && (
        <Card className="border-slate-200/80 shadow-xs">
          <CardContent className="p-4 space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Users className="h-3.5 w-3.5 text-[#1a73e8]" />
              Administrator Task Workload Overview
            </p>
            <div className="flex flex-wrap gap-2">
              {workloadByAdmin.map((w) => (
                <div
                  key={w.name}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold text-slate-900">{w.name}</span>
                  <span className="text-slate-500">
                    {w.open} open / {w.total} total
                  </span>
                  {w.overdue > 0 && (
                    <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                      {w.overdue} overdue
                    </span>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card className="border-slate-200/80 shadow-xs">
        <CardContent className="p-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search task title, admin, event…"
              className="h-9 pl-8 text-xs"
            />
          </div>
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
          >
            <option value="ALL">All Events</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.eventCode} · {ev.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Assigned">Assigned</option>
            <option value="In Progress">In Progress</option>
            <option value="Overdue">Overdue</option>
            <option value="Completed">Completed</option>
          </select>
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
          >
            <option value="ALL">All Administrators</option>
            {admins.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Tasks Table */}
      <Card className="overflow-hidden border-slate-200/80 py-0 shadow-xs">
        <Table className="text-xs">
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="px-4">Task</TableHead>
              <TableHead className="px-4">Event</TableHead>
              <TableHead className="px-4">Assigned To</TableHead>
              <TableHead className="px-4">Priority</TableHead>
              <TableHead className="px-4">Due Date</TableHead>
              <TableHead className="px-4">Status</TableHead>
              <TableHead className="px-4 text-right">Event Workspace</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-slate-500">
                  Loading tasks…
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-slate-500">
                  No event tasks found matching current filters.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="px-4 py-3 max-w-xs">
                    <p className="font-semibold text-slate-900">{t.title}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-2">{t.description}</p>
                  </TableCell>
                  <TableCell className="px-4 py-3 font-medium text-slate-700">
                    {t.eventName ?? t.eventId}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    {isSuperAdmin ? (
                      <select
                        value={t.assignedAdminId ?? ''}
                        onChange={(e) =>
                          void handleUpdateTask(t, { assignedAdminId: e.target.value })
                        }
                        className="h-7 rounded border border-slate-200 bg-white px-2 text-xs"
                      >
                        <option value="">Unassigned</option>
                        {admins.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span>{t.assignedAdminName ?? 'Unassigned'}</span>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <StatusTag status={t.priority} />
                  </TableCell>
                  <TableCell className="px-4 py-3 font-mono text-[11px]">
                    {t.dueDate}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <select
                      value={t.status === 'Overdue' ? 'In Progress' : t.status}
                      onChange={(e) =>
                        void handleUpdateTask(t, {
                          status: e.target.value as EventTaskStatus,
                        })
                      }
                      className="h-7 rounded border border-slate-200 bg-white px-2 text-xs"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Assigned">Assigned</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                    {t.status === 'Overdue' && (
                      <span className="ml-1.5 inline-block">
                        <StatusTag status="Overdue" />
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => router.push(`/events/${t.eventId}`)}
                      className="h-7 text-xs text-[#1a73e8]"
                    >
                      <ExternalLink className="mr-1 h-3 w-3" /> Open
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Assign Task Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Event Task</DialogTitle>
            <DialogDescription>Create a milestone and assign an administrator.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Event</Label>
              <select
                value={taskForm.eventId}
                onChange={(e) => setTaskForm((f) => ({ ...f, eventId: e.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.eventCode} · {ev.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Task Title</Label>
              <Input
                value={taskForm.title}
                onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Arrange Guest Certificates"
              />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Textarea
                rows={2}
                value={taskForm.description}
                onChange={(e) =>
                  setTaskForm((f) => ({ ...f, description: e.target.value }))
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Assigned Admin</Label>
                <select
                  value={taskForm.assignedAdminId}
                  onChange={(e) =>
                    setTaskForm((f) => ({ ...f, assignedAdminId: e.target.value }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="">Unassigned</option>
                  {admins.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Priority</Label>
                <select
                  value={taskForm.priority}
                  onChange={(e) =>
                    setTaskForm((f) => ({
                      ...f,
                      priority: e.target.value as EventTaskPriority,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={taskForm.startDate}
                  onChange={(e) =>
                    setTaskForm((f) => ({ ...f, startDate: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Due Date</Label>
                <Input
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) =>
                    setTaskForm((f) => ({ ...f, dueDate: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void handleCreateTask()}>
              Assign Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
