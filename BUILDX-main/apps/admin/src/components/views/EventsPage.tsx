'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowUpDown,
  Award,
  Calendar,
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  CalendarX2,
  CheckCircle2,
  LayoutGrid,
  MapPin,
  Search,
  Table as TableIcon,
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
import { Input, Label } from '@/components/ui/input-primitives';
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
  EventRegistration,
  EventSummaryStats,
} from '@/types/buildx';

export function EventsPage() {
  const router = useRouter();
  const { state, showToast, refreshState } = useBuildX();
  const user = state.currentUser;
  const isStudent = user?.role === 'student';
  const isSuperAdmin = user?.role === 'super_admin';

  const [events, setEvents] = useState<EventRecord[]>([]);
  const [stats, setStats] = useState<EventSummaryStats | null>(null);
  const [myRegistrations, setMyRegistrations] = useState<EventRegistration[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'registrations'>('date_desc');

  // Student Registration Modal
  const [regTarget, setRegTarget] = useState<EventRecord | null>(null);
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
  const [phone, setPhone] = useState('');
  const [submittingReg, setSubmittingReg] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const [evRes, regRes] = await Promise.all([
        fetch('/api/events', { cache: 'no-store' }),
        isStudent ? fetch('/api/events/registrations', { cache: 'no-store' }) : Promise.resolve(null),
      ]);
      if (evRes.ok) {
        const data = (await evRes.json()) as {
          events?: EventRecord[];
          stats?: EventSummaryStats;
        };
        setEvents(data.events ?? []);
        setStats(data.stats ?? null);
      }
      if (regRes && regRes.ok) {
        const rdata = (await regRes.json()) as { registrations?: EventRegistration[] };
        setMyRegistrations(rdata.registrations ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [isStudent]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/events', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
      isStudent
        ? fetch('/api/events/registrations', { cache: 'no-store' }).then((r) =>
            r.ok ? r.json() : null,
          )
        : Promise.resolve(null),
    ])
      .then(([evData, regData]) => {
        if (!active) return;
        const parsedEv = evData as { events?: EventRecord[]; stats?: EventSummaryStats } | null;
        const parsedReg = regData as { registrations?: EventRegistration[] } | null;
        if (parsedEv) {
          setEvents(parsedEv.events ?? []);
          setStats(parsedEv.stats ?? null);
        }
        if (parsedReg) {
          setMyRegistrations(parsedReg.registrations ?? []);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isStudent]);

  const myRegByEventId = useMemo(() => {
    const map = new Map<string, EventRegistration>();
    for (const r of myRegistrations) {
      map.set(r.eventId, r);
    }
    return map;
  }, [myRegistrations]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = events.filter((e) => {
      if (typeFilter !== 'ALL' && e.eventType !== typeFilter) return false;
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (dateFilter && e.eventDate !== dateFilter) return false;
      if (deptFilter !== 'ALL') {
        const matchesDept =
          e.departmentCode === deptFilter || e.eligibleDepartments.includes(deptFilter);
        if (!matchesDept) return false;
      }
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.eventCode.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === 'registrations') {
        return (b.registrationCount ?? 0) - (a.registrationCount ?? 0);
      }
      if (sortBy === 'date_asc') {
        return a.eventDate.localeCompare(b.eventDate);
      }
      return b.eventDate.localeCompare(a.eventDate);
    });
    return list;
  }, [events, search, typeFilter, deptFilter, statusFilter, dateFilter, sortBy]);

  const handleStudentRegister = async () => {
    if (!regTarget) return;
    setSubmittingReg(true);
    try {
      const res = await fetch(
        `/api/events/${encodeURIComponent(regTarget.id)}/register`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: phone.trim() || undefined,
            customAnswers,
          }),
        },
      );
      const data = (await res.json()) as {
        registration?: EventRegistration;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error ?? 'Failed to register.', 'error');
        return;
      }
      showToast(
        `Registered cleanly! Reference: ${data.registration?.registrationRef}`,
        'success',
      );
      setRegTarget(null);
      setCustomAnswers({});
      await loadEvents();
      await refreshState();
    } finally {
      setSubmittingReg(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title={isStudent ? 'Campus Events & Registration Portal' : 'Event Management Dashboard'}
        description={
          isStudent
            ? 'Browse eligible BuildX college, branch, and association events, reserve your seat, track registrations, and access certificates.'
            : 'Plan, publish, and govern college-level, branch-level, and association-level BuildX events with integrated registrations, attendance, team tasks, and certificate distribution.'
        }
        icon={CalendarDays}
        illustrationSrc="/assets/campus_building_wide.png"
        actions={
          <div className="flex flex-wrap gap-2">
            {isStudent ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push('/events/certificates')}
                className="gap-1.5 bg-white text-xs"
              >
                <Award className="h-3.5 w-3.5 text-[#1a73e8]" />
                My Certificates
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push('/events/certificates')}
                  className="gap-1.5 bg-white text-xs"
                >
                  <Award className="h-3.5 w-3.5 text-[#1a73e8]" />
                  Certificate Management
                </Button>
                {isSuperAdmin && (
                  <Button
                    type="button"
                    onClick={() => router.push('/events/new')}
                    className="gap-1.5 text-xs"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Create Event
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      {/* Five Event Summary Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryStatCard
          label="Total Events"
          value={stats?.totalEvents ?? events.length}
          icon={CalendarDays}
          tone="blue"
          active={statusFilter === 'ALL'}
          onClick={() => setStatusFilter('ALL')}
        />
        <SummaryStatCard
          label="Upcoming Events"
          value={stats?.upcomingEvents ?? 0}
          icon={Calendar}
          tone="indigo"
          active={statusFilter === 'Published'}
          onClick={() =>
            setStatusFilter((s) => (s === 'Published' ? 'ALL' : 'Published'))
          }
        />
        <SummaryStatCard
          label="Active Registrations"
          value={stats?.activeRegistrations ?? 0}
          icon={Users}
          tone="emerald"
        />
        <SummaryStatCard
          label="Completed Events"
          value={stats?.completedEvents ?? 0}
          icon={CalendarCheck2}
          tone="slate"
          active={statusFilter === 'Completed'}
          onClick={() =>
            setStatusFilter((s) => (s === 'Completed' ? 'ALL' : 'Completed'))
          }
        />
        <SummaryStatCard
          label="Cancelled Events"
          value={stats?.cancelledEvents ?? 0}
          icon={CalendarX2}
          tone="rose"
          active={statusFilter === 'Cancelled'}
          onClick={() =>
            setStatusFilter((s) => (s === 'Cancelled' ? 'ALL' : 'Cancelled'))
          }
        />
      </div>

      {/* Filters & Controls */}
      <Card className="border-slate-200/80 shadow-xs">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative min-w-[220px] flex-1 max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search event name, code, venue…"
                  className="h-9 pl-8 text-xs"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="ALL">All Types</option>
                <option value="College-Level">College-Level</option>
                <option value="Branch-Level">Branch-Level</option>
                <option value="Association-Level">Association-Level</option>
              </select>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="ALL">All Departments</option>
                {state.departments.map((d) => (
                  <option key={d.id} value={d.code}>
                    {d.code}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Published">Published</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
                <option value="Archived">Archived</option>
              </select>

              <Input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date"
                className="h-9 w-36 text-xs"
              />

              <button
                type="button"
                onClick={() =>
                  setSortBy((s) =>
                    s === 'date_desc'
                      ? 'date_asc'
                      : s === 'date_asc'
                        ? 'registrations'
                        : 'date_desc',
                  )
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                {sortBy === 'date_desc'
                  ? 'Newest Date'
                  : sortBy === 'date_asc'
                    ? 'Upcoming First'
                    : 'Most Registered'}
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  viewMode === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                <TableIcon className="h-3.5 w-3.5" /> Table
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Content Grid / Table */}
      {loading ? (
        <Card className="p-10 text-center text-xs text-slate-500">
          Loading BuildX events…
        </Card>
      ) : filteredEvents.length === 0 ? (
        <Card className="p-10 text-center text-xs text-slate-500">
          No events match your selected filters.
        </Card>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredEvents.map((ev) => {
            const regCount = ev.registrationCount ?? 0;
            const pct = Math.min(100, Math.round((regCount / Math.max(1, ev.maxCapacity)) * 100));
            const studentReg = myRegByEventId.get(ev.id);

            return (
              <Card
                key={ev.id}
                className="flex flex-col justify-between overflow-hidden border-slate-200/80 shadow-xs transition-shadow hover:shadow-md"
              >
                {ev.posterUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ev.posterUrl}
                    alt={ev.name}
                    className="h-32 w-full object-cover border-b border-slate-100"
                  />
                ) : (
                  <div className="h-2 bg-gradient-to-r from-[#1a73e8] via-blue-500 to-indigo-500" />
                )}

                <CardContent className="flex flex-1 flex-col justify-between p-4 space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#1a73e8]">
                        {ev.eventCode} · {ev.eventType}
                      </span>
                      <StatusTag status={ev.status} />
                    </div>
                    <h3
                      onClick={() => router.push(`/events/${ev.id}`)}
                      className="text-sm font-bold text-slate-900 hover:text-[#1a73e8] cursor-pointer line-clamp-2"
                    >
                      {ev.name}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2">{ev.description}</p>

                    <div className="space-y-1 pt-1 text-[11px] text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>
                          {ev.eventDate} · {ev.startTime} – {ev.endTime}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        <span className="truncate">{ev.venue}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-600">Registrations</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {regCount} / {ev.maxCapacity} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#1a73e8]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => router.push(`/events/${ev.id}`)}
                        className="h-8 flex-1 text-xs"
                      >
                        {isStudent ? 'View Details' : 'Open Workspace'}
                      </Button>
                      {isStudent &&
                        ev.status === 'Published' &&
                        (studentReg && studentReg.status !== 'Cancelled' ? (
                          <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {studentReg.registrationRef}
                          </span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            disabled={regCount >= ev.maxCapacity}
                            onClick={() => {
                              setRegTarget(ev);
                              setCustomAnswers({});
                            }}
                            className="h-8 text-xs"
                          >
                            {regCount >= ev.maxCapacity ? 'Full' : 'Register Now'}
                          </Button>
                        ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden border-slate-200/80 py-0 shadow-xs">
          <Table className="text-xs">
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead className="px-4">Event</TableHead>
                <TableHead className="px-4">Type &amp; Category</TableHead>
                <TableHead className="px-4">Schedule &amp; Venue</TableHead>
                <TableHead className="px-4">Registrations</TableHead>
                <TableHead className="px-4">Status</TableHead>
                <TableHead className="px-4 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEvents.map((ev) => (
                <TableRow key={ev.id}>
                  <TableCell className="px-4 py-3">
                    <p className="font-mono text-[11px] font-semibold text-[#1a73e8]">
                      {ev.eventCode}
                    </p>
                    <p className="font-semibold text-slate-900">{ev.name}</p>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-slate-600">
                    {ev.eventType} · {ev.category}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-slate-600">
                    <p>{ev.eventDate}</p>
                    <p className="text-[11px] text-slate-400">{ev.venue}</p>
                  </TableCell>
                  <TableCell className="px-4 py-3 font-medium tabular-nums">
                    {ev.registrationCount ?? 0} / {ev.maxCapacity}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <StatusTag status={ev.status} />
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => router.push(`/events/${ev.id}`)}
                      className="h-8 text-xs"
                    >
                      Open
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Student Registration Modal */}
      <Dialog open={Boolean(regTarget)} onOpenChange={(o) => !o && setRegTarget(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Register for {regTarget?.name}</DialogTitle>
            <DialogDescription>
              {regTarget?.eventDate} · {regTarget?.venue} · Closes{' '}
              {regTarget?.registrationCloseDate}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1">
              <p>
                <strong>Student:</strong> {user?.name} ({user?.studentId})
              </p>
              <p>
                <strong>Department:</strong> {user?.departmentCode} · {user?.email}
              </p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="stu-phone">Contact Phone Number</Label>
              <Input
                id="stu-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
            </div>
            {regTarget?.customFields.map((cf) => (
              <div key={cf.id} className="space-y-1">
                <Label>
                  {cf.label} {cf.required && <span className="text-rose-600">*</span>}
                </Label>
                <Input
                  value={customAnswers[cf.id] ?? ''}
                  onChange={(e) =>
                    setCustomAnswers((prev) => ({ ...prev, [cf.id]: e.target.value }))
                  }
                  placeholder={cf.placeholder}
                />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRegTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={submittingReg}
              onClick={() => void handleStudentRegister()}
            >
              {submittingReg ? 'Submitting…' : 'Confirm Registration'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
