import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { canEditEventDetails, canManageEventPoster } from '@/lib/permissions';
import type { EventRecord, UserAccount } from '@/types/buildx';

const POSTER_COORD: UserAccount = {
  id: 'usr-coord-poster',
  name: 'Poster Coordinator',
  email: 'poster@buildx.edu',
  role: 'admin',
  active: true,
  createdAt: '2026-12-01',
};

const SAMPLE_EVENT: EventRecord = {
  id: 'evt-align-1',
  eventCode: 'BX-EVT-9999',
  name: 'Alignment Check',
  description: 'Scope separation check',
  category: 'Workshops',
  eventType: 'College-Level',
  status: 'Published',
  eligibleDepartments: [],
  eligibleBranches: [],
  eligibilityMode: 'all',
  eventDate: '2026-12-28',
  startTime: '10:00',
  endTime: '12:00',
  venue: 'Auditorium',
  registrationOpenDate: '2026-12-01',
  registrationCloseDate: '2026-12-25',
  maxCapacity: 50,
  requireApproval: false,
  organizerName: 'Super Admin',
  organizerEmail: 'super@buildx.edu',
  coordinators: [
    {
      id: 'c-poster',
      userId: POSTER_COORD.id,
      name: POSTER_COORD.name,
      email: POSTER_COORD.email,
      roleLabel: 'Design Coordinator',
      organizerType: 'admin',
      permissions: ['manage_posters'],
    },
  ],
  contactInfo: 'events@buildx.edu',
  assignedAdminIds: [],
  assignedAdminNames: [],
  certificateEligibilityRule: 'present_only',
  customFields: [],
  reminderConfig: { hours24: false, hours2: false, onRegistrationOpen: false },
  createdByName: 'Super Admin',
  createdAt: '2026-12-01',
  updatedAt: '2026-12-01',
};

test('event edit details and poster upload permissions are separated cleanly', () => {
  assert.equal(canManageEventPoster(POSTER_COORD, SAMPLE_EVENT), true);
  assert.equal(canEditEventDetails(POSTER_COORD, SAMPLE_EVENT), false);
});

test('Next.js 16 proxy.ts and canonical console route files exist', () => {
  const adminRoot = fs.existsSync(path.join(process.cwd(), 'src', 'app'))
    ? process.cwd()
    : path.join(process.cwd(), 'apps', 'admin');

  assert.equal(fs.existsSync(path.join(adminRoot, 'src', 'proxy.ts')), true);
  assert.equal(fs.existsSync(path.join(adminRoot, 'middleware.ts')), false);

  for (const rel of [
    'src/app/(console)/approvals/page.tsx',
    'src/app/(console)/audit/page.tsx',
    'src/app/(console)/roles/page.tsx',
    'src/app/(console)/inbox/page.tsx',
    'src/app/(console)/broadcasts/page.tsx',
    'src/app/(console)/certificates/page.tsx',
    'src/app/(console)/showcase/page.tsx',
    'src/app/(console)/system/page.tsx',
    'src/app/login/page.tsx',
    'src/app/forbidden/page.tsx',
    'src/app/api/cron/jobs/route.ts',
  ]) {
    assert.equal(fs.existsSync(path.join(adminRoot, rel)), true, `Missing route file: ${rel}`);
  }
});
