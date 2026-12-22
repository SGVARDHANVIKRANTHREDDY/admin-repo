'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarPlus,
  Eye,
  ImagePlus,
  Plus,
  Rocket,
  Save,
  Trash2,
} from 'lucide-react';
import { PageHeroBanner, StatusTag } from '@/components/common/UiPrimitives';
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
import { useBuildX } from '@/context/BuildXContext';
import type {
  CertificateTemplate,
  EventCategory,
  EventCoordinatorAssignment,
  EventCustomFieldDef,
  EventEligibilityMode,
  EventManagerPermission,
  EventOrganizerType,
  EventRecord,
  EventType,
  OrganizationMember,
  OrganizationRecord,
  UserAccount,
} from '@/types/buildx';

const EVENT_PERMISSION_OPTIONS: Array<{ key: EventManagerPermission; label: string }> = [
  { key: 'edit_event', label: 'Edit Event Details' },
  { key: 'manage_posters', label: 'Manage Posters' },
  { key: 'manage_registrations', label: 'View/Manage Registrations' },
  { key: 'manage_attendance', label: 'Manage Attendance' },
  { key: 'send_emails', label: 'Send Communications' },
  { key: 'generate_certificates', label: 'Generate Certificates' },
  { key: 'view_reports', label: 'View Event Reports' },
];

const EVENT_CATEGORIES: EventCategory[] = [
  'Technical Events',
  'Workshops',
  'Hackathons',
  'Cultural Events',
  'Seminars',
  'Competitions',
  'Sports',
  'Other',
];

const EVENT_TYPES: EventType[] = [
  'College-Level',
  'Branch-Level',
  'Association-Level',
];

export function CreateEventPage({
  existingEvent,
  onSaved,
}: {
  existingEvent?: EventRecord | null;
  onSaved?: (event: EventRecord) => void;
}) {
  const router = useRouter();
  const { state, showToast, refreshState } = useBuildX();
  const posterInputRef = useRef<HTMLInputElement | null>(null);

  const isEdit = Boolean(existingEvent);
  const canCreate = state.currentUser?.role === 'super_admin';

  const [name, setName] = useState(existingEvent?.name ?? '');
  const [description, setDescription] = useState(existingEvent?.description ?? '');
  const [category, setCategory] = useState<EventCategory>(
    existingEvent?.category ?? 'Technical Events',
  );
  const [eventType, setEventType] = useState<EventType>(
    existingEvent?.eventType ?? 'College-Level',
  );
  const [departmentCode, setDepartmentCode] = useState(
    existingEvent?.departmentCode ?? state.departments[0]?.code ?? 'CSE',
  );
  const [organizationId, setOrganizationId] = useState(
    existingEvent?.organizationId ?? '',
  );
  const [associationName, setAssociationName] = useState(
    existingEvent?.associationName ?? '',
  );
  const [eligibilityMode, setEligibilityMode] = useState<EventEligibilityMode>(
    existingEvent?.eligibilityMode ?? 'all',
  );
  const [eligibleDepartments, setEligibleDepartments] = useState<string[]>(
    existingEvent?.eligibleDepartments ?? state.departments.map((d) => d.code),
  );
  const [eligibleBranchesText, setEligibleBranchesText] = useState(
    (existingEvent?.eligibleBranches ?? []).join(', '),
  );
  const [eligibilityNotes, setEligibilityNotes] = useState(
    existingEvent?.eligibilityNotes ?? '',
  );

  const today = new Date().toISOString().slice(0, 10);
  const [eventDate, setEventDate] = useState(existingEvent?.eventDate ?? today);
  const [startTime, setStartTime] = useState(existingEvent?.startTime ?? '09:30');
  const [endTime, setEndTime] = useState(existingEvent?.endTime ?? '16:30');
  const [venue, setVenue] = useState(existingEvent?.venue ?? '');
  const [registrationOpenDate, setRegistrationOpenDate] = useState(
    existingEvent?.registrationOpenDate ?? today,
  );
  const [registrationCloseDate, setRegistrationCloseDate] = useState(
    existingEvent?.registrationCloseDate ?? today,
  );
  const [maxCapacity, setMaxCapacity] = useState(existingEvent?.maxCapacity ?? 120);
  const [requireApproval, setRequireApproval] = useState(
    existingEvent?.requireApproval ?? false,
  );

  const [organizerName, setOrganizerName] = useState(
    existingEvent?.organizerName ?? state.currentUser?.name ?? '',
  );
  const [organizerEmail, setOrganizerEmail] = useState(
    existingEvent?.organizerEmail ??
      state.currentUser?.email ??
      state.settings.general.supportEmail ??
      '',
  );
  const [primaryOrganizerType, setPrimaryOrganizerType] = useState<EventOrganizerType>(
    existingEvent?.primaryOrganizerType ?? 'admin',
  );
  const [primaryOrganizerUserId, setPrimaryOrganizerUserId] = useState<string>(
    existingEvent?.primaryOrganizerUserId ?? '',
  );
  const [primaryOrganizerMemberId, setPrimaryOrganizerMemberId] = useState<string>(
    existingEvent?.primaryOrganizerMemberId ?? '',
  );
  const [coordinators, setCoordinators] = useState<EventCoordinatorAssignment[]>(
    existingEvent?.coordinators ?? [],
  );
  const [orgMembers, setOrgMembers] = useState<OrganizationMember[]>([]);
  const [assignableCoordinators, setAssignableCoordinators] = useState<UserAccount[]>([]);
  const [contactInfo, setContactInfo] = useState(
    existingEvent?.contactInfo ?? state.currentUser?.phone ?? '',
  );
  const [instructions, setInstructions] = useState(existingEvent?.instructions ?? '');

  const [posterUrl, setPosterUrl] = useState(existingEvent?.posterUrl ?? '');
  const [posterFileName, setPosterFileName] = useState(existingEvent?.posterFileName ?? '');
  const [uploadingPoster, setUploadingPoster] = useState(false);

  const [assignedAdminIds, setAssignedAdminIds] = useState<string[]>(
    existingEvent?.assignedAdminIds ?? [],
  );
  const [certRule, setCertRule] = useState<'present_only' | 'registered_or_present'>(
    existingEvent?.certificateEligibilityRule ?? 'present_only',
  );
  const [defaultTemplateId, setDefaultTemplateId] = useState(
    existingEvent?.defaultCertificateTemplateId ?? '',
  );
  const [customFields, setCustomFields] = useState<EventCustomFieldDef[]>(
    existingEvent?.customFields ?? [],
  );
  const [hours24, setHours24] = useState(existingEvent?.reminderConfig?.hours24 ?? true);
  const [hours2, setHours2] = useState(existingEvent?.reminderConfig?.hours2 ?? true);
  const [onRegOpen, setOnRegOpen] = useState(
    existingEvent?.reminderConfig?.onRegistrationOpen ?? true,
  );

  const [assignableAdmins, setAssignableAdmins] = useState<UserAccount[]>([]);
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationRecord[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const departmentsRef = useRef(state.departments);
  useEffect(() => {
    departmentsRef.current = state.departments;
  }, [state.departments]);

  useEffect(() => {
    void (async () => {
      const [evRes, certRes, orgRes] = await Promise.all([
        fetch('/api/events', { cache: 'no-store' }),
        fetch('/api/certificates/templates', { cache: 'no-store' }),
        fetch('/api/organizations', { cache: 'no-store' }),
      ]);
      if (evRes.ok) {
        const data = (await evRes.json()) as {
          assignableAdmins?: UserAccount[];
          assignableCoordinators?: UserAccount[];
        };
        setAssignableAdmins(data.assignableAdmins ?? []);
        setAssignableCoordinators(data.assignableCoordinators ?? data.assignableAdmins ?? []);
      }
      if (certRes.ok) {
        const data = (await certRes.json()) as { templates?: CertificateTemplate[] };
        setTemplates(Array.isArray(data.templates) ? data.templates : []);
      }
      if (orgRes.ok) {
        const data = (await orgRes.json()) as { organizations?: OrganizationRecord[] };
        const orgList = data.organizations ?? [];
        setOrganizations(orgList);
        if (!existingEvent && typeof window !== 'undefined') {
          const prefillOrgId = new URLSearchParams(window.location.search).get('org');
          if (prefillOrgId) {
            const matched = orgList.find((o) => o.id === prefillOrgId);
            if (matched) {
              setEventType('Association-Level');
              setOrganizationId(matched.id);
              setAssociationName(matched.name);
              const matchedDept = departmentsRef.current.find((d) =>
                matched.departmentScope.toUpperCase().includes(d.code),
              );
              if (matchedDept) {
                setDepartmentCode(matchedDept.code);
              }
            }
          }
        }
      }
    })();
  }, [existingEvent]);

  const handleUploadPoster = async (file: File) => {
    setUploadingPoster(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/events/poster', { method: 'POST', body: formData });
      const data = (await res.json()) as {
        posterUrl?: string;
        fileName?: string;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error ?? 'Poster upload failed.', 'error');
        return;
      }
      setPosterUrl(data.posterUrl ?? '');
      setPosterFileName(data.fileName ?? file.name);
      showToast('Event poster uploaded securely.', 'success');
    } finally {
      setUploadingPoster(false);
    }
  };

  const toggleDept = (code: string) => {
    setEligibleDepartments((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const toggleAdmin = (id: string) => {
    setAssignedAdminIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const addCustomField = () => {
    setCustomFields((prev) => [
      ...prev,
      {
        id: `cf-${Date.now()}`,
        label: '',
        required: false,
        placeholder: '',
      },
    ]);
  };

  useEffect(() => {
    let active = true;
    if (!organizationId) {
      Promise.resolve().then(() => {
        if (active) setOrgMembers([]);
      });
      return () => {
        active = false;
      };
    }
    fetch(`/api/organizations/${encodeURIComponent(organizationId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { members?: OrganizationMember[] } | null) => {
        if (!active || !data?.members) return;
        setOrgMembers(
          data.members.filter((m) => m.status !== 'Removed' && m.approvalStatus === 'Approved'),
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [organizationId]);

  const handleSubmit = async (publishNow: boolean) => {
    setSubmitting(true);
    try {
      const payload = {
        name,
        description,
        category,
        eventType,
        departmentCode: departmentCode || undefined,
        eligibleDepartments:
          eligibilityMode === 'all' ? [] : eligibleDepartments,
        organizationId: organizationId || undefined,
        associationName: associationName.trim() || undefined,
        eligibleBranches: eligibleBranchesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        eligibilityMode,
        eligibilityNotes: eligibilityNotes.trim() || undefined,
        posterUrl: posterUrl || undefined,
        posterFileName: posterFileName || undefined,
        eventDate,
        startTime,
        endTime,
        venue,
        registrationOpenDate,
        registrationCloseDate,
        maxCapacity: Number(maxCapacity),
        requireApproval,
        organizerName,
        organizerEmail,
        primaryOrganizerType,
        primaryOrganizerUserId: primaryOrganizerUserId || undefined,
        primaryOrganizerMemberId: primaryOrganizerMemberId || undefined,
        coordinators,
        contactInfo,
        instructions: instructions.trim() || undefined,
        assignedAdminIds,
        certificateEligibilityRule: certRule,
        defaultCertificateTemplateId: defaultTemplateId || undefined,
        customFields: customFields.filter((f) => f.label.trim().length > 0),
        reminderConfig: {
          hours24,
          hours2,
          onRegistrationOpen: onRegOpen,
        },
        publishNow,
      };

      const res = await fetch(
        isEdit ? `/api/events/${encodeURIComponent(existingEvent!.id)}` : '/api/events',
        {
          method: isEdit ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json()) as { event?: EventRecord; error?: string };
      if (!res.ok || !data.event) {
        showToast(data.error ?? 'Failed to save event.', 'error');
        return;
      }

      if (isEdit && publishNow && data.event.status === 'Draft') {
        await fetch(`/api/events/${encodeURIComponent(data.event.id)}/publish`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'publish' }),
        });
      }

      showToast(
        isEdit
          ? `Event ${data.event.eventCode} updated.`
          : publishNow
            ? `Event ${data.event.eventCode} created & published.`
            : `Event ${data.event.eventCode} saved as Draft.`,
        'success',
      );
      await refreshState();
      if (onSaved) {
        onSaved(data.event);
      } else {
        router.push(`/events/${data.event.id}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!isEdit && !canCreate) {
    return (
      <div className="space-y-5">
        <PageHeroBanner
          title="Create Event"
          description="Only authorized Super Admin accounts can create and publish new BuildX events."
          icon={CalendarPlus}
          backLabel="Back to All Events"
          onBack={() => router.push('/events')}
          illustrationSrc="/assets/campus_building_wide.png"
        />
        <Card className="p-6 text-xs text-slate-600">
          Your role ({state.currentUser?.role}) does not include permission to create events.
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!isEdit && (
        <PageHeroBanner
          title="Create Institutional Event"
          description="Configure college-level, branch-level, or association-level events with independent registration dates, eligibility targeting, custom forms, team assignments, and certificate rules."
          icon={CalendarPlus}
          backLabel="Back to All Events"
          onBack={() => router.push('/events')}
          illustrationSrc="/assets/campus_building_wide.png"
          actions={
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPreviewOpen(true)}
                className="gap-1.5 bg-white text-xs"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview Event
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => void handleSubmit(false)}
                className="gap-1.5 bg-white text-xs"
              >
                <Save className="h-3.5 w-3.5" />
                Save as Draft
              </Button>
              <Button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit(true)}
                className="gap-1.5 text-xs"
              >
                <Rocket className="h-3.5 w-3.5" />
                Publish Event
              </Button>
            </div>
          }
        />
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Main Form */}
        <div className="xl:col-span-8 space-y-5">
          <Card className="border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-sm font-semibold text-slate-900">
                1. Core Event Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-4 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="evt-name">Event Name</Label>
                <Input
                  id="evt-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. BuildX National Robotics & IoT Hackathon 2026"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="evt-desc">Event Description</Label>
                <Textarea
                  id="evt-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Agenda, objectives, problem tracks, and key takeaways..."
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Event Category</Label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as EventCategory)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    {EVENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>Event Type</Label>
                  <select
                    value={eventType}
                    onChange={(e) => {
                      const next = e.target.value as EventType;
                      setEventType(next);
                      if (next === 'College-Level') setEligibilityMode('all');
                      else if (next === 'Branch-Level') setEligibilityMode('departments');
                      else setEligibilityMode('branches_associations');
                    }}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    {EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>Organizing Department</Label>
                  <select
                    value={departmentCode}
                    onChange={(e) => setDepartmentCode(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">Central / Institution-wide</option>
                    {state.departments.map((d) => (
                      <option key={d.id} value={d.code}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="evt-org-select">Associated Organization (Authoritative Link)</Label>
                  <select
                    id="evt-org-select"
                    value={organizationId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setOrganizationId(nextId);
                      const org = organizations.find((o) => o.id === nextId);
                      if (org) {
                        setAssociationName(org.name);
                        const matchedDept = state.departments.find((d) =>
                          org.departmentScope.toUpperCase().includes(d.code),
                        );
                        if (matchedDept) {
                          setDepartmentCode(matchedDept.code);
                        }
                      }
                    }}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">Central / No Organization Link</option>
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.code} — {org.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="evt-assoc">Association / Sub-Unit Label</Label>
                  <Input
                    id="evt-assoc"
                    value={associationName}
                    onChange={(e) => setAssociationName(e.target.value)}
                    placeholder="e.g. Google Developer Groups / IEEE Chapter"
                  />
                </div>
              </div>

              {/* Poster / Banner Upload */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Label className="text-xs font-medium">Event Poster / Banner</Label>
                    <p className="text-[11px] text-slate-500">
                      Upload a PNG/JPG/WEBP event banner stored privately on BuildX.
                    </p>
                  </div>
                  <input
                    ref={posterInputRef}
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadPoster(f);
                      e.target.value = '';
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={uploadingPoster}
                    onClick={() => posterInputRef.current?.click()}
                    className="gap-1.5 bg-white text-xs"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {uploadingPoster ? 'Uploading…' : posterFileName || 'Upload Poster'}
                  </Button>
                </div>
                {posterUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={posterUrl}
                    alt="Event Poster"
                    className="mt-2 h-36 w-full rounded-lg object-cover border border-slate-200"
                  />
                )}
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-800">
                    Event Coordinators &amp; Scoped Permissions
                  </Label>
                  <select
                    value=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      const m = orgMembers.find((x) => x.id === val);
                      const u = assignableCoordinators.find((x) => x.id === val);
                      const picked = m
                        ? {
                            id: `ec-${m.id}`,
                            userId: m.userId,
                            memberId: m.id,
                            name: m.name,
                            email: m.email,
                            roleLabel: m.designation ?? m.leadershipRole,
                            organizerType: (
                              m.leadershipRole === 'Main Lead'
                                ? 'main_lead'
                                : m.leadershipRole === 'Co-Lead'
                                  ? 'co_lead'
                                  : m.leadershipRole === 'Domain Lead'
                                    ? 'domain_lead'
                                    : 'executive_member'
                            ) as EventOrganizerType,
                          }
                        : u
                          ? {
                              id: `ec-${u.id}`,
                              userId: u.id,
                              name: u.name,
                              email: u.email,
                              roleLabel: u.title || u.role,
                              organizerType: (
                                u.role === 'organization_lead'
                                  ? 'main_lead'
                                  : u.role === 'domain_lead'
                                    ? 'domain_lead'
                                    : 'admin'
                              ) as EventOrganizerType,
                            }
                          : null;
                      if (!picked) return;
                      if (coordinators.some((c) => c.email.toLowerCase() === picked.email.toLowerCase())) {
                        return;
                      }
                      setCoordinators((prev) => [
                        ...prev,
                        {
                          ...picked,
                          permissions: ['manage_registrations', 'manage_attendance', 'view_reports'],
                        },
                      ]);
                    }}
                    className="h-7 rounded border border-slate-200 bg-white px-2 text-[11px]"
                  >
                    <option value="">+ Add Coordinator…</option>
                    {orgMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.leadershipRole})
                      </option>
                    ))}
                    {assignableCoordinators.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>

                {coordinators.map((coord) => (
                  <div
                    key={coord.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{coord.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {coord.roleLabel} · {coord.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setCoordinators((prev) => prev.filter((c) => c.id !== coord.id))
                        }
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {EVENT_PERMISSION_OPTIONS.map((perm) => {
                        const active = coord.permissions.includes(perm.key);
                        return (
                          <label
                            key={perm.key}
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] cursor-pointer ${
                              active
                                ? 'border-blue-300 bg-blue-50 text-blue-700 font-medium'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() =>
                                setCoordinators((prev) =>
                                  prev.map((c) =>
                                    c.id !== coord.id
                                      ? c
                                      : {
                                          ...c,
                                          permissions: active
                                            ? c.permissions.filter((p) => p !== perm.key)
                                            : [...c.permissions, perm.key],
                                        },
                                  ),
                                )
                              }
                            />
                            {perm.label}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-sm font-semibold text-slate-900">
                2. Schedule, Venue &amp; Registration Window
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-4 text-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="evt-date">Event Date</Label>
                  <Input
                    id="evt-date"
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="evt-start">Start Time</Label>
                  <Input
                    id="evt-start"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="evt-end">End Time</Label>
                  <Input
                    id="evt-end"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="evt-venue">Venue / Auditorium / Lab</Label>
                <Input
                  id="evt-venue"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="e.g. Main Innovation Auditorium, Block A"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-open">Registration Opens</Label>
                  <Input
                    id="reg-open"
                    type="date"
                    value={registrationOpenDate}
                    onChange={(e) => setRegistrationOpenDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-close">Registration Closes</Label>
                  <Input
                    id="reg-close"
                    type="date"
                    value={registrationCloseDate}
                    onChange={(e) => setRegistrationCloseDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="max-cap">Maximum Capacity</Label>
                  <Input
                    id="max-cap"
                    type="number"
                    min={1}
                    max={50000}
                    value={maxCapacity}
                    onChange={(e) => setMaxCapacity(Number(e.target.value) || 1)}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireApproval}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                />
                <span>
                  Require administrator approval before student registrations are Confirmed
                </span>
              </label>
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-800">
                    Event Coordinators &amp; Scoped Permissions
                  </Label>
                  <select
                    value=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      const m = orgMembers.find((x) => x.id === val);
                      const u = assignableCoordinators.find((x) => x.id === val);
                      const picked = m
                        ? {
                            id: `ec-${m.id}`,
                            userId: m.userId,
                            memberId: m.id,
                            name: m.name,
                            email: m.email,
                            roleLabel: m.designation ?? m.leadershipRole,
                            organizerType: (
                              m.leadershipRole === 'Main Lead'
                                ? 'main_lead'
                                : m.leadershipRole === 'Co-Lead'
                                  ? 'co_lead'
                                  : m.leadershipRole === 'Domain Lead'
                                    ? 'domain_lead'
                                    : 'executive_member'
                            ) as EventOrganizerType,
                          }
                        : u
                          ? {
                              id: `ec-${u.id}`,
                              userId: u.id,
                              name: u.name,
                              email: u.email,
                              roleLabel: u.title || u.role,
                              organizerType: (
                                u.role === 'organization_lead'
                                  ? 'main_lead'
                                  : u.role === 'domain_lead'
                                    ? 'domain_lead'
                                    : 'admin'
                              ) as EventOrganizerType,
                            }
                          : null;
                      if (!picked) return;
                      if (coordinators.some((c) => c.email.toLowerCase() === picked.email.toLowerCase())) {
                        return;
                      }
                      setCoordinators((prev) => [
                        ...prev,
                        {
                          ...picked,
                          permissions: ['manage_registrations', 'manage_attendance', 'view_reports'],
                        },
                      ]);
                    }}
                    className="h-7 rounded border border-slate-200 bg-white px-2 text-[11px]"
                  >
                    <option value="">+ Add Coordinator…</option>
                    {orgMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.leadershipRole})
                      </option>
                    ))}
                    {assignableCoordinators.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>

                {coordinators.map((coord) => (
                  <div
                    key={coord.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{coord.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {coord.roleLabel} · {coord.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setCoordinators((prev) => prev.filter((c) => c.id !== coord.id))
                        }
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {EVENT_PERMISSION_OPTIONS.map((perm) => {
                        const active = coord.permissions.includes(perm.key);
                        return (
                          <label
                            key={perm.key}
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] cursor-pointer ${
                              active
                                ? 'border-blue-300 bg-blue-50 text-blue-700 font-medium'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() =>
                                setCoordinators((prev) =>
                                  prev.map((c) =>
                                    c.id !== coord.id
                                      ? c
                                      : {
                                          ...c,
                                          permissions: active
                                            ? c.permissions.filter((p) => p !== perm.key)
                                            : [...c.permissions, perm.key],
                                        },
                                  ),
                                )
                              }
                            />
                            {perm.label}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-sm font-semibold text-slate-900">
                3. Registration Eligibility &amp; Custom Registration Form Fields
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-4 text-xs">
              <div className="space-y-1.5">
                <Label>Audience Eligibility Scope</Label>
                <select
                  value={eligibilityMode}
                  onChange={(e) =>
                    setEligibilityMode(e.target.value as EventEligibilityMode)
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="all">College-Wide (All Eligible BuildX Students)</option>
                  <option value="departments">Selected Departments Only</option>
                  <option value="branches_associations">
                    Selected Branches / Associations
                  </option>
                </select>
              </div>

              {eligibilityMode !== 'all' && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div>
                    <Label className="text-[11px] text-slate-600">
                      Eligible Departments
                    </Label>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {state.departments.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => toggleDept(d.code)}
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                            eligibleDepartments.includes(d.code)
                              ? 'border-[#1a73e8] bg-[#e6f0ff] text-[#1d4ed8]'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {d.code}
                        </button>
                      ))}
                    </div>
                  </div>
                  {eligibilityMode === 'branches_associations' && (
                    <div className="space-y-1">
                      <Label className="text-[11px] text-slate-600">
                        Branches (comma-separated)
                      </Label>
                      <Input
                        value={eligibleBranchesText}
                        onChange={(e) => setEligibleBranchesText(e.target.value)}
                        placeholder="e.g. CSE, IT, AI&DS, ECE"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="elig-notes">Eligibility Guidelines</Label>
                <Input
                  id="elig-notes"
                  value={eligibilityNotes}
                  onChange={(e) => setEligibilityNotes(e.target.value)}
                  placeholder="e.g. Open to 2nd, 3rd, and 4th year students with valid institutional ID."
                />
              </div>

              {/* Custom Form Fields Builder */}
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Configurable Registration Questions
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Collect team names, problem tracks, laptop/dietary notes, or GitHub URLs during student registration.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={addCustomField}
                    className="h-8 gap-1 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Field
                  </Button>
                </div>

                {customFields.map((cf, idx) => (
                  <div
                    key={cf.id}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 sm:grid-cols-12 sm:items-center"
                  >
                    <Input
                      value={cf.label}
                      onChange={(e) =>
                        setCustomFields((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Field label (e.g. Team Name)"
                      className="sm:col-span-5 h-8 bg-white text-xs"
                    />
                    <Input
                      value={cf.placeholder ?? ''}
                      onChange={(e) =>
                        setCustomFields((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, placeholder: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Placeholder hint"
                      className="sm:col-span-4 h-8 bg-white text-xs"
                    />
                    <label className="sm:col-span-2 inline-flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cf.required}
                        onChange={(e) =>
                          setCustomFields((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, required: e.target.checked } : item,
                            ),
                          )
                        }
                      />
                      Required
                    </label>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      onClick={() =>
                        setCustomFields((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="sm:col-span-1 text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Organizers, Admins, Certificates, Reminders */}
        <div className="xl:col-span-4 space-y-5">
          <Card className="border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-sm font-semibold text-slate-900">
                4. Organizer &amp; Contact Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-4 text-xs">
              <div className="space-y-1">
                <Label>Primary Organizer Role Type</Label>
                <select
                  value={primaryOrganizerType}
                  onChange={(e) => setPrimaryOrganizerType(e.target.value as EventOrganizerType)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="main_lead">Organization Main Lead</option>
                  <option value="co_lead">Organization Co-Lead</option>
                  <option value="domain_lead">Domain Lead</option>
                  <option value="executive_member">Executive Member</option>
                  <option value="admin">Faculty / Admin Coordinator</option>
                  <option value="custom">Custom Organizer</option>
                </select>
              </div>
              {(orgMembers.length > 0 || assignableCoordinators.length > 0) && (
                <div className="space-y-1">
                  <Label>Select Quick Organizer from Roster</Label>
                  <select
                    value={primaryOrganizerMemberId || primaryOrganizerUserId}
                    onChange={(e) => {
                      const val = e.target.value;
                      const m = orgMembers.find((x) => x.id === val);
                      if (m) {
                        setPrimaryOrganizerMemberId(m.id);
                        setPrimaryOrganizerUserId(m.userId ?? '');
                        setOrganizerName(m.name);
                        setOrganizerEmail(m.email);
                        const mappedType: EventOrganizerType =
                          m.leadershipRole === 'Main Lead'
                            ? 'main_lead'
                            : m.leadershipRole === 'Co-Lead'
                              ? 'co_lead'
                              : m.leadershipRole === 'Domain Lead'
                                ? 'domain_lead'
                                : 'executive_member';
                        setPrimaryOrganizerType(mappedType);
                        return;
                      }
                      const u = assignableCoordinators.find((x) => x.id === val);
                      if (u) {
                        setPrimaryOrganizerUserId(u.id);
                        setPrimaryOrganizerMemberId('');
                        setOrganizerName(u.name);
                        setOrganizerEmail(u.email);
                        setPrimaryOrganizerType(
                          u.role === 'organization_lead'
                            ? 'main_lead'
                            : u.role === 'domain_lead'
                              ? 'domain_lead'
                              : 'admin',
                        );
                      }
                    }}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  >
                    <option value="">-- Enter Manually Below --</option>
                    {orgMembers.length > 0 && (
                      <optgroup label="Selected Organization Roster">
                        {orgMembers.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.leadershipRole}
                            {m.domainName ? ` · ${m.domainName}` : ''})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Platform Coordinators & Admins">
                      {assignableCoordinators.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.role.replace('_', ' ')})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
              )}
              <div className="space-y-1">
                <Label>Organizer Name</Label>
                <Input
                  value={organizerName}
                  onChange={(e) => setOrganizerName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Organizer Email</Label>
                <Input
                  value={organizerEmail}
                  onChange={(e) => setOrganizerEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Event Contact Info</Label>
                <Input
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Participant Instructions</Label>
                <Textarea
                  rows={3}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Carry ID card, arrive 15 mins prior..."
                />
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-800">
                    Event Coordinators &amp; Scoped Permissions
                  </Label>
                  <select
                    value=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      const m = orgMembers.find((x) => x.id === val);
                      const u = assignableCoordinators.find((x) => x.id === val);
                      const picked = m
                        ? {
                            id: `ec-${m.id}`,
                            userId: m.userId,
                            memberId: m.id,
                            name: m.name,
                            email: m.email,
                            roleLabel: m.designation ?? m.leadershipRole,
                            organizerType: (
                              m.leadershipRole === 'Main Lead'
                                ? 'main_lead'
                                : m.leadershipRole === 'Co-Lead'
                                  ? 'co_lead'
                                  : m.leadershipRole === 'Domain Lead'
                                    ? 'domain_lead'
                                    : 'executive_member'
                            ) as EventOrganizerType,
                          }
                        : u
                          ? {
                              id: `ec-${u.id}`,
                              userId: u.id,
                              name: u.name,
                              email: u.email,
                              roleLabel: u.title || u.role,
                              organizerType: (
                                u.role === 'organization_lead'
                                  ? 'main_lead'
                                  : u.role === 'domain_lead'
                                    ? 'domain_lead'
                                    : 'admin'
                              ) as EventOrganizerType,
                            }
                          : null;
                      if (!picked) return;
                      if (coordinators.some((c) => c.email.toLowerCase() === picked.email.toLowerCase())) {
                        return;
                      }
                      setCoordinators((prev) => [
                        ...prev,
                        {
                          ...picked,
                          permissions: ['manage_registrations', 'manage_attendance', 'view_reports'],
                        },
                      ]);
                    }}
                    className="h-7 rounded border border-slate-200 bg-white px-2 text-[11px]"
                  >
                    <option value="">+ Add Coordinator…</option>
                    {orgMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.leadershipRole})
                      </option>
                    ))}
                    {assignableCoordinators.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>

                {coordinators.map((coord) => (
                  <div
                    key={coord.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{coord.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {coord.roleLabel} · {coord.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setCoordinators((prev) => prev.filter((c) => c.id !== coord.id))
                        }
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {EVENT_PERMISSION_OPTIONS.map((perm) => {
                        const active = coord.permissions.includes(perm.key);
                        return (
                          <label
                            key={perm.key}
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] cursor-pointer ${
                              active
                                ? 'border-blue-300 bg-blue-50 text-blue-700 font-medium'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() =>
                                setCoordinators((prev) =>
                                  prev.map((c) =>
                                    c.id !== coord.id
                                      ? c
                                      : {
                                          ...c,
                                          permissions: active
                                            ? c.permissions.filter((p) => p !== perm.key)
                                            : [...c.permissions, perm.key],
                                        },
                                  ),
                                )
                              }
                            />
                            {perm.label}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-sm font-semibold text-slate-900">
                5. Assigned Administrators
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 pt-4 text-xs">
              <p className="text-[11px] text-slate-500">
                Assigned admins gain access to manage registrations, attendance, and certificates for this event.
              </p>
              {assignableAdmins.map((adm) => (
                <label
                  key={adm.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 cursor-pointer hover:bg-slate-50"
                >
                  <div>
                    <p className="font-medium text-slate-900">{adm.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {adm.email} · {adm.departmentCode || 'All'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={assignedAdminIds.includes(adm.id)}
                    onChange={() => toggleAdmin(adm.id)}
                  />
                </label>
              ))}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-800">
                    Event Coordinators &amp; Scoped Permissions
                  </Label>
                  <select
                    value=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      const m = orgMembers.find((x) => x.id === val);
                      const u = assignableCoordinators.find((x) => x.id === val);
                      const picked = m
                        ? {
                            id: `ec-${m.id}`,
                            userId: m.userId,
                            memberId: m.id,
                            name: m.name,
                            email: m.email,
                            roleLabel: m.designation ?? m.leadershipRole,
                            organizerType: (
                              m.leadershipRole === 'Main Lead'
                                ? 'main_lead'
                                : m.leadershipRole === 'Co-Lead'
                                  ? 'co_lead'
                                  : m.leadershipRole === 'Domain Lead'
                                    ? 'domain_lead'
                                    : 'executive_member'
                            ) as EventOrganizerType,
                          }
                        : u
                          ? {
                              id: `ec-${u.id}`,
                              userId: u.id,
                              name: u.name,
                              email: u.email,
                              roleLabel: u.title || u.role,
                              organizerType: (
                                u.role === 'organization_lead'
                                  ? 'main_lead'
                                  : u.role === 'domain_lead'
                                    ? 'domain_lead'
                                    : 'admin'
                              ) as EventOrganizerType,
                            }
                          : null;
                      if (!picked) return;
                      if (coordinators.some((c) => c.email.toLowerCase() === picked.email.toLowerCase())) {
                        return;
                      }
                      setCoordinators((prev) => [
                        ...prev,
                        {
                          ...picked,
                          permissions: ['manage_registrations', 'manage_attendance', 'view_reports'],
                        },
                      ]);
                    }}
                    className="h-7 rounded border border-slate-200 bg-white px-2 text-[11px]"
                  >
                    <option value="">+ Add Coordinator…</option>
                    {orgMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.leadershipRole})
                      </option>
                    ))}
                    {assignableCoordinators.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>

                {coordinators.map((coord) => (
                  <div
                    key={coord.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{coord.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {coord.roleLabel} · {coord.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setCoordinators((prev) => prev.filter((c) => c.id !== coord.id))
                        }
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {EVENT_PERMISSION_OPTIONS.map((perm) => {
                        const active = coord.permissions.includes(perm.key);
                        return (
                          <label
                            key={perm.key}
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] cursor-pointer ${
                              active
                                ? 'border-blue-300 bg-blue-50 text-blue-700 font-medium'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() =>
                                setCoordinators((prev) =>
                                  prev.map((c) =>
                                    c.id !== coord.id
                                      ? c
                                      : {
                                          ...c,
                                          permissions: active
                                            ? c.permissions.filter((p) => p !== perm.key)
                                            : [...c.permissions, perm.key],
                                        },
                                  ),
                                )
                              }
                            />
                            {perm.label}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-sm font-semibold text-slate-900">
                6. Certificates &amp; Notifications
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-4 text-xs">
              <div className="space-y-1">
                <Label>Certificate Eligibility Rule</Label>
                <select
                  value={certRule}
                  onChange={(e) =>
                    setCertRule(e.target.value as 'present_only' | 'registered_or_present')
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="present_only">Marked Present Only (Recommended)</option>
                  <option value="registered_or_present">
                    Confirmed Registrations &amp; Present
                  </option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Default Certificate Template</Label>
                <select
                  value={defaultTemplateId}
                  onChange={(e) => setDefaultTemplateId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="">Select later during issuance</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2 border-t border-slate-100 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onRegOpen}
                    onChange={(e) => setOnRegOpen(e.target.checked)}
                  />
                  Notify eligible students on publish
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hours24}
                    onChange={(e) => setHours24(e.target.checked)}
                  />
                  Enable 24-hour reminder preset
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hours2}
                    onChange={(e) => setHours2(e.target.checked)}
                  />
                  Enable 2-hour reminder preset
                </label>
              </div>
            </CardContent>
          </Card>

          {isEdit && (
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit(false)}
                className="w-full gap-1.5 text-xs"
              >
                <Save className="h-3.5 w-3.5" />
                Save Event Changes
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Preview Event Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{name || 'Untitled BuildX Event'}</DialogTitle>
            <DialogDescription>
              {eventType} · {category} · {venue || 'Venue TBD'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <StatusTag status="Draft" />
              <span className="rounded-full border border-slate-200 px-2.5 py-0.5 text-slate-600">
                Date: {eventDate} ({startTime} - {endTime})
              </span>
              <span className="rounded-full border border-slate-200 px-2.5 py-0.5 text-slate-600">
                Capacity: {maxCapacity}
              </span>
            </div>
            <p className="whitespace-pre-wrap text-slate-700">
              {description || 'No description provided yet.'}
            </p>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p>
                <strong>Registration Window:</strong> {registrationOpenDate} to{' '}
                {registrationCloseDate}
              </p>
              <p>
                <strong>Organizer:</strong> {organizerName} ({organizerEmail})
              </p>
              {instructions && (
                <p>
                  <strong>Instructions:</strong> {instructions}
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPreviewOpen(false)}>
              Close Preview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
