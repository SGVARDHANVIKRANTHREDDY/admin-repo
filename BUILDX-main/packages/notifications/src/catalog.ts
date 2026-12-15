/**
 * Typed notification event catalog. Every notification in the platform is one of these events.
 * DB triggers (project status, team invites) and server actions both use these keys.
 */
export type Channel = "inApp" | "email" | "digest";
export type Priority = "high" | "normal" | "low";

type EventDef = {
  label: string;
  description: string;
  audience: "student" | "staff" | "everyone";
  priority: Priority;
  defaults: Record<Channel, boolean>;
  /** Email template (packages/email registry) used when the email channel is on. */
  emailTemplate?: string;
  /** Users can't switch these off (security / account critical). */
  locked?: boolean;
};

export const NOTIFICATION_EVENTS = {
  "project.status_changed": {
    label: "Project status changes",
    description: "Submitted, under review, changes requested, approved, published…",
    audience: "student",
    priority: "high",
    defaults: { inApp: true, email: true, digest: false },
  },
  "project.comment": {
    label: "Reviewer comments",
    description: "A reviewer commented on your project",
    audience: "student",
    priority: "normal",
    defaults: { inApp: true, email: true, digest: false },
  },
  "team.invite_sent": {
    label: "Team invites",
    description: "Someone invited you to a team",
    audience: "student",
    priority: "high",
    defaults: { inApp: true, email: true, digest: false },
    emailTemplate: "team-invite",
    locked: true,
  },
  "event.reminder": {
    label: "Event reminders",
    description: "Reminders before events you registered for",
    audience: "everyone",
    priority: "normal",
    defaults: { inApp: true, email: true, digest: false },
    emailTemplate: "event-reminder",
  },
  "certificate.issued": {
    label: "Certificates",
    description: "A certificate was issued to you",
    audience: "student",
    priority: "high",
    defaults: { inApp: true, email: true, digest: false },
    emailTemplate: "certificate-issued",
  },
  "mention.created": {
    label: "Mentions",
    description: "Someone mentioned you",
    audience: "everyone",
    priority: "low",
    defaults: { inApp: true, email: false, digest: true },
  },
  "announcement.published": {
    label: "Announcements",
    description: "Announcements for your department or year",
    audience: "everyone",
    priority: "low",
    defaults: { inApp: true, email: false, digest: true },
  },
  "admin.new_submission": {
    label: "New submissions",
    description: "A project was submitted for review",
    audience: "staff",
    priority: "normal",
    defaults: { inApp: true, email: true, digest: false },
    emailTemplate: "admin-new-submission",
  },
  "admin.sla_breach": {
    label: "SLA breaches",
    description: "A submission waited more than 72 hours",
    audience: "staff",
    priority: "high",
    defaults: { inApp: true, email: false, digest: false },
  },
  "admin.inbound_email": {
    label: "New inbound email",
    description: "New mail in a shared inbox assigned to you",
    audience: "staff",
    priority: "normal",
    defaults: { inApp: true, email: false, digest: false },
  },
  "admin.job_failed": {
    label: "Failed jobs",
    description: "A background job exhausted its retries",
    audience: "staff",
    priority: "high",
    defaults: { inApp: true, email: true, digest: false },
  },
} as const satisfies Record<string, EventDef>;

export type NotificationEvent = keyof typeof NOTIFICATION_EVENTS;

/** Data payload attached to each event (stored in notifications.data). */
export type NotificationPayloads = {
  "project.status_changed": { projectId: string; from: string | null; to: string };
  "project.comment": { projectId: string; commentId: string };
  "team.invite_sent": { teamId: string };
  "event.reminder": { eventId: string };
  "certificate.issued": { certificateId: string; code: string };
  "mention.created": { entityType: string; entityId: string };
  "announcement.published": { announcementId: string };
  "admin.new_submission": { projectId: string };
  "admin.sla_breach": { projectId: string };
  "admin.inbound_email": { threadId: string };
  "admin.job_failed": { job: string; error: string };
};

export function eventsFor(audience: "student" | "staff") {
  return (Object.entries(NOTIFICATION_EVENTS) as [NotificationEvent, EventDef][]).filter(
    ([, d]) => d.audience === audience || d.audience === "everyone",
  );
}
