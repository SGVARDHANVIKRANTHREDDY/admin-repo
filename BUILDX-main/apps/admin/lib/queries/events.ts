import 'server-only';

import { canViewEvent } from '@/lib/permissions';
import { sanitizeEventRegistrationForViewer } from '@/lib/privacy';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type {
  AuditActorRole,
  EventActivityLog,
  EventAttendanceStatus,
  EventCategory,
  EventCoordinatorAssignment,
  EventCustomFieldDef,
  EventEligibilityMode,
  EventOrganizerType,
  EventRecord,
  EventRegistration,
  EventRegistrationStatus,
  EventReminderConfig,
  EventStatus,
  EventTask,
  EventTaskActivity,
  EventType,
  UserAccount,
} from '@/types/buildx';

export const EVENT_EXTENSIONS_SETTINGS_KEY = 'event_extensions';

export interface EventMetaExtension {
  associationName?: string;
  eligibleDepartments?: string[];
  eligibleBranches?: string[];
  eligibilityMode?: EventEligibilityMode;
  eligibilityNotes?: string;
  posterFileName?: string;
  requireApproval?: boolean;
  organizerName?: string;
  organizerEmail?: string;
  primaryOrganizerUserId?: string;
  primaryOrganizerMemberId?: string;
  primaryOrganizerType?: EventOrganizerType;
  coordinators?: EventCoordinatorAssignment[];
  contactInfo?: string;
  instructions?: string;
  assignedAdminIds?: string[];
  assignedAdminNames?: string[];
  certificateEligibilityRule?: 'present_only' | 'registered_or_present';
  defaultCertificateTemplateId?: string;
  customFields?: EventCustomFieldDef[];
  reminderConfig?: EventReminderConfig;
}

export interface EventExtensionsStore {
  meta?: Record<string, EventMetaExtension>;
  tasks?: Record<string, EventTask[]>;
  taskActivities?: Record<string, EventTaskActivity[]>;
}

export async function readEventExtensionsStore(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
): Promise<EventExtensionsStore> {
  const { data } = await supabase
    .from('buildx_platform_settings')
    .select('setting_value')
    .eq('setting_key', EVENT_EXTENSIONS_SETTINGS_KEY)
    .maybeSingle();
  if (!data?.setting_value || typeof data.setting_value !== 'object' || Array.isArray(data.setting_value)) {
    return {};
  }
  return data.setting_value as EventExtensionsStore;
}

export function mapDbEventStatus(status: string | null | undefined): EventStatus {
  switch ((status ?? '').toLowerCase()) {
    case 'published':
    case 'open':
      return 'Published';
    case 'ongoing':
    case 'live':
      return 'Ongoing';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    case 'archived':
      return 'Archived';
    default:
      return 'Draft';
  }
}

export function mapDbEventType(eventType: string | null | undefined): EventType {
  const normalized = (eventType ?? '').toLowerCase();
  if (normalized.includes('branch') || normalized.includes('department')) {
    return 'Branch-Level';
  }
  if (normalized.includes('assoc') || normalized.includes('club') || normalized.includes('org')) {
    return 'Association-Level';
  }
  return 'College-Level';
}

export function mapDbEventCategory(category: string | null | undefined): EventCategory {
  switch (category) {
    case 'Technical Events':
    case 'Workshops':
    case 'Hackathons':
    case 'Cultural Events':
    case 'Seminars':
    case 'Competitions':
    case 'Sports':
      return category;
    default: {
      const lower = (category ?? '').toLowerCase();
      if (lower.includes('workshop')) return 'Workshops';
      if (lower.includes('hack')) return 'Hackathons';
      if (lower.includes('seminar')) return 'Seminars';
      if (lower.includes('comp')) return 'Competitions';
      if (lower.includes('cultur')) return 'Cultural Events';
      if (lower.includes('sport')) return 'Sports';
      if (lower.includes('tech')) return 'Technical Events';
      return 'Other';
    }
  }
}

function mapRegistrationStatus(status: string | null | undefined): EventRegistrationStatus {
  switch ((status ?? '').toLowerCase()) {
    case 'pending':
    case 'pending approval':
      return 'Pending Approval';
    case 'rejected':
      return 'Rejected';
    case 'cancelled':
      return 'Cancelled';
    default:
      return 'Confirmed';
  }
}

function mapAttendanceStatus(status: string | null | undefined): EventAttendanceStatus {
  switch ((status ?? '').toLowerCase()) {
    case 'present':
    case 'checked_in':
      return 'Present';
    case 'absent':
      return 'Absent';
    default:
      return 'Unmarked';
  }
}

function parseYearNumber(academicYear: string | null | undefined): number {
  const n = Number.parseInt(String(academicYear ?? '1').replace(/\D/g, ''), 10);
  return Number.isFinite(n) && n >= 1 && n <= 4 ? n : 1;
}

function mapRoleToActorLabel(role: string | null | undefined): AuditActorRole {
  switch ((role ?? '').toLowerCase()) {
    case 'super_admin':
      return 'Super Admin';
    case 'admin':
    case 'buildx_admin':
      return 'Admin';
    case 'principal':
      return 'Principal';
    case 'hod':
      return 'HOD';
    case 'organization_lead':
    case 'club_lead':
      return 'Organization Lead';
    case 'domain_lead':
      return 'Domain Lead';
    default:
      return 'Student';
  }
}

export async function listEventsFromSupabase(user: UserAccount): Promise<EventRecord[]> {
  const supabase = await createSupabaseServerClient();

  const [eventsRes, regsRes, attRes, certsRes, orgsRes, deptsRes, profilesRes, regLookupRes, extStore] =
    await Promise.all([
      supabase.from('buildx_events').select('*').order('starts_at', { ascending: false }),
      supabase.from('buildx_event_registrations').select('event_id, registration_status'),
      supabase.from('buildx_event_attendance').select('event_id, attendance_status'),
      supabase.from('buildx_certificates').select('related_event_id, status'),
      supabase.from('buildx_organizations').select('id, name'),
      supabase.from('departments').select('id, department_code'),
      supabase.from('profiles').select('id, full_name, phone_number, student_registry_id'),
      supabase.from('student_registry').select('id, college_email'),
      readEventExtensionsStore(supabase),
    ]);

  const regAgg = new Map<string, number>();
  for (const r of regsRes.data ?? []) {
    const status = (r.registration_status ?? '').toLowerCase();
    if (status !== 'cancelled' && status !== 'rejected') {
      regAgg.set(r.event_id, (regAgg.get(r.event_id) ?? 0) + 1);
    }
  }

  const presentAgg = new Map<string, number>();
  for (const a of attRes.data ?? []) {
    if ((a.attendance_status ?? '').toLowerCase() === 'present') {
      presentAgg.set(a.event_id, (presentAgg.get(a.event_id) ?? 0) + 1);
    }
  }

  const certAgg = new Map<string, number>();
  for (const c of certsRes.data ?? []) {
    if (c.related_event_id && (c.status ?? '').toLowerCase() !== 'revoked') {
      certAgg.set(c.related_event_id, (certAgg.get(c.related_event_id) ?? 0) + 1);
    }
  }

  const orgNames = new Map((orgsRes.data ?? []).map((o) => [o.id, o.name]));
  const deptCodes = new Map((deptsRes.data ?? []).map((d) => [d.id, d.department_code]));
  const registryEmailById = new Map((regLookupRes.data ?? []).map((r) => [r.id, r.college_email]));
  const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));

  return (eventsRes.data ?? [])
    .map((row): EventRecord => {
      const orgName = row.organizer_id ? orgNames.get(row.organizer_id) : undefined;
      const deptCode = row.department_id ? deptCodes.get(row.department_id) : undefined;
      const creatorProfile = profileById.get(row.created_by);
      const creatorEmail = creatorProfile?.student_registry_id
        ? registryEmailById.get(creatorProfile.student_registry_id)
        : undefined;
      const eventDate = (row.starts_at ?? row.created_at).slice(0, 10);
      const startTime = row.starts_at?.slice(11, 16) || '09:00';
      const endTime = row.ends_at?.slice(11, 16) || '17:00';
      const ext = extStore.meta?.[row.id];
      const eligibilityMode: EventEligibilityMode =
        ext?.eligibilityMode ??
        (deptCode
          ? 'departments'
          : row.organizer_id
            ? 'branches_associations'
            : 'all');

      return {
        id: row.id,
        eventCode: row.slug || `BX-EVT-${row.id.slice(0, 6).toUpperCase()}`,
        name: row.title,
        description: row.description ?? '',
        category: mapDbEventCategory(row.event_category),
        eventType: mapDbEventType(row.event_type),
        status: mapDbEventStatus(row.status),
        departmentCode: deptCode,
        eligibleDepartments:
          ext?.eligibleDepartments ?? (deptCode ? [deptCode] : []),
        organizationId: row.organizer_id ?? undefined,
        organizationName: orgName,
        associationName: ext?.associationName ?? orgName,
        eligibleBranches:
          ext?.eligibleBranches ?? (deptCode ? [deptCode] : []),
        eligibilityMode,
        eligibilityNotes: ext?.eligibilityNotes,
        posterUrl: row.cover_image_path ?? undefined,
        posterFileName: ext?.posterFileName,
        eventDate,
        startTime,
        endTime,
        venue: row.venue || row.meeting_url || 'Main Campus',
        registrationOpenDate: (row.registration_starts_at ?? row.created_at).slice(0, 10),
        registrationCloseDate: (row.registration_ends_at ?? row.starts_at).slice(0, 10),
        maxCapacity: row.max_participants ?? 200,
        requireApproval: ext?.requireApproval ?? false,
        organizerName: ext?.organizerName || orgName || creatorProfile?.full_name || 'BuildX Organizer',
        organizerEmail: ext?.organizerEmail || creatorEmail || 'events@buildx.svce.ac.in',
        primaryOrganizerUserId: ext?.primaryOrganizerUserId ?? row.created_by,
        primaryOrganizerMemberId: ext?.primaryOrganizerMemberId,
        primaryOrganizerType: ext?.primaryOrganizerType,
        coordinators: ext?.coordinators ?? [],
        contactInfo: ext?.contactInfo ?? creatorProfile?.phone_number ?? '',
        instructions: ext?.instructions,
        assignedAdminIds:
          ext?.assignedAdminIds && ext.assignedAdminIds.length > 0
            ? ext.assignedAdminIds
            : row.created_by
              ? [row.created_by]
              : [],
        assignedAdminNames:
          ext?.assignedAdminNames && ext.assignedAdminNames.length > 0
            ? ext.assignedAdminNames
            : creatorProfile?.full_name
              ? [creatorProfile.full_name]
              : [],
        certificateEligibilityRule: ext?.certificateEligibilityRule ?? 'present_only',
        defaultCertificateTemplateId: ext?.defaultCertificateTemplateId,
        customFields: ext?.customFields ?? [],
        reminderConfig: ext?.reminderConfig ?? {
          hours24: true,
          hours2: true,
          onRegistrationOpen: true,
        },
        createdById: row.created_by,
        createdByName: creatorProfile?.full_name || 'BuildX Admin',
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        registrationCount: regAgg.get(row.id) ?? 0,
        presentCount: presentAgg.get(row.id) ?? 0,
        certificatesIssuedCount: certAgg.get(row.id) ?? 0,
      };
    })
    .filter((event) => canViewEvent(user, event));
}

export async function listEventRegistrationsFromSupabase(
  eventId: string,
  viewer: UserAccount,
): Promise<EventRegistration[]> {
  const supabase = await createSupabaseServerClient();
  const [regsRes, attRes, profilesRes, registryRes, deptsRes] = await Promise.all([
    supabase
      .from('buildx_event_registrations')
      .select('*')
      .eq('event_id', eventId)
      .order('registered_at', { ascending: false }),
    supabase.from('buildx_event_attendance').select('*').eq('event_id', eventId),
    supabase.from('profiles').select('id, full_name, roll_number, phone_number, student_registry_id'),
    supabase.from('student_registry').select('id, roll_number, college_email, department_id, academic_year'),
    supabase.from('departments').select('id, department_code'),
  ]);

  const deptById = new Map((deptsRes.data ?? []).map((d) => [d.id, d.department_code]));
  const regById = new Map((registryRes.data ?? []).map((r) => [r.id, r]));
  const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const attByStudentId = new Map((attRes.data ?? []).map((a) => [a.student_id, a]));

  return (regsRes.data ?? [])
    .map((r): EventRegistration => {
      const profile = profileById.get(r.student_id);
      const regEntry = profile?.student_registry_id ? regById.get(profile.student_registry_id) : undefined;
      const att = attByStudentId.get(r.student_id);
      const marker = att?.marked_by ? profileById.get(att.marked_by) : undefined;
      return {
        id: r.id,
        eventId: r.event_id,
        registrationRef: `REG-${r.id.slice(0, 8).toUpperCase()}`,
        studentId: r.student_id,
        studentRollNumber: profile?.roll_number || regEntry?.roll_number || 'UNKNOWN',
        studentName: profile?.full_name || 'BuildX Student',
        studentEmail: regEntry?.college_email || `${(profile?.roll_number || r.student_id).toLowerCase()}@svce.ac.in`,
        departmentCode: (regEntry?.department_id && deptById.get(regEntry.department_id)) || 'GEN',
        academicYear: parseYearNumber(regEntry?.academic_year),
        phone: profile?.phone_number ?? undefined,
        status: mapRegistrationStatus(r.registration_status),
        attendanceStatus: mapAttendanceStatus(att?.attendance_status),
        attendanceMarkedAt: att?.attendance_time ?? undefined,
        attendanceMarkedByName: marker?.full_name ?? undefined,
        qrCheckInToken: att?.verification_reference || r.id,
        registeredAt: r.registered_at,
        updatedAt: att?.attendance_time ?? r.cancelled_at ?? r.registered_at,
      };
    })
    .map((reg) => sanitizeEventRegistrationForViewer(reg, viewer));
}

export async function listEventTasksFromSupabase(
  eventId?: string,
): Promise<EventTask[]> {
  const supabase = await createSupabaseServerClient();
  const store = await readEventExtensionsStore(supabase);
  if (eventId) {
    return store.tasks?.[eventId] ?? [];
  }
  return Object.values(store.tasks ?? {}).flat();
}

export async function listEventTaskActivitiesFromSupabase(
  eventId: string,
): Promise<EventTaskActivity[]> {
  const supabase = await createSupabaseServerClient();
  const store = await readEventExtensionsStore(supabase);
  return store.taskActivities?.[eventId] ?? [];
}

export async function listEventActivitiesFromSupabase(
  eventId: string,
): Promise<EventActivityLog[]> {
  const supabase = await createSupabaseServerClient();
  const [auditRes, profilesRes, rolesRes] = await Promise.all([
    supabase
      .from('buildx_audit_logs')
      .select('*')
      .eq('entity_table', 'buildx_events')
      .eq('entity_id', eventId)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase.from('profiles').select('id, full_name'),
    supabase.from('user_roles').select('user_id, role'),
  ]);

  const profileNames = new Map((profilesRes.data ?? []).map((p) => [p.id, p.full_name]));
  const roleByUserId = new Map((rolesRes.data ?? []).map((r) => [r.user_id, r.role]));

  return (auditRes.data ?? []).map((a) => {
    const metadata =
      a.metadata && typeof a.metadata === 'object' ? (a.metadata as Record<string, unknown>) : {};
    return {
      id: a.id,
      eventId,
      actorName: (a.actor_id && profileNames.get(a.actor_id)) || 'BuildX Admin',
      actorRole: mapRoleToActorLabel(a.actor_id ? roleByUserId.get(a.actor_id) : undefined),
      action: a.action,
      summary: typeof metadata.summary === 'string' ? metadata.summary : a.action,
      createdAt: a.created_at,
    };
  });
}
