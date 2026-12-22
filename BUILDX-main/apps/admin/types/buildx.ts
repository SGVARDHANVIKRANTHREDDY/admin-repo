export type AccountStatus = 'Active' | 'Inactive' | 'Suspended';
export type DepartmentStatus = 'Active' | 'Inactive';
export type ProjectStatus =
  | 'Pending'
  | 'Under Review'
  | 'Revision Required'
  | 'Approved'
  | 'Rejected';

export const PERMISSION_SCOPES = [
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
  'tickets:read_all',
  'tickets:read_assigned',
  'tickets:read_department',
  'tickets:read_own',
  'tickets:create',
  'tickets:assign',
  'tickets:reply',
  'tickets:internal_note',
  'tickets:resolve',
  'tickets:close',
  'tickets:reopen',
  'tickets:manage',
  'tickets:review_project',
  'roles:write',
  'audit:read',
  'feature_flags:write',
  'settings:write',
  // Event Management, Certificates & Import Engine
  'events:read',
  'events:create',
  'events:manage',
  'events:publish',
  'events:registrations',
  'events:attendance',
  'events:tasks_manage',
  'events:tasks_assigned',
  'certificates:templates',
  'certificates:generate',
  'certificates:distribute',
  'import:manage',
  'import:presets',
  // Organizations & Clubs
  'organizations:read',
  'organizations:manage',
  'organizations:approve',
  'organizations:domains',
  'organizations:email',
  // Privacy & Contact Access
  'contacts:read_all',
  'contacts:read_support_assigned',
  // Canonical BUILDX Platform Scopes (monorepo parity)
  'projects:feature',
  'projects:unpublish',
  'showcase:write',
  'taxonomy:write',
  'teams:read',
  'teams:write',
  'mentors:write',
  'departments:write',
  'events:write',
  'content:write',
  'badges:write',
  'inbox:read',
  'inbox:reply',
  'inbox:assign',
  'tickets:read',
  'media:write',
  'reports:read',
  'integrations:write',
  'api_keys:write',
  'system:read',
] as const;

export type PermissionScope = (typeof PERMISSION_SCOPES)[number];
export type RoleId =
  | 'super_admin'
  | 'admin'
  | 'principal'
  | 'hod'
  | 'organization_lead'
  | 'domain_lead'
  | 'student';

export interface Student {
  id: string;
  name: string;
  email: string;
  studentId: string;
  departmentCode: string;
  year: 1 | 2 | 3 | 4;
  status: AccountStatus;
  joinedDate: string; // ISO YYYY-MM-DD
  phone?: string;
  gpa?: string;
  projectsCount: number;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  establishedYear: number;
  hodName: string | null;
  hodEmail: string | null;
  studentCount: number;
  projectCount: number;
  status: DepartmentStatus;
  building: string;
}

export interface Principal {
  id: string;
  name: string;
  email: string;
  institution: string;
  phone?: string;
  joinedDate: string; // ISO YYYY-MM-DD
  active: boolean;
}

export interface ProjectDocument {
  id: string;
  name: string;
  sizeLabel: string;
  pages: number;
  summary: string;
}

export interface ProjectComment {
  id: string;
  author: string;
  role: string;
  text: string;
  timestamp: string;
}

export interface ApprovalHistoryEntry {
  id: string;
  action: string;
  actor: string;
  timestamp: string;
  note?: string;
}

export interface ProjectContributor {
  name: string;
  studentId?: string;
  email?: string;
  role?: string;
}

export interface ProjectSubmission {
  id: string;
  code: string;
  title: string;
  category: string;
  studentName: string;
  studentId: string;
  contributors?: ProjectContributor[];
  departmentCode: string;
  departmentName: string;
  supervisor: string;
  submittedDate: string; // ISO YYYY-MM-DD
  status: ProjectStatus;
  reviewClaimedById?: string;
  reviewClaimedByName?: string;
  verifiedBy?: string;
  verifiedByRole?: AuditActorRole;
  verifiedAt?: string;
  verificationNote?: string;
  assignedTo?: string;
  assignedToRole?: AuditActorRole;
  assignedToEmail?: string;
  assignedBy?: string;
  assignedAt?: string;
  abstract: string;
  documents: ProjectDocument[];
  comments: ProjectComment[];
  history: ApprovalHistoryEntry[];
}

export type ProjectRequestAdminStatus = 'Pending' | 'Approved' | 'Rejected';
export type ProjectRequestMemberResponse = 'Pending' | 'Approved' | 'Rejected';

export interface ProjectRequestTeamMember {
  id: string;
  studentId?: string;
  rollNumber: string;
  name: string;
  email: string;
  departmentCode: string;
  roleLabel?: string;
  inviteToken?: string;
  responseStatus: ProjectRequestMemberResponse;
  respondedAt?: string;
  responseNote?: string;
  emailSentAt?: string;
}

export interface ProjectRequest {
  id: string;
  requestCode: string;
  ideaTitle: string;
  description: string;
  category: string;
  departmentCode: string;
  requesterId?: string;
  requesterName: string;
  requesterEmail: string;
  requesterStudentId: string;
  teamMembers: ProjectRequestTeamMember[];
  adminStatus: ProjectRequestAdminStatus;
  adminDecisionById?: string;
  adminDecisionByName?: string;
  adminDecisionAt?: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RoleDefinition {
  id: RoleId;
  name: string;
  userCount: number;
  description: string;
  permissions: PermissionScope[];
}

export interface PlatformSettings {
  general: {
    platformName: string;
    supportEmail: string;
    academicYear: string;
    timezone: string;
    institutionAddress: string;
  };
  notifications: {
    newSubmissions: boolean;
    approvalDecisions: boolean;
    newRegistrations: boolean;
  };
  email: {
    smtpHost: string;
    port: number;
    senderName: string;
    senderEmail: string;
  };
  security: {
    minPasswordLength: number;
    sessionTimeoutMinutes: number;
    requireTwoFactor: boolean;
    requireSpecialChars: boolean;
    lockAfterFailedAttempts: boolean;
  };
}

export interface ActivityItem {
  id: string;
  actor: string;
  action: string;
  target: string;
  timeLabel: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timeLabel: string;
  read: boolean;
  targetRoute: string;
}

export interface MonthlyMetric {
  month: string;
  approved: number;
  pending: number;
  rejected: number;
  registrations: number;
}

export interface EmailAttachmentMeta {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface EmailCampaignLog {
  id: string;
  subject: string;
  audienceSummary: string;
  recipientCount: number;
  sentAt: string;
  senderEmail: string;
  status: 'Sent';
  deliveryMode?: 'smtp' | 'server_queue';
  sampleRecipients: string[];
  attachments?: EmailAttachmentMeta[];
  rolePreviews?: {
    role: string;
    recipientEmail: string;
    formattedEmail: string;
  }[];
}

export type AuditLogScope = 'student' | 'admin' | 'principal_hod';
export type AuditActorRole =
  | 'Student'
  | 'Admin'
  | 'Super Admin'
  | 'Principal'
  | 'HOD'
  | 'Organization Lead'
  | 'Domain Lead';

export type AuditActionType =
  | 'Submitted'
  | 'Approved'
  | 'Rejected'
  | 'Revision Required'
  | 'Under Review'
  | 'Comment Added'
  | 'Project Updated'
  | 'Account Updated'
  | 'Settings Updated'
  | 'Email Sent'
  | 'Access & Roles'
  | 'Ticket Created'
  | 'Ticket Assigned'
  | 'Ticket Updated'
  | 'Ticket Resolved'
  | 'Ticket Closed'
  | 'Ticket Reopened'
  | 'Event Created'
  | 'Event Published'
  | 'Event Updated'
  | 'Event Cancelled'
  | 'Event Archived'
  | 'Event Registration'
  | 'Attendance Updated'
  | 'Task Assigned'
  | 'Task Updated'
  | 'Certificate Issued'
  | 'Certificate Revoked'
  | 'Bulk Import'
  | 'Organization Created'
  | 'Organization Updated'
  | 'Organization Roster Updated'
  | 'Organization Submission'
  | 'Organization Approved'
  | 'Organization Rejected'
  | 'Domain Updated'
  | 'Invitation Sent'
  | 'Account Activated'
  | 'Contact Accessed';

export interface AuditLogEntry {
  id: string;
  timestamp: string; // YYYY-MM-DD HH:mm
  scope: AuditLogScope;
  actor: string;
  actorRole: AuditActorRole;
  action: AuditActionType;
  summary: string;
  projectId?: string;
  projectCode?: string;
  projectTitle?: string;
  departmentCode?: string;
  previousStatus?: string;
  newStatus?: string;
  reasonOrNote?: string;
  affectedEntity?: string;
  recipientsNotified?: number;
}

export type MailFolder = 'inbox' | 'sent' | 'drafts' | 'trash';

export interface MailRecipientRef {
  name: string;
  email: string;
  role?: 'Student' | 'HOD' | 'Principal' | 'Custom';
  departmentCode?: string;
}

export interface MailMessage {
  id: string;
  folder: MailFolder;
  originalFolder?: 'inbox' | 'sent' | 'drafts';
  fromName: string;
  fromEmail: string;
  fromRole?: string;
  to: MailRecipientRef[];
  subject: string;
  body: string;
  snippet: string;
  timestamp: string; // YYYY-MM-DD HH:mm
  read: boolean;
  starred: boolean;
  category?: string;
  projectCode?: string;
  inReplyToId?: string;
  recipientCount?: number;
  deliveryMode?: 'smtp' | 'server_queue';
  attachments?: EmailAttachmentMeta[];
}

export type EmailTemplateCategory =
  | 'Academic Notice'
  | 'Project Review'
  | 'Event Invitation'
  | 'Compliance'
  | 'External Outreach'
  | 'Official Organization'
  | 'General';

export interface EmailTemplate {
  id: string;
  title: string;
  category: EmailTemplateCategory;
  description: string;
  subject: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  title?: string;
  departmentCode?: string;
  departmentScopes?: string[];
  organizationId?: string;
  organizationName?: string;
  domainId?: string;
  domainName?: string;
  studentId?: string;
  phone?: string;
  active: boolean;
  hasPassword?: boolean;
  createdAt: string;
}

export type TicketType =
  | 'Project Review'
  | 'Student Support'
  | 'Team Request';

export type TicketSource =
  | 'Student Portal'
  | 'Project Upload'
  | 'Phone'
  | 'Admin Created'
  | 'System Generated'
  | 'Team Request'
  | 'Other';

export type TicketPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export type TicketStatus =
  | 'New'
  | 'Assigned'
  | 'In Progress'
  | 'Waiting for Student'
  | 'Resolved'
  | 'Closed'
  | 'Reopened';

export type TicketCategory =
  | 'Project Submission'
  | 'Project Revision'
  | 'Login Problems'
  | 'Registration Problems'
  | 'Project Upload Failures'
  | 'File Upload Errors'
  | 'Website Errors'
  | 'Technical Problems'
  | 'Profile Problems'
  | 'Incorrect Project Information'
  | 'Approval Questions'
  | 'Team Member Addition'
  | 'Team Member Removal'
  | 'Team Information Change'
  | 'Team Corrections'
  | 'Team Assistance'
  | 'Other';

export type TeamRequestType =
  | 'Add Member'
  | 'Remove Member'
  | 'Update Team Info'
  | 'Team Correction'
  | 'Team Assistance'
  | 'Other';

export type TicketResolutionType =
  | 'Approved'
  | 'Rejected'
  | 'Fixed'
  | 'Answered'
  | 'Team Updated'
  | 'Duplicate'
  | 'No Action Needed'
  | 'Other';

export type TicketQueueTab =
  | 'all'
  | 'unassigned'
  | 'project-reviews'
  | 'student-support'
  | 'team-requests'
  | 'closed-revived';

export interface TicketTeamDetails {
  requestType: TeamRequestType;
  targetMemberName?: string;
  targetMemberStudentId?: string;
  targetMemberEmail?: string;
  targetMemberRole?: string;
  requestedChanges?: string;
}

export interface TicketRecord {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  category: TicketCategory;
  ticketType: TicketType;
  source: TicketSource;
  status: TicketStatus;
  priority: TicketPriority;
  // Requester
  requesterId?: string;
  requesterName: string;
  requesterEmail: string;
  requesterRole: AuditActorRole;
  studentId?: string;
  departmentCode?: string;
  contactInfo?: string;
  // Project relationship
  projectId?: string;
  projectCode?: string;
  projectTitle?: string;
  projectRevisionCount?: number;
  // Team request metadata
  teamDetails?: TicketTeamDetails;
  // Management & assignment
  assignedAdminId?: string;
  assignedAdminName?: string;
  assignedAdminEmail?: string;
  assignedById?: string;
  assignedByName?: string;
  assignedAt?: string;
  departmentScope?: string;
  dueAt?: string;
  slaLabel?: string;
  escalated?: boolean;
  escalatedAt?: string;
  // Resolution & Closure & Reopening
  resolutionType?: TicketResolutionType;
  resolutionReason?: string;
  resolvedById?: string;
  resolvedByName?: string;
  resolvedAt?: string;
  closedById?: string;
  closedByName?: string;
  closedAt?: string;
  reopeningReason?: string;
  reopenedById?: string;
  reopenedByName?: string;
  reopenedAt?: string;
  // Audit timestamps
  createdById?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  authorId?: string;
  authorName: string;
  authorRole: AuditActorRole;
  visibility: 'public' | 'internal';
  messageType: 'reply' | 'internal_note' | 'info_request' | 'system';
  body: string;
  createdAt: string;
}

export interface TicketAttachment {
  id: string;
  ticketId: string;
  messageId?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById?: string;
  uploadedByName: string;
  uploadedByRole: AuditActorRole;
  visibility: 'public' | 'internal';
  createdAt: string;
}

export interface TicketActivity {
  id: string;
  ticketId: string;
  actorId?: string;
  actorName: string;
  actorRole: AuditActorRole;
  action: string;
  previousValue?: string;
  newValue?: string;
  reasonOrNote?: string;
  createdAt: string;
}

export interface TicketAssignmentRecord {
  id: string;
  ticketId: string;
  previousAssigneeId?: string;
  previousAssigneeName?: string;
  newAssigneeId?: string;
  newAssigneeName?: string;
  assignedById?: string;
  assignedByName: string;
  note?: string;
  createdAt: string;
}

export interface TicketEmailDelivery {
  id: string;
  ticketId: string;
  eventType: string;
  recipients: string[];
  subject: string;
  deliveryMode: 'smtp' | 'server_queue' | 'failed';
  status: 'sent' | 'queued' | 'failed';
  errorMessage?: string;
  retryCount: number;
  createdAt: string;
  lastAttemptAt: string;
}

export interface TicketDetailBundle {
  ticket: TicketRecord;
  messages: TicketMessage[];
  attachments: TicketAttachment[];
  activities: TicketActivity[];
  assignmentHistory: TicketAssignmentRecord[];
  emailDeliveries: TicketEmailDelivery[];
  linkedProject?: ProjectSubmission | null;
  permissions: {
    canEdit: boolean;
    canAssign: boolean;
    canReply: boolean;
    canInternalNote: boolean;
    canResolve: boolean;
    canClose: boolean;
    canReopen: boolean;
    canEscalate: boolean;
    canReviewProject: boolean;
    isReadOnlyClosedByOtherAdmin: boolean;
  };
}

export interface TicketSummaryStats {
  total: number;
  newCount: number;
  unassigned: number;
  assigned: number;
  inProgress: number;
  waitingForStudent: number;
  resolved: number;
  closed: number;
  reopened: number;
  projectReviews: number;
  studentSupport: number;
  teamRequests: number;
}

export interface StorageHealthInfo {
  engine: 'sqlite' | 'supabase';
  dbPath: string;
  isDurable: boolean;
  warning?: string;
}

// ==================================================
// Event Management, Certificates & Import Engine Types
// ==================================================

export type EventType = 'College-Level' | 'Branch-Level' | 'Association-Level';

export type EventCategory =
  | 'Technical Events'
  | 'Workshops'
  | 'Hackathons'
  | 'Cultural Events'
  | 'Seminars'
  | 'Competitions'
  | 'Sports'
  | 'Other';

export type EventStatus =
  | 'Draft'
  | 'Published'
  | 'Ongoing'
  | 'Completed'
  | 'Cancelled'
  | 'Archived';

export type EventEligibilityMode = 'all' | 'departments' | 'branches_associations';

export interface EventCustomFieldDef {
  id: string;
  label: string;
  required: boolean;
  placeholder?: string;
}

export interface EventReminderConfig {
  hours24: boolean;
  hours2: boolean;
  onRegistrationOpen: boolean;
  lastReminderSentAt?: string;
}

export type EventManagerPermission =
  | 'edit_event'
  | 'manage_posters'
  | 'manage_registrations'
  | 'manage_attendance'
  | 'send_emails'
  | 'generate_certificates'
  | 'view_reports';

export type EventOrganizerType =
  | 'main_lead'
  | 'co_lead'
  | 'domain_lead'
  | 'executive_member'
  | 'admin'
  | 'custom';

export interface EventCoordinatorAssignment {
  id: string;
  userId?: string;
  memberId?: string;
  name: string;
  email: string;
  roleLabel: string;
  organizerType: EventOrganizerType;
  permissions: EventManagerPermission[];
}

export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  category: EventCategory;
  eventType: EventType;
  status: EventStatus;
  departmentCode?: string;
  eligibleDepartments: string[];
  organizationId?: string;
  organizationName?: string;
  associationName?: string;
  eligibleBranches: string[];
  eligibilityMode: EventEligibilityMode;
  eligibilityNotes?: string;
  posterUrl?: string;
  posterFileName?: string;
  eventDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  venue: string;
  registrationOpenDate: string; // YYYY-MM-DD
  registrationCloseDate: string; // YYYY-MM-DD
  maxCapacity: number;
  requireApproval: boolean;
  organizerName: string;
  organizerEmail: string;
  primaryOrganizerUserId?: string;
  primaryOrganizerMemberId?: string;
  primaryOrganizerType?: EventOrganizerType;
  coordinators?: EventCoordinatorAssignment[];
  contactInfo: string;
  instructions?: string;
  assignedAdminIds: string[];
  assignedAdminNames: string[];
  certificateEligibilityRule: 'present_only' | 'registered_or_present';
  defaultCertificateTemplateId?: string;
  customFields: EventCustomFieldDef[];
  reminderConfig: EventReminderConfig;
  publishedAt?: string;
  cancelledReason?: string;
  createdById?: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  // Computed aggregates for UI
  registrationCount?: number;
  presentCount?: number;
  certificatesIssuedCount?: number;
}

export type EventRegistrationStatus =
  | 'Confirmed'
  | 'Pending Approval'
  | 'Rejected'
  | 'Cancelled';

export type EventAttendanceStatus = 'Unmarked' | 'Present' | 'Absent';

export interface EventRegistration {
  id: string;
  eventId: string;
  registrationRef: string;
  studentId?: string; // BuildX user/student identifier
  studentRollNumber: string;
  studentName: string;
  studentEmail: string;
  departmentCode: string;
  academicYear: number;
  phone?: string;
  status: EventRegistrationStatus;
  attendanceStatus: EventAttendanceStatus;
  attendanceMarkedAt?: string;
  attendanceMarkedByName?: string;
  qrCheckInToken: string;
  certificateCategory?: CertificateCategory;
  customAnswers?: Record<string, string>;
  registeredAt: string;
  updatedAt: string;
}

export type EventTaskPriority = 'Low' | 'Normal' | 'High' | 'Urgent';
export type EventTaskStatus =
  | 'Pending'
  | 'Assigned'
  | 'In Progress'
  | 'Completed'
  | 'Overdue';

export interface EventTask {
  id: string;
  eventId: string;
  eventName?: string;
  title: string;
  description: string;
  assignedAdminId?: string;
  assignedAdminName?: string;
  assignedAdminEmail?: string;
  priority: EventTaskPriority;
  startDate: string;
  dueDate: string;
  status: EventTaskStatus;
  completionNotes?: string;
  createdById?: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventTaskActivity {
  id: string;
  taskId: string;
  eventId: string;
  actorName: string;
  actorRole: AuditActorRole;
  action: string;
  previousValue?: string;
  newValue?: string;
  note?: string;
  createdAt: string;
}

export interface EventActivityLog {
  id: string;
  eventId: string;
  actorName: string;
  actorRole: AuditActorRole;
  action: string;
  summary: string;
  createdAt: string;
}

export type CertificateCategory =
  | 'Participation Certificate'
  | 'Winner Certificate'
  | 'Runner-up Certificate'
  | 'Volunteer Certificate'
  | 'Organizer Certificate'
  | 'Custom Certificate';

export type CertificateDistributionStatus =
  | 'Generated'
  | 'Queued'
  | 'Sending'
  | 'Sent'
  | 'Delivered'
  | 'Failed'
  | 'Resend Pending';

export type CertificateTemplateElementType =
  | 'text'
  | 'placeholder'
  | 'logo'
  | 'signature'
  | 'qr';

export interface CertificateTemplateElement {
  id: string;
  type: CertificateTemplateElementType;
  label: string;
  content: string; // Supports {{student_name}}, {{roll_number}}, etc.
  xPercent: number; // 0..100 from left
  yPercent: number; // 0..100 from top
  widthPercent: number; // 5..95
  heightPercent: number; // 4..60
  fontFamily: 'Helvetica' | 'Times' | 'Courier';
  fontSize: number; // pt in 842x595 PDF landscape coordinates
  fontWeight: 'normal' | 'bold';
  letterSpacing?: number; // px/pt spacing
  color: string; // hex #RRGGBB
  align: 'left' | 'center' | 'right';
}

export interface CertificateTemplate {
  id: string;
  name: string;
  description: string;
  backgroundAssetId?: string;
  backgroundFileName?: string;
  backgroundMimeType?: string;
  backgroundPreviewUrl?: string;
  widthPt: number; // default 842 (A4 landscape)
  heightPt: number; // default 595
  elements: CertificateTemplateElement[];
  createdById?: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateRecord {
  id: string;
  certificateCode: string; // unique e.g. BX-CERT-2026-000101
  eventId?: string;
  eventName: string;
  eventDate: string;
  templateId: string;
  templateName?: string;
  category: CertificateCategory;
  customCategoryLabel?: string;
  registrationId?: string;
  recipientName: string;
  recipientEmail: string;
  rollNumber: string;
  departmentCode: string;
  issuingOrganization: string;
  issueDate: string;
  validityStatus: 'Valid' | 'Revoked';
  revokedAt?: string;
  revokedByName?: string;
  revocationReason?: string;
  distributionStatus: CertificateDistributionStatus;
  pdfAttachmentId?: string;
  verificationUrl: string;
  templateSnapshotJson?: string;
  customFields?: Record<string, string>;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateDeliveryLog {
  id: string;
  certificateId: string;
  certificateCode: string;
  recipientEmail: string;
  deliveryMode: 'smtp' | 'server_queue' | 'failed';
  status: CertificateDistributionStatus;
  message: string;
  attemptCount: number;
  createdAt: string;
  lastAttemptAt: string;
}

export interface PublicCertificateVerification {
  certificateCode: string;
  recipientName: string;
  eventName: string;
  eventDate: string;
  category: CertificateCategory;
  customCategoryLabel?: string;
  issuingOrganization: string;
  issueDate: string;
  validityStatus: 'Valid' | 'Revoked';
  revokedAt?: string;
  revocationReason?: string;
}

export type SpreadsheetColumnDataType = 'email' | 'phone' | 'number' | 'date' | 'text' | 'empty';

export interface SpreadsheetWorksheetData {
  name: string;
  rowCount: number;
  rows: string[][];
}

export interface ParsedSpreadsheetColumn {
  index: number;
  headerName: string;
  sampleValues: string[];
  detectedType: SpreadsheetColumnDataType;
  suggestedField: string;
}

export interface SpreadsheetParseResult {
  fileName: string;
  fileSize: number;
  format: 'xlsx' | 'csv';
  worksheets: SpreadsheetWorksheetData[];
}

export interface ImportDestinationField {
  key: string;
  label: string;
  required: boolean;
  isCustom?: boolean;
  aliases: string[];
}

export interface ImportColumnMappingItem {
  sourceColumnIndex: number;
  sourceHeader: string;
  destinationKey: string;
  destinationLabel: string;
  isCustomField?: boolean;
  order: number;
}

export interface ImportValidationIssue {
  rowNumber: number; // 1-based sheet row
  type: 'missing_required' | 'invalid_email' | 'duplicate_email' | 'duplicate_roll' | 'invalid_phone' | 'empty_row' | 'mapping_conflict';
  field?: string;
  message: string;
  rawRow: Record<string, string>;
}

export interface ImportMappedRecord {
  rowNumber: number;
  name: string;
  email: string;
  phone: string;
  rollNumber: string;
  department: string;
  certificateCategory?: string;
  customFields: Record<string, string>;
}

export interface ImportValidationSummary {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  readyToImport: boolean;
  issues: ImportValidationIssue[];
  validRecords: ImportMappedRecord[];
}

export type ImportPresetScope = 'bulk_email' | 'certificates' | 'shared';

export interface ImportMappingPreset {
  id: string;
  name: string;
  scope: ImportPresetScope;
  description?: string;
  mappings: ImportColumnMappingItem[];
  customFields: ImportDestinationField[];
  createdById?: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmailDispatchBatch {
  id: string;
  subjectTemplate: string;
  bodyTemplate: string;
  audienceSummary: string;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  queuedCount: number;
  status: 'Pending' | 'Processing' | 'Completed' | 'Partial Failure' | 'Failed';
  deliveryMode: 'smtp' | 'server_queue';
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmailDispatchItem {
  id: string;
  batchId: string;
  recipientName: string;
  recipientEmail: string;
  renderedSubject: string;
  renderedBody: string;
  status: 'Pending' | 'Sent' | 'Queued' | 'Failed';
  errorMessage?: string;
  retryCount: number;
  lastAttemptAt?: string;
}

export interface EventSummaryStats {
  totalEvents: number;
  upcomingEvents: number;
  publishedEvents: number;
  activeRegistrations: number;
  completedEvents: number;
  cancelledEvents: number;
  openTasks: number;
  overdueTasks: number;
  certificatesIssued: number;
}

export type OrganizationHierarchyTier =
  | 'President'
  | 'Vice President'
  | 'Core Member'
  | 'Executive'
  | 'Member';

export type OrganizationLeadershipRole =
  | 'Main Lead'
  | 'Co-Lead'
  | 'Domain Lead'
  | 'Executive Member';

export type OrganizationApprovalStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Rejected';

export type OrganizationStatus = 'Active' | 'Recruiting' | 'Inactive';

export interface OrganizationDomain {
  id: string;
  organizationId: string;
  name: string;
  description: string;
  leadMemberId?: string;
  leadUserId?: string;
  leadName?: string;
  leadEmail?: string;
  status: 'Active' | 'Inactive';
  approvalStatus: OrganizationApprovalStatus;
  submittedById?: string;
  submittedByName?: string;
  reviewedById?: string;
  reviewedByName?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationRecord {
  id: string;
  code: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  departmentScope: string;
  facultyAdvisor: string;
  contactEmail: string;
  contactPhone?: string;
  location: string;
  foundedYear: number;
  bannerUrl?: string;
  bannerFileName?: string;
  status: OrganizationStatus;
  approvalStatus?: OrganizationApprovalStatus;
  createdById?: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  leadsCount?: number;
  domainsCount?: number;
  executivesCount?: number;
  studentsCount?: number;
  membersCount?: number;
  pendingSubmissionsCount?: number;
  eventsCount?: number;
}

export interface OrganizationMember {
  id: string;
  organizationId: string;
  userId?: string;
  name: string;
  email: string;
  phone?: string;
  hierarchyTier: OrganizationHierarchyTier;
  leadershipRole: OrganizationLeadershipRole;
  roleTitle: string;
  designation?: string;
  domainId?: string;
  domainName?: string;
  linkedinUrl?: string;
  studentId?: string;
  departmentCode: string;
  academicYear?: 1 | 2 | 3 | 4;
  bio?: string;
  joinedDate: string;
  status: 'Active' | 'Inactive' | 'Removed';
  approvalStatus: OrganizationApprovalStatus;
  accountStatus?: 'Not Invited' | 'Invited' | 'Activated';
  invitationSentAt?: string;
  submittedById?: string;
  submittedByName?: string;
  reviewedByName?: string;
  rejectionReason?: string;
}

export type OrganizationSubmissionType =
  | 'domain_create'
  | 'domain_update'
  | 'lead_assign'
  | 'member_add'
  | 'member_update'
  | 'member_remove'
  | 'org_update';

export interface OrganizationSubmission {
  id: string;
  organizationId: string;
  organizationName?: string;
  submissionType: OrganizationSubmissionType;
  targetEntityId?: string;
  title: string;
  summary: string;
  previousPayload?: Record<string, unknown>;
  proposedPayload: Record<string, unknown>;
  status: OrganizationApprovalStatus;
  submittedById?: string;
  submittedByName: string;
  submittedAt: string;
  reviewedById?: string;
  reviewedByName?: string;
  rejectionReason?: string;
  reviewedAt?: string;
}

export interface OrganizationInvitation {
  id: string;
  organizationId: string;
  organizationName?: string;
  memberId?: string;
  userId?: string;
  name: string;
  email: string;
  leadershipRole: OrganizationLeadershipRole;
  domainId?: string;
  domainName?: string;
  status: 'Pending' | 'Accepted' | 'Revoked' | 'Expired';
  expiresAt: string;
  invitedByName: string;
  createdAt: string;
  acceptedAt?: string;
}

export interface OrganizationActivityLog {
  id: string;
  organizationId: string;
  actorName: string;
  actorRole: AuditActorRole;
  action: string;
  summary: string;
  createdAt: string;
}

export interface OrganizationDetailBundle {
  organization: OrganizationRecord;
  members: OrganizationMember[];
  leads: OrganizationMember[];
  executives: OrganizationMember[];
  domains: OrganizationDomain[];
  submissions: OrganizationSubmission[];
  invitations: OrganizationInvitation[];
  activities: OrganizationActivityLog[];
  events: EventRecord[];
}

export interface BulkMailColumnConfigField {
  key: string;
  label: string;
  required: boolean;
  isCustom?: boolean;
  order: number;
}

export interface BulkMailColumnTemplate {
  id: string;
  name: string;
  description?: string;
  columns: BulkMailColumnConfigField[];
  createdById?: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface BuildXState {
  students: Student[];
  departments: Department[];
  principals: Principal[];
  projects: ProjectSubmission[];
  roles: RoleDefinition[];
  settings: PlatformSettings;
  activities: ActivityItem[];
  notifications: NotificationItem[];
  monthlyMetrics: MonthlyMetric[];
  emailLogs: EmailCampaignLog[];
  emailTemplates: EmailTemplate[];
  mailbox: MailMessage[];
  auditLogs: AuditLogEntry[];
  activeRolePreview: RoleId;
  passwordLastUpdated?: string;
  hasCustomPassword?: boolean;
  currentUser?: UserAccount;
  ticketStats?: TicketSummaryStats;
  eventStats?: EventSummaryStats;
  organizationsCount?: number;
  storageHealth?: StorageHealthInfo;
}
