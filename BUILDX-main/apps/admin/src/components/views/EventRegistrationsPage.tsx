'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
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
import { Input } from '@/components/ui/input-primitives';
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
  EventRegistrationStatus,
} from '@/types/buildx';

export function EventRegistrationsPage() {
  const router = useRouter();
  const { state, showToast } = useBuildX();
  const user = state.currentUser;
  const isStudent = user?.role === 'student';
  const isStaff = user?.role === 'super_admin' || user?.role === 'admin';

  const [events, setEvents] = useState<EventRecord[]>([]);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [loading, setLoading] = useState(true);

  const [eventFilter, setEventFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs =
        eventFilter !== 'ALL' ? `?eventId=${encodeURIComponent(eventFilter)}` : '';
      const res = await fetch(`/api/events/registrations${qs}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as {
          events?: EventRecord[];
          registrations?: EventRegistration[];
        };
        setEvents(data.events ?? []);
        setRegistrations(data.registrations ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [eventFilter]);

  useEffect(() => {
    let active = true;
    const qs =
      eventFilter !== 'ALL' ? `?eventId=${encodeURIComponent(eventFilter)}` : '';
    fetch(`/api/events/registrations${qs}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { events?: EventRecord[]; registrations?: EventRegistration[] } | null) => {
        if (!active) return;
        if (data) {
          setEvents(data.events ?? []);
          setRegistrations(data.registrations ?? []);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventFilter]);

  const eventMap = useMemo(() => {
    const m = new Map<string, EventRecord>();
    for (const ev of events) m.set(ev.id, ev);
    return m;
  }, [events]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return registrations.filter((r) => {
      if (deptFilter !== 'ALL' && r.departmentCode !== deptFilter) return false;
      if (yearFilter !== 'ALL' && String(r.academicYear) !== yearFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.studentRollNumber.toLowerCase().includes(q) ||
        r.studentEmail.toLowerCase().includes(q) ||
        r.registrationRef.toLowerCase().includes(q)
      );
    });
  }, [registrations, deptFilter, yearFilter, statusFilter, search]);

  const handleUpdateStatus = async (
    reg: EventRegistration,
    status: EventRegistrationStatus,
  ) => {
    const res = await fetch(`/api/events/${encodeURIComponent(reg.eventId)}/register`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ registrationId: reg.id, status }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error ?? 'Failed to update registration.', 'error');
      return;
    }
    showToast(`Updated ${reg.registrationRef} to ${status}.`, 'success');
    await loadData();
  };

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title={isStudent ? 'My Event Registrations' : 'Event Registrations Directory'}
        description={
          isStudent
            ? 'Track your event seat confirmations, QR check-in tokens, and attendance status across BuildX events.'
            : 'Search, filter, approve, cancel, and export student registrations across all published BuildX events.'
        }
        icon={ClipboardList}
        backLabel="Back to All Events"
        onBack={() => router.push('/events')}
        illustrationSrc="/assets/campus_building_wide.png"
        actions={
          isStaff && eventFilter !== 'ALL' ? (
            <a
              href={`/api/events/${encodeURIComponent(eventFilter)}/register?format=csv`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export Event CSV
            </a>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <SummaryStatCard
          label="Total Registrations"
          value={registrations.length}
          icon={Users}
          tone="blue"
        />
        <SummaryStatCard
          label="Confirmed Seats"
          value={registrations.filter((r) => r.status === 'Confirmed').length}
          icon={CheckCircle2}
          tone="emerald"
        />
        <SummaryStatCard
          label="Marked Present"
          value={registrations.filter((r) => r.attendanceStatus === 'Present').length}
          icon={ClipboardList}
          tone="indigo"
        />
      </div>

      <Card className="border-slate-200/80 shadow-xs">
        <CardContent className="p-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name, roll, email, ref…"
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
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
          >
            <option value="ALL">All Academic Years</option>
            <option value="1">Year 1</option>
            <option value="2">Year 2</option>
            <option value="3">Year 3</option>
            <option value="4">Year 4</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-slate-200/80 py-0 shadow-xs">
        <Table className="text-xs">
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="px-4">Reference</TableHead>
              <TableHead className="px-4">Student</TableHead>
              <TableHead className="px-4">Event</TableHead>
              <TableHead className="px-4">Dept &amp; Year</TableHead>
              <TableHead className="px-4">Status</TableHead>
              <TableHead className="px-4">Attendance</TableHead>
              <TableHead className="px-4 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-slate-500">
                  Loading registrations…
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-slate-500">
                  No registrations found matching current filters.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((r) => {
                const ev = eventMap.get(r.eventId);
                return (
                  <TableRow key={r.id}>
                    <TableCell className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {r.registrationRef}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <p className="font-medium text-slate-900">{r.studentName}</p>
                      <p className="text-[11px] text-slate-500">
                        {r.studentRollNumber} · {r.studentEmail}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {ev?.name ?? r.eventId}
                      </p>
                      <p className="text-[11px] text-slate-500">{ev?.eventDate}</p>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      {r.departmentCode} · Year {r.academicYear}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <StatusTag status={r.status} />
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <StatusTag status={r.attendanceStatus} />
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right space-x-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => router.push(`/events/${r.eventId}`)}
                        className="h-7 text-xs text-[#1a73e8]"
                      >
                        <ExternalLink className="mr-1 h-3 w-3" /> Event
                      </Button>
                      {isStaff && r.status === 'Pending Approval' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleUpdateStatus(r, 'Confirmed')}
                          className="h-7 text-xs text-emerald-700"
                        >
                          Approve
                        </Button>
                      )}
                      {r.status !== 'Cancelled' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleUpdateStatus(r, 'Cancelled')}
                          className="h-7 text-xs text-slate-500 hover:text-rose-600"
                        >
                          Cancel
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
