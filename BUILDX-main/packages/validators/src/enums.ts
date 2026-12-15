/**
 * Enum values mirrored 1:1 from the Postgres enums in supabase/migrations/0001_*.sql.
 * Keep them in sync (CI runs `pnpm db:types` drift check).
 */
export const PROJECT_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "revision_required",
  "approved",
  "published",
  "featured",
  "rejected",
  "archived",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** Allowed status transitions — enforced again in SQL (public.transition_project_status). */
export const PROJECT_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  draft: ["submitted", "archived"],
  submitted: ["under_review", "draft"],
  under_review: ["approved", "revision_required", "rejected"],
  revision_required: ["submitted", "archived"],
  approved: ["published", "archived"],
  published: ["featured", "archived"],
  featured: ["published", "archived"],
  rejected: ["archived"],
  archived: [],
};

export const ROLES = [
  "super_admin",
  "admin",
  "principal",
  "hod",
  "faculty_mentor",
  "reviewer",
  "club_lead",
  "student",
  "partner",
] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES: Role[] = [
  "super_admin",
  "admin",
  "principal",
  "hod",
  "faculty_mentor",
  "reviewer",
  "club_lead",
];

export const PROJECT_KINDS = ["solo", "team"] as const;
export const EVENT_TYPES = [
  "hackathon",
  "workshop",
  "talk",
  "demo_day",
  "meetup",
  "competition",
  "other",
] as const;
export const TICKET_STATUSES = ["open", "pending", "resolved", "closed"] as const;
export const EMAIL_STATUSES = [
  "queued",
  "sending",
  "sent",
  "delivered",
  "opened",
  "clicked",
  "bounced",
  "complained",
  "failed",
  "suppressed",
] as const;
export const REVIEW_DECISIONS = ["approve", "request_revision", "reject"] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];
