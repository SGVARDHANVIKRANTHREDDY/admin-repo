import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidLinkedInUrl,
  mapHierarchyTierToLeadershipRole,
  partitionOrganizationPeople,
  validateOrganizationInput,
  validateOrganizationMemberInput,
} from './organizations-helpers';
import {
  canApproveOrganizationSubmissions,
  canCreateOrganization,
  canManageOrganizationDirect,
  canManageOrganizationDomains,
  canSendOfficialOrganizationEmails,
  canSubmitOrganizationChanges,
  canViewOrganization,
} from './permissions';
import type { OrganizationMember, UserAccount } from '@/types/buildx';

const SUPER_ADMIN: UserAccount = {
  id: 'usr-super-1',
  name: 'Super Admin',
  email: 'super@buildx.edu',
  role: 'super_admin',
  active: true,
  createdAt: '2026-08-01',
};

const REGULAR_ADMIN: UserAccount = {
  id: 'usr-adm-1',
  name: 'Admin User',
  email: 'admin@buildx.edu',
  role: 'admin',
  active: true,
  createdAt: '2026-08-01',
};

const ORG_LEAD: UserAccount = {
  id: 'usr-orglead-gdg',
  name: 'Rohan Kulkarni',
  email: 'gdglead@buildx.edu',
  role: 'organization_lead',
  organizationId: 'org-gdg',
  organizationName: 'Google Developer Groups',
  active: true,
  createdAt: '2026-08-01',
};

const DOMAIN_LEAD: UserAccount = {
  id: 'usr-domlead-gdg',
  name: 'Domain Lead',
  email: 'domlead@buildx.edu',
  role: 'domain_lead',
  organizationId: 'org-gdg',
  domainId: 'dom-ai',
  active: true,
  createdAt: '2026-08-01',
};

const STUDENT: UserAccount = {
  id: 'usr-stu-1',
  name: 'Student A',
  email: 'student@buildx.edu',
  role: 'student',
  departmentCode: 'CSE',
  studentId: 'BX2026CS01',
  active: true,
  createdAt: '2026-08-01',
};

test('partitionOrganizationPeople splits Main Lead, Co-Lead, Domain Leads, and Executive Members cleanly', () => {
  const members: OrganizationMember[] = [
    {
      id: 'm1',
      organizationId: 'org-gdg',
      name: 'Zoya',
      email: 'zoya@student.buildx.edu',
      phone: '+91 98450 00001',
      hierarchyTier: 'Executive',
      leadershipRole: 'Executive Member',
      roleTitle: 'AI/ML Executive',
      designation: 'AI/ML Executive',
      departmentCode: 'CSM',
      joinedDate: '2026-08-10',
      status: 'Active',
      approvalStatus: 'Approved',
    },
    {
      id: 'm2',
      organizationId: 'org-gdg',
      name: 'Rohan',
      email: 'rohan@student.buildx.edu',
      hierarchyTier: 'President',
      leadershipRole: 'Main Lead',
      roleTitle: 'Main Lead',
      departmentCode: 'CSE',
      joinedDate: '2026-08-01',
      status: 'Active',
      approvalStatus: 'Approved',
    },
    {
      id: 'm3',
      organizationId: 'org-gdg',
      name: 'Diya',
      email: 'diya@student.buildx.edu',
      hierarchyTier: 'Core Member',
      leadershipRole: 'Domain Lead',
      roleTitle: 'Cloud Lead',
      domainId: 'dom-cloud',
      domainName: 'Cloud Computing',
      departmentCode: 'IT',
      joinedDate: '2026-08-03',
      status: 'Active',
      approvalStatus: 'Approved',
    },
    {
      id: 'm4',
      organizationId: 'org-gdg',
      name: 'Meera',
      email: 'meera@student.buildx.edu',
      hierarchyTier: 'Vice President',
      leadershipRole: 'Co-Lead',
      roleTitle: 'Co-Lead',
      departmentCode: 'ECE',
      joinedDate: '2026-08-02',
      status: 'Active',
      approvalStatus: 'Approved',
    },
  ];

  const partitioned = partitionOrganizationPeople(members);
  assert.equal(partitioned.mainLead?.id, 'm2');
  assert.equal(partitioned.coLead?.id, 'm4');
  assert.equal(partitioned.domainLeads.length, 1);
  assert.equal(partitioned.domainLeads[0]?.id, 'm3');
  assert.equal(partitioned.executives.length, 1);
  assert.equal(partitioned.executives[0]?.id, 'm1');
  assert.equal(mapHierarchyTierToLeadershipRole('President'), 'Main Lead');
  assert.equal(mapHierarchyTierToLeadershipRole('Vice President'), 'Co-Lead');
});

test('organization and member validators enforce formatting, LinkedIn, and domain rules', () => {
  const invalidOrg = validateOrganizationInput({
    name: 'A',
    code: 'bad code!',
    description: 'short',
    category: '',
    contactEmail: 'bad-email',
    contactPhone: '123',
  });
  assert.equal(invalidOrg.valid, false);
  assert.ok(invalidOrg.errors.name);
  assert.ok(invalidOrg.errors.code);
  assert.ok(invalidOrg.errors.description);
  assert.ok(invalidOrg.errors.contactEmail);
  assert.ok(invalidOrg.errors.contactPhone);

  assert.equal(isValidLinkedInUrl('https://www.linkedin.com/in/student-dev'), true);
  assert.equal(isValidLinkedInUrl('https://example.com/not-linkedin'), false);

  const invalidMember = validateOrganizationMemberInput({
    name: 'Lead Candidate',
    email: 'lead@buildx.edu',
    leadershipRole: 'Domain Lead',
    departmentCode: 'CSE',
    linkedinUrl: 'https://invalid.example.org',
  });
  assert.equal(invalidMember.valid, false);
  assert.ok(invalidMember.errors.designation);
  assert.ok(invalidMember.errors.linkedinUrl);

  const validExec = validateOrganizationMemberInput({
    name: 'Valid Executive',
    email: 'exec@student.buildx.edu',
    leadershipRole: 'Executive Member',
    designation: 'Web Development Executive',
    domainId: 'dom-web',
    domainName: 'Web Development',
    departmentCode: 'IT',
    academicYear: 3,
    linkedinUrl: 'https://linkedin.com/in/valid-exec',
  });
  assert.equal(validExec.valid, true);
});

test('organization RBAC isolates org leads to assigned organization and reserves approvals/emails for Super Admin', () => {
  assert.equal(canCreateOrganization(SUPER_ADMIN), true);
  assert.equal(canCreateOrganization(REGULAR_ADMIN), false);
  assert.equal(canCreateOrganization(ORG_LEAD), false);

  assert.equal(canViewOrganization(ORG_LEAD, 'org-gdg'), true);
  assert.equal(canViewOrganization(ORG_LEAD, 'org-ieee'), false);
  assert.equal(canViewOrganization(DOMAIN_LEAD, 'org-gdg'), true);
  assert.equal(canViewOrganization(DOMAIN_LEAD, 'org-ieee'), false);

  assert.equal(canManageOrganizationDirect(SUPER_ADMIN, 'org-gdg'), true);
  assert.equal(canManageOrganizationDirect(ORG_LEAD, 'org-gdg'), false);

  assert.equal(canSubmitOrganizationChanges(ORG_LEAD, 'org-gdg'), true);
  assert.equal(canSubmitOrganizationChanges(ORG_LEAD, 'org-ieee'), false);
  assert.equal(canSubmitOrganizationChanges(DOMAIN_LEAD, 'org-gdg'), false);
  assert.equal(canSubmitOrganizationChanges(STUDENT, 'org-gdg'), false);

  assert.equal(canManageOrganizationDomains(ORG_LEAD, 'org-gdg'), true);
  assert.equal(canManageOrganizationDomains(ORG_LEAD, 'org-ieee'), false);

  assert.equal(canApproveOrganizationSubmissions(SUPER_ADMIN), true);
  assert.equal(canApproveOrganizationSubmissions(REGULAR_ADMIN), false);
  assert.equal(canApproveOrganizationSubmissions(ORG_LEAD), false);

  assert.equal(canSendOfficialOrganizationEmails(SUPER_ADMIN), true);
  assert.equal(canSendOfficialOrganizationEmails(ORG_LEAD), false);
});
