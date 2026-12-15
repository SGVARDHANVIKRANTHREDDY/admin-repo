import type {
  TeamRequestType,
  TicketCategory,
  TicketPriority,
  TicketQueueTab,
  TicketRecord,
  TicketResolutionType,
  TicketSource,
  TicketStatus,
  TicketSummaryStats,
  TicketType,
  UserAccount,
} from '@/types/buildx';
import { canViewTicket } from '@/lib/permissions';
import type { ProjectSubmission } from '@/types/buildx';

export const TICKET_TYPES: TicketType[] = [
  'Project Review',
  'Student Support',
  'Team Request',
];

export const TICKET_SOURCES: TicketSource[] = [
  'Student Portal',
  'Project Upload',
  'Phone',
  'Admin Created',
  'System Generated',
  'Team Request',
  'Other',
];

export const TICKET_PRIORITIES: TicketPriority[] = [
  'Low',
  'Normal',
  'High',
  'Urgent',
];

export const TICKET_STATUSES: TicketStatus[] = [
  'New',
  'Assigned',
  'In Progress',
  'Waiting for Student',
  'Resolved',
  'Closed',
  'Reopened',
];

export const STUDENT_SUPPORT_CATEGORIES: TicketCategory[] = [
  'Login Problems',
  'Registration Problems',
  'Project Upload Failures',
  'File Upload Errors',
  'Website Errors',
  'Technical Problems',
  'Profile Problems',
  'Incorrect Project Information',
  'Approval Questions',
  'Other',
];

export const TEAM_REQUEST_TYPES: TeamRequestType[] = [
  'Add Member',
  'Remove Member',
  'Update Team Info',
  'Team Correction',
  'Team Assistance',
  'Other',
];

export const TICKET_RESOLUTION_TYPES: TicketResolutionType[] = [
  'Fixed',
  'Answered',
  'Approved',
  'Rejected',
  'Team Updated',
  'Duplicate',
  'No Action Needed',
  'Other',
];

export const ALL_TICKET_CATEGORIES: TicketCategory[] = [
  'Project Submission',
  'Project Revision',
  ...STUDENT_SUPPORT_CATEGORIES,
  'Team Member Addition',
  'Team Member Removal',
  'Team Information Change',
  'Team Corrections',
  'Team Assistance',
];

export function formatTicketNumber(seq: number): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  return `BX-TKT-${String(safeSeq).padStart(6, '0')}`;
}

export function mapTeamRequestTypeToCategory(type: TeamRequestType): TicketCategory {
  switch (type) {
    case 'Add Member':
      return 'Team Member Addition';
    case 'Remove Member':
      return 'Team Member Removal';
    case 'Update Team Info':
      return 'Team Information Change';
    case 'Team Correction':
      return 'Team Corrections';
    case 'Team Assistance':
      return 'Team Assistance';
    default:
      return 'Other';
  }
}

export function validateCreateTicketInput(input: {
  title: string;
  description: string;
  ticketType: string;
  category: string;
  priority: string;
  source: string;
  requesterName: string;
  requesterEmail: string;
  projectId?: string;
  teamRequestType?: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!input.title.trim() || input.title.trim().length < 4) {
    errors.title = 'Ticket subject must be at least 4 characters.';
  }
  if (!input.description.trim() || input.description.trim().length < 10) {
    errors.description = 'Provide a clear issue description (at least 10 characters).';
  }
  if (!TICKET_TYPES.includes(input.ticketType as TicketType)) {
    errors.ticketType = 'Select a valid ticket type.';
  }
  if (!ALL_TICKET_CATEGORIES.includes(input.category as TicketCategory)) {
    errors.category = 'Select a valid ticket category.';
  }
  if (!TICKET_PRIORITIES.includes(input.priority as TicketPriority)) {
    errors.priority = 'Select a valid priority level.';
  }
  if (!TICKET_SOURCES.includes(input.source as TicketSource)) {
    errors.source = 'Select a valid ticket source.';
  }
  if (!input.requesterName.trim()) {
    errors.requesterName = 'Requester name is required.';
  }
  if (
    !input.requesterEmail.trim() ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.requesterEmail.trim())
  ) {
    errors.requesterEmail = 'Valid requester email address is required.';
  }
  if (input.ticketType === 'Team Request' && !input.teamRequestType) {
    errors.teamRequestType = 'Select a team request action type.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export interface TicketFilterCriteria {
  queue?: TicketQueueTab;
  query?: string;
  ticketType?: 'all' | TicketType;
  category?: 'all' | TicketCategory;
  priority?: 'all' | TicketPriority;
  status?: 'all' | TicketStatus;
  departmentCode?: string;
  assignedAdminId?: string;
  source?: 'all' | TicketSource;
  fromDate?: string;
  toDate?: string;
  closedRevivedSubTab?: 'all' | 'Closed' | 'Reopened';
}

export function isTicketUnassigned(ticket: TicketRecord): boolean {
  return !ticket.assignedAdminId || !ticket.assignedAdminId.trim();
}

export function matchesTicketQueue(
  ticket: TicketRecord,
  queue: TicketQueueTab,
  closedRevivedSubTab: 'all' | 'Closed' | 'Reopened' = 'all',
): boolean {
  switch (queue) {
    case 'unassigned':
      return isTicketUnassigned(ticket) && ticket.status !== 'Closed';
    case 'project-reviews':
      return ticket.ticketType === 'Project Review';
    case 'student-support':
      return ticket.ticketType === 'Student Support';
    case 'team-requests':
      return ticket.ticketType === 'Team Request';
    case 'closed-revived':
      if (closedRevivedSubTab === 'Closed') return ticket.status === 'Closed';
      if (closedRevivedSubTab === 'Reopened') return ticket.status === 'Reopened';
      return ticket.status === 'Closed' || ticket.status === 'Reopened' || Boolean(ticket.closedAt);
    case 'all':
    default:
      return true;
  }
}

export function filterTickets(
  tickets: TicketRecord[],
  criteria: TicketFilterCriteria,
): TicketRecord[] {
  const queue = criteria.queue ?? 'all';
  const q = (criteria.query ?? '').trim().toLowerCase();

  return tickets.filter((t) => {
    if (!matchesTicketQueue(t, queue, criteria.closedRevivedSubTab ?? 'all')) {
      return false;
    }
    if (criteria.ticketType && criteria.ticketType !== 'all' && t.ticketType !== criteria.ticketType) {
      return false;
    }
    if (criteria.category && criteria.category !== 'all' && t.category !== criteria.category) {
      return false;
    }
    if (criteria.priority && criteria.priority !== 'all' && t.priority !== criteria.priority) {
      return false;
    }
    if (criteria.status && criteria.status !== 'all' && t.status !== criteria.status) {
      return false;
    }
    if (
      criteria.departmentCode &&
      criteria.departmentCode !== 'all' &&
      t.departmentCode !== criteria.departmentCode
    ) {
      return false;
    }
    if (criteria.assignedAdminId && criteria.assignedAdminId !== 'all') {
      if (criteria.assignedAdminId === 'unassigned') {
        if (!isTicketUnassigned(t)) return false;
      } else if (t.assignedAdminId !== criteria.assignedAdminId) {
        return false;
      }
    }
    if (criteria.source && criteria.source !== 'all' && t.source !== criteria.source) {
      return false;
    }
    if (criteria.fromDate) {
      const createdDay = t.createdAt.slice(0, 10);
      if (createdDay < criteria.fromDate) return false;
    }
    if (criteria.toDate) {
      const createdDay = t.createdAt.slice(0, 10);
      if (createdDay > criteria.toDate) return false;
    }
    if (q) {
      const haystack = [
        t.ticketNumber,
        t.title,
        t.description,
        t.category,
        t.ticketType,
        t.requesterName,
        t.requesterEmail,
        t.studentId ?? '',
        t.departmentCode ?? '',
        t.projectCode ?? '',
        t.projectTitle ?? '',
        t.assignedAdminName ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function computeTicketSummaryStats(tickets: TicketRecord[]): TicketSummaryStats {
  const stats: TicketSummaryStats = {
    total: tickets.length,
    newCount: 0,
    unassigned: 0,
    assigned: 0,
    inProgress: 0,
    waitingForStudent: 0,
    resolved: 0,
    closed: 0,
    reopened: 0,
    projectReviews: 0,
    studentSupport: 0,
    teamRequests: 0,
  };

  for (const t of tickets) {
    if (t.status === 'New') stats.newCount += 1;
    if (t.status === 'Assigned') stats.assigned += 1;
    if (t.status === 'In Progress') stats.inProgress += 1;
    if (t.status === 'Waiting for Student') stats.waitingForStudent += 1;
    if (t.status === 'Resolved') stats.resolved += 1;
    if (t.status === 'Closed') stats.closed += 1;
    if (t.status === 'Reopened') stats.reopened += 1;
    if (isTicketUnassigned(t) && t.status !== 'Closed') stats.unassigned += 1;
    if (t.ticketType === 'Project Review') stats.projectReviews += 1;
    if (t.ticketType === 'Student Support') stats.studentSupport += 1;
    if (t.ticketType === 'Team Request') stats.teamRequests += 1;
  }

  return stats;
}

export function filterVisibleTicketsForUser(
  tickets: TicketRecord[],
  user: UserAccount,
  projects: ProjectSubmission[] = [],
): TicketRecord[] {
  return tickets.filter((t) => canViewTicket(user, t, projects));
}

