import 'server-only';

import {
  createEventInSupabaseAction,
  createEventTaskInSupabaseAction,
  dispatchEventNotificationsAndRemindersInSupabaseAction,
  getEventByIdSupabaseAction,
  getEventDetailBundleSupabaseAction,
  getEventSummaryStatsSupabaseAction,
  listEventRegistrationsSupabaseAction,
  listEventTasksForUserSupabaseAction,
  markAttendanceBulkInSupabaseAction,
  registerStudentForEventInSupabaseAction,
  transitionEventLifecycleInSupabaseAction,
  updateEventInSupabaseAction,
  updateEventTaskInSupabaseAction,
  updateRegistrationStatusInSupabaseAction,
} from '@/lib/actions/supabase-events';
import { listEventsFromSupabase } from '@/lib/queries/events';
import type {
  CertificateCategory,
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
  EventSummaryStats,
  EventTask,
  EventTaskActivity,
  EventTaskPriority,
  EventTaskStatus,
  EventType,
  UserAccount,
} from '@/types/buildx';

export interface CreateOrUpdateEventInput {
  name: string;
  description: string;
  category: EventCategory;
  eventType: EventType;
  departmentCode?: string;
  eligibleDepartments?: string[];
  organizationId?: string;
  associationName?: string;
  eligibleBranches?: string[];
  eligibilityMode: EventEligibilityMode;
  eligibilityNotes?: string;
  posterUrl?: string;
  posterFileName?: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  registrationOpenDate: string;
  registrationCloseDate: string;
  maxCapacity: number;
  requireApproval?: boolean;
  organizerName: string;
  organizerEmail: string;
  primaryOrganizerUserId?: string;
  primaryOrganizerMemberId?: string;
  primaryOrganizerType?: EventOrganizerType;
  coordinators?: EventCoordinatorAssignment[];
  contactInfo: string;
  instructions?: string;
  assignedAdminIds?: string[];
  certificateEligibilityRule?: 'present_only' | 'registered_or_present';
  defaultCertificateTemplateId?: string;
  customFields?: EventCustomFieldDef[];
  reminderConfig?: EventReminderConfig;
  publishNow?: boolean;
}

export async function getEventById(eventId: string): Promise<EventRecord | null> {
  return getEventByIdSupabaseAction(eventId);
}

export async function listEventsForUser(user: UserAccount): Promise<EventRecord[]> {
  return listEventsFromSupabase(user);
}

export async function getEventSummaryStatsForUser(
  user: UserAccount,
): Promise<EventSummaryStats> {
  return getEventSummaryStatsSupabaseAction(user);
}

export async function createEventRecord(
  input: CreateOrUpdateEventInput,
  actor: UserAccount,
): Promise<EventRecord> {
  return createEventInSupabaseAction(input, actor);
}

export async function updateEventRecord(
  eventId: string,
  patch: Partial<CreateOrUpdateEventInput> & { status?: EventRecord['status'] },
  actor: UserAccount,
): Promise<EventRecord> {
  return updateEventInSupabaseAction(eventId, patch, actor);
}

export async function transitionEventLifecycle(
  eventId: string,
  action: 'publish' | 'cancel' | 'archive' | 'complete',
  actor: UserAccount,
  reason?: string,
) {
  return transitionEventLifecycleInSupabaseAction(eventId, action, actor, reason);
}

export async function listEventRegistrations(
  eventId?: string,
  actorUser?: UserAccount | null,
): Promise<EventRegistration[]> {
  return listEventRegistrationsSupabaseAction(eventId, actorUser);
}

export async function registerStudentForEvent(input: {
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
  return registerStudentForEventInSupabaseAction(input);
}

export async function updateRegistrationStatus(
  eventId: string,
  registrationId: string,
  status: EventRegistrationStatus,
  actor: UserAccount,
  certificateCategory?: CertificateCategory,
): Promise<EventRegistration> {
  return updateRegistrationStatusInSupabaseAction(
    eventId,
    registrationId,
    status,
    actor,
    certificateCategory,
  );
}

export async function markAttendanceBulk(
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
  return markAttendanceBulkInSupabaseAction(eventId, input, actor);
}

export async function listEventTasksForUser(
  user: UserAccount,
  eventId?: string,
): Promise<EventTask[]> {
  return listEventTasksForUserSupabaseAction(user, eventId);
}

export async function createEventTask(
  eventId: string,
  input: {
    title: string;
    description: string;
    assignedAdminId?: string;
    priority: EventTaskPriority;
    startDate?: string;
    dueDate: string;
  },
  actor: UserAccount,
): Promise<EventTask> {
  return createEventTaskInSupabaseAction(
    eventId,
    {
      ...input,
      startDate: input.startDate ?? new Date().toISOString().slice(0, 10),
    },
    actor,
  );
}

export async function updateEventTask(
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
  return updateEventTaskInSupabaseAction(eventId, taskId, patch, actor);
}

export async function dispatchEventNotificationsAndReminders(
  eventId: string,
  input: {
    kind: 'reminder_24h' | 'reminder_2h' | 'announcement' | 'custom_update';
    customSubject?: string;
    customMessage?: string;
  },
  actor: UserAccount,
): Promise<{ recipientCount: number; deliveryNote: string }> {
  return dispatchEventNotificationsAndRemindersInSupabaseAction(eventId, input, actor);
}

export async function getEventDetailBundle(
  eventId: string,
  user: UserAccount,
): Promise<{
  event: EventRecord;
  registrations: EventRegistration[];
  tasks: EventTask[];
  taskActivities: EventTaskActivity[];
  activities: EventActivityLog[];
} | null> {
  return getEventDetailBundleSupabaseAction(eventId, user);
}
