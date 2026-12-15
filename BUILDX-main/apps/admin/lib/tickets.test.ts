import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAddInternalNote,
  canAssignTicket,
  canEditTicket,
  canReopenTicket,
  canReplyToTicket,
  canViewAttachment,
  canViewTicket,
  computeTicketPermissionsForUser,
  isClosedByOtherAdmin,
  sanitizeMessagesForViewer,
  sanitizeTicketForViewer,
} from './permissions';
import {
  computeTicketSummaryStats,
  filterTickets,
  formatTicketNumber,
  mapTeamRequestTypeToCategory,
  validateCreateTicketInput,
} from './tickets-helpers';
import type {
  ProjectSubmission,
  TicketAttachment,
  TicketDetailBundle,
  TicketMessage,
  TicketRecord,
  UserAccount,
} from '@/types/buildx';

const SUPER_ADMIN: UserAccount = {
  id: 'usr-super-1',
  name: 'Super Admin',
  email: 'super@buildx.edu',
  role: 'super_admin',
  active: true,
  createdAt: '2026-08-01',
};

const ADMIN_1: UserAccount = {
  id: 'usr-adm-1',
  name: 'Admin One',
  email: 'adm1@buildx.edu',
  role: 'admin',
  active: true,
  createdAt: '2026-08-01',
};

const ADMIN_2: UserAccount = {
  id: 'usr-adm-2',
  name: 'Admin Two',
  email: 'adm2@buildx.edu',
  role: 'admin',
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

const PRINCIPAL: UserAccount = {
  id: 'usr-pri-1',
  name: 'Principal',
  email: 'principal@buildx.edu',
  role: 'principal',
  active: true,
  createdAt: '2026-08-01',
};

const STUDENT_CSE: UserAccount = {
  id: 'usr-stu-1',
  name: 'Student CSE',
  email: 'student.cse@buildx.edu',
  role: 'student',
  studentId: 'BX2026CS01',
  departmentCode: 'CSE',
  active: true,
  createdAt: '2026-08-01',
};

const STUDENT_OTHER: UserAccount = {
  id: 'usr-stu-2',
  name: 'Other Student',
  email: 'student.other@buildx.edu',
  role: 'student',
  studentId: 'BX2026IT99',
  departmentCode: 'IT',
  active: true,
  createdAt: '2026-08-01',
};

const SAMPLE_PROJECT: ProjectSubmission = {
  id: 'prj-1',
  code: 'PR1',
  title: 'Smart Energy Monitor',
  studentName: 'Student CSE',
  studentId: 'BX2026CS01',
  departmentCode: 'CSE',
  departmentName: 'Computer Science',
  category: 'IoT',
  submittedDate: '2026-10-01',
  status: 'Revision Required',
  supervisor: 'Dr. Supervisor',
  abstract: 'Campus telemetry platform.',
  documents: [],
  comments: [],
  history: [],
};

test('ticket validation, BX-TKT numbering, and team-request category mapping work accurately', () => {
  assert.equal(formatTicketNumber(1), 'BX-TKT-000001');
  assert.equal(formatTicketNumber(124), 'BX-TKT-000124');
  assert.equal(mapTeamRequestTypeToCategory('Add Member'), 'Team Member Addition');
  assert.equal(mapTeamRequestTypeToCategory('Remove Member'), 'Team Member Removal');

  const invalid = validateCreateTicketInput({
    title: 'Hi',
    description: 'short',
    ticketType: 'InvalidType',
    category: 'BadCat',
    priority: 'InvalidPrio',
    source: 'InvalidSrc',
    requesterName: '',
    requesterEmail: 'not-an-email',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.description);
  assert.ok(invalid.errors.ticketType);
  assert.ok(invalid.errors.category);
  assert.ok(invalid.errors.priority);
  assert.ok(invalid.errors.source);
  assert.ok(invalid.errors.requesterName);
  assert.ok(invalid.errors.requesterEmail);
});

test('ticket RBAC enforces visibility, assignment, closed-by-other-admin read-only, and reopening rules', () => {
  const supportAssignedToAdm1: TicketRecord = {
    id: 'tkt-1',
    ticketNumber: 'BX-TKT-000010',
    title: 'Upload failed during PDF export',
    description: 'Student upload failed with timeout.',
    ticketType: 'Student Support',
    category: 'File Upload Errors',
    source: 'Student Portal',
    priority: 'High',
    status: 'In Progress',
    requesterId: STUDENT_CSE.id,
    requesterName: STUDENT_CSE.name,
    requesterEmail: STUDENT_CSE.email,
    requesterRole: 'Student',
    studentId: STUDENT_CSE.studentId,
    departmentCode: 'CSE',
    assignedAdminId: ADMIN_1.id,
    assignedAdminName: ADMIN_1.name,
    createdAt: '2026-10-02',
    updatedAt: '2026-10-02',
  };

  assert.equal(canAssignTicket(SUPER_ADMIN), true);
  assert.equal(canAssignTicket(ADMIN_1), false);
  assert.equal(canAssignTicket(HOD_CSE), false);

  assert.equal(canViewTicket(SUPER_ADMIN, supportAssignedToAdm1, []), true);
  assert.equal(canViewTicket(ADMIN_1, supportAssignedToAdm1, []), true);
  assert.equal(canViewTicket(ADMIN_2, supportAssignedToAdm1, []), false);
  assert.equal(canViewTicket(HOD_CSE, supportAssignedToAdm1, []), false);
  assert.equal(canViewTicket(STUDENT_CSE, supportAssignedToAdm1, []), true);
  assert.equal(canViewTicket(STUDENT_OTHER, supportAssignedToAdm1, []), false);

  assert.equal(canEditTicket(ADMIN_1, supportAssignedToAdm1), true);
  assert.equal(canEditTicket(ADMIN_2, supportAssignedToAdm1), false);

  // Closed ticket by Admin 1 is read-only to Admin 2, reopenable only by Admin 1, Super Admin, or owner Student
  const closedByAdm1: TicketRecord = {
    ...supportAssignedToAdm1,
    status: 'Closed',
    closedById: ADMIN_1.id,
    closedByName: ADMIN_1.name,
    closedAt: '2026-10-03',
    resolutionReason: 'Verified upload quota fixed.',
  };
  assert.equal(canViewTicket(ADMIN_2, closedByAdm1, []), true);
  assert.equal(isClosedByOtherAdmin(ADMIN_2, closedByAdm1), true);
  assert.equal(isClosedByOtherAdmin(ADMIN_1, closedByAdm1), false);
  assert.equal(canEditTicket(ADMIN_2, closedByAdm1), false);
  assert.equal(canReplyToTicket(ADMIN_2, closedByAdm1, []), false);
  assert.equal(canAddInternalNote(ADMIN_2, closedByAdm1), false);
  assert.equal(canReopenTicket(ADMIN_2, closedByAdm1, []), false);
  assert.equal(canReopenTicket(ADMIN_1, closedByAdm1, []), true);
  assert.equal(canReopenTicket(STUDENT_CSE, closedByAdm1, []), true);
  assert.equal(canReopenTicket(SUPER_ADMIN, closedByAdm1, []), true);

  // Project Review tickets visible to Principal and matching-department HOD only
  const cseProjectTicket: TicketRecord = {
    ...supportAssignedToAdm1,
    id: 'tkt-proj-1',
    ticketNumber: 'BX-TKT-000011',
    ticketType: 'Project Review',
    category: 'Project Submission',
    projectId: SAMPLE_PROJECT.id,
    projectCode: SAMPLE_PROJECT.code,
    departmentCode: 'CSE',
  };
  assert.equal(canViewTicket(HOD_CSE, cseProjectTicket, [SAMPLE_PROJECT]), true);
  assert.equal(canViewTicket(PRINCIPAL, cseProjectTicket, [SAMPLE_PROJECT]), true);
  assert.equal(canViewTicket(HOD_CSE, { ...cseProjectTicket, departmentCode: 'ECE' }, []), false);
  assert.equal(
    computeTicketPermissionsForUser(HOD_CSE, cseProjectTicket, [SAMPLE_PROJECT]).canReviewProject,
    true,
  );
});

test('internal notes and internal attachments are redacted for students, HODs, and principals', () => {
  const ticket: TicketRecord = {
    id: 'tkt-1',
    ticketNumber: 'BX-TKT-000010',
    title: 'Project Review',
    description: 'Details',
    ticketType: 'Project Review',
    category: 'Project Submission',
    source: 'Project Upload',
    priority: 'Normal',
    status: 'In Progress',
    requesterId: STUDENT_CSE.id,
    requesterName: STUDENT_CSE.name,
    requesterEmail: STUDENT_CSE.email,
    requesterRole: 'Student',
    departmentCode: 'CSE',
    assignedAdminId: ADMIN_1.id,
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
  };

  const publicMsg: TicketMessage = {
    id: 'm1',
    ticketId: ticket.id,
    authorName: ADMIN_1.name,
    authorRole: 'Admin',
    visibility: 'public',
    messageType: 'reply',
    body: 'Please upload revision PDF.',
    createdAt: '2026-10-01',
  };
  const internalMsg: TicketMessage = {
    id: 'm2',
    ticketId: ticket.id,
    authorName: ADMIN_1.name,
    authorRole: 'Admin',
    visibility: 'internal',
    messageType: 'internal_note',
    body: 'Internal reviewer triage note.',
    createdAt: '2026-10-01',
  };
  const publicAtt: TicketAttachment = {
    id: 'att-1',
    ticketId: ticket.id,
    uploadedByName: STUDENT_CSE.name,
    uploadedByRole: 'Student',
    fileName: 'report.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1024,
    visibility: 'public',
    createdAt: '2026-10-01',
  };
  const internalAtt: TicketAttachment = {
    ...publicAtt,
    id: 'att-2',
    visibility: 'internal',
    fileName: 'staff-audit.pdf',
  };

  assert.equal(sanitizeMessagesForViewer([publicMsg, internalMsg], STUDENT_CSE).length, 1);
  assert.equal(sanitizeMessagesForViewer([publicMsg, internalMsg], HOD_CSE).length, 1);
  assert.equal(sanitizeMessagesForViewer([publicMsg, internalMsg], ADMIN_1).length, 2);

  assert.equal(canViewAttachment(STUDENT_CSE, ticket, publicAtt), true);
  assert.equal(canViewAttachment(STUDENT_CSE, ticket, internalAtt), false);
  assert.equal(canViewAttachment(HOD_CSE, ticket, internalAtt), false);
  assert.equal(canViewAttachment(ADMIN_1, ticket, internalAtt), true);

  const bundle: TicketDetailBundle = {
    ticket,
    messages: [publicMsg, internalMsg],
    attachments: [publicAtt, internalAtt],
    activities: [
      { id: 'a1', ticketId: ticket.id, actorName: 'Admin One', actorRole: 'Admin', action: 'Internal Note Added', createdAt: '2026-10-01' },
      { id: 'a2', ticketId: ticket.id, actorName: 'Admin One', actorRole: 'Admin', action: 'Public Reply Added', createdAt: '2026-10-01' },
    ],
    assignmentHistory: [{ id: 'ah1', ticketId: ticket.id, newAssigneeName: 'Admin One', assignedByName: 'Super Admin', createdAt: '2026-10-01' }],
    emailDeliveries: [],
    permissions: computeTicketPermissionsForUser(SUPER_ADMIN, ticket),
  };

  const sanitizedForStudent = sanitizeTicketForViewer(bundle, STUDENT_CSE);
  assert.equal(sanitizedForStudent.messages.length, 1);
  assert.equal(sanitizedForStudent.attachments.length, 1);
  assert.equal(sanitizedForStudent.activities.length, 1);
  assert.equal(sanitizedForStudent.assignmentHistory.length, 0);
});

test('ticket filtering and summary stats compute queue counts accurately', () => {
  const sampleTickets: TicketRecord[] = [
    {
      id: '1',
      ticketNumber: 'BX-TKT-000001',
      title: 'Unassigned Support',
      description: 'Issue',
      ticketType: 'Student Support',
      category: 'Other',
      source: 'Student Portal',
      priority: 'Normal',
      status: 'New',
      requesterName: 'S1',
      requesterEmail: 's1@buildx.edu',
      requesterRole: 'Student',
      createdAt: '2026-10-01',
      updatedAt: '2026-10-01',
    },
    {
      id: '2',
      ticketNumber: 'BX-TKT-000002',
      title: 'Project Review',
      description: 'Review',
      ticketType: 'Project Review',
      category: 'Project Submission',
      source: 'Project Upload',
      priority: 'High',
      status: 'Closed',
      requesterName: 'S2',
      requesterEmail: 's2@buildx.edu',
      requesterRole: 'Student',
      assignedAdminId: ADMIN_1.id,
      closedAt: '2026-10-02',
      createdAt: '2026-10-01',
      updatedAt: '2026-10-02',
    },
  ];

  const stats = computeTicketSummaryStats(sampleTickets);
  assert.equal(stats.total, 2);
  assert.equal(stats.unassigned, 1);
  assert.equal(stats.closed, 1);
  assert.equal(filterTickets(sampleTickets, { queue: 'unassigned' }).length, 1);
  assert.equal(filterTickets(sampleTickets, { queue: 'project-reviews' }).length, 1);
});
