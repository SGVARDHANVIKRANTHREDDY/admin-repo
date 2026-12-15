import {
  PERMISSION_SCOPES,
  type BuildXState,
  type PlatformSettings,
  type RoleDefinition,
  type RoleId,
} from '@/types/buildx';

export const SYSTEM_ROLES: RoleDefinition[] = [
  {
    id: 'super_admin',
    name: 'Super Admin',
    userCount: 0,
    description: 'Full institutional access across all platform scopes.',
    permissions: [...PERMISSION_SCOPES],
  },
  {
    id: 'admin',
    name: 'Admin',
    userCount: 0,
    description:
      'Manages student accounts, approvals, assigned tickets, certificates, and communications.',
    permissions: [
      'dashboard:read',
      'students:read',
      'projects:review',
      'projects:approve',
      'projects:publish',
      'certificates:issue',
      'certificates:revoke',
      'email:read',
      'email:send',
      'email:broadcast',
      'crm:write',
      'tickets:write',
      'tickets:read_assigned',
      'tickets:create',
      'tickets:reply',
      'tickets:internal_note',
      'tickets:resolve',
      'tickets:close',
      'tickets:review_project',
      'audit:read',
      'settings:write',
      'contacts:read_support_assigned',
      'events:read',
      'events:registrations',
      'events:attendance',
      'events:tasks_assigned',
      'certificates:templates',
      'certificates:generate',
      'certificates:distribute',
      'import:manage',
      'import:presets',
      'organizations:read',
      'organizations:manage',
    ],
  },
  {
    id: 'principal',
    name: 'Principal',
    userCount: 0,
    description:
      'Oversees institutional project approvals, review tickets, certificates, and audit activity.',
    permissions: [
      'dashboard:read',
      'students:read',
      'projects:review',
      'projects:approve',
      'certificates:issue',
      'email:read',
      'email:send',
      'tickets:read_department',
      'tickets:review_project',
      'tickets:reply',
      'audit:read',
      'events:read',
      'organizations:read',
    ],
  },
  {
    id: 'hod',
    name: 'HOD',
    userCount: 0,
    description:
      'Reviews and approves departmental student project submissions and linked project tickets.',
    permissions: [
      'dashboard:read',
      'students:read',
      'projects:review',
      'projects:approve',
      'email:read',
      'email:send',
      'tickets:read_department',
      'tickets:review_project',
      'tickets:reply',
      'events:read',
      'organizations:read',
    ],
  },
  {
    id: 'student',
    name: 'Student',
    userCount: 0,
    description:
      'Submits projects, tracks approval status, registers for eligible events, downloads certificates, and manages support tickets.',
    permissions: [
      'dashboard:read',
      'tickets:read_own',
      'tickets:create',
      'tickets:reply',
      'tickets:reopen',
      'events:read',
      'organizations:read',
    ],
  },
  {
    id: 'organization_lead',
    name: 'Organization Lead',
    userCount: 0,
    description:
      'Manages their assigned campus organization, creates domains, submits leadership & executive rosters for approval, and coordinates assigned events.',
    permissions: [
      'dashboard:read',
      'organizations:read',
      'organizations:manage',
      'organizations:domains',
      'events:read',
      'tickets:read_own',
      'tickets:create',
      'tickets:reply',
    ],
  },
  {
    id: 'domain_lead',
    name: 'Domain Lead',
    userCount: 0,
    description:
      'Coordinates an approved organization domain and manages explicitly assigned organization events.',
    permissions: [
      'dashboard:read',
      'organizations:read',
      'events:read',
      'tickets:read_own',
      'tickets:create',
      'tickets:reply',
    ],
  },
];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  general: {
    platformName: 'BuildX',
    supportEmail: 'support@buildx.edu',
    academicYear: '2026-27',
    timezone: 'Asia/Kolkata',
    institutionAddress: 'BuildX Campus',
  },
  notifications: {
    newSubmissions: true,
    approvalDecisions: true,
    newRegistrations: true,
  },
  email: {
    smtpHost: '',
    port: 587,
    senderName: 'BuildX Platform',
    senderEmail: '',
  },
  security: {
    minPasswordLength: 10,
    sessionTimeoutMinutes: 30,
    requireTwoFactor: true,
    requireSpecialChars: true,
    lockAfterFailedAttempts: true,
  },
};

export function createEmptyBuildXState(
  activeRolePreview: RoleId = 'super_admin',
): BuildXState {
  return {
    students: [],
    departments: [],
    principals: [],
    projects: [],
    roles: SYSTEM_ROLES.map((role) => ({
      ...role,
      permissions: [...role.permissions],
    })),
    settings: {
      general: { ...DEFAULT_PLATFORM_SETTINGS.general },
      notifications: { ...DEFAULT_PLATFORM_SETTINGS.notifications },
      email: { ...DEFAULT_PLATFORM_SETTINGS.email },
      security: { ...DEFAULT_PLATFORM_SETTINGS.security },
    },
    activities: [],
    notifications: [],
    monthlyMetrics: [],
    emailLogs: [],
    emailTemplates: [],
    mailbox: [],
    auditLogs: [],
    activeRolePreview,
    hasCustomPassword: false,
  };
}

export const EMPTY_BUILDX_STATE: BuildXState = createEmptyBuildXState();
