import 'server-only';

import {
  activateOrganizationLeadAccountInSupabaseAction,
  addOrSubmitOrganizationMemberInSupabaseAction,
  createOrganizationInSupabaseAction,
  createOrSubmitDomainInSupabaseAction,
  getOrganizationBundleSupabaseAction,
  getOrganizationByIdSupabaseAction,
  inspectOrganizationInvitationTokenSupabaseAction,
  listOrganizationEventsSupabaseAction,
  listOrganizationsSupabaseAction,
  listOrganizationSubmissionsSupabaseAction,
  removeOrSubmitOrganizationMemberInSupabaseAction,
  reviewOrganizationSubmissionInSupabaseAction,
  sendOfficialOrganizationEmailsInSupabaseAction,
  sendOrganizationLeadInvitationInSupabaseAction,
  updateOrganizationInSupabaseAction,
  updateOrSubmitDomainInSupabaseAction,
  updateOrSubmitOrganizationMemberInSupabaseAction,
} from '@/lib/actions/supabase-organizations';
import type {
  EventRecord,
  OrganizationApprovalStatus,
  OrganizationDetailBundle,
  OrganizationDomain,
  OrganizationHierarchyTier,
  OrganizationInvitation,
  OrganizationLeadershipRole,
  OrganizationMember,
  OrganizationRecord,
  OrganizationStatus,
  OrganizationSubmission,
  UserAccount,
} from '@/types/buildx';

export interface CreateOrUpdateOrganizationInput {
  name: string;
  code: string;
  tagline?: string;
  description: string;
  category: string;
  departmentScope?: string;
  facultyAdvisor?: string;
  contactEmail: string;
  contactPhone: string;
  location?: string;
  foundedYear?: number;
  bannerUrl?: string;
  bannerFileName?: string;
  status?: OrganizationStatus;
}

export interface DomainUpsertInput {
  name: string;
  description: string;
  status?: 'Active' | 'Inactive';
  leadMemberId?: string;
}

export interface AddOrganizationMemberInput {
  name: string;
  email: string;
  phone?: string;
  leadershipRole?: OrganizationLeadershipRole;
  hierarchyTier?: OrganizationHierarchyTier;
  roleTitle?: string;
  designation?: string;
  domainId?: string;
  linkedinUrl?: string;
  studentId?: string;
  departmentCode: string;
  academicYear?: 1 | 2 | 3 | 4;
  bio?: string;
  status?: 'Active' | 'Inactive';
}

export interface OfficialOrgEmailInput {
  targetGroup:
    | 'main_lead'
    | 'co_lead'
    | 'domain_leads_all'
    | 'domain_leads_selected'
    | 'executives_all'
    | 'executives_selected'
    | 'custom_selection';
  selectedMemberIds?: string[];
  domainId?: string;
  academicYear?: number;
  designation?: string;
  allowPendingOverride?: boolean;
  subject: string;
  body: string;
}

export async function listOrganizations(
  viewer?: UserAccount | null,
): Promise<OrganizationRecord[]> {
  return listOrganizationsSupabaseAction(viewer);
}

export async function getOrganizationById(
  orgId: string,
  viewer?: UserAccount | null,
): Promise<OrganizationRecord | null> {
  return getOrganizationByIdSupabaseAction(orgId, viewer);
}

export async function listOrganizationEvents(
  org: OrganizationRecord,
  viewer: UserAccount,
): Promise<EventRecord[]> {
  return listOrganizationEventsSupabaseAction(org.id, viewer);
}

export async function getOrganizationBundle(
  orgId: string,
  viewer: UserAccount,
): Promise<OrganizationDetailBundle | null> {
  return getOrganizationBundleSupabaseAction(orgId, viewer);
}

export async function createOrganizationRecord(
  input: CreateOrUpdateOrganizationInput,
  actor: UserAccount,
): Promise<OrganizationRecord> {
  return createOrganizationInSupabaseAction(input, actor);
}

export async function updateOrganizationRecord(
  orgId: string,
  input: Partial<CreateOrUpdateOrganizationInput>,
  actor: UserAccount,
): Promise<{ organization?: OrganizationRecord; submission?: OrganizationSubmission }> {
  return updateOrganizationInSupabaseAction(orgId, input, actor);
}

export async function createOrSubmitDomain(
  orgId: string,
  input: DomainUpsertInput,
  actor: UserAccount,
  options?: { asDraft?: boolean },
): Promise<{ domain?: OrganizationDomain; submission?: OrganizationSubmission }> {
  return createOrSubmitDomainInSupabaseAction(orgId, input, actor, options);
}

export async function updateOrSubmitDomain(
  orgId: string,
  domainId: string,
  input: Partial<DomainUpsertInput>,
  actor: UserAccount,
  options?: { asDraft?: boolean },
): Promise<{ domain?: OrganizationDomain; submission?: OrganizationSubmission }> {
  return updateOrSubmitDomainInSupabaseAction(orgId, domainId, input, actor, options);
}

export async function addOrSubmitOrganizationMember(
  orgId: string,
  input: AddOrganizationMemberInput,
  actor: UserAccount,
  options?: { asDraft?: boolean },
): Promise<{
  member?: OrganizationMember;
  submission?: OrganizationSubmission;
}> {
  return addOrSubmitOrganizationMemberInSupabaseAction(orgId, input, actor, options);
}

export async function updateOrSubmitOrganizationMember(
  orgId: string,
  memberId: string,
  input: Partial<AddOrganizationMemberInput>,
  actor: UserAccount,
  options?: { asDraft?: boolean },
): Promise<{ member?: OrganizationMember; submission?: OrganizationSubmission }> {
  return updateOrSubmitOrganizationMemberInSupabaseAction(
    orgId,
    memberId,
    input as Record<string, unknown>,
    actor,
    options,
  );
}

export async function removeOrSubmitOrganizationMember(
  orgId: string,
  memberId: string,
  actor: UserAccount,
): Promise<{ removed?: boolean; submission?: OrganizationSubmission }> {
  return removeOrSubmitOrganizationMemberInSupabaseAction(orgId, memberId, actor);
}

export async function listOrganizationSubmissions(
  viewer: UserAccount,
  filters?: { organizationId?: string; status?: OrganizationApprovalStatus | 'All' },
): Promise<OrganizationSubmission[]> {
  return listOrganizationSubmissionsSupabaseAction(viewer, filters);
}

export async function reviewOrganizationSubmission(
  input: {
    submissionId: string;
    decision: 'Approved' | 'Rejected';
    reason?: string;
  },
  actor: UserAccount,
): Promise<OrganizationSubmission> {
  return reviewOrganizationSubmissionInSupabaseAction(input, actor);
}

export async function sendOrganizationLeadInvitation(
  orgId: string,
  memberId: string,
  originBaseUrl: string,
  actor: UserAccount,
): Promise<{ invitation: OrganizationInvitation; activationUrl: string; emailNote: string }> {
  const res = await sendOrganizationLeadInvitationInSupabaseAction(
    { organizationId: orgId, memberId, baseUrl: originBaseUrl },
    actor,
  );
  return {
    invitation: res.invitation,
    activationUrl: res.activationUrl,
    emailNote: res.emailNote,
  };
}

export async function inspectOrganizationInvitationToken(rawToken: string): Promise<{
  valid: boolean;
  reason?: string;
  invitation?: OrganizationInvitation;
}> {
  return inspectOrganizationInvitationTokenSupabaseAction(rawToken);
}

export async function activateOrganizationLeadAccount(input: {
  token: string;
  password: string;
}): Promise<{ user: UserAccount; invitation: OrganizationInvitation }> {
  return activateOrganizationLeadAccountInSupabaseAction(input);
}

export async function sendOfficialOrganizationEmails(
  orgId: string,
  input: OfficialOrgEmailInput,
  actor: UserAccount,
): Promise<{
  batchId: string;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  deliveryMode: 'smtp' | 'server_queue';
  note: string;
}> {
  return sendOfficialOrganizationEmailsInSupabaseAction(orgId, input, actor);
}
