import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  canViewAllContactNumbers,
  canViewSupportTicketContactNumber,
  sanitizeEventRegistrationForViewer,
  sanitizeOrganizationBundleForViewer,
  sanitizeOrganizationForViewer,
  sanitizePrincipalForViewer,
  sanitizeStudentForViewer,
  sanitizeUserAccountForViewer,
} from './privacy';
import type {
  EventRegistration,
  OrganizationDetailBundle,
  Principal,
  Student,
  TicketRecord,
  UserAccount,
} from '@/types/buildx';

const SUPER_ADMIN: UserAccount = {
  id: 'usr-super-1',
  name: 'Super Admin',
  email: 'super@buildx.edu',
  role: 'super_admin',
  phone: '+91 98450 10001',
  active: true,
  createdAt: '2026-08-01',
};

const REGULAR_ADMIN: UserAccount = {
  id: 'usr-adm-1',
  name: 'Anjali Verma',
  email: 'admin@buildx.edu',
  role: 'admin',
  departmentScopes: ['CSE', 'ECE'],
  phone: '+91 98450 20001',
  active: true,
  createdAt: '2026-08-01',
};

const OTHER_ADMIN: UserAccount = {
  id: 'usr-adm-2',
  name: 'Karthik Rao',
  email: 'karthik.admin@buildx.edu',
  role: 'admin',
  departmentScopes: ['EEE'],
  phone: '+91 98450 20002',
  active: true,
  createdAt: '2026-08-01',
};

const PRINCIPAL: UserAccount = {
  id: 'usr-pri-1',
  name: 'Principal User',
  email: 'principal@buildx.edu',
  role: 'principal',
  active: true,
  createdAt: '2026-08-01',
};

const HOD_CSE: UserAccount = {
  id: 'usr-hod-cse',
  name: 'HOD CSE',
  email: 'hod.cse@buildx.edu',
  role: 'hod',
  departmentCode: 'CSE',
  active: true,
  createdAt: '2026-08-01',
};

const ORG_LEAD: UserAccount = {
  id: 'usr-orglead-gdg',
  name: 'Rohan Kulkarni',
  email: 'gdglead@buildx.edu',
  role: 'organization_lead',
  organizationId: 'org-gdg',
  active: true,
  createdAt: '2026-08-01',
};

const DOMAIN_LEAD: UserAccount = {
  id: 'usr-domlead-1',
  name: 'Domain Lead',
  email: 'domain@buildx.edu',
  role: 'domain_lead',
  organizationId: 'org-gdg',
  domainId: 'dom-ai',
  active: true,
  createdAt: '2026-08-01',
};

const STUDENT: UserAccount = {
  id: 'usr-stu-1',
  name: 'Student A',
  email: 'stu@buildx.edu',
  role: 'student',
  studentId: 'BX2026CS01',
  departmentCode: 'CSE',
  phone: '+91 99999 11111',
  active: true,
  createdAt: '2026-08-01',
};

test('privacy sanitizers strip personal phone numbers for non-admin viewers while allowing Super Admin and Admin', () => {
  assert.equal(canViewAllContactNumbers(SUPER_ADMIN), true);
  assert.equal(canViewAllContactNumbers(REGULAR_ADMIN), true);
  for (const viewer of [PRINCIPAL, HOD_CSE, ORG_LEAD, DOMAIN_LEAD, STUDENT, null]) {
    assert.equal(canViewAllContactNumbers(viewer), false);
  }

  const stu: Student = {
    id: 'stu-1',
    name: 'Student A',
    email: 'stu@buildx.edu',
    studentId: 'BX2026CS01',
    departmentCode: 'CSE',
    year: 3,
    status: 'Active',
    joinedDate: '2026-08-01',
    phone: '+91 99999 11111',
    projectsCount: 1,
  };
  assert.equal(sanitizeStudentForViewer(stu, SUPER_ADMIN).phone, '+91 99999 11111');
  assert.equal(sanitizeStudentForViewer(stu, REGULAR_ADMIN).phone, '+91 99999 11111');
  assert.equal(sanitizeStudentForViewer(stu, STUDENT).phone, '+91 99999 11111');
  assert.equal(sanitizeStudentForViewer(stu, HOD_CSE).phone, undefined);
  assert.equal(sanitizeStudentForViewer(stu, null).phone, undefined);

  const pri: Principal = {
    id: 'pri-1',
    name: 'Dr. Principal',
    email: 'pri@buildx.edu',
    institution: 'BuildX Main',
    phone: '+91 98888 22222',
    joinedDate: '2026-01-01',
    active: true,
  };
  assert.equal(sanitizePrincipalForViewer(pri, SUPER_ADMIN).phone, '+91 98888 22222');
  assert.equal(sanitizePrincipalForViewer(pri, REGULAR_ADMIN).phone, '+91 98888 22222');
  assert.equal(sanitizePrincipalForViewer(pri, PRINCIPAL).phone, undefined);

  const reg: EventRegistration = {
    id: 'reg-1',
    eventId: 'evt-1',
    registrationRef: 'BX-REG-100',
    studentRollNumber: 'BX2026CS01',
    studentName: 'Student A',
    studentEmail: 'stu@buildx.edu',
    departmentCode: 'CSE',
    academicYear: 3,
    phone: '+91 99999 11111',
    status: 'Confirmed',
    attendanceStatus: 'Present',
    qrCheckInToken: 'QR-1',
    registeredAt: '2026-09-01',
    updatedAt: '2026-09-01',
  };
  assert.equal(sanitizeEventRegistrationForViewer(reg, SUPER_ADMIN).phone, '+91 99999 11111');
  assert.equal(sanitizeEventRegistrationForViewer(reg, REGULAR_ADMIN).phone, '+91 99999 11111');
  assert.equal(sanitizeEventRegistrationForViewer(reg, STUDENT).phone, '+91 99999 11111');

  assert.equal(sanitizeUserAccountForViewer(STUDENT, REGULAR_ADMIN).phone, '+91 99999 11111');
  assert.equal(sanitizeUserAccountForViewer(STUDENT, HOD_CSE).phone, undefined);
  assert.equal(
    sanitizeUserAccountForViewer(STUDENT, STUDENT, { allowOwn: true }).phone,
    '+91 99999 11111',
  );
});

test('organization bundle sanitizer hides member and org contact phones from leads while allowing Super Admin and Admin', () => {
  const bundle: OrganizationDetailBundle = {
    organization: {
      id: 'org-gdg',
      code: 'GDG',
      name: 'GDG Campus',
      tagline: 'Developer community',
      description: 'Tech community',
      category: 'Technical',
      departmentScope: 'CSE',
      facultyAdvisor: 'Dr. Advisor',
      contactEmail: 'gdg@buildx.edu',
      contactPhone: '+91 90000 00001',
      location: 'Main Block',
      foundedYear: 2022,
      status: 'Active',
      approvalStatus: 'Approved',
      createdByName: 'Super Admin',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
    domains: [],
    members: [
      {
        id: 'm1',
        organizationId: 'org-gdg',
        name: 'Member One',
        email: 'm1@buildx.edu',
        phone: '+91 90000 00002',
        hierarchyTier: 'Executive',
        leadershipRole: 'Executive Member',
        roleTitle: 'Exec',
        departmentCode: 'CSE',
        joinedDate: '2026-01-01',
        status: 'Active',
        approvalStatus: 'Approved',
      },
    ],
    leads: [],
    executives: [],
    submissions: [],
    invitations: [],
    activities: [],
    events: [],
  };

  const orgLeadBundle = sanitizeOrganizationBundleForViewer(bundle, ORG_LEAD);
  assert.equal(orgLeadBundle.organization.contactPhone, undefined);
  assert.equal(orgLeadBundle.members[0].phone, undefined);

  const superBundle = sanitizeOrganizationBundleForViewer(bundle, SUPER_ADMIN);
  assert.equal(superBundle.organization.contactPhone, '+91 90000 00001');
  assert.equal(superBundle.members[0].phone, '+91 90000 00002');
  assert.equal(sanitizeOrganizationForViewer(bundle.organization, REGULAR_ADMIN).contactPhone, '+91 90000 00001');
});

test('support ticket contact number visibility allows Super Admin, Admin, and requester while restricting HOD and Principal', () => {
  const supportTicket: TicketRecord = {
    id: 'tkt-sup-1',
    ticketNumber: 'BX-TKT-000501',
    title: 'Cannot login to portal',
    description: 'Password reset not arriving',
    ticketType: 'Student Support',
    category: 'Login Problems',
    source: 'Student Portal',
    priority: 'High',
    status: 'In Progress',
    requesterId: STUDENT.id,
    requesterName: STUDENT.name,
    requesterEmail: STUDENT.email,
    requesterRole: 'Student',
    assignedAdminId: REGULAR_ADMIN.id,
    contactInfo: '+91 99999 11111',
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
  };

  assert.equal(canViewSupportTicketContactNumber(SUPER_ADMIN, supportTicket), true);
  assert.equal(canViewSupportTicketContactNumber(STUDENT, supportTicket), true);
  assert.equal(canViewSupportTicketContactNumber(REGULAR_ADMIN, supportTicket), true);
  assert.equal(canViewSupportTicketContactNumber(OTHER_ADMIN, supportTicket), true);
  assert.equal(canViewSupportTicketContactNumber(HOD_CSE, supportTicket), false);
  assert.equal(canViewSupportTicketContactNumber(PRINCIPAL, supportTicket), false);

  const projectReviewTicket: TicketRecord = {
    ...supportTicket,
    id: 'tkt-prj-1',
    ticketType: 'Project Review',
    category: 'Project Submission',
  };
  assert.equal(canViewSupportTicketContactNumber(REGULAR_ADMIN, projectReviewTicket), false);
  assert.equal(canViewSupportTicketContactNumber(SUPER_ADMIN, projectReviewTicket), true);
});

test('sensitive administrative API routes enforce strict role restrictions', () => {
  const adminRoot = fs.existsSync(path.join(process.cwd(), 'src', 'app'))
    ? process.cwd()
    : path.join(process.cwd(), 'apps', 'admin');
  const checkContains = (relPath: string, snippets: string[]) => {
    const resolvedPath = path.join(adminRoot, 'src', relPath);
    const src = fs.readFileSync(resolvedPath, 'utf8');
    for (const s of snippets) {
      assert.ok(src.includes(s), `${relPath} must enforce ${s}`);
    }
  };

  checkContains('app/api/settings/route.ts', ["allowedRoles: ['super_admin']"]);
  checkContains('app/api/principals/route.ts', ["allowedRoles: ['super_admin', 'admin', 'principal']", "allowedRoles: ['super_admin']"]);
  checkContains('app/api/principals/[id]/route.ts', ["allowedRoles: ['super_admin']"]);
  checkContains('app/api/students/route.ts', ["allowedRoles: ['super_admin', 'admin']"]);
  checkContains('app/api/students/[id]/route.ts', ["allowedRoles: ['super_admin', 'admin']"]);
  checkContains('app/api/students/bulk/route.ts', ["allowedRoles: ['super_admin', 'admin']"]);
  checkContains('app/api/logs/route.ts', ["allowedRoles: ['super_admin', 'admin', 'principal']"]);
  checkContains('app/api/logs/export/route.ts', ["allowedRoles: ['super_admin', 'admin', 'principal']"]);
  checkContains('app/api/email/test/route.ts', ["allowedRoles: ['super_admin']"]);
  checkContains('app/api/auth/role-preview/route.ts', ["allowedRoles: ['super_admin']"]);
  checkContains('app/api/state/reset/route.ts', ["allowedRoles: ['super_admin']", 'status: 410']);
});
