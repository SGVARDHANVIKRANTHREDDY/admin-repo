import 'server-only';

import {
  appendBuildXNotificationAndAuditInSupabaseAction,
  appendProjectCommentInSupabaseAction,
  applyProjectDecisionInSupabaseAction,
  bulkMutateMailInSupabaseAction,
  bulkMutateStudentsInSupabaseAction,
  createDepartmentInSupabaseAction,
  createEmailTemplateInSupabaseAction,
  createPrincipalInSupabaseAction,
  createProjectSubmissionInSupabaseAction,
  createStudentInSupabaseAction,
  deleteEmailTemplateInSupabaseAction,
  deletePrincipalInSupabaseAction,
  markNotificationsReadInSupabaseAction,
  mutateSingleMailInSupabaseAction,
  recordPersonalizedEmailBatchLogInSupabaseAction,
  recordSignOutEventInSupabaseAction,
  saveOrUpdateDraftInSupabaseAction,
  sendAndLogEmailCampaignInSupabaseAction,
  sendMailComposeInSupabaseAction,
  submitProjectRevisionInSupabaseAction,
  switchRolePreviewInSupabaseAction,
  updateDepartmentInSupabaseAction,
  updatePlatformSettingsSectionInSupabaseAction,
  updatePrincipalInSupabaseAction,
  updateStudentInSupabaseAction,
} from '@/lib/actions/supabase-state';
import { loadSupabaseBuildXState } from '@/lib/queries/supabase-state';
import type {
  AccountStatus,
  AuditActionType,
  BuildXState,
  Department,
  EmailAttachmentMeta,
  EmailTemplate,
  EmailTemplateCategory,
  MailMessage,
  MailRecipientRef,
  PlatformSettings,
  Principal,
  ProjectStatus,
  ProjectSubmission,
  Student,
  TicketRecord,
  UserAccount,
} from '@/types/buildx';

export type SingleMailAction =
  | 'mark_read'
  | 'mark_unread'
  | 'toggle_star'
  | 'move_to_trash'
  | 'restore'
  | 'delete_forever';

export type BulkMailAction =
  | 'mark_read'
  | 'mark_unread'
  | 'star'
  | 'unstar'
  | 'move_to_trash'
  | 'restore'
  | 'delete_forever'
  | 'empty_trash';

export async function getPublicBuildXState(
  currentUser?: UserAccount | null,
): Promise<BuildXState> {
  return loadSupabaseBuildXState(currentUser);
}

export async function readBuildXRawState(): Promise<BuildXState> {
  return loadSupabaseBuildXState(null);
}

export async function createStudentRecord(
  input: Omit<Student, 'id' | 'joinedDate' | 'projectsCount'>,
): Promise<{ state: BuildXState; student: Student }> {
  return createStudentInSupabaseAction(input);
}

export async function updateStudentRecord(
  id: string,
  patch: Partial<Student>,
): Promise<BuildXState | null> {
  return updateStudentInSupabaseAction(id, patch);
}

export async function bulkMutateStudents(
  ids: string[],
  operation: { type: 'status'; status: AccountStatus } | { type: 'delete' },
): Promise<BuildXState> {
  return bulkMutateStudentsInSupabaseAction(ids, operation);
}

export async function createDepartmentRecord(
  input: Omit<Department, 'id'>,
): Promise<BuildXState> {
  return createDepartmentInSupabaseAction(input);
}

export async function updateDepartmentRecord(
  id: string,
  input:
    | { mode: 'assign_hod'; hodName: string; hodEmail: string }
    | { mode: 'toggle_status' }
    | { mode: 'patch'; patch: Partial<Department> },
): Promise<BuildXState | null> {
  return updateDepartmentInSupabaseAction(id, input);
}

export async function createPrincipalRecord(
  input: Omit<Principal, 'id' | 'joinedDate'>,
): Promise<BuildXState> {
  return createPrincipalInSupabaseAction(input);
}

export async function updatePrincipalRecord(
  id: string,
  input:
    | { mode: 'toggle_active' }
    | { mode: 'password_reset'; recipientEmail?: string }
    | { mode: 'patch'; patch: Partial<Principal> },
): Promise<BuildXState | null> {
  return updatePrincipalInSupabaseAction(id, input);
}

export async function deletePrincipalRecord(id: string): Promise<BuildXState | null> {
  return deletePrincipalInSupabaseAction(id);
}

export async function applyProjectDecision(
  projectId: string,
  status: ProjectStatus,
  note?: string,
  actorUser?: UserAccount | null,
  emailOverride?: { subject?: string; body?: string; templateId?: string },
) {
  return applyProjectDecisionInSupabaseAction(projectId, status, note, actorUser, emailOverride);
}

export async function appendProjectComment(
  projectId: string,
  text: string,
  actorUser?: UserAccount | null,
): Promise<BuildXState | null> {
  return appendProjectCommentInSupabaseAction(projectId, text, actorUser);
}

export async function createProjectSubmissionOnServer(
  input: {
    title: string;
    category: string;
    departmentCode: string;
    supervisor?: string;
    abstract: string;
    documentName?: string;
    documentSummary?: string;
  },
  actorUser: UserAccount,
): Promise<{
  state: BuildXState;
  project: ProjectSubmission;
  linkedTicket: TicketRecord;
}> {
  return createProjectSubmissionInSupabaseAction(input, actorUser);
}

export async function submitProjectRevisionOnServer(
  projectId: string,
  input: {
    documentName: string;
    documentSummary: string;
    revisionNote: string;
  },
  actorUser: UserAccount,
): Promise<{
  state: BuildXState;
  project: ProjectSubmission;
  linkedTicket: TicketRecord;
} | null> {
  return submitProjectRevisionInSupabaseAction(projectId, input, actorUser);
}

export async function updatePlatformSettingsSection<K extends keyof PlatformSettings>(
  section: K,
  data: PlatformSettings[K],
  label: string,
): Promise<BuildXState> {
  return updatePlatformSettingsSectionInSupabaseAction(section, data, label);
}

export async function sendAndLogEmailCampaign(input: {
  subject: string;
  body: string;
  audienceSummary: string;
  recipients: {
    name: string;
    email: string;
    role: 'Student' | 'HOD' | 'Principal' | 'Custom';
    departmentCode?: string;
    departmentName?: string;
    institution?: string;
  }[];
  attachments?: EmailAttachmentMeta[];
}): Promise<{ state: BuildXState; deliveryNote: string }> {
  return sendAndLogEmailCampaignInSupabaseAction(input);
}

export async function markNotificationsReadOnServer(id?: string): Promise<BuildXState> {
  return markNotificationsReadInSupabaseAction(id);
}

export async function switchRolePreviewOnServer(
  roleId: UserAccount['role'],
): Promise<BuildXState> {
  return switchRolePreviewInSupabaseAction(roleId);
}

export async function recordSignOutEvent(): Promise<BuildXState> {
  return recordSignOutEventInSupabaseAction();
}

export async function saveOrUpdateDraftOnServer(input: {
  draftId?: string;
  to: MailRecipientRef[];
  subject: string;
  body: string;
  projectCode?: string;
  attachments?: EmailAttachmentMeta[];
}): Promise<{ state: BuildXState; draft: MailMessage }> {
  return saveOrUpdateDraftInSupabaseAction(input);
}

export async function sendMailComposeOnServer(input: {
  draftId?: string;
  to: MailRecipientRef[];
  subject: string;
  body: string;
  inReplyToId?: string;
  category?: string;
  projectCode?: string;
  attachments?: EmailAttachmentMeta[];
}): Promise<{ state: BuildXState; message: MailMessage; deliveryNote: string }> {
  return sendMailComposeInSupabaseAction(input);
}

export async function mutateSingleMailOnServer(
  id: string,
  action: SingleMailAction,
): Promise<BuildXState | null> {
  return mutateSingleMailInSupabaseAction(id, action);
}

export async function bulkMutateMailOnServer(
  ids: string[],
  action: BulkMailAction,
): Promise<BuildXState> {
  return bulkMutateMailInSupabaseAction(ids, action);
}

export async function createEmailTemplateOnServer(input: {
  title: string;
  category: EmailTemplateCategory;
  description: string;
  subject: string;
  body: string;
}): Promise<{ state: BuildXState; template: EmailTemplate }> {
  return createEmailTemplateInSupabaseAction(input);
}

export async function deleteEmailTemplateOnServer(id: string): Promise<BuildXState | null> {
  return deleteEmailTemplateInSupabaseAction(id);
}

export async function appendBuildXNotificationAndAudit(input: {
  actorUser?: UserAccount | null;
  action?: AuditActionType;
  summary?: string;
  affectedEntity?: string;
  departmentCode?: string;
  recipientsNotified?: number;
  notification?: { title: string; description: string; targetRoute: string };
  audit?: {
    action: AuditActionType;
    summary: string;
    affectedEntity?: string;
    departmentCode?: string;
    recipientsNotified?: number;
    reasonOrNote?: string;
    previousStatus?: string;
    newStatus?: string;
  };
  notifications?: Array<{
    id?: string;
    title: string;
    description: string;
    targetRoute: string;
  }>;
  activityAction?: string;
  activityTarget?: string;
}): Promise<BuildXState> {
  return appendBuildXNotificationAndAuditInSupabaseAction(input);
}

export async function recordPersonalizedEmailBatchLogInStore(input: {
  actorUser: UserAccount;
  subject: string;
  audienceSummary: string;
  recipients: { name: string; email: string; departmentCode?: string }[];
  bodyPreview: string;
  deliveryMode: 'smtp' | 'server_queue';
  auditSummary: string;
  attachments?: EmailAttachmentMeta[];
  rolePreviews?: Array<{
    role: 'Student' | 'HOD' | 'Principal' | 'Custom';
    recipientEmail: string;
    formattedEmail: string;
  }>;
}): Promise<BuildXState> {
  return recordPersonalizedEmailBatchLogInSupabaseAction(input);
}
