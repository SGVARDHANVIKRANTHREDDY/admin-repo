import 'server-only';

import {
  mapHierarchyTierToLeadershipRole,
  mapLeadershipRoleToHierarchyTier,
  partitionOrganizationPeople,
} from '@/lib/organizations-helpers';
import {
  sanitizeOrganizationBundleForViewer,
  sanitizeOrganizationForViewer,
} from '@/lib/privacy';
import { mapDbEventCategory, mapDbEventStatus, mapDbEventType } from '@/lib/queries/events';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type {
  AuditActorRole,
  EventRecord,
  OrganizationActivityLog,
  OrganizationDetailBundle,
  OrganizationDomain,
  OrganizationHierarchyTier,
  OrganizationInvitation,
  OrganizationMember,
  OrganizationRecord,
  OrganizationStatus,
  OrganizationSubmission,
  UserAccount,
} from '@/types/buildx';

export interface OrganizationMetaExtension {
  tagline?: string;
  departmentScope?: string;
  facultyAdvisor?: string;
  contactEmail?: string;
  contactPhone?: string;
  location?: string;
  foundedYear?: number;
  bannerUrl?: string;
  bannerFileName?: string;
}

export interface OrganizationMemberMetaExtension {
  hierarchyTier?: OrganizationHierarchyTier;
  leadershipRole?: OrganizationMember['leadershipRole'];
  roleTitle?: string;
  designation?: string;
  domainId?: string;
  linkedinUrl?: string;
  academicYear?: 1 | 2 | 3 | 4;
}

export interface OrganizationExtensionsStore {
  meta?: Record<string, OrganizationMetaExtension>;
  domains?: Record<string, OrganizationDomain[]>;
  membersMeta?: Record<string, OrganizationMemberMetaExtension>;
  submissions?: OrganizationSubmission[];
}

export const ORG_EXTENSIONS_SETTINGS_KEY = 'organization_extensions';

function mapDbOrgStatus(status: string | null | undefined): OrganizationStatus {
  switch ((status ?? '').toLowerCase()) {
    case 'recruiting':
      return 'Recruiting';
    case 'inactive':
    case 'archived':
      return 'Inactive';
    default:
      return 'Active';
  }
}

function mapPositionToHierarchyTier(position: string | null | undefined): OrganizationHierarchyTier {
  const lower = (position ?? '').toLowerCase();
  if (
    lower === 'main lead' ||
    lower.includes('main lead') ||
    (lower.includes('president') && !lower.includes('vice'))
  ) {
    return 'President';
  }
  if (lower.includes('vice') || lower.includes('co-lead') || lower.includes('colead')) {
    return 'Vice President';
  }
  if (lower.includes('domain') || lower.includes('core')) {
    return 'Core Member';
  }
  if (lower.includes('exec')) {
    return 'Executive';
  }
  return 'Member';
}

function mapMembershipStatus(status: string | null | undefined): OrganizationMember['status'] {
  switch ((status ?? '').toLowerCase()) {
    case 'removed':
    case 'declined':
      return 'Removed';
    case 'inactive':
    case 'invited':
      return 'Inactive';
    default:
      return 'Active';
  }
}

function mapInvitationStatus(status: string | null | undefined): OrganizationInvitation['status'] {
  switch ((status ?? '').toLowerCase()) {
    case 'accepted':
      return 'Accepted';
    case 'declined':
    case 'rejected':
    case 'revoked':
    case 'cancelled':
      return 'Revoked';
    case 'expired':
      return 'Expired';
    default:
      return 'Pending';
  }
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

function parseYearNumber(academicYear: string | null | undefined): 1 | 2 | 3 | 4 | undefined {
  if (!academicYear) return undefined;
  const n = Number.parseInt(String(academicYear).replace(/\D/g, ''), 10);
  if (n === 1 || n === 2 || n === 3 || n === 4) return n;
  return undefined;
}

export async function listOrganizationsFromSupabase(
  viewer?: UserAccount | null,
): Promise<OrganizationRecord[]> {
  const supabase = await createSupabaseServerClient();

  const [orgsRes, membersRes, eventsRes, profilesRes, extRes] = await Promise.all([
    supabase.from('buildx_organizations').select('*').order('name'),
    supabase.from('buildx_organization_members').select('id, organization_id, position, membership_status'),
    supabase.from('buildx_events').select('organizer_id'),
    supabase.from('profiles').select('id, full_name'),
    supabase
      .from('buildx_platform_settings')
      .select('setting_value')
      .eq('setting_key', ORG_EXTENSIONS_SETTINGS_KEY)
      .maybeSingle(),
  ]);

  const extStore =
    extRes.data?.setting_value &&
    typeof extRes.data.setting_value === 'object' &&
    !Array.isArray(extRes.data.setting_value)
      ? (extRes.data.setting_value as OrganizationExtensionsStore)
      : {};
  const extMetaByOrg = extStore.meta ?? {};
  const extDomainsByOrg = extStore.domains ?? {};
  const extMembersMeta = extStore.membersMeta ?? {};
  const extSubmissions = Array.isArray(extStore.submissions) ? extStore.submissions : [];

  const profileNames = new Map((profilesRes.data ?? []).map((p) => [p.id, p.full_name]));

  const memberStats = new Map<string, { leads: number; execs: number; total: number }>();
  for (const m of membersRes.data ?? []) {
    if ((m.membership_status ?? '').toLowerCase() === 'removed') continue;
    const prev = memberStats.get(m.organization_id) ?? { leads: 0, execs: 0, total: 0 };
    prev.total += 1;
    const mMeta = extMembersMeta[m.id] ?? {};
    const resolvedRole =
      mMeta.leadershipRole ??
      mapHierarchyTierToLeadershipRole(
        mMeta.hierarchyTier ?? mapPositionToHierarchyTier(m.position),
      );
    if (resolvedRole !== 'Executive Member') {
      prev.leads += 1;
    } else {
      prev.execs += 1;
    }
    memberStats.set(m.organization_id, prev);
  }

  const eventCounts = new Map<string, number>();
  for (const e of eventsRes.data ?? []) {
    if (e.organizer_id) {
      eventCounts.set(e.organizer_id, (eventCounts.get(e.organizer_id) ?? 0) + 1);
    }
  }

  return (orgsRes.data ?? [])
    .map((row): OrganizationRecord => {
      const m = memberStats.get(row.id) ?? { leads: 0, execs: 0, total: 0 };
      const meta = extMetaByOrg[row.id] ?? {};
      const orgDomains = extDomainsByOrg[row.id] ?? [];
      const pendingSubs = extSubmissions.filter(
        (s) => s.organizationId === row.id && s.status === 'Pending Approval',
      ).length;
      const code = (row.slug || row.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'ORG').toUpperCase();
      return {
        id: row.id,
        code,
        name: row.name,
        tagline: meta.tagline || row.organization_type || 'Student Organization',
        description: row.description ?? '',
        category: row.organization_type || 'Club',
        departmentScope: meta.departmentScope || 'All Departments',
        facultyAdvisor: meta.facultyAdvisor || 'SVCE Faculty Advisor',
        contactEmail: meta.contactEmail || `${(row.slug || 'org').toLowerCase()}@buildx.svce.ac.in`,
        contactPhone: meta.contactPhone,
        location: meta.location || 'SVCE Campus',
        foundedYear: meta.foundedYear || Number(row.created_at.slice(0, 4)) || 2024,
        bannerUrl: meta.bannerUrl,
        bannerFileName: meta.bannerFileName,
        status: mapDbOrgStatus(row.status),
        approvalStatus: 'Approved',
        createdById: row.created_by ?? undefined,
        createdByName: (row.created_by && profileNames.get(row.created_by)) || 'BuildX Admin',
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        leadsCount: m.leads,
        domainsCount: orgDomains.length,
        executivesCount: m.execs,
        studentsCount: m.execs,
        membersCount: m.total,
        pendingSubmissionsCount: pendingSubs,
        eventsCount: eventCounts.get(row.id) ?? 0,
      };
    })
    .map((org) => sanitizeOrganizationForViewer(org, viewer));
}

export async function getOrganizationBundleFromSupabase(
  orgId: string,
  viewer?: UserAccount | null,
): Promise<OrganizationDetailBundle | null> {
  const supabase = await createSupabaseServerClient();

  const [orgRes, membersRes, invitationsRes, auditRes, eventsRes, profilesRes, registryRes, deptsRes, rolesRes, extRes] =
    await Promise.all([
      supabase.from('buildx_organizations').select('*').eq('id', orgId).maybeSingle(),
      supabase
        .from('buildx_organization_members')
        .select('*')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false }),
      supabase
        .from('buildx_organization_invitations')
        .select('*')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false }),
      supabase
        .from('buildx_audit_logs')
        .select('*')
        .eq('entity_table', 'buildx_organizations')
        .eq('entity_id', orgId)
        .order('created_at', { ascending: false })
        .limit(40),
      supabase
        .from('buildx_events')
        .select('*')
        .eq('organizer_id', orgId)
        .order('starts_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, roll_number, phone_number, student_registry_id, bio'),
      supabase.from('student_registry').select('id, roll_number, college_email, department_id, academic_year'),
      supabase.from('departments').select('id, department_code'),
      supabase.from('user_roles').select('user_id, role'),
      supabase
        .from('buildx_platform_settings')
        .select('setting_value')
        .eq('setting_key', ORG_EXTENSIONS_SETTINGS_KEY)
        .maybeSingle(),
    ]);

  const extStore =
    extRes.data?.setting_value &&
    typeof extRes.data.setting_value === 'object' &&
    !Array.isArray(extRes.data.setting_value)
      ? (extRes.data.setting_value as OrganizationExtensionsStore)
      : {};
  const meta = (extStore.meta ?? {})[orgId] ?? {};
  const rawDomains = (extStore.domains ?? {})[orgId] ?? [];
  const membersMeta = extStore.membersMeta ?? {};
  const orgSubmissions = (Array.isArray(extStore.submissions) ? extStore.submissions : []).filter(
    (s) => s.organizationId === orgId,
  );
  const domainNameById = new Map(rawDomains.map((d) => [d.id, d.name]));

  const row = orgRes.data;
  if (!row) return null;

  const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const regById = new Map((registryRes.data ?? []).map((r) => [r.id, r]));
  const regByRoll = new Map(
    (registryRes.data ?? []).map((r) => [r.roll_number.trim().toLowerCase(), r]),
  );
  const deptById = new Map((deptsRes.data ?? []).map((d) => [d.id, d.department_code]));
  const roleByUserId = new Map((rolesRes.data ?? []).map((r) => [r.user_id, r.role]));

  const latestInvStatusByStudentId = new Map<string, string>();
  for (const inv of invitationsRes.data ?? []) {
    if (!latestInvStatusByStudentId.has(inv.invited_student_id)) {
      latestInvStatusByStudentId.set(inv.invited_student_id, (inv.status ?? '').toLowerCase());
    }
  }

  const members: OrganizationMember[] = (membersRes.data ?? []).map((m) => {
    const profile = profileById.get(m.student_id);
    const reg =
      (profile?.student_registry_id ? regById.get(profile.student_registry_id) : undefined) ??
      (profile?.roll_number ? regByRoll.get(profile.roll_number.trim().toLowerCase()) : undefined);
    const mMeta = membersMeta[m.id] ?? {};
    const leadershipRole =
      mMeta.leadershipRole ??
      mapHierarchyTierToLeadershipRole(mMeta.hierarchyTier ?? mapPositionToHierarchyTier(m.position));
    const tier = mMeta.hierarchyTier ?? mapLeadershipRoleToHierarchyTier(leadershipRole);
    const status = mapMembershipStatus(m.membership_status);
    const domainId = mMeta.domainId || undefined;
    const latestInvStatus = latestInvStatusByStudentId.get(m.student_id);
    const accountStatus: OrganizationMember['accountStatus'] =
      latestInvStatus === 'accepted'
        ? 'Activated'
        : latestInvStatus === 'pending'
          ? 'Invited'
          : 'Not Invited';
    return {
      id: m.id,
      organizationId: m.organization_id,
      userId: m.student_id,
      name: profile?.full_name || 'BuildX Student',
      email: reg?.college_email || `${(profile?.roll_number || m.student_id).toLowerCase()}@svce.ac.in`,
      phone: profile?.phone_number ?? undefined,
      hierarchyTier: tier,
      leadershipRole,
      roleTitle: mMeta.roleTitle || m.position || leadershipRole,
      designation: mMeta.designation || mMeta.roleTitle || m.position || undefined,
      domainId,
      domainName: domainId ? domainNameById.get(domainId) : undefined,
      linkedinUrl: mMeta.linkedinUrl || undefined,
      studentId: profile?.roll_number ?? reg?.roll_number ?? undefined,
      departmentCode: (reg?.department_id && deptById.get(reg.department_id)) || 'GEN',
      academicYear: mMeta.academicYear ?? parseYearNumber(reg?.academic_year),
      bio: profile?.bio ?? undefined,
      joinedDate: (m.joined_at ?? m.created_at).slice(0, 10),
      status,
      approvalStatus: 'Approved',
      accountStatus,
    };
  });

  const memberById = new Map(members.map((m) => [m.id, m]));
  const memberByUserId = new Map(members.filter((m) => m.userId).map((m) => [m.userId!, m]));

  const orgDomains: OrganizationDomain[] = rawDomains.map((dom) => {
    const lead = dom.leadMemberId ? memberById.get(dom.leadMemberId) : undefined;
    return {
      ...dom,
      leadUserId: lead?.userId ?? dom.leadUserId,
      leadName: lead?.name ?? dom.leadName,
      leadEmail: lead?.email ?? dom.leadEmail,
    };
  });

  const invitations: OrganizationInvitation[] = (invitationsRes.data ?? []).map((inv) => {
    const invitedProfile = profileById.get(inv.invited_student_id);
    const invitedReg = invitedProfile?.student_registry_id
      ? regById.get(invitedProfile.student_registry_id)
      : undefined;
    const inviterProfile = profileById.get(inv.invited_by);
    const linkedMember = memberByUserId.get(inv.invited_student_id);
    return {
      id: inv.id,
      organizationId: inv.organization_id,
      organizationName: row.name,
      memberId: linkedMember?.id,
      userId: inv.invited_student_id,
      name: invitedProfile?.full_name || 'Invited Student',
      email:
        invitedReg?.college_email ||
        `${(invitedProfile?.roll_number || inv.invited_student_id).toLowerCase()}@svce.ac.in`,
      leadershipRole: linkedMember?.leadershipRole ?? 'Executive Member',
      domainId: linkedMember?.domainId,
      domainName: linkedMember?.domainName,
      status: mapInvitationStatus(inv.status),
      expiresAt: new Date(Date.parse(inv.created_at) + 7 * 86400_000).toISOString(),
      invitedByName: inviterProfile?.full_name || 'BuildX Admin',
      createdAt: inv.created_at,
      acceptedAt: inv.responded_at ?? undefined,
    };
  });

  const activities: OrganizationActivityLog[] = (auditRes.data ?? []).map((a) => {
    const actorProfile = a.actor_id ? profileById.get(a.actor_id) : undefined;
    const metadata =
      a.metadata && typeof a.metadata === 'object' ? (a.metadata as Record<string, unknown>) : {};
    return {
      id: a.id,
      organizationId: orgId,
      actorName: actorProfile?.full_name || 'BuildX Admin',
      actorRole: mapRoleToActorLabel(a.actor_id ? roleByUserId.get(a.actor_id) : undefined),
      action: a.action,
      summary: typeof metadata.summary === 'string' ? metadata.summary : a.action,
      createdAt: a.created_at,
    };
  });

  const partitioned = partitionOrganizationPeople(members);
  const code = (row.slug || row.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'ORG').toUpperCase();
  const org: OrganizationRecord = {
    id: row.id,
    code,
    name: row.name,
    tagline: meta.tagline || row.organization_type || 'Student Organization',
    description: row.description ?? '',
    category: row.organization_type || 'Club',
    departmentScope: meta.departmentScope || 'All Departments',
    facultyAdvisor: meta.facultyAdvisor || 'SVCE Faculty Advisor',
    contactEmail: meta.contactEmail || `${(row.slug || 'org').toLowerCase()}@buildx.svce.ac.in`,
    contactPhone: meta.contactPhone,
    location: meta.location || 'SVCE Campus',
    foundedYear: meta.foundedYear || Number(row.created_at.slice(0, 4)) || 2024,
    bannerUrl: meta.bannerUrl,
    bannerFileName: meta.bannerFileName,
    status: mapDbOrgStatus(row.status),
    approvalStatus: 'Approved',
    createdById: row.created_by ?? undefined,
    createdByName: (row.created_by && profileById.get(row.created_by)?.full_name) || 'BuildX Admin',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    leadsCount: partitioned.leads.length,
    domainsCount: orgDomains.length,
    executivesCount: partitioned.executives.length,
    studentsCount: partitioned.executives.length,
    membersCount: partitioned.leads.length + partitioned.executives.length,
    pendingSubmissionsCount: orgSubmissions.filter((s) => s.status === 'Pending Approval').length,
    eventsCount: (eventsRes.data ?? []).length,
  };

  const events: EventRecord[] = (eventsRes.data ?? []).map((e) => {
    const deptCode = e.department_id ? deptById.get(e.department_id) : undefined;
    const creator = profileById.get(e.created_by);
    return {
      id: e.id,
      eventCode: e.slug || `BX-EVT-${e.id.slice(0, 6).toUpperCase()}`,
      name: e.title,
      description: e.description ?? '',
      category: mapDbEventCategory(e.event_category),
      eventType: mapDbEventType(e.event_type),
      status: mapDbEventStatus(e.status),
      departmentCode: deptCode,
      eligibleDepartments: deptCode ? [deptCode] : [],
      organizationId: e.organizer_id ?? undefined,
      organizationName: row.name,
      associationName: row.name,
      eligibleBranches: deptCode ? [deptCode] : [],
      eligibilityMode: deptCode ? 'departments' : 'branches_associations',
      posterUrl: e.cover_image_path ?? undefined,
      eventDate: (e.starts_at ?? e.created_at).slice(0, 10),
      startTime: e.starts_at?.slice(11, 16) || '09:00',
      endTime: e.ends_at?.slice(11, 16) || '17:00',
      venue: e.venue || e.meeting_url || 'Main Campus',
      registrationOpenDate: (e.registration_starts_at ?? e.created_at).slice(0, 10),
      registrationCloseDate: (e.registration_ends_at ?? e.starts_at).slice(0, 10),
      maxCapacity: e.max_participants ?? 200,
      requireApproval: false,
      organizerName: row.name,
      organizerEmail: org.contactEmail,
      primaryOrganizerUserId: e.created_by,
      coordinators: [],
      contactInfo: creator?.phone_number ?? '',
      assignedAdminIds: e.created_by ? [e.created_by] : [],
      assignedAdminNames: creator?.full_name ? [creator.full_name] : [],
      certificateEligibilityRule: 'present_only',
      customFields: [],
      reminderConfig: {
        hours24: true,
        hours2: true,
        onRegistrationOpen: true,
      },
      createdById: e.created_by,
      createdByName: creator?.full_name || 'BuildX Admin',
      createdAt: e.created_at,
      updatedAt: e.updated_at,
    };
  });

  const bundle: OrganizationDetailBundle = {
    organization: org,
    leads: partitioned.leads,
    executives: partitioned.executives,
    members: partitioned.orderedAll,
    domains: orgDomains,
    submissions: orgSubmissions,
    invitations,
    events,
    activities,
  };

  return sanitizeOrganizationBundleForViewer(bundle, viewer);
}
