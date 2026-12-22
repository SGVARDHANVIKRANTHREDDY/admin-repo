import 'server-only';

import crypto from 'node:crypto';
import type { CreateOrUpdateEventInput } from '@/lib/events';
import { dispatchPersonalizedEmailItems } from '@/lib/email-transport';
import {
  canCreateOrPublishEvent,
  canManageEvent,
  canManageEventRegistrationsAndAttendance,
  canManageEventTasks,
  canViewEvent,
} from '@/lib/permissions';
import { enqueueEmailOutboxRows } from '@/lib/supabase/outbox';
import {
  EVENT_EXTENSIONS_SETTINGS_KEY,
  listEventActivitiesFromSupabase,
  listEventRegistrationsFromSupabase,
  listEventsFromSupabase,
  listEventTaskActivitiesFromSupabase,
  listEventTasksFromSupabase,
  readEventExtensionsStore,
  type EventExtensionsStore,
} from '@/lib/queries/events';
import { loadSupabaseBuildXState } from '@/lib/queries/supabase-state';
import { appendBuildXNotificationAndAuditInSupabaseAction } from '@/lib/actions/supabase-state';
import { findSupabaseAuthUserByEmail } from '@/lib/supabase/auth';
import { hasSupabaseAdminEnv } from '@/lib/supabase/env';
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server';
import type {
  CertificateCategory,
  EventActivityLog,
  EventAttendanceStatus,
  EventRecord,
  EventRegistration,
  EventRegistrationStatus,
  EventStatus,
  EventSummaryStats,
  EventTask,
  EventTaskActivity,
  EventTaskPriority,
  EventTaskStatus,
  UserAccount,
} from '@/types/buildx';
import type { Database, Json } from '@/types/database';

function toDbEventStatus(status: EventStatus | undefined): string {
  switch (status) {
    case 'Published':
      return 'published';
    case 'Ongoing':
      return 'ongoing';
    case 'Completed':
      return 'completed';
    case 'Cancelled':
      return 'cancelled';
    case 'Archived':
      return 'archived';
    default:
      return 'draft';
  }
}

function toDbRegistrationStatus(status: EventRegistrationStatus): string {
  switch (status) {
    case 'Pending Approval':
      return 'pending';
    case 'Rejected':
      return 'rejected';
    case 'Cancelled':
      return 'cancelled';
    default:
      return 'registered';
  }
}

function toDbAttendanceStatus(status: EventAttendanceStatus): string {
  switch (status) {
    case 'Present':
      return 'present';
    case 'Absent':
      return 'absent';
    default:
      return 'unmarked';
  }
}

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${base || 'event'}-${suffix}`;
}

function buildIsoTimestamp(dateStr: string, timeStr: string | undefined, fallbackTime: string): string {
  const datePart = (dateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const timePart = (timeStr || fallbackTime).slice(0, 5);
  return `${datePart}T${timePart}:00Z`;
}

async function writeEventExtensionsStore(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  store: EventExtensionsStore,
  actorId?: string,
): Promise<void> {
  await supabase.from('buildx_platform_settings').upsert(
    {
      setting_key: EVENT_EXTENSIONS_SETTINGS_KEY,
      setting_value: store as unknown as NonNullable<Json>,
      updated_by: actorId ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'setting_key' },
  );
}

async function resolveDepartmentId(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  departmentCode?: string,
  eligibleDepartments?: string[],
): Promise<string | null> {
  const targetCode = departmentCode || eligibleDepartments?.[0];
  if (!targetCode || targetCode === 'ALL') return null;
  const { data } = await supabase
    .from('departments')
    .select('id')
    .ilike('department_code', targetCode.trim())
    .maybeSingle();
  return data?.id ?? null;
}

export async function getEventByIdSupabaseAction(
  eventId: string,
  viewer?: UserAccount,
): Promise<EventRecord | null> {
  const fallbackViewer: UserAccount = viewer ?? {
    id: 'system-reader',
    name: 'BuildX System',
    email: 'system@buildx.svce.ac.in',
    role: 'super_admin',
    active: true,
    createdAt: new Date().toISOString(),
  };
  const events = await listEventsFromSupabase(fallbackViewer);
  return events.find((e) => e.id === eventId || e.eventCode === eventId) ?? null;
}

export async function getEventSummaryStatsSupabaseAction(
  user: UserAccount,
): Promise<EventSummaryStats> {
  const [events, allTasks] = await Promise.all([
    listEventsFromSupabase(user),
    listEventTasksFromSupabase(),
  ]);
  const visibleEventIds = new Set(events.map((e) => e.id));
  const visibleTasks = allTasks.filter((t) => visibleEventIds.has(t.eventId));
  const today = new Date().toISOString().slice(0, 10);
  const openTasks = visibleTasks.filter((t) => t.status !== 'Completed').length;
  const overdueTasks = visibleTasks.filter(
    (t) => t.status !== 'Completed' && t.dueDate && t.dueDate < today,
  ).length;
  const registrationsTotal = events.reduce((acc, e) => acc + (e.registrationCount ?? 0), 0);
  const certsIssued = events.reduce((acc, e) => acc + (e.certificatesIssuedCount ?? 0), 0);
  const published = events.filter((e) => e.status === 'Published' || e.status === 'Ongoing').length;
  const completed = events.filter((e) => e.status === 'Completed').length;
  const cancelled = events.filter((e) => e.status === 'Cancelled').length;
  const upcoming = events.filter((e) => e.status === 'Published').length;

  return {
    totalEvents: events.length,
    upcomingEvents: upcoming,
    publishedEvents: published,
    activeRegistrations: registrationsTotal,
    completedEvents: completed,
    cancelledEvents: cancelled,
    openTasks,
    overdueTasks,
    certificatesIssued: certsIssued,
  };
}

export async function createEventInSupabaseAction(
  input: CreateOrUpdateEventInput,
  actor: UserAccount,
): Promise<EventRecord> {
  if (!canCreateOrPublishEvent(actor, input.organizationId)) {
    throw new Error('Permission denied to create events.');
  }
  const supabase = await createSupabaseServerClient();
  const departmentId = await resolveDepartmentId(
    supabase,
    input.departmentCode,
    input.eligibleDepartments,
  );
  const status = input.publishNow ? 'published' : 'draft';
  const visibility = input.eligibilityMode === 'all' ? 'public' : 'campus';

  const { data, error } = await supabase
    .from('buildx_events')
    .insert({
      title: input.name.trim(),
      description: input.description.trim(),
      event_category: input.category,
      event_type: input.eventType,
      status,
      department_id: departmentId,
      organizer_id: input.organizationId ?? null,
      starts_at: buildIsoTimestamp(input.eventDate, input.startTime, '09:00'),
      ends_at: buildIsoTimestamp(input.eventDate, input.endTime, '17:00'),
      venue: input.venue.trim(),
      max_participants: input.maxCapacity,
      registration_starts_at: buildIsoTimestamp(input.registrationOpenDate, '00:00', '00:00'),
      registration_ends_at: buildIsoTimestamp(input.registrationCloseDate, '23:59', '23:59'),
      visibility,
      slug: makeSlug(input.name),
      cover_image_path: input.posterUrl ?? null,
      created_by: actor.id,
    })
    .select('id')
    .single();

  if (error || !data) throw new Error(error?.message || 'Failed to create event.');

  const extStore = await readEventExtensionsStore(supabase);
  const assignedAdminIds = Array.from(
    new Set([...(input.assignedAdminIds ?? []), actor.id].filter(Boolean)),
  );
  await writeEventExtensionsStore(
    supabase,
    {
      ...extStore,
      meta: {
        ...(extStore.meta ?? {}),
        [data.id]: {
          associationName: input.associationName?.trim() || undefined,
          eligibleDepartments: input.eligibleDepartments,
          eligibleBranches: input.eligibleBranches,
          eligibilityMode: input.eligibilityMode,
          eligibilityNotes: input.eligibilityNotes?.trim() || undefined,
          posterFileName: input.posterFileName?.trim() || undefined,
          requireApproval: input.requireApproval ?? false,
          organizerName: input.organizerName?.trim() || actor.name,
          organizerEmail: input.organizerEmail?.trim() || actor.email,
          primaryOrganizerUserId: input.primaryOrganizerUserId ?? actor.id,
          primaryOrganizerMemberId: input.primaryOrganizerMemberId,
          primaryOrganizerType: input.primaryOrganizerType,
          coordinators: input.coordinators ?? [],
          contactInfo: input.contactInfo?.trim() || '',
          instructions: input.instructions?.trim() || undefined,
          assignedAdminIds,
          certificateEligibilityRule: input.certificateEligibilityRule ?? 'present_only',
          defaultCertificateTemplateId: input.defaultCertificateTemplateId || undefined,
          customFields: input.customFields ?? [],
          reminderConfig: input.reminderConfig,
        },
      },
    },
    actor.id,
  );

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: 'Event Created',
    entity_table: 'buildx_events',
    entity_id: data.id,
    metadata: {
      summary: `Created event "${input.name.trim()}" (${input.publishNow ? 'Published' : 'Draft'}).`,
    },
  });

  await appendBuildXNotificationAndAuditInSupabaseAction({
    actorUser: actor,
    activityAction: 'created event',
    activityTarget: input.name.trim(),
    audit: {
      action: 'Event Created',
      summary: `Created ${input.eventType} event "${input.name.trim()}" scheduled for ${input.eventDate}.`,
    },
  });

  const created = await getEventByIdSupabaseAction(data.id, actor);
  if (!created) throw new Error('Event created but failed to reload.');
  return created;
}

export async function updateEventInSupabaseAction(
  eventId: string,
  patch: Partial<CreateOrUpdateEventInput> & { status?: EventRecord['status'] },
  actor: UserAccount,
): Promise<EventRecord> {
  const existing = await getEventByIdSupabaseAction(eventId, actor);
  if (!existing) throw new Error('Event not found.');
  if (!canManageEvent(actor, existing)) {
    throw new Error('Permission denied to update this event.');
  }

  const supabase = await createSupabaseServerClient();
  const payload: Database['public']['Tables']['buildx_events']['Update'] = {
    updated_at: new Date().toISOString(),
  };

  if (patch.name !== undefined) payload.title = patch.name.trim();
  if (patch.description !== undefined) payload.description = patch.description.trim();
  if (patch.category !== undefined) payload.event_category = patch.category;
  if (patch.eventType !== undefined) payload.event_type = patch.eventType;
  if (patch.status !== undefined) payload.status = toDbEventStatus(patch.status);
  if (patch.venue !== undefined) payload.venue = patch.venue.trim();
  if (patch.maxCapacity !== undefined) payload.max_participants = patch.maxCapacity;
  if (patch.posterUrl !== undefined) payload.cover_image_path = patch.posterUrl || null;
  if (patch.organizationId !== undefined) payload.organizer_id = patch.organizationId || null;

  if (patch.departmentCode !== undefined || patch.eligibleDepartments !== undefined) {
    payload.department_id = await resolveDepartmentId(
      supabase,
      patch.departmentCode,
      patch.eligibleDepartments,
    );
  }
  if (patch.eventDate !== undefined || patch.startTime !== undefined) {
    payload.starts_at = buildIsoTimestamp(
      patch.eventDate ?? existing.eventDate,
      patch.startTime ?? existing.startTime,
      '09:00',
    );
  }
  if (patch.eventDate !== undefined || patch.endTime !== undefined) {
    payload.ends_at = buildIsoTimestamp(
      patch.eventDate ?? existing.eventDate,
      patch.endTime ?? existing.endTime,
      '17:00',
    );
  }
  if (patch.registrationOpenDate !== undefined) {
    payload.registration_starts_at = buildIsoTimestamp(patch.registrationOpenDate, '00:00', '00:00');
  }
  if (patch.registrationCloseDate !== undefined) {
    payload.registration_ends_at = buildIsoTimestamp(patch.registrationCloseDate, '23:59', '23:59');
  }

  const { error } = await supabase.from('buildx_events').update(payload).eq('id', eventId);
  if (error) throw new Error(error.message);

  const extStore = await readEventExtensionsStore(supabase);
  const curMeta = extStore.meta?.[eventId] ?? {};
  await writeEventExtensionsStore(
    supabase,
    {
      ...extStore,
      meta: {
        ...(extStore.meta ?? {}),
        [eventId]: {
          ...curMeta,
          ...(patch.associationName !== undefined ? { associationName: patch.associationName } : {}),
          ...(patch.eligibleDepartments !== undefined ? { eligibleDepartments: patch.eligibleDepartments } : {}),
          ...(patch.eligibleBranches !== undefined ? { eligibleBranches: patch.eligibleBranches } : {}),
          ...(patch.eligibilityMode !== undefined ? { eligibilityMode: patch.eligibilityMode } : {}),
          ...(patch.eligibilityNotes !== undefined ? { eligibilityNotes: patch.eligibilityNotes } : {}),
          ...(patch.posterFileName !== undefined ? { posterFileName: patch.posterFileName } : {}),
          ...(patch.requireApproval !== undefined ? { requireApproval: patch.requireApproval } : {}),
          ...(patch.organizerName !== undefined ? { organizerName: patch.organizerName } : {}),
          ...(patch.organizerEmail !== undefined ? { organizerEmail: patch.organizerEmail } : {}),
          ...(patch.primaryOrganizerUserId !== undefined ? { primaryOrganizerUserId: patch.primaryOrganizerUserId } : {}),
          ...(patch.primaryOrganizerMemberId !== undefined ? { primaryOrganizerMemberId: patch.primaryOrganizerMemberId } : {}),
          ...(patch.primaryOrganizerType !== undefined ? { primaryOrganizerType: patch.primaryOrganizerType } : {}),
          ...(patch.coordinators !== undefined ? { coordinators: patch.coordinators } : {}),
          ...(patch.contactInfo !== undefined ? { contactInfo: patch.contactInfo } : {}),
          ...(patch.instructions !== undefined ? { instructions: patch.instructions } : {}),
          ...(patch.assignedAdminIds !== undefined ? { assignedAdminIds: patch.assignedAdminIds } : {}),
          ...(patch.certificateEligibilityRule !== undefined
            ? { certificateEligibilityRule: patch.certificateEligibilityRule }
            : {}),
          ...(patch.defaultCertificateTemplateId !== undefined
            ? { defaultCertificateTemplateId: patch.defaultCertificateTemplateId }
            : {}),
          ...(patch.customFields !== undefined ? { customFields: patch.customFields } : {}),
          ...(patch.reminderConfig !== undefined ? { reminderConfig: patch.reminderConfig } : {}),
        },
      },
    },
    actor.id,
  );

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: 'Event Updated',
    entity_table: 'buildx_events',
    entity_id: eventId,
    metadata: { summary: `Updated event details for "${patch.name?.trim() ?? existing.name}".` },
  });

  const updated = await getEventByIdSupabaseAction(eventId, actor);
  if (!updated) throw new Error('Event update succeeded but failed to reload.');
  return updated;
}

export async function listEventRegistrationsSupabaseAction(
  eventId?: string,
  actorUser?: UserAccount | null,
): Promise<EventRegistration[]> {
  const viewer: UserAccount = actorUser ?? {
    id: 'system-viewer',
    name: 'BuildX Admin',
    email: 'admin@buildx.svce.ac.in',
    role: 'super_admin',
    active: true,
    createdAt: new Date().toISOString(),
  };
  if (eventId) {
    return listEventRegistrationsFromSupabase(eventId, viewer);
  }
  const events = await listEventsFromSupabase(viewer);
  const chunks = await Promise.all(
    events.slice(0, 12).map((evt) => listEventRegistrationsFromSupabase(evt.id, viewer)),
  );
  return chunks.flat();
}

export async function listEventTasksForUserSupabaseAction(
  user: UserAccount,
  eventId?: string,
): Promise<EventTask[]> {
  const [events, tasks] = await Promise.all([
    listEventsFromSupabase(user),
    listEventTasksFromSupabase(eventId),
  ]);
  const visibleEventIds = new Set(events.map((e) => e.id));
  return tasks.filter(
    (t) =>
      visibleEventIds.has(t.eventId) &&
      (user.role === 'super_admin' ||
        t.assignedAdminId === user.id ||
        t.createdById === user.id),
  );
}

export async function transitionEventLifecycleInSupabaseAction(
  eventId: string,
  action: 'publish' | 'cancel' | 'archive' | 'complete',
  actor: UserAccount,
  reason?: string,
): Promise<{ event: EventRecord; notifiedCount: number }> {
  const existing = await getEventByIdSupabaseAction(eventId, actor);
  if (!existing) throw new Error('Event not found.');
  if (!canCreateOrPublishEvent(actor, existing.organizationId)) {
    throw new Error('Only authorized administrators can change event lifecycle status.');
  }

  if (action === 'cancel' && !reason?.trim()) {
    throw new Error('A cancellation reason is required.');
  }

  const statusMap: Record<typeof action, string> = {
    publish: 'published',
    cancel: 'cancelled',
    archive: 'archived',
    complete: 'completed',
  };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('buildx_events')
    .update({
      status: statusMap[action],
      updated_at: new Date().toISOString(),
    })
    .eq('id', eventId);

  if (error) throw new Error(error.message);

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: `Event ${action}`,
    entity_table: 'buildx_events',
    entity_id: eventId,
    metadata: {
      summary: reason?.trim()
        ? `Lifecycle changed to ${statusMap[action]}: ${reason.trim()}`
        : `Lifecycle changed to ${statusMap[action]}.`,
    },
  });

  const updated = await getEventByIdSupabaseAction(eventId, actor);
  if (!updated) throw new Error('Event lifecycle update failed.');

  let notifiedCount = 0;
  if (action === 'publish') {
    const state = await loadSupabaseBuildXState(actor);
    const eligibleStudents = state.students.filter((st) => st.status === 'Active');
    notifiedCount = eligibleStudents.length;
  }

  await appendBuildXNotificationAndAuditInSupabaseAction({
    actorUser: actor,
    activityAction: `${action}ed event`,
    activityTarget: updated.name,
    audit: {
      action: action === 'publish' ? 'Event Published' : 'Event Updated',
      summary: `Event "${updated.name}" transitioned to ${updated.status}.`,
      recipientsNotified: notifiedCount,
    },
  });

  return { event: updated, notifiedCount };
}

export async function registerStudentForEventInSupabaseAction(input: {
  eventId: string;
  studentName: string;
  studentEmail: string;
  studentRollNumber: string;
  departmentCode: string;
  academicYear?: number;
  phone?: string;
  studentId?: string;
  customAnswers?: Record<string, string>;
  actor: UserAccount;
  adminBypassWindow?: boolean;
}): Promise<EventRegistration> {
  const evt = await getEventByIdSupabaseAction(input.eventId, input.actor);
  if (!evt) throw new Error('Event not found.');
  if (!canViewEvent(input.actor, evt) && !input.adminBypassWindow) {
    throw new Error('Permission denied to register for this event.');
  }

  const supabase = await createSupabaseServerClient();
  let studentProfileId = input.studentId;

  if (!studentProfileId) {
    const roll = input.studentRollNumber.trim();
    if (roll) {
      const { data: profileByRoll } = await supabase
        .from('profiles')
        .select('id')
        .ilike('roll_number', roll)
        .maybeSingle();
      studentProfileId = profileByRoll?.id;
    }
  }

  let regEntry: { id: string; roll_number: string; college_email: string } | null = null;
  if (input.studentEmail.trim()) {
    const { data } = await supabase
      .from('student_registry')
      .select('id, roll_number, college_email')
      .ilike('college_email', input.studentEmail.trim())
      .maybeSingle();
    if (data) regEntry = data;
  }
  if (!regEntry && input.studentRollNumber.trim()) {
    const { data } = await supabase
      .from('student_registry')
      .select('id, roll_number, college_email')
      .ilike('roll_number', input.studentRollNumber.trim())
      .maybeSingle();
    if (data) regEntry = data;
  }

  if (!studentProfileId && regEntry) {
    const { data: prof } = await supabase
      .from('profiles')
      .select('id')
      .eq('student_registry_id', regEntry.id)
      .maybeSingle();
    studentProfileId = prof?.id;
  }

  if (!studentProfileId) {
    const targetEmail = (regEntry?.college_email ?? input.studentEmail ?? '').trim().toLowerCase();
    if (targetEmail && hasSupabaseAdminEnv()) {
      const adminClient = createSupabaseAdminClient();
      let authUser = await findSupabaseAuthUserByEmail(targetEmail);
      if (!authUser && regEntry) {
        const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
          email: targetEmail,
          email_confirm: false,
          user_metadata: {
            full_name: input.studentName.trim() || targetEmail.split('@')[0] || 'BuildX Student',
          },
        });
        if (!createErr && created.user) {
          authUser = created.user;
        }
      }
      if (authUser) {
        await adminClient.from('profiles').upsert({
          id: authUser.id,
          full_name: input.studentName.trim() || targetEmail.split('@')[0] || 'BuildX Student',
          roll_number: (regEntry?.roll_number ?? input.studentRollNumber.trim()) || null,
          phone_number: input.phone?.trim() || null,
          student_registry_id: regEntry?.id ?? null,
          updated_at: new Date().toISOString(),
        });
        const { data: existingRole } = await adminClient
          .from('user_roles')
          .select('id')
          .eq('user_id', authUser.id)
          .limit(1)
          .maybeSingle();
        if (!existingRole) {
          await adminClient.from('user_roles').insert({ user_id: authUser.id, role: 'student' });
        }
        studentProfileId = authUser.id;
      }
    }
  }

  if (!studentProfileId) {
    if (input.actor.role === 'student') {
      studentProfileId = input.actor.id;
    } else {
      throw new Error(
        `No registered BuildX student profile found for "${input.studentRollNumber || input.studentEmail}".`,
      );
    }
  }

  if (studentProfileId === input.actor.id && !input.adminBypassWindow) {
    const { error: rpcError } = await supabase.rpc('register_buildx_event', {
      p_event_id: evt.id,
    });
    if (rpcError) throw new Error(rpcError.message);
  } else {
    const { data: existingReg } = await supabase
      .from('buildx_event_registrations')
      .select('id')
      .eq('event_id', evt.id)
      .eq('student_id', studentProfileId)
      .maybeSingle();

    if (existingReg) {
      throw new Error('Student is already registered for this event.');
    }

    const { error: insertErr } = await supabase.from('buildx_event_registrations').insert({
      event_id: evt.id,
      student_id: studentProfileId,
      registration_status: 'registered',
    });
    if (insertErr) throw new Error(insertErr.message);
  }

  const regs = await listEventRegistrationsFromSupabase(evt.id, input.actor);
  const created = regs.find((r) => r.studentId === studentProfileId);
  if (!created) {
    throw new Error('Registration saved but failed to reload record.');
  }
  return created;
}

export async function updateRegistrationStatusInSupabaseAction(
  eventId: string,
  registrationId: string,
  status: EventRegistrationStatus,
  actor: UserAccount,
  certificateCategory?: CertificateCategory,
): Promise<EventRegistration> {
  void certificateCategory;
  const evt = await getEventByIdSupabaseAction(eventId, actor);
  if (!evt) throw new Error('Event not found.');
  if (!canManageEventRegistrationsAndAttendance(actor, evt)) {
    throw new Error('Permission denied.');
  }

  const supabase = await createSupabaseServerClient();
  const nextDbStatus = toDbRegistrationStatus(status);
  const { error } = await supabase
    .from('buildx_event_registrations')
    .update({
      registration_status: nextDbStatus,
      cancelled_at: nextDbStatus === 'cancelled' ? new Date().toISOString() : null,
    })
    .eq('id', registrationId)
    .eq('event_id', eventId);

  if (error) throw new Error(error.message);

  const regs = await listEventRegistrationsFromSupabase(eventId, actor);
  const updated = regs.find((r) => r.id === registrationId);
  if (!updated) throw new Error('Registration not found after update.');
  return updated;
}

export async function markAttendanceBulkInSupabaseAction(
  eventId: string,
  input: {
    updates?: Array<{
      registrationId: string;
      attendanceStatus: EventAttendanceStatus;
      certificateCategory?: CertificateCategory;
    }>;
    qrToken?: string;
  },
  actor: UserAccount,
): Promise<{ updatedCount: number; registrations: EventRegistration[] }> {
  const evt = await getEventByIdSupabaseAction(eventId, actor);
  if (!evt) throw new Error('Event not found.');
  if (!canManageEventRegistrationsAndAttendance(actor, evt)) {
    throw new Error('Permission denied to mark attendance.');
  }

  const supabase = await createSupabaseServerClient();
  const currentRegs = await listEventRegistrationsFromSupabase(eventId, actor);
  const regById = new Map(currentRegs.map((r) => [r.id, r]));

  let updatedCount = 0;

  if (input.qrToken?.trim()) {
    const token = input.qrToken.trim();
    const matched = currentRegs.find(
      (r) =>
        r.qrCheckInToken === token ||
        r.id === token ||
        r.studentRollNumber.toLowerCase() === token.toLowerCase(),
    );
    if (!matched || !matched.studentId) {
      throw new Error('No matching registration found for the provided QR token or roll number.');
    }
    const { error } = await supabase.rpc('mark_buildx_event_attendance', {
      p_event_id: eventId,
      p_student_id: matched.studentId,
      p_verification_reference: token,
    });
    if (error) throw new Error(error.message);
    updatedCount += 1;
  }

  for (const item of input.updates ?? []) {
    const reg = regById.get(item.registrationId);
    if (!reg?.studentId) continue;

    if (item.attendanceStatus === 'Present') {
      const { error } = await supabase.rpc('mark_buildx_event_attendance', {
        p_event_id: eventId,
        p_student_id: reg.studentId,
        p_verification_reference: reg.qrCheckInToken,
      });
      if (error) throw new Error(error.message);
    } else {
      const { data: existingAtt } = await supabase
        .from('buildx_event_attendance')
        .select('id')
        .eq('event_id', eventId)
        .eq('student_id', reg.studentId)
        .maybeSingle();

      if (existingAtt) {
        const { error } = await supabase
          .from('buildx_event_attendance')
          .update({
            attendance_status: toDbAttendanceStatus(item.attendanceStatus),
            attendance_time: new Date().toISOString(),
            marked_by: actor.id,
          })
          .eq('id', existingAtt.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from('buildx_event_attendance').insert({
          event_id: eventId,
          student_id: reg.studentId,
          attendance_status: toDbAttendanceStatus(item.attendanceStatus),
          attendance_time: new Date().toISOString(),
          marked_by: actor.id,
        });
        if (error) throw new Error(error.message);
      }
    }
    updatedCount += 1;
  }

  const registrations = await listEventRegistrationsFromSupabase(eventId, actor);
  return { updatedCount, registrations };
}

export async function createEventTaskInSupabaseAction(
  eventId: string,
  input: {
    title: string;
    description: string;
    assignedAdminId?: string;
    priority: EventTaskPriority;
    startDate: string;
    dueDate: string;
  },
  actor: UserAccount,
): Promise<EventTask> {
  const evt = await getEventByIdSupabaseAction(eventId, actor);
  if (!evt || !canManageEventTasks(actor, evt)) {
    throw new Error('Permission denied.');
  }
  const title = input.title.trim();
  if (!title) throw new Error('Task title is required.');

  const supabase = await createSupabaseServerClient();
  let assignedAdminName: string | undefined;
  if (input.assignedAdminId) {
    const { data: prof } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', input.assignedAdminId)
      .maybeSingle();
    assignedAdminName = prof?.full_name ?? undefined;
  }

  const actorRole: EventTaskActivity['actorRole'] =
    actor.role === 'super_admin'
      ? 'Super Admin'
      : actor.role === 'principal'
        ? 'Principal'
        : actor.role === 'hod'
          ? 'HOD'
          : actor.role === 'organization_lead'
            ? 'Organization Lead'
            : actor.role === 'domain_lead'
              ? 'Domain Lead'
              : 'Admin';

  const now = new Date().toISOString();
  const task: EventTask = {
    id: crypto.randomUUID(),
    eventId: evt.id,
    eventName: evt.name,
    title,
    description: input.description.trim(),
    assignedAdminId: input.assignedAdminId || undefined,
    assignedAdminName,
    priority: input.priority ?? 'Normal',
    status: input.assignedAdminId ? 'Assigned' : 'Pending',
    startDate: input.startDate || now.slice(0, 10),
    dueDate: input.dueDate || evt.eventDate,
    createdById: actor.id,
    createdByName: actor.name,
    createdAt: now,
    updatedAt: now,
  };

  const summaryMsg = `Assigned "${task.title}"${assignedAdminName ? ` to ${assignedAdminName}` : ''}.`;
  const activity: EventTaskActivity = {
    id: crypto.randomUUID(),
    taskId: task.id,
    eventId: evt.id,
    actorName: actor.name,
    actorRole,
    action: 'Task Assigned',
    newValue: task.status,
    note: summaryMsg,
    createdAt: now,
  };

  const store = await readEventExtensionsStore(supabase);
  const existingTasks = store.tasks?.[evt.id] ?? [];
  const existingActs = store.taskActivities?.[evt.id] ?? [];
  await writeEventExtensionsStore(
    supabase,
    {
      ...store,
      tasks: { ...(store.tasks ?? {}), [evt.id]: [task, ...existingTasks] },
      taskActivities: {
        ...(store.taskActivities ?? {}),
        [evt.id]: [activity, ...existingActs].slice(0, 100),
      },
    },
    actor.id,
  );

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: 'Event Task Assigned',
    entity_table: 'buildx_events',
    entity_id: evt.id,
    metadata: { summary: summaryMsg },
  });

  return task;
}

export async function updateEventTaskInSupabaseAction(
  eventId: string,
  taskId: string,
  patch: {
    status?: EventTaskStatus;
    assignedAdminId?: string;
    priority?: EventTaskPriority;
    dueDate?: string;
    completionNotes?: string;
  },
  actor: UserAccount,
): Promise<EventTask> {
  const evt = await getEventByIdSupabaseAction(eventId, actor);
  if (!evt || !canManageEventTasks(actor, evt)) {
    throw new Error('Permission denied.');
  }

  const supabase = await createSupabaseServerClient();
  const store = await readEventExtensionsStore(supabase);
  const list = store.tasks?.[evt.id] ?? [];
  const idx = list.findIndex((t) => t.id === taskId);
  if (idx < 0) throw new Error('Event task not found.');

  const cur = list[idx]!;
  let assignedAdminName = cur.assignedAdminName;
  if (patch.assignedAdminId !== undefined) {
    if (!patch.assignedAdminId) {
      assignedAdminName = undefined;
    } else {
      const { data: prof } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', patch.assignedAdminId)
        .maybeSingle();
      assignedAdminName = prof?.full_name ?? undefined;
    }
  }

  const actorRole: EventTaskActivity['actorRole'] =
    actor.role === 'super_admin'
      ? 'Super Admin'
      : actor.role === 'principal'
        ? 'Principal'
        : actor.role === 'hod'
          ? 'HOD'
          : actor.role === 'organization_lead'
            ? 'Organization Lead'
            : actor.role === 'domain_lead'
              ? 'Domain Lead'
              : 'Admin';

  const now = new Date().toISOString();
  const updated: EventTask = {
    ...cur,
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.assignedAdminId !== undefined
      ? { assignedAdminId: patch.assignedAdminId || undefined, assignedAdminName }
      : {}),
    ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
    ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
    ...(patch.completionNotes !== undefined ? { completionNotes: patch.completionNotes } : {}),
    updatedAt: now,
  };
  const nextList = [...list];
  nextList[idx] = updated;

  const activity: EventTaskActivity = {
    id: crypto.randomUUID(),
    taskId: updated.id,
    eventId: evt.id,
    actorName: actor.name,
    actorRole,
    action: patch.status ? `Status → ${patch.status}` : 'Task Updated',
    previousValue: cur.status,
    newValue: updated.status,
    note: `Updated task "${updated.title}"${patch.status ? ` (${patch.status})` : ''}.`,
    createdAt: now,
  };

  await writeEventExtensionsStore(
    supabase,
    {
      ...store,
      tasks: { ...(store.tasks ?? {}), [evt.id]: nextList },
      taskActivities: {
        ...(store.taskActivities ?? {}),
        [evt.id]: [activity, ...(store.taskActivities?.[evt.id] ?? [])].slice(0, 100),
      },
    },
    actor.id,
  );

  return updated;
}

export async function dispatchEventNotificationsAndRemindersInSupabaseAction(
  eventId: string,
  input: {
    kind: 'reminder_24h' | 'reminder_2h' | 'announcement' | 'custom_update';
    customSubject?: string;
    customMessage?: string;
  },
  actor: UserAccount,
): Promise<{ recipientCount: number; deliveryNote: string }> {
  const evt = await getEventByIdSupabaseAction(eventId, actor);
  if (!evt) throw new Error('Event not found.');
  if (!canManageEvent(actor, evt)) {
    throw new Error('Permission denied.');
  }

  const [regs, state] = await Promise.all([
    listEventRegistrationsFromSupabase(eventId, actor),
    loadSupabaseBuildXState(actor),
  ]);
  const confirmed = regs.filter((r) => r.status === 'Confirmed');

  const subject =
    input.customSubject?.trim() ||
    (input.kind === 'reminder_24h'
      ? `[24h Reminder] ${evt.name} tomorrow at ${evt.startTime}`
      : input.kind === 'reminder_2h'
        ? `[Starting Soon] ${evt.name} starts in 2 hours`
        : `[Event Update] ${evt.name}`);

  const message =
    input.customMessage?.trim() ||
    `Event "${evt.name}" is scheduled on ${evt.eventDate} (${evt.startTime}–${evt.endTime}) at ${evt.venue}.`;

  const res = await dispatchPersonalizedEmailItems(
    confirmed.map((r) => ({
      recipientName: r.studentName,
      recipientEmail: r.studentEmail,
      subject,
      text: `Hello ${r.studentName},\n\n${message}\n\nRegistration Ref: ${r.registrationRef}`,
    })),
    state.settings.email,
  );

  const supabase = await createSupabaseServerClient();
  if (confirmed.length > 0) {
    await enqueueEmailOutboxRows(
      supabase,
      confirmed.map((r, idx) => {
        const isSent = res.outcomes[idx]?.status === 'Sent';
        return {
          toEmail: r.studentEmail,
          subject,
          textBody: message,
          status: isSent ? 'sent' : 'queued',
          sentAt: isSent ? new Date().toISOString() : null,
          createdBy: actor.id,
          payload: { event_id: evt.id, registration_id: r.id, kind: input.kind },
        };
      }),
    );
  }

  await supabase.from('buildx_audit_logs').insert({
    actor_id: actor.id,
    action: 'Event Notification Dispatched',
    entity_table: 'buildx_events',
    entity_id: evt.id,
    metadata: {
      summary: `Sent "${subject}" to ${confirmed.length} confirmed registrants.`,
    },
  });

  return { recipientCount: confirmed.length, deliveryNote: res.note };
}

export async function getEventDetailBundleSupabaseAction(
  eventId: string,
  user: UserAccount,
): Promise<{
  event: EventRecord;
  registrations: EventRegistration[];
  tasks: EventTask[];
  taskActivities: EventTaskActivity[];
  activities: EventActivityLog[];
} | null> {
  const event = await getEventByIdSupabaseAction(eventId, user);
  if (!event || !canViewEvent(user, event)) return null;

  const [registrations, activities, tasks, taskActivities] = await Promise.all([
    listEventRegistrationsFromSupabase(eventId, user),
    listEventActivitiesFromSupabase(eventId),
    listEventTasksFromSupabase(eventId),
    listEventTaskActivitiesFromSupabase(eventId),
  ]);

  return {
    event,
    registrations,
    tasks,
    taskActivities,
    activities,
  };
}
