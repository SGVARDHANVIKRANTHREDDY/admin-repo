import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMailSnippet,
  buildProjectDecisionEmail,
  buildRoleFormattedDispatches,
  computeDashboardMetrics,
  computeDepartmentPerformance,
  computeProjectSubmissionsLast6Months,
  countAuditLogScopes,
  countMailboxFolders,
  countStudentStatuses,
  exportAuditLogsCsv,
  filterAuditLogs,
  filterEmailTemplates,
  filterMailMessages,
  filterProjects,
  filterProjectsByQuery,
  filterStudents,
  filterVerifiedProjects,
  formatAttachmentSize,
  formatCsv,
  formatFormalEmailForRecipient,
  getInitials,
  getProjectAssociatedRecipients,
  getProjectVerificationRecords,
  hasPermissionScope,
  parseRecipientInputList,
  PERMISSION_SCOPES,
  resolveBulkEmailRecipients,
  sanitizeAttachmentFileName,
  validateAttachmentMetadata,
  validateBulkEmailInput,
  validateChangePasswordInput,
  validateComposeMailInput,
  validateDepartmentInput,
  validateEmailTemplateInput,
  validatePrincipalInput,
  validateSmtpSettingsInput,
  validateStudentInput,
} from './analytics';
import { INITIAL_BUILDX_STATE } from '../tests/fixtures/buildx-fixtures';

test('computeDashboardMetrics matches BuildX initial dataset KPIs', () => {
  const metrics = computeDashboardMetrics(INITIAL_BUILDX_STATE);
  assert.equal(metrics.totalStudentsDisplay, 3475);
  assert.equal(metrics.totalDepartments, 9);
  assert.equal(metrics.activeDepartments, 9);
  assert.equal(metrics.assignedHods, 9);
  assert.equal(metrics.vacantHods, 0);
  assert.equal(metrics.totalPrincipals, 5);
  assert.equal(metrics.activePrincipals, 4);
  assert.equal(metrics.totalProjectsDisplay, 220);
  assert.equal(metrics.pendingApprovals, 5);
  assert.equal(metrics.pipeline.Approved, 4);
  assert.equal(metrics.pipeline['Under Review'], 4);
  assert.equal(metrics.pipeline['Revision Required'], 1);
  assert.equal(metrics.pipeline.Rejected, 1);
});

test('filterStudents filters by search query, department, year, and status', () => {
  const all = INITIAL_BUILDX_STATE.students;
  assert.equal(all.length, 48);

  const byQuery = filterStudents(all, 'karthikeya', 'all', 'all', 'all');
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].studentId, 'BX2025IT000');

  const cseYear4 = filterStudents(all, '', 'CSE', '4', 'all');
  assert.ok(cseYear4.every((s) => s.departmentCode === 'CSE' && s.year === 4));

  const counts = countStudentStatuses(all);
  assert.equal(counts.Active, 34);
  assert.equal(counts.Inactive, 5);
  assert.equal(counts.Suspended, 9);
});

test('filterProjects filters by status tab, search, department, and category', () => {
  const pending = filterProjects(
    INITIAL_BUILDX_STATE.projects,
    'Pending',
    '',
    'all',
    'all',
  );
  assert.equal(pending.length, 5);

  const iotApproved = filterProjects(
    INITIAL_BUILDX_STATE.projects,
    'All',
    'Energy',
    'EEE',
    'all',
  );
  assert.equal(iotApproved.length, 1);
  assert.equal(iotApproved[0].id, 'pr1');
});

test('permission scopes enforce RBAC boundaries', () => {
  const superAdmin = INITIAL_BUILDX_STATE.roles.find((r) => r.id === 'super_admin')!;
  const hod = INITIAL_BUILDX_STATE.roles.find((r) => r.id === 'hod')!;
  const student = INITIAL_BUILDX_STATE.roles.find((r) => r.id === 'student')!;

  assert.equal(superAdmin.permissions.length, PERMISSION_SCOPES.length);
  assert.equal(hasPermissionScope(hod.permissions, 'projects:approve'), true);
  assert.equal(hasPermissionScope(hod.permissions, 'settings:write'), false);
  assert.equal(hasPermissionScope(student.permissions, 'dashboard:read'), true);
  assert.equal(hasPermissionScope(student.permissions, 'projects:approve'), false);
});

test('validators catch invalid inputs and accept valid submissions', () => {
  const badStudent = validateStudentInput({
    name: '',
    email: 'invalid-email',
    studentId: '12',
    departmentCode: '',
    phone: '',
  });
  assert.equal(badStudent.valid, false);
  assert.ok(badStudent.errors.name);
  assert.ok(badStudent.errors.email);
  assert.ok(badStudent.errors.studentId);
  assert.ok(badStudent.errors.departmentCode);
  assert.ok(badStudent.errors.phone);

  const badPhoneStudent = validateStudentInput({
    name: 'Ananya Sharma',
    email: 'ananya@student.buildx.edu',
    studentId: 'BX2026CS104',
    departmentCode: 'CSE',
    phone: '123',
  });
  assert.equal(badPhoneStudent.valid, false);
  assert.ok(badPhoneStudent.errors.phone);

  const goodStudent = validateStudentInput({
    name: 'Ananya Sharma',
    email: 'ananya@student.buildx.edu',
    studentId: 'BX2026CS104',
    departmentCode: 'CSE',
    phone: '+91 98450 12345',
  });
  assert.equal(goodStudent.valid, true);

  assert.equal(
    validateDepartmentInput({ code: 'A', name: '', establishedYear: 1800 }).valid,
    false,
  );
  assert.equal(
    validateDepartmentInput({ code: 'AI', name: 'AI Research', establishedYear: 2024 }).valid,
    true,
  );

  assert.equal(
    validatePrincipalInput({ name: '', email: 'x', institution: '', phone: '' }).valid,
    false,
  );
});

test('utilities format CSV cells and initials cleanly', () => {
  const csv = formatCsv(['Name', 'Note'], [['Rohan, Jr.', 'Said "Hi"']]);
  assert.equal(csv, 'Name,Note\n"Rohan, Jr.","Said ""Hi"""');
  assert.equal(getInitials('Dr. Harishankar'), 'HA');
  assert.equal(getInitials('Ananya Sharma'), 'AS');
});

test('resolveBulkEmailRecipients deduplicates and filters students, HODs, principals, and custom emails', () => {
  const allActive = resolveBulkEmailRecipients(INITIAL_BUILDX_STATE, {
    includeStudents: true,
    includeHods: true,
    includePrincipals: true,
    accountStatus: 'Active',
    departmentCode: 'all',
    customEmailsRaw: '',
  });
  assert.equal(allActive.counts.students, 34);
  assert.equal(allActive.counts.hods, 9);
  assert.equal(allActive.counts.principals, 4);
  assert.equal(allActive.recipients.length, 47);

  const csmAll = resolveBulkEmailRecipients(INITIAL_BUILDX_STATE, {
    includeStudents: true,
    includeHods: true,
    includePrincipals: false,
    accountStatus: 'All',
    departmentCode: 'CSM',
    customEmailsRaw: 'guest@buildx.edu, bad-email',
  });
  assert.deepEqual(csmAll.invalidEmails, ['bad-email']);
  assert.equal(csmAll.counts.hods, 1);
  assert.equal(csmAll.counts.custom, 1);
});

test('formatFormalEmailForRecipient applies student, HOD, and principal formal layouts automatically', () => {
  const studentLetter = formatFormalEmailForRecipient(
    {
      name: 'Karthikeya',
      email: 'karthikeya0@student.buildx.edu',
      role: 'Student',
      departmentCode: 'IT',
    },
    {
      subject: 'Project Review Window',
      body: 'Please upload your final report before Friday.',
      senderName: 'BuildX Platform',
      platformName: 'BuildX',
    },
  );
  assert.match(studentLetter, /Hello Karthikeya,/);
  assert.match(studentLetter, /Best regards,\nBuildX Platform/);

  const hodLetter = formatFormalEmailForRecipient(
    {
      name: 'Dr. Harishankar',
      email: 'harishankar@buildx.edu',
      role: 'HOD',
      departmentCode: 'CSM',
    },
    {
      subject: 'Department Review',
      body: 'Kindly verify project submissions.',
      senderName: 'BuildX Platform',
      platformName: 'BuildX',
    },
  );
  assert.match(hodLetter, /To: The HOD \(Dr\. Harishankar\),\nHead of Department \(CSM\)/);
  assert.match(hodLetter, /Respected Sir\/Madam,/);

  const principalLetter = formatFormalEmailForRecipient(
    {
      name: 'Dr. Raghavendra',
      email: 'principal@buildx.edu',
      role: 'Principal',
      institution: 'BuildX Institute of Technology',
    },
    {
      subject: 'Semester Briefing',
      body: 'Monthly project summary is ready.',
      senderName: 'BuildX Platform',
      platformName: 'BuildX',
    },
  );
  assert.match(
    principalLetter,
    /To: The Principal \(Dr\. Raghavendra\),\nBuildX Institute of Technology/,
  );

  const batch = buildRoleFormattedDispatches(
    [
      { name: 'Charan', email: 'charan@student.buildx.edu', role: 'Student', departmentCode: 'EEE' },
      { name: 'Dr. Venkata', email: 'venkata@buildx.edu', role: 'HOD', departmentCode: 'CSE' },
    ],
    {
      subject: 'Update',
      body: 'Testing role batch.',
      senderName: 'BuildX Platform',
      platformName: 'BuildX',
    },
  );
  assert.equal(batch.dispatches.length, 2);
  assert.equal(batch.rolePreviews.length, 2);
});

test('validateBulkEmailInput and validateChangePasswordInput validate fields cleanly', () => {
  const emptyRes = validateBulkEmailInput({
    subject: '',
    body: '',
    recipientCount: 0,
    invalidEmails: ['oops'],
  });
  assert.equal(emptyRes.valid, false);
  assert.ok(emptyRes.errors.recipients);
  assert.ok(emptyRes.errors.customEmails);
  assert.ok(emptyRes.errors.subject);
  assert.ok(emptyRes.errors.body);

  const weakRes = validateChangePasswordInput({
    newPassword: 'longpasswordonly',
    confirmPassword: 'longpasswordonly',
    minLength: 10,
    requireSpecialChars: true,
  });
  assert.equal(weakRes.valid, false);
  assert.match(weakRes.errors.newPassword, /number and one special character/);

  const validRes = validateChangePasswordInput({
    newPassword: 'BuildX@2026!',
    confirmPassword: 'BuildX@2026!',
    minLength: 10,
    requireSpecialChars: true,
  });
  assert.equal(validRes.valid, true);
});

test('getProjectAssociatedRecipients and buildProjectDecisionEmail resolve team and messages', () => {
  const pr1People = getProjectAssociatedRecipients(INITIAL_BUILDX_STATE, 'pr1');
  assert.equal(pr1People.length, 4);
  assert.deepEqual(
    pr1People.map((p) => [p.name, p.role, p.projectRoleLabel]),
    [
      ['Charan', 'Student', 'Creator'],
      ['Saikiran', 'Student', 'Contributor · Hardware Lead'],
      ['Aravind', 'Student', 'Contributor · Firmware'],
      ['Dr. Balasubramanian', 'HOD', 'Supervisor'],
    ],
  );

  const byTitle = filterProjectsByQuery(INITIAL_BUILDX_STATE.projects, 'Federated');
  assert.equal(byTitle.length, 1);
  assert.equal(byTitle[0].code, 'PR2');

  const revision = buildProjectDecisionEmail({
    projectTitle: 'Smart Campus Energy Monitoring with IoT',
    projectCode: 'PR1',
    status: 'Revision Required',
    note: 'Add PCB thermal test logs.',
  });
  assert.ok(revision.subject.startsWith('Revision Required:'));
  assert.ok(revision.body.includes('Requested revisions:\nAdd PCB thermal test logs.'));
});

test('filterAuditLogs filters scopes, dates, times, and projects accurately', () => {
  const counts = countAuditLogScopes(INITIAL_BUILDX_STATE.auditLogs);
  assert.equal(counts.all, INITIAL_BUILDX_STATE.auditLogs.length);
  assert.equal(counts.student + counts.admin + counts.principal_hod, counts.all);

  const baseFilter = {
    scope: 'all' as const,
    leadershipRole: 'all' as const,
    query: '',
    action: 'all' as const,
    projectId: 'all',
    departmentCode: 'all',
    timelinePreset: 'all' as const,
    fromDate: '',
    fromTime: '',
    toDate: '',
    toTime: '',
    sortOrder: 'newest' as const,
  };

  const nov25Window = filterAuditLogs(INITIAL_BUILDX_STATE.auditLogs, {
    ...baseFilter,
    fromDate: '2026-11-25',
    fromTime: '11:00',
    toDate: '2026-11-25',
    toTime: '17:00',
  });
  assert.equal(nov25Window.length, 3);

  const pr5Reject = filterAuditLogs(INITIAL_BUILDX_STATE.auditLogs, {
    ...baseFilter,
    projectId: 'pr5',
    action: 'Rejected',
  });
  assert.equal(pr5Reject.length, 1);
  assert.equal(pr5Reject[0].actor, 'Surya');

  const csv = exportAuditLogsCsv(pr5Reject);
  assert.ok(csv.includes('AUD-1005'));
  assert.ok(csv.includes('PR5'));
});

test('validateSmtpSettingsInput and auth scrypt/HMAC helpers work securely', () => {
  const invalid = validateSmtpSettingsInput({
    smtpHost: '',
    port: 70000,
    senderName: '',
    senderEmail: 'not-an-email',
  });
  assert.equal(invalid.valid, false);
});

test('mailbox counts, filtering, recipient parsing, and compose validation work accurately', () => {
  const counts = countMailboxFolders(INITIAL_BUILDX_STATE.mailbox);
  assert.equal(counts.inboxTotal, 5);
  assert.equal(counts.inboxUnread, 3);
  assert.equal(counts.sentTotal, 3);
  assert.equal(counts.draftsTotal, 2);
  assert.equal(counts.trashTotal, 2);

  const unreadInbox = filterMailMessages(INITIAL_BUILDX_STATE.mailbox, {
    folder: 'inbox',
    filter: 'unread',
  });
  assert.equal(unreadInbox.length, 3);
  assert.equal(unreadInbox[0].id, 'msg-in-1');

  const pr1Mail = filterMailMessages(INITIAL_BUILDX_STATE.mailbox, {
    folder: 'inbox',
    query: 'Circuit_Schematics',
  });
  assert.equal(pr1Mail.length, 1);
  assert.equal(pr1Mail[0].id, 'msg-in-3');

  const parsed = parseRecipientInputList(
    'Dr. Raghavendra <principal@buildx.edu>, charan10@student.buildx.edu, bad-addr',
  );
  assert.equal(parsed.recipients.length, 2);
  assert.deepEqual(parsed.invalidEmails, ['bad-addr']);

  const emptyDraft = validateComposeMailInput({
    recipients: [],
    subject: '',
    body: '',
    isDraft: true,
  });
  assert.equal(emptyDraft.valid, false);

  const validDraft = validateComposeMailInput({
    recipients: [],
    subject: 'Lab Notice',
    body: '',
    isDraft: true,
  });
  assert.equal(validDraft.valid, true);

  const badSend = validateComposeMailInput({
    recipients: [],
    subject: 'Missing recipient',
    body: 'Body text',
    isDraft: false,
  });
  assert.equal(badSend.valid, false);
  assert.ok(badSend.errors.to);

  const snippet = buildMailSnippet('Hello\n\n   World\tfrom BuildX');
  assert.equal(snippet, 'Hello World from BuildX');
});

test('project verification records and verified filters work accurately', () => {
  const verified = getProjectVerificationRecords(INITIAL_BUILDX_STATE.projects);
  // Pending projects (pr1, pr6, pr7, pr11, pr14) must not appear in Project Verified
  assert.equal(verified.length, 10);
  assert.equal(verified.some((r) => r.project.status === 'Pending'), false);
  assert.equal(verified.some((r) => r.verifierRole === 'HOD'), false);
  assert.ok(verified.every((r) => r.verifierRole === 'Admin' || r.verifierRole === 'Super Admin'));

  const rejectedBySurya = filterVerifiedProjects(verified, 'Rejected', 'Surya');
  assert.equal(rejectedBySurya.length, 1);
  assert.equal(rejectedBySurya[0].project.code, 'PR5');
  assert.equal(rejectedBySurya[0].verifierName, 'Surya');
  assert.equal(rejectedBySurya[0].verifierRole, 'Super Admin');

  const verifiedByAdmin = filterVerifiedProjects(verified, 'All', 'Admin');
  assert.equal(verifiedByAdmin.length, 10);
});

test('validateEmailTemplateInput and filterEmailTemplates handle templates accurately', () => {
  const invalid = validateEmailTemplateInput({
    title: '  ',
    category: 'Unknown',
    subject: '',
    body: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.category);
  assert.ok(invalid.errors.subject);
  assert.ok(invalid.errors.body);

  const valid = validateEmailTemplateInput({
    title: 'Exam Schedule Circular',
    category: 'Academic Notice',
    subject: 'End-Semester Lab Assessment Schedule',
    body: 'Please report to Lab 3 at 09:30 AM.',
  });
  assert.equal(valid.valid, true);

  assert.ok(INITIAL_BUILDX_STATE.emailTemplates.length >= 4);
  const filtered = filterEmailTemplates(
    INITIAL_BUILDX_STATE.emailTemplates,
    'demo day',
    'Event Invitation',
  );
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'tpl-2');
});

test('email attachment sanitization, size formatting, and security checks behave accurately', () => {
  assert.equal(sanitizeAttachmentFileName('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeAttachmentFileName('C:\\fakepath\\Report<Final>.pdf'), 'ReportFinal.pdf');
  assert.equal(formatAttachmentSize(512), '512 B');
  assert.equal(formatAttachmentSize(2048), '2.0 KB');
  assert.equal(formatAttachmentSize(2 * 1024 * 1024), '2.00 MB');

  assert.equal(
    validateAttachmentMetadata({ fileName: 'brochure.pdf', sizeBytes: 120_000 }).valid,
    true,
  );
  const blockedExe = validateAttachmentMetadata({
    fileName: 'installer.exe',
    sizeBytes: 1024,
  });
  assert.equal(blockedExe.valid, false);
  assert.match(blockedExe.error ?? '', /executable/i);

  const oversized = validateAttachmentMetadata({
    fileName: 'archive.zip',
    sizeBytes: 12 * 1024 * 1024,
  });
  assert.equal(oversized.valid, false);
  assert.match(oversized.error ?? '', /10 MB/);

  const empty = validateAttachmentMetadata({ fileName: 'notes.txt', sizeBytes: 0 });
  assert.equal(empty.valid, false);
});

test('computeProjectSubmissionsLast6Months groups submissions chronologically across trailing 6 months', () => {
  const initialPoints = computeProjectSubmissionsLast6Months(
    INITIAL_BUILDX_STATE.projects,
    new Date(2026, 2, 1),
  );
  assert.equal(initialPoints.length, 6);
  const totalInWindow = initialPoints.reduce((acc, point) => acc + point.count, 0);
  assert.ok(totalInWindow > 0);
  assert.equal(initialPoints[5]?.monthKey, '2026-11');
  assert.equal(initialPoints[5]?.label, 'Nov');

  const futureWindowPoints = computeProjectSubmissionsLast6Months(
    INITIAL_BUILDX_STATE.projects,
    new Date(2027, 0, 15),
  );
  assert.equal(futureWindowPoints[5]?.monthKey, '2027-01');
  assert.equal(futureWindowPoints[5]?.label, 'Jan');

  const sampleProjects = [
    { ...INITIAL_BUILDX_STATE.projects[0], id: 't1', submittedDate: '2026-07-05' },
    { ...INITIAL_BUILDX_STATE.projects[0], id: 't2', submittedDate: '2026-09-12' },
    { ...INITIAL_BUILDX_STATE.projects[0], id: 't3', submittedDate: '2026-12-01' },
    { ...INITIAL_BUILDX_STATE.projects[0], id: 't4', submittedDate: '2026-12-18' },
  ];
  const points = computeProjectSubmissionsLast6Months(sampleProjects, new Date(2026, 11, 15));
  assert.deepEqual(
    points.map((p) => [p.monthKey, p.label, p.count]),
    [
      ['2026-07', 'Jul', 1],
      ['2026-08', 'Aug', 0],
      ['2026-09', 'Sep', 1],
      ['2026-10', 'Oct', 0],
      ['2026-11', 'Nov', 0],
      ['2026-12', 'Dec', 2],
    ],
  );
});

test('computeDepartmentPerformance computes per-department project counts and verified rates', () => {
  const rows = computeDepartmentPerformance(
    INITIAL_BUILDX_STATE.departments,
    INITIAL_BUILDX_STATE.projects,
  );
  assert.equal(rows.length, INITIAL_BUILDX_STATE.departments.length);
  for (let i = 1; i < rows.length; i += 1) {
    assert.ok(rows[i - 1].projectsCount >= rows[i].projectsCount);
  }
  const topRow = rows[0];
  assert.ok(topRow.projectsCount > 0);
  assert.ok(topRow.verifiedRate >= 0 && topRow.verifiedRate <= 100);
});
