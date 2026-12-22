'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  Archive,
  Award,
  BellRing,
  CalendarCheck,
  CalendarX,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  History,
  ListChecks,
  Mail,
  MapPin,
  Plus,
  QrCode,
  Rocket,
  Search,
  Send,
  UserPlus,
  Users,
} from 'lucide-react';
import { DirectoryPersonPicker } from '@/components/common/DirectoryPersonPicker';
import {
  PageHeroBanner,
  StatusTag,
  SummaryStatCard,
} from '@/components/common/UiPrimitives';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CertificatesPage } from '@/components/views/CertificatesPage';
import { CreateEventPage } from '@/components/views/CreateEventPage';
import { useBuildX } from '@/context/BuildXContext';
import type {
  CertificateCategory,
  EventActivityLog,
  EventAttendanceStatus,
  EventRecord,
  EventRegistration,
  EventRegistrationStatus,
  EventTask,
  EventTaskActivity,
  EventTaskPriority,
  EventTaskStatus,
  UserAccount,
} from '@/types/buildx';

type EventDetailTab =
  | 'overview'
  | 'registrations'
  | 'attendance'
  | 'tasks'
  | 'certificates'
  | 'notifications'
  | 'history';

export function EventDetailPage({ eventId }: { eventId: string }) {
  const router = useRouter();
  const { state, showToast, refreshState } = useBuildX();
  const user = state.currentUser;
  const isStudent = user?.role === 'student';
  const isSuperAdmin = user?.role === 'super_admin';
  const isStaff = user?.role === 'super_admin' || user?.role === 'admin';

  const [activeTab, setActiveTab] = useState<EventDetailTab>('overview');
  const [loading, setLoading] = useState(true);
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [tasks, setTasks] = useState<EventTask[]>([]);
  const [taskActivities, setTaskActivities] = useState<EventTaskActivity[]>([]);
  const [activities, setActivities] = useState<EventActivityLog[]>([]);
  const [assignableAdmins, setAssignableAdmins] = useState<UserAccount[]>([]);

  // Lifecycle / Edit modals
  const [editOpen, setEditOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  // Registrations & Attendance State
  const [regSearch, setRegSearch] = useState('');
  const [regDeptFilter, setRegDeptFilter] = useState('ALL');
  const [regStatusFilter, setRegStatusFilter] = useState('ALL');
  const [selectedAttIds, setSelectedAttIds] = useState<string[]>([]);
  const [qrInput, setQrInput] = useState('');
  const [manualRegOpen, setManualRegOpen] = useState(false);
  const [pickedManualStudent, setPickedManualStudent] = useState<string | null>(null);
  const [manualRegForm, setManualRegForm] = useState({
    studentName: '',
    studentEmail: '',
    studentRollNumber: '',
    departmentCode: 'CSE',
    academicYear: 3,
    phone: '',
  });
  const [stuRegOpen, setStuRegOpen] = useState(false);
  const [stuCustomAnswers, setStuCustomAnswers] = useState<Record<string, string>>({});
  const [stuPhone, setStuPhone] = useState('');

  // Tasks Modal
  const [taskOpen, setTaskOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    assignedAdminId: '',
    priority: 'Normal' as EventTaskPriority,
    startDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date().toISOString().slice(0, 10),
  });
  const [editingTaskNoteId, setEditingTaskNoteId] = useState<string | null>(null);
  const [completionNotesDraft, setCompletionNotesDraft] = useState('');

  // Notifications & Reminders
  const [reminderKind, setReminderKind] = useState<
    'announcement' | 'reminder_24h' | 'reminder_2h' | 'custom_update'
  >('reminder_24h');
  const [customNotifSubject, setCustomNotifSubject] = useState('');
  const [customNotifBody, setCustomNotifBody] = useState('');
  const [sendingReminder, setSendingReminder] = useState(false);

  const loadBundle = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(eventId)}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        setEvent(null);
        return;
      }
      const data = (await res.json()) as {
        event: EventRecord;
        registrations: EventRegistration[];
        tasks: EventTask[];
        taskActivities: EventTaskActivity[];
        activities: EventActivityLog[];
        assignableAdmins: UserAccount[];
      };
      setEvent(data.event);
      setRegistrations(data.registrations ?? []);
      setTasks(data.tasks ?? []);
      setTaskActivities(data.taskActivities ?? []);
      setActivities(data.activities ?? []);
      setAssignableAdmins(data.assignableAdmins ?? []);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    let active = true;
    fetch(`/api/events/${encodeURIComponent(eventId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            event: EventRecord;
            registrations: EventRegistration[];
            tasks: EventTask[];
            taskActivities: EventTaskActivity[];
            activities: EventActivityLog[];
            assignableAdmins: UserAccount[];
          } | null,
        ) => {
          if (!active) return;
          if (!data) {
            setEvent(null);
            setLoading(false);
            return;
          }
          setEvent(data.event);
          setRegistrations(data.registrations ?? []);
          setTasks(data.tasks ?? []);
          setTaskActivities(data.taskActivities ?? []);
          setActivities(data.activities ?? []);
          setAssignableAdmins(data.assignableAdmins ?? []);
          setLoading(false);
        },
      )
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  const filteredRegistrations = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return registrations.filter((r) => {
      if (regDeptFilter !== 'ALL' && r.departmentCode !== regDeptFilter) return false;
      if (regStatusFilter !== 'ALL' && r.status !== regStatusFilter) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.studentRollNumber.toLowerCase().includes(q) ||
        r.studentEmail.toLowerCase().includes(q) ||
        r.registrationRef.toLowerCase().includes(q)
      );
    });
  }, [registrations, regSearch, regDeptFilter, regStatusFilter]);

  const handleLifecycleAction = async (
    action: 'publish' | 'cancel' | 'archive' | 'complete',
    reason?: string,
  ) => {
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, reason }),
    });
    const data = (await res.json()) as {
      error?: string;
      event?: EventRecord;
      notifiedCount?: number;
    };
    if (!res.ok) {
      showToast(data.error ?? `Failed to ${action} event.`, 'error');
      return;
    }
    showToast(
      `Event ${action} completed${data.notifiedCount ? ` (${data.notifiedCount} notified)` : ''}.`,
      'success',
    );
    setCancelOpen(false);
    setCancelReason('');
    await loadBundle();
    await refreshState();
  };

  const handleManualRegister = async () => {
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...manualRegForm, adminBypassWindow: true }),
    });
    const data = (await res.json()) as { error?: string; registration?: EventRegistration };
    if (!res.ok) {
      showToast(data.error ?? 'Failed to add registration.', 'error');
      return;
    }
    showToast(`Added registration ${data.registration?.registrationRef}.`, 'success');
    setManualRegOpen(false);
    setPickedManualStudent(null);
    setManualRegForm({
      studentName: '',
      studentEmail: '',
      studentRollNumber: '',
      departmentCode: 'CSE',
      academicYear: 3,
      phone: '',
    });
    await loadBundle();
  };

  const handleStudentRegister = async () => {
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: stuPhone.trim() || undefined,
        customAnswers: stuCustomAnswers,
      }),
    });
    const data = (await res.json()) as { error?: string; registration?: EventRegistration };
    if (!res.ok) {
      showToast(data.error ?? 'Registration failed.', 'error');
      return;
    }
    showToast(`Confirmed! Reference: ${data.registration?.registrationRef}`, 'success');
    setStuRegOpen(false);
    await loadBundle();
    await refreshState();
  };

  const handleRegStatusChange = async (
    registrationId: string,
    status: EventRegistrationStatus,
    certificateCategory?: CertificateCategory,
  ) => {
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/register`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ registrationId, status, certificateCategory }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error ?? 'Failed to update registration.', 'error');
      return;
    }
    showToast('Registration updated.', 'success');
    await loadBundle();
  };

  const handleBulkAttendance = async (
    attendanceStatus: EventAttendanceStatus,
    targetIds?: string[],
  ) => {
    const ids = targetIds ?? selectedAttIds;
    if (ids.length === 0) {
      showToast('Select participants first.', 'error');
      return;
    }
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        updates: ids.map((registrationId) => ({ registrationId, attendanceStatus })),
      }),
    });
    const data = (await res.json()) as { error?: string; updatedCount?: number };
    if (!res.ok) {
      showToast(data.error ?? 'Attendance update failed.', 'error');
      return;
    }
    showToast(`Marked ${data.updatedCount ?? ids.length} participant(s) as ${attendanceStatus}.`, 'success');
    setSelectedAttIds([]);
    await loadBundle();
  };

  const handleQrCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrInput.trim()) return;
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qrToken: qrInput.trim() }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error ?? 'QR check-in failed.', 'error');
      return;
    }
    showToast(`QR Check-in successful for token ${qrInput.trim().toUpperCase()}.`, 'success');
    setQrInput('');
    await loadBundle();
  };

  const handleCreateTask = async () => {
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(taskForm),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error ?? 'Failed to create task.', 'error');
      return;
    }
    showToast('Event task assigned.', 'success');
    setTaskOpen(false);
    setTaskForm({
      title: '',
      description: '',
      assignedAdminId: '',
      priority: 'Normal',
      startDate: new Date().toISOString().slice(0, 10),
      dueDate: event?.eventDate ?? new Date().toISOString().slice(0, 10),
    });
    await loadBundle();
  };

  const handleUpdateTask = async (
    taskId: string,
    patch: { status?: EventTaskStatus; assignedAdminId?: string; completionNotes?: string },
  ) => {
    const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/tasks`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId, ...patch }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error ?? 'Failed to update task.', 'error');
      return;
    }
    showToast('Task updated.', 'success');
    setEditingTaskNoteId(null);
    await loadBundle();
  };

  const handleSendReminders = async () => {
    setSendingReminder(true);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(eventId)}/reminders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: reminderKind,
          customSubject: customNotifSubject.trim() || undefined,
          customMessage: customNotifBody.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string; deliveryNote?: string };
      if (!res.ok) {
        showToast(data.error ?? 'Reminder dispatch failed.', 'error');
        return;
      }
      showToast(data.deliveryNote ?? 'Event notifications dispatched.', 'success');
      setCustomNotifSubject('');
      setCustomNotifBody('');
      await loadBundle();
      await refreshState();
    } finally {
      setSendingReminder(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-10 text-center text-xs text-slate-500">
        Loading event workspace…
      </Card>
    );
  }

  if (!event) {
    return (
      <div className="space-y-4">
        <PageHeroBanner
          title="Event Not Found"
          description="This event does not exist or is outside your current role permissions."
          backLabel="Back to All Events"
          onBack={() => router.push('/events')}
          illustrationSrc="/assets/campus_building_wide.png"
        />
      </div>
    );
  }

  const confirmedCount = registrations.filter((r) => r.status === 'Confirmed').length;
  const presentCount = registrations.filter((r) => r.attendanceStatus === 'Present').length;
  const myReg = isStudent ? registrations[0] : undefined;

  return (
    <div className="space-y-5">
      <PageHeroBanner
        title={
          <span className="flex flex-wrap items-center gap-2.5">
            <span>{event.name}</span>
            <StatusTag status={event.status} />
          </span>
        }
        description={`${event.eventCode} · ${event.eventType} · ${event.category} · ${event.eventDate} (${event.startTime} - ${event.endTime}) · ${event.venue}`}
        backLabel="Back to All Events"
        onBack={() => router.push('/events')}
        illustrationSrc="/assets/campus_building_wide.png"
        actions={
          <div className="flex flex-wrap gap-2">
            {isStudent ? (
              myReg && myReg.status !== 'Cancelled' ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="font-semibold text-emerald-700">
                    Registered: {myReg.registrationRef}
                  </span>
                </div>
              ) : (
                event.status === 'Published' && (
                  <Button type="button" onClick={() => setStuRegOpen(true)} className="text-xs">
                    Register for Event
                  </Button>
                )
              )
            ) : (
              isSuperAdmin && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditOpen(true)}
                    className="gap-1.5 bg-white text-xs"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </Button>
                  {event.status === 'Draft' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleLifecycleAction('publish')}
                      className="gap-1.5 text-xs"
                    >
                      <Rocket className="h-3.5 w-3.5" /> Publish
                    </Button>
                  )}
                  {(event.status === 'Published' || event.status === 'Ongoing') && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleLifecycleAction('complete')}
                        className="gap-1.5 bg-white text-xs text-emerald-700"
                      >
                        <CalendarCheck className="h-3.5 w-3.5" /> Mark Completed
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setCancelOpen(true)}
                        className="gap-1.5 bg-white text-xs text-rose-600"
                      >
                        <CalendarX className="h-3.5 w-3.5" /> Cancel
                      </Button>
                    </>
                  )}
                  {event.status !== 'Archived' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleLifecycleAction('archive')}
                      className="gap-1.5 text-xs text-slate-600"
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive
                    </Button>
                  )}
                </>
              )
            )}
          </div>
        }
      />

      {/* Quick KPIs */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryStatCard
          label="Registrations"
          value={`${confirmedCount} / ${event.maxCapacity}`}
          icon={Users}
          tone="blue"
        />
        <SummaryStatCard
          label="Attendance Present"
          value={presentCount}
          icon={ClipboardCheck}
          tone="emerald"
        />
        <SummaryStatCard
          label="Certificates Issued"
          value={event.certificatesIssuedCount ?? 0}
          icon={Award}
          tone="indigo"
        />
        <SummaryStatCard
          label="Open Team Tasks"
          value={tasks.filter((t) => t.status !== 'Completed').length}
          icon={ListChecks}
          tone="amber"
        />
      </div>

      {/* 7-Tab Event Workspace */}
      <Card className="overflow-hidden border-slate-200/80 shadow-xs">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as EventDetailTab)}
        >
          <div className="overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-5 py-3">
            <TabsList>
              <TabsTrigger value="overview" className="text-xs">
                1. Overview
              </TabsTrigger>
              <TabsTrigger value="registrations" className="text-xs">
                2. Registrations ({registrations.length})
              </TabsTrigger>
              {isStaff && (
                <>
                  <TabsTrigger value="attendance" className="text-xs">
                    3. Attendance
                  </TabsTrigger>
                  <TabsTrigger value="tasks" className="text-xs">
                    4. Team &amp; Tasks ({tasks.length})
                  </TabsTrigger>
                </>
              )}
              <TabsTrigger value="certificates" className="text-xs">
                {isStaff ? '5. Certificates' : 'My Certificates'}
              </TabsTrigger>
              {isStaff && (
                <>
                  <TabsTrigger value="notifications" className="text-xs">
                    6. Notifications
                  </TabsTrigger>
                  <TabsTrigger value="history" className="text-xs">
                    7. Activity History
                  </TabsTrigger>
                </>
              )}
            </TabsList>
          </div>

          <div className="p-5">
            {/* TAB 1: OVERVIEW */}
            <TabsContent value="overview" className="mt-0 space-y-5">
              {event.status === 'Cancelled' && event.cancelledReason && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Event Cancelled</p>
                    <p>{event.cancelledReason}</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="lg:col-span-8 space-y-4">
                  {event.posterUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={event.posterUrl}
                      alt={event.name}
                      className="max-h-60 w-full rounded-xl object-cover border border-slate-200"
                    />
                  )}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Event Description &amp; Guidelines
                    </h3>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {event.description}
                    </p>
                    {event.instructions && (
                      <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs text-slate-700">
                        <strong className="text-[#1d4ed8]">Participant Instructions:</strong>{' '}
                        {event.instructions}
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-4 space-y-4 text-xs">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                    <h3 className="font-semibold text-slate-900">Schedule &amp; Venue</h3>
                    <p className="flex items-center gap-2 text-slate-700">
                      <CalendarCheck className="h-3.5 w-3.5 text-[#1a73e8]" />
                      {event.eventDate} · {event.startTime} – {event.endTime}
                    </p>
                    <p className="flex items-center gap-2 text-slate-700">
                      <MapPin className="h-3.5 w-3.5 text-[#1a73e8]" />
                      {event.venue}
                    </p>
                    <div className="border-t border-slate-200 pt-2 space-y-1 text-[11px] text-slate-600">
                      <p>
                        <strong>Registration Open:</strong> {event.registrationOpenDate}
                      </p>
                      <p>
                        <strong>Registration Close:</strong> {event.registrationCloseDate}
                      </p>
                      <p>
                        <strong>Eligibility:</strong>{' '}
                        {event.eligibilityMode === 'all'
                          ? 'College-Wide (All Eligible Students)'
                          : event.eligibleDepartments.join(', ') ||
                            event.eligibleBranches.join(', ')}
                      </p>
                      {event.eligibilityNotes && <p>{event.eligibilityNotes}</p>}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                    <h3 className="font-semibold text-slate-900">Organizer &amp; Coordinators</h3>
                    {event.organizationName && (
                      <p className="text-xs font-medium text-[#165ec6]">
                        Host Organization: {event.organizationName}
                      </p>
                    )}
                    <p className="text-slate-700">
                      {event.organizerName} ({event.organizerEmail})
                      {event.primaryOrganizerType ? (
                        <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-blue-700">
                          {event.primaryOrganizerType.replace(/_/g, ' ')}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-slate-500">{event.contactInfo}</p>
                    <p className="pt-1 text-[11px] text-slate-500">
                      <strong>Assigned Admins:</strong>{' '}
                      {event.assignedAdminNames.length > 0
                        ? event.assignedAdminNames.join(', ')
                        : 'Super Admin Only'}
                    </p>
                    {(event.coordinators ?? []).length > 0 && (
                      <div className="pt-1.5 space-y-1 border-t border-slate-100">
                        <p className="text-[11px] font-semibold text-slate-700">
                          Assigned Event Coordinators:
                        </p>
                        {(event.coordinators ?? []).map((coord) => (
                          <div key={coord.id} className="text-[11px] text-slate-600">
                            <span className="font-medium text-slate-800">{coord.name}</span> (
                            {coord.roleLabel}) —{' '}
                            <span className="text-slate-500">
                              {coord.permissions.map((p) => p.replace(/_/g, ' ')).join(', ') || 'View only'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* TAB 2: REGISTRATIONS */}
            <TabsContent value="registrations" className="mt-0 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative min-w-[200px] max-w-xs flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <Input
                      value={regSearch}
                      onChange={(e) => setRegSearch(e.target.value)}
                      placeholder="Search name, roll no, ref, email…"
                      className="h-9 pl-8 text-xs"
                    />
                  </div>
                  <select
                    value={regDeptFilter}
                    onChange={(e) => setRegDeptFilter(e.target.value)}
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
                    value={regStatusFilter}
                    onChange={(e) => setRegStatusFilter(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Pending Approval">Pending Approval</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                {isStaff && (
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`/api/events/${encodeURIComponent(event.id)}/register?format=csv`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV
                    </a>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setManualRegOpen(true)}
                      className="h-9 gap-1.5 text-xs"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Register Participant
                    </Button>
                  </div>
                )}
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <Table className="text-xs">
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead className="px-3">Reference</TableHead>
                      <TableHead className="px-3">Student</TableHead>
                      <TableHead className="px-3">Dept &amp; Year</TableHead>
                      <TableHead className="px-3">Status</TableHead>
                      <TableHead className="px-3">Attendance</TableHead>
                      <TableHead className="px-3">Cert Category</TableHead>
                      <TableHead className="px-3 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRegistrations.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="py-6 text-center text-slate-500">
                          No registrations found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredRegistrations.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="px-3 font-mono font-semibold text-slate-900">
                            {r.registrationRef}
                            <p className="text-[10px] font-normal text-slate-400">
                              QR: {r.qrCheckInToken}
                            </p>
                          </TableCell>
                          <TableCell className="px-3">
                            <p className="font-medium text-slate-900">{r.studentName}</p>
                            <p className="text-[11px] text-slate-500">
                              {r.studentRollNumber} · {r.studentEmail}
                            </p>
                          </TableCell>
                          <TableCell className="px-3">
                            {r.departmentCode} · Year {r.academicYear}
                          </TableCell>
                          <TableCell className="px-3">
                            <StatusTag status={r.status} />
                          </TableCell>
                          <TableCell className="px-3">
                            <StatusTag status={r.attendanceStatus} />
                          </TableCell>
                          <TableCell className="px-3">
                            {isStaff ? (
                              <select
                                value={r.certificateCategory ?? 'Participation Certificate'}
                                onChange={(e) =>
                                  void handleRegStatusChange(
                                    r.id,
                                    r.status,
                                    e.target.value as CertificateCategory,
                                  )
                                }
                                className="h-7 rounded border border-slate-200 bg-white px-1.5 text-[11px]"
                              >
                                <option value="Participation Certificate">Participation</option>
                                <option value="Winner Certificate">Winner</option>
                                <option value="Runner-up Certificate">Runner-up</option>
                                <option value="Volunteer Certificate">Volunteer</option>
                                <option value="Organizer Certificate">Organizer</option>
                              </select>
                            ) : (
                              <span>{r.certificateCategory ?? 'Participation'}</span>
                            )}
                          </TableCell>
                          <TableCell className="px-3 text-right space-x-1">
                            {isStaff && r.status === 'Pending Approval' && (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void handleRegStatusChange(r.id, 'Confirmed')}
                                  className="h-7 text-[11px] text-emerald-700"
                                >
                                  Approve
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void handleRegStatusChange(r.id, 'Rejected')}
                                  className="h-7 text-[11px] text-rose-600"
                                >
                                  Reject
                                </Button>
                              </>
                            )}
                            {r.status !== 'Cancelled' && (isStaff || isStudent) && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => void handleRegStatusChange(r.id, 'Cancelled')}
                                className="h-7 text-[11px] text-slate-500 hover:text-rose-600"
                              >
                                Cancel
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            {/* TAB 3: ATTENDANCE */}
            {isStaff && (
              <TabsContent value="attendance" className="mt-0 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <form onSubmit={handleQrCheckIn} className="flex flex-wrap items-center gap-2">
                    <QrCode className="h-4 w-4 text-[#1a73e8]" />
                    <Input
                      value={qrInput}
                      onChange={(e) => setQrInput(e.target.value)}
                      placeholder="Scan / enter QR Check-In Token (e.g. qr-evt1-...)"
                      className="h-8 w-72 bg-white text-xs font-mono"
                    />
                    <Button type="submit" size="sm" className="h-8 text-xs">
                      QR Check-In
                    </Button>
                  </form>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleBulkAttendance('Present')}
                      className="h-8 bg-white text-xs text-emerald-700"
                    >
                      Mark Present ({selectedAttIds.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleBulkAttendance('Absent')}
                      className="h-8 bg-white text-xs text-rose-600"
                    >
                      Mark Absent ({selectedAttIds.length})
                    </Button>
                    <a
                      href={`/api/events/${encodeURIComponent(event.id)}/attendance`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export Attendance
                    </a>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <Table className="text-xs">
                    <TableHeader>
                      <TableRow className="bg-slate-50">
                        <TableHead className="w-10 px-3">
                          <input
                            type="checkbox"
                            checked={
                              registrations.length > 0 &&
                              selectedAttIds.length === registrations.length
                            }
                            onChange={(e) =>
                              setSelectedAttIds(
                                e.target.checked ? registrations.map((r) => r.id) : [],
                              )
                            }
                          />
                        </TableHead>
                        <TableHead className="px-3">Participant</TableHead>
                        <TableHead className="px-3">QR Token</TableHead>
                        <TableHead className="px-3">Attendance</TableHead>
                        <TableHead className="px-3">Timestamp / Marker</TableHead>
                        <TableHead className="px-3 text-right">Quick Mark</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {registrations.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="px-3">
                            <input
                              type="checkbox"
                              checked={selectedAttIds.includes(r.id)}
                              onChange={(e) =>
                                setSelectedAttIds((prev) =>
                                  e.target.checked
                                    ? [...prev, r.id]
                                    : prev.filter((id) => id !== r.id),
                                )
                              }
                            />
                          </TableCell>
                          <TableCell className="px-3">
                            <p className="font-medium text-slate-900">{r.studentName}</p>
                            <p className="text-[11px] text-slate-500">
                              {r.studentRollNumber} · {r.departmentCode}
                            </p>
                          </TableCell>
                          <TableCell className="px-3 font-mono text-[11px] text-slate-600">
                            {r.qrCheckInToken}
                          </TableCell>
                          <TableCell className="px-3">
                            <StatusTag status={r.attendanceStatus} />
                          </TableCell>
                          <TableCell className="px-3 text-slate-500">
                            {r.attendanceMarkedAt
                              ? `${r.attendanceMarkedAt} (${r.attendanceMarkedByName})`
                              : '—'}
                          </TableCell>
                          <TableCell className="px-3 text-right space-x-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => void handleBulkAttendance('Present', [r.id])}
                              className="h-7 text-[11px] text-emerald-700"
                            >
                              Present
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => void handleBulkAttendance('Absent', [r.id])}
                              className="h-7 text-[11px] text-rose-600"
                            >
                              Absent
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            )}

            {/* TAB 4: TEAM & TASKS */}
            {isStaff && (
              <TabsContent value="tasks" className="mt-0 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Event Team &amp; Task Assignments
                    </h3>
                    <p className="text-xs text-slate-500">
                      Assign event milestones to administrators, track deadlines, and monitor completion progress.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setTaskOpen(true)}
                    className="gap-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" /> Assign Task
                  </Button>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <Table className="text-xs">
                    <TableHeader>
                      <TableRow className="bg-slate-50">
                        <TableHead className="px-3">Task</TableHead>
                        <TableHead className="px-3">Assigned Admin</TableHead>
                        <TableHead className="px-3">Priority</TableHead>
                        <TableHead className="px-3">Dates</TableHead>
                        <TableHead className="px-3">Status</TableHead>
                        <TableHead className="px-3">Notes &amp; Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tasks.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="py-6 text-center text-slate-500">
                            No tasks created for this event yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        tasks.map((t) => (
                          <TableRow key={t.id}>
                            <TableCell className="px-3 py-2.5 max-w-xs">
                              <p className="font-semibold text-slate-900">{t.title}</p>
                              <p className="text-[11px] text-slate-500">{t.description}</p>
                            </TableCell>
                            <TableCell className="px-3 py-2.5">
                              {isSuperAdmin ? (
                                <select
                                  value={t.assignedAdminId ?? ''}
                                  onChange={(e) =>
                                    void handleUpdateTask(t.id, {
                                      assignedAdminId: e.target.value,
                                    })
                                  }
                                  className="h-7 rounded border border-slate-200 bg-white px-2 text-xs"
                                >
                                  <option value="">Unassigned</option>
                                  {assignableAdmins.map((a) => (
                                    <option key={a.id} value={a.id}>
                                      {a.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span>{t.assignedAdminName ?? 'Unassigned'}</span>
                              )}
                            </TableCell>
                            <TableCell className="px-3 py-2.5">
                              <StatusTag status={t.priority} />
                            </TableCell>
                            <TableCell className="px-3 py-2.5 text-[11px] text-slate-600">
                              <p>Start: {t.startDate}</p>
                              <p>Due: {t.dueDate}</p>
                            </TableCell>
                            <TableCell className="px-3 py-2.5">
                              <select
                                value={t.status === 'Overdue' ? 'In Progress' : t.status}
                                onChange={(e) =>
                                  void handleUpdateTask(t.id, {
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
                                <span className="mt-1 inline-block">
                                  <StatusTag status="Overdue" />
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="px-3 py-2.5">
                              {editingTaskNoteId === t.id ? (
                                <div className="flex items-center gap-1">
                                  <Input
                                    value={completionNotesDraft}
                                    onChange={(e) => setCompletionNotesDraft(e.target.value)}
                                    className="h-7 text-xs"
                                    placeholder="Completion notes..."
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                      void handleUpdateTask(t.id, {
                                        completionNotes: completionNotesDraft,
                                      })
                                    }
                                    className="h-7 text-[11px]"
                                  >
                                    Save
                                  </Button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTaskNoteId(t.id);
                                    setCompletionNotesDraft(t.completionNotes ?? '');
                                  }}
                                  className="text-left text-[11px] text-slate-600 hover:text-[#1a73e8] cursor-pointer"
                                >
                                  {t.completionNotes || 'Add note…'}
                                </button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            )}

            {/* TAB 5: CERTIFICATES */}
            <TabsContent value="certificates" className="mt-0">
              <CertificatesPage fixedEventId={event.id} />
            </TabsContent>

            {/* TAB 6: NOTIFICATIONS */}
            {isStaff && (
              <TabsContent value="notifications" className="mt-0 space-y-4">
                <Card className="border-slate-200 shadow-none">
                  <CardHeader className="border-b border-slate-100 pb-3">
                    <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                      <BellRing className="h-4 w-4 text-[#1a73e8]" />
                      Dispatch Event Announcements &amp; Reminders
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-4 text-xs">
                    {event.reminderConfig.lastReminderSentAt && (
                      <p className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-blue-800">
                        Last reminder dispatched at:{' '}
                        <strong>{event.reminderConfig.lastReminderSentAt}</strong>
                      </p>
                    )}

                    <div className="space-y-1.5">
                      <Label>Notification Preset</Label>
                      <select
                        value={reminderKind}
                        onChange={(e) =>
                          setReminderKind(e.target.value as typeof reminderKind)
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                      >
                        <option value="reminder_24h">
                          24-Hour Event Reminder (To Registered Participants)
                        </option>
                        <option value="reminder_2h">
                          2-Hour Starting Soon Reminder (To Registered Participants)
                        </option>
                        <option value="announcement">
                          Event Announcement (To Active Students)
                        </option>
                        <option value="custom_update">
                          Custom Update (To Registered Participants)
                        </option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Optional Custom Subject Override</Label>
                      <Input
                        value={customNotifSubject}
                        onChange={(e) => setCustomNotifSubject(e.target.value)}
                        placeholder={`Leave blank for default "${event.name}" reminder subject`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Optional Custom Message Body</Label>
                      <Textarea
                        rows={4}
                        value={customNotifBody}
                        onChange={(e) => setCustomNotifBody(e.target.value)}
                        placeholder="Schedule adjustments, room updates, checklist reminders..."
                      />
                    </div>

                    <Button
                      type="button"
                      disabled={sendingReminder}
                      onClick={() => void handleSendReminders()}
                      className="gap-1.5 text-xs"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {sendingReminder
                        ? 'Sending Notifications…'
                        : 'Send Event Notification Now'}
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            {/* TAB 7: ACTIVITY HISTORY */}
            {isStaff && (
              <TabsContent value="history" className="mt-0 space-y-5">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <History className="h-4 w-4 text-[#1a73e8]" />
                      Event Audit Timeline ({activities.length})
                    </h4>
                    <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 text-xs">
                      {activities.map((a) => (
                        <div
                          key={a.id}
                          className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5"
                        >
                          <div className="flex justify-between font-medium text-slate-900">
                            <span>
                              {a.actorName} ({a.actorRole}) · {a.action}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">
                              {a.createdAt}
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-600">{a.summary}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Activity className="h-4 w-4 text-[#1a73e8]" />
                      Task Activity History ({taskActivities.length})
                    </h4>
                    <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 text-xs">
                      {taskActivities.length === 0 ? (
                        <p className="text-slate-500">No task activity recorded yet.</p>
                      ) : (
                        taskActivities.map((ta) => (
                          <div
                            key={ta.id}
                            className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5"
                          >
                            <div className="flex justify-between font-medium text-slate-900">
                              <span>
                                {ta.actorName} · {ta.action}
                              </span>
                              <span className="font-mono text-[11px] text-slate-400">
                                {ta.createdAt}
                              </span>
                            </div>
                            <p className="mt-0.5 text-slate-600">
                              {ta.previousValue ? `${ta.previousValue} → ` : ''}
                              {ta.newValue} {ta.note ? `(${ta.note})` : ''}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </TabsContent>
            )}
          </div>
        </Tabs>
      </Card>

      {/* Edit Event Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-5xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Event · {event.eventCode}</DialogTitle>
            <DialogDescription>Modify event details, dates, capacity, or eligibility.</DialogDescription>
          </DialogHeader>
          <CreateEventPage
            existingEvent={event}
            onSaved={() => {
              setEditOpen(false);
              void loadBundle();
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Cancel Event Dialog */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-rose-700">Cancel Event</DialogTitle>
            <DialogDescription>
              Registered students will be notified of cancellation. Provide a clear reason.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Reason for cancellation..."
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCancelOpen(false)}>
              Back
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleLifecycleAction('cancel', cancelReason)}
            >
              Confirm Cancel Event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Admin Manual Add Registration Modal */}
      <Dialog
        open={manualRegOpen}
        onOpenChange={(open) => {
          setManualRegOpen(open);
          if (!open) setPickedManualStudent(null);
        }}
      >
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Register Participant Manually</DialogTitle>
            <DialogDescription>Add an eligible student into {event.eventCode}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <DirectoryPersonPicker
              label="Search Existing Student (Optional Quick Fill)"
              placeholder="Search student by name, roll number, email, or dept..."
              students={state.students}
              selectedHint={pickedManualStudent}
              onSelectStudent={(stu) => {
                setPickedManualStudent(`${stu.name} (${stu.studentId})`);
                setManualRegForm((f) => ({
                  ...f,
                  studentName: stu.name,
                  studentEmail: stu.email,
                  studentRollNumber: stu.studentId,
                  departmentCode: stu.departmentCode,
                  academicYear: stu.year,
                  phone: stu.phone ?? f.phone,
                }));
              }}
              onClear={() => {
                setPickedManualStudent(null);
                setManualRegForm((f) => ({
                  ...f,
                  studentName: '',
                  studentEmail: '',
                  studentRollNumber: '',
                  phone: '',
                }));
              }}
            />
            <Input
              placeholder="Student Full Name"
              value={manualRegForm.studentName}
              onChange={(e) =>
                setManualRegForm((f) => ({ ...f, studentName: e.target.value }))
              }
            />
            <Input
              placeholder="Student Email"
              value={manualRegForm.studentEmail}
              onChange={(e) =>
                setManualRegForm((f) => ({ ...f, studentEmail: e.target.value }))
              }
            />
            <div className="grid grid-cols-3 gap-2">
              <Input
                placeholder="Roll Number (e.g. 24CSE011)"
                value={manualRegForm.studentRollNumber}
                onChange={(e) =>
                  setManualRegForm((f) => ({ ...f, studentRollNumber: e.target.value }))
                }
              />
              <select
                value={manualRegForm.departmentCode}
                onChange={(e) =>
                  setManualRegForm((f) => ({ ...f, departmentCode: e.target.value }))
                }
                className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
              >
                {state.departments.map((d) => (
                  <option key={d.id} value={d.code}>
                    {d.code}
                  </option>
                ))}
              </select>
              <select
                value={manualRegForm.academicYear}
                onChange={(e) =>
                  setManualRegForm((f) => ({
                    ...f,
                    academicYear: Number(e.target.value),
                  }))
                }
                className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
              >
                {[1, 2, 3, 4].map((y) => (
                  <option key={y} value={y}>
                    Year {y}
                  </option>
                ))}
              </select>
            </div>
            <Input
              placeholder="Phone (optional)"
              value={manualRegForm.phone}
              onChange={(e) =>
                setManualRegForm((f) => ({ ...f, phone: e.target.value }))
              }
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setManualRegOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void handleManualRegister()}>
              Add Registration
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Student Registration Modal */}
      <Dialog open={stuRegOpen} onOpenChange={setStuRegOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Registration · {event.name}</DialogTitle>
            <DialogDescription>
              {event.eventDate} · {event.venue}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <Input
              placeholder="Contact Phone Number"
              value={stuPhone}
              onChange={(e) => setStuPhone(e.target.value)}
            />
            {event.customFields.map((cf) => (
              <div key={cf.id} className="space-y-1">
                <Label>
                  {cf.label} {cf.required && '*'}
                </Label>
                <Input
                  value={stuCustomAnswers[cf.id] ?? ''}
                  onChange={(e) =>
                    setStuCustomAnswers((prev) => ({ ...prev, [cf.id]: e.target.value }))
                  }
                  placeholder={cf.placeholder}
                />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setStuRegOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void handleStudentRegister()}>
              Confirm Seat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Task Dialog */}
      <Dialog open={taskOpen} onOpenChange={setTaskOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Event Task</DialogTitle>
            <DialogDescription>Create a tracked milestone for {event.eventCode}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Task Title</Label>
              <Input
                value={taskForm.title}
                onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Confirm Auditorium AV Setup"
              />
            </div>
            <div className="space-y-1">
              <Label>Task Description</Label>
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
                <Label>Assign Admin</Label>
                <select
                  value={taskForm.assignedAdminId}
                  onChange={(e) =>
                    setTaskForm((f) => ({ ...f, assignedAdminId: e.target.value }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="">Unassigned</option>
                  {assignableAdmins.map((a) => (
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
            <Button type="button" variant="outline" onClick={() => setTaskOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void handleCreateTask()}>
              Create Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
