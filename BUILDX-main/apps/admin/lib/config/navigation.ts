import type {
  PermissionScope,
  RoleId,
  TicketQueueTab,
} from '@/types/buildx';

export type NavSectionKey = 'workspace' | 'administration';

export type NavIconKey =
  | 'dashboard'
  | 'students'
  | 'departments'
  | 'principals'
  | 'projects'
  | 'reports'
  | 'logs'
  | 'email'
  | 'tickets'
  | 'organizations'
  | 'events'
  | 'settings'
  | 'certificates';

export type NavBadgeKey =
  | 'pendingApprovals'
  | 'inboxUnread'
  | 'activeTickets'
  | 'organizationsCount'
  | 'upcomingEvents';

export interface NavSubItemConfig {
  key: string;
  label: string;
  href: string;
  queue?: TicketQueueTab;
  superAdminOnly?: boolean;
  requiredPermission?: PermissionScope;
}

export interface NavItemConfig {
  id: string;
  path: string;
  label: string;
  meta: string;
  icon: NavIconKey;
  section: NavSectionKey;
  badgeKey?: NavBadgeKey;
  allowedRoles?: RoleId[];
  requiredPermission?: PermissionScope;
}

export const PROJECT_SUBMENU_ITEMS: NavSubItemConfig[] = [
  { key: 'all', label: 'Approval Queue', href: '/projects' },
  { key: 'requests', label: 'Project Requests', href: '/projects/requests' },
];

export const TICKET_SUBMENU_ITEMS: NavSubItemConfig[] = [
  { key: 'all', queue: 'all', label: 'All Tickets', href: '/tickets?queue=all' },
  {
    key: 'unassigned',
    queue: 'unassigned',
    label: 'Unassigned Tickets',
    href: '/tickets?queue=unassigned',
  },
  {
    key: 'project-reviews',
    queue: 'project-reviews',
    label: 'Project Reviews',
    href: '/tickets?queue=project-reviews',
  },
  {
    key: 'student-support',
    queue: 'student-support',
    label: 'Student Support',
    href: '/tickets?queue=student-support',
  },
  {
    key: 'team-requests',
    queue: 'team-requests',
    label: 'Team Requests',
    href: '/tickets?queue=team-requests',
  },
  {
    key: 'closed-revived',
    queue: 'closed-revived',
    label: 'Closed / Revived Tickets',
    href: '/tickets?queue=closed-revived',
  },
];

export const EVENT_SUBMENU_ITEMS: NavSubItemConfig[] = [
  { key: 'all', label: 'All Events', href: '/events' },
  {
    key: 'new',
    label: 'Create Event',
    href: '/events/new',
    superAdminOnly: true,
    requiredPermission: 'events:create',
  },
  {
    key: 'registrations',
    label: 'Registrations',
    href: '/events/registrations',
    requiredPermission: 'events:registrations',
  },
  {
    key: 'tasks',
    label: 'Team & Tasks',
    href: '/events/tasks',
  },
  {
    key: 'certificates',
    label: 'Certificate Management',
    href: '/events/certificates',
    requiredPermission: 'certificates:templates',
  },
];

const STAFF_WORKSPACE_NAV: NavItemConfig[] = [
  {
    id: 'm-dash',
    path: '/',
    label: 'Dashboard',
    meta: 'Overview & KPIs',
    icon: 'dashboard',
    section: 'workspace',
    requiredPermission: 'dashboard:read',
  },
  {
    id: 'm-stu',
    path: '/students',
    label: 'Students & Accounts',
    meta: 'Roster & onboarding',
    icon: 'students',
    section: 'workspace',
    requiredPermission: 'students:read',
  },
  {
    id: 'm-dep',
    path: '/departments',
    label: 'Departments & HODs',
    meta: 'Academic structure',
    icon: 'departments',
    section: 'workspace',
    requiredPermission: 'dashboard:read',
  },
  {
    id: 'm-pri',
    path: '/principals',
    label: 'Principal Accounts',
    meta: 'Institutional heads',
    icon: 'principals',
    section: 'workspace',
    requiredPermission: 'dashboard:read',
  },
  {
    id: 'm-pro',
    path: '/projects',
    label: 'Project Approvals',
    meta: 'Submission review queue',
    icon: 'projects',
    section: 'workspace',
    badgeKey: 'pendingApprovals',
    requiredPermission: 'projects:review',
  },
];

const STAFF_ADMIN_NAV: NavItemConfig[] = [
  {
    id: 'm-rep',
    path: '/reports',
    label: 'Reports & Analytics',
    meta: 'Exports & metrics',
    icon: 'reports',
    section: 'administration',
    requiredPermission: 'dashboard:read',
  },
  {
    id: 'm-log',
    path: '/logs',
    label: 'Audit Logs',
    meta: 'Approvals, student & admin activity',
    icon: 'logs',
    section: 'administration',
    requiredPermission: 'audit:read',
  },
  {
    id: 'm-eml',
    path: '/email',
    label: 'Email Management',
    meta: 'Mailbox, bulk & external file mail',
    icon: 'email',
    section: 'administration',
    badgeKey: 'inboxUnread',
    requiredPermission: 'email:read',
  },
  {
    id: 'm-tkt',
    path: '/tickets',
    label: 'Ticket Management',
    meta: 'All tickets, unassigned, project reviews & support',
    icon: 'tickets',
    section: 'administration',
    badgeKey: 'activeTickets',
    requiredPermission: 'tickets:create',
  },
  {
    id: 'm-org',
    path: '/organizations',
    label: 'Organizations',
    meta: 'Student chapters, domains & leadership',
    icon: 'organizations',
    section: 'administration',
    badgeKey: 'organizationsCount',
    requiredPermission: 'organizations:read',
  },
  {
    id: 'm-evt',
    path: '/events',
    label: 'Event Management',
    meta: 'College, branch & association events',
    icon: 'events',
    section: 'administration',
    badgeKey: 'upcomingEvents',
    requiredPermission: 'events:read',
  },
  {
    id: 'm-set',
    path: '/settings',
    label: 'Platform Settings',
    meta: 'General, notifications & security',
    icon: 'settings',
    section: 'administration',
    requiredPermission: 'settings:write',
  },
];

const STUDENT_NAV: NavItemConfig[] = [
  {
    id: 's-tkt',
    path: '/tickets',
    label: 'My Support & Tickets',
    meta: 'Submit or track support issues',
    icon: 'tickets',
    section: 'workspace',
    badgeKey: 'activeTickets',
  },
  {
    id: 's-pro',
    path: '/projects',
    label: 'My Projects',
    meta: 'Project submissions & revisions',
    icon: 'projects',
    section: 'workspace',
  },
  {
    id: 's-evt',
    path: '/events',
    label: 'Events & Discovery',
    meta: 'Browse eligible campus events',
    icon: 'events',
    section: 'workspace',
  },
  {
    id: 's-reg',
    path: '/events/registrations',
    label: 'My Registrations',
    meta: 'Event registration status',
    icon: 'tickets',
    section: 'workspace',
  },
  {
    id: 's-crt',
    path: '/events/certificates',
    label: 'My Certificates',
    meta: 'Download verified certificates',
    icon: 'certificates',
    section: 'workspace',
  },
];

export function getNavigationForRole(options: {
  role?: RoleId;
  permissions?: string[];
  organizationId?: string;
  organizationName?: string;
}): {
  workspace: NavItemConfig[];
  administration: NavItemConfig[];
  commandItems: Array<{ id: string; label: string; meta: string; path: string }>;
} {
  const role = options.role ?? 'super_admin';
  const permSet = new Set(options.permissions ?? []);
  const hasPerm = (perm?: PermissionScope) =>
    !perm || role === 'super_admin' || permSet.size === 0 || permSet.has(perm);

  if (role === 'student') {
    return {
      workspace: STUDENT_NAV,
      administration: [],
      commandItems: STUDENT_NAV.map((item) => ({
        id: item.id,
        label: item.label,
        meta: item.meta,
        path: item.path,
      })),
    };
  }

  if (role === 'organization_lead' || role === 'domain_lead') {
    const ownOrgHref = options.organizationId
      ? `/organizations/${options.organizationId}`
      : '/organizations';
    const leadNav: NavItemConfig[] = [
      {
        id: 'l-dash',
        path: '/',
        label: 'Lead Dashboard',
        meta: 'Organization overview & submissions',
        icon: 'dashboard',
        section: 'workspace',
      },
      {
        id: 'l-org',
        path: ownOrgHref,
        label: options.organizationName || 'My Organization',
        meta: 'Domains, leads & executive members',
        icon: 'organizations',
        section: 'workspace',
      },
      {
        id: 'l-evt',
        path: '/events',
        label: 'Organization Events',
        meta: 'Manage assigned events & tasks',
        icon: 'events',
        section: 'workspace',
        badgeKey: 'upcomingEvents',
      },
    ];
    return {
      workspace: leadNav,
      administration: [],
      commandItems: leadNav.map((item) => ({
        id: item.id,
        label: item.label,
        meta: item.meta,
        path: item.path,
      })),
    };
  }

  const workspace = STAFF_WORKSPACE_NAV.filter((item) =>
    hasPerm(item.requiredPermission),
  );
  const administration = STAFF_ADMIN_NAV.filter((item) =>
    hasPerm(item.requiredPermission),
  );

  const eventSubCommands = EVENT_SUBMENU_ITEMS.filter(
    (sub) =>
      sub.key !== 'all' &&
      (!sub.superAdminOnly || role === 'super_admin') &&
      hasPerm(sub.requiredPermission),
  ).map((sub) => ({
    id: `m-evt-${sub.key}`,
    label: sub.label,
    meta: 'Event management section',
    path: sub.href,
  }));

  const commandItems = [
    ...workspace,
    ...administration,
  ].flatMap((item) => {
    const base = [{ id: item.id, label: item.label, meta: item.meta, path: item.path }];
    if (item.path === '/events') {
      return [...base, ...eventSubCommands];
    }
    return base;
  });

  return { workspace, administration, commandItems };
}
