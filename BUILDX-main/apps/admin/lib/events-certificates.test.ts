import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {
  canCreateOrPublishEvent,
  canGenerateCertificatesForEvent,
  canManageCertificateTemplates,
  canManageEvent,
  canManageEventRegistrationsAndAttendance,
  canManageEventTasks,
  canUpdateEventTask,
  canViewEvent,
  isStudentEligibleForEvent,
} from './permissions';
import { generateCertificatePdfBuffer } from './pdf-certificate';
import { extractPptxSlideBackground } from './pptx-template-parser';
import { generateQrMatrix } from './qr-matrix';
import { buildZipArchive } from './zip-builder';
import type { CertificateTemplate, EventRecord, EventTask, UserAccount } from '@/types/buildx';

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

const ORG_LEAD: UserAccount = {
  id: 'usr-orglead-gdg',
  name: 'GDG Lead',
  email: 'gdglead@buildx.edu',
  role: 'organization_lead',
  organizationId: 'org-gdg',
  active: true,
  createdAt: '2026-08-01',
};

const HOD_IT: UserAccount = {
  id: 'usr-hod-it',
  name: 'HOD IT',
  email: 'hod.it@buildx.edu',
  role: 'hod',
  departmentCode: 'IT',
  active: true,
  createdAt: '2026-08-01',
};

const IT_STUDENT: UserAccount = {
  id: 'usr-stu-it',
  name: 'IT Student',
  email: 'it.student@buildx.edu',
  role: 'student',
  departmentCode: 'IT',
  studentId: 'BX2026IT01',
  active: true,
  createdAt: '2026-08-01',
};

const CIVIL_STUDENT: UserAccount = {
  id: 'usr-stu-civ',
  name: 'Civil Student',
  email: 'civil.student@buildx.edu',
  role: 'student',
  departmentCode: 'CIVIL',
  studentId: 'BX2026CV01',
  active: true,
  createdAt: '2026-08-01',
};

const SAMPLE_EVENT: EventRecord = {
  id: 'evt-1',
  eventCode: 'BX-EVT-0001',
  name: 'IT Innovation Hackathon',
  description: 'Department hackathon',
  category: 'Hackathons',
  eventType: 'Branch-Level',
  status: 'Published',
  departmentCode: 'IT',
  eligibleDepartments: ['IT'],
  organizationId: 'org-gdg',
  eligibleBranches: ['IT'],
  eligibilityMode: 'departments',
  eventDate: '2026-12-28',
  startTime: '09:30',
  endTime: '17:00',
  venue: 'Innovation Hall',
  registrationOpenDate: '2026-12-01',
  registrationCloseDate: '2026-12-25',
  maxCapacity: 100,
  requireApproval: false,
  organizerName: 'GDG Lead',
  organizerEmail: 'gdglead@buildx.edu',
  primaryOrganizerUserId: ORG_LEAD.id,
  coordinators: [
    {
      id: 'coord-1',
      userId: ADMIN_1.id,
      name: ADMIN_1.name,
      email: ADMIN_1.email,
      roleLabel: 'Attendance Coordinator',
      organizerType: 'admin',
      permissions: ['manage_registrations', 'manage_attendance', 'view_reports'],
    },
  ],
  contactInfo: 'events@buildx.edu',
  assignedAdminIds: [],
  assignedAdminNames: [],
  certificateEligibilityRule: 'present_only',
  customFields: [],
  reminderConfig: { hours24: true, hours2: true, onRegistrationOpen: true },
  createdByName: 'GDG Lead',
  createdAt: '2026-11-20',
  updatedAt: '2026-11-20',
};

test('event eligibility, coordinator scoping, and RBAC rules isolate permissions properly', () => {
  assert.equal(canCreateOrPublishEvent(SUPER_ADMIN), true);
  assert.equal(canCreateOrPublishEvent(ADMIN_1), false);
  assert.equal(canCreateOrPublishEvent(ORG_LEAD, 'org-gdg'), true);
  assert.equal(canCreateOrPublishEvent(ORG_LEAD, 'org-other'), false);
  assert.equal(canCreateOrPublishEvent(IT_STUDENT, 'org-gdg'), false);

  assert.equal(isStudentEligibleForEvent(IT_STUDENT, SAMPLE_EVENT), true);
  assert.equal(isStudentEligibleForEvent(CIVIL_STUDENT, SAMPLE_EVENT), false);

  assert.equal(canViewEvent(HOD_IT, SAMPLE_EVENT), true);
  assert.equal(canViewEvent(IT_STUDENT, { ...SAMPLE_EVENT, status: 'Draft' }), false);

  assert.equal(canManageEvent(SUPER_ADMIN, SAMPLE_EVENT), true);
  assert.equal(canManageEvent(ORG_LEAD, SAMPLE_EVENT), true);
  assert.equal(canManageEventRegistrationsAndAttendance(ADMIN_1, SAMPLE_EVENT), true);
  assert.equal(canManageEventTasks(ORG_LEAD, SAMPLE_EVENT), true);
  assert.equal(canManageEventTasks(IT_STUDENT, SAMPLE_EVENT), false);

  const task: EventTask = {
    id: 'task-1',
    eventId: SAMPLE_EVENT.id,
    title: 'Prepare stage audio',
    description: 'Check AV gear',
    assignedAdminId: ADMIN_1.id,
    priority: 'High',
    startDate: '2026-12-20',
    dueDate: '2026-12-27',
    status: 'Assigned',
    createdByName: ORG_LEAD.name,
    createdAt: '2026-12-01',
    updatedAt: '2026-12-01',
  };
  assert.equal(canUpdateEventTask(ADMIN_1, task, SAMPLE_EVENT), true);
  assert.equal(canUpdateEventTask(IT_STUDENT, task, SAMPLE_EVENT), false);

  assert.equal(canManageCertificateTemplates(SUPER_ADMIN), true);
  assert.equal(canManageCertificateTemplates(ADMIN_1), true);
  assert.equal(canManageCertificateTemplates(IT_STUDENT), false);
  assert.equal(canGenerateCertificatesForEvent(ADMIN_1, SAMPLE_EVENT), false);
  assert.equal(canGenerateCertificatesForEvent(SUPER_ADMIN, SAMPLE_EVENT), true);
});

test('vector certificate PDF generation, QR matrix encoding, and ZIP archiving produce valid binaries', async () => {
  const qr = generateQrMatrix('https://buildx.edu/verify/BX-CERT-2026-000001');
  assert.ok(qr.length >= 21);
  assert.equal(qr[0]?.length, qr.length);

  const template: CertificateTemplate = {
    id: 'tpl-test',
    name: 'Standard Participation',
    description: 'Vector fallback certificate template',
    widthPt: 842,
    heightPt: 595,
    elements: [
      {
        id: 'el-title',
        type: 'text',
        label: 'Title',
        content: 'CERTIFICATE OF ACHIEVEMENT',
        xPercent: 50,
        yPercent: 24,
        widthPercent: 70,
        heightPercent: 10,
        fontSize: 28,
        fontFamily: 'Times',
        fontWeight: 'bold',
        color: '#0f172a',
        align: 'center',
      },
      {
        id: 'el-name',
        type: 'placeholder',
        label: 'Recipient',
        content: '{{student_name}}',
        xPercent: 50,
        yPercent: 48,
        widthPercent: 60,
        heightPercent: 8,
        fontSize: 24,
        fontFamily: 'Helvetica',
        fontWeight: 'bold',
        color: '#1d4ed8',
        align: 'center',
      },
      {
        id: 'el-qr',
        type: 'qr',
        label: 'QR',
        content: '{{verification_url}}',
        xPercent: 86,
        yPercent: 76,
        widthPercent: 11,
        heightPercent: 16,
        fontSize: 10,
        fontFamily: 'Helvetica',
        fontWeight: 'normal',
        color: '#0f172a',
        align: 'center',
      },
    ],
    createdByName: 'Super Admin',
    createdAt: '2026-12-01',
    updatedAt: '2026-12-01',
  };

  const pdfBuffer = await generateCertificatePdfBuffer(template, {
    student_name: 'Karthikeya Student',
    roll_number: 'BX2026IT01',
    email: 'karthikeya@buildx.edu',
    department: 'IT',
    event_name: SAMPLE_EVENT.name,
    event_date: SAMPLE_EVENT.eventDate,
    certificate_type: 'Participant',
    certificate_id: 'BX-CERT-2026-000001',
    verification_url: 'https://buildx.edu/verify/BX-CERT-2026-000001',
  });

  assert.equal(pdfBuffer.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(pdfBuffer.includes('%%EOF'));

  const zipBuffer = buildZipArchive([
    { fileName: 'BX-CERT-2026-000001.pdf', data: pdfBuffer },
  ]);
  assert.equal(zipBuffer.readUInt32LE(0), 0x04034b50);
});

test('PPTX slide parser extracts slide metadata and blocks macro-enabled PPTX archives', async () => {
  const slideXml = Buffer.from(
    '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="EFF6FF"/></a:solidFill></p:bgPr></p:bg><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>BUILDX CERTIFICATE</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>',
    'utf8',
  );
  const cleanPptx = buildZipArchive([
    { fileName: 'ppt/presentation.xml', data: Buffer.from('<p:presentation/>', 'utf8') },
    { fileName: 'ppt/slides/slide1.xml', data: slideXml },
  ]);
  const parsed = await extractPptxSlideBackground(cleanPptx, 'sample.pptx');
  assert.equal(parsed.backgroundColor, '#EFF6FF');
  assert.ok(parsed.detectedTextRuns.includes('BUILDX CERTIFICATE'));

  const macroPptx = buildZipArchive([
    { fileName: 'ppt/presentation.xml', data: Buffer.from('<p:presentation/>', 'utf8') },
    { fileName: 'ppt/slides/slide1.xml', data: slideXml },
    { fileName: 'ppt/vbaProject.bin', data: Buffer.from('VBA', 'utf8') },
  ]);
  await assert.rejects(() => extractPptxSlideBackground(macroPptx, 'bad.pptx'), /VBA macros/i);
  void zlib;
});
