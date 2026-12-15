import welcome, { subject as welcomeSubject } from "./templates/welcome";
import verifyEmail, { subject as verifyEmailSubject } from "./templates/verify-email";
import teamInvite, { subject as teamInviteSubject } from "./templates/team-invite";
import projectSubmitted, {
  subject as projectSubmittedSubject,
} from "./templates/project-submitted";
import projectUnderReview, {
  subject as projectUnderReviewSubject,
} from "./templates/project-under-review";
import revisionRequested, {
  subject as revisionRequestedSubject,
} from "./templates/revision-requested";
import projectApproved, { subject as projectApprovedSubject } from "./templates/project-approved";
import projectPublished, {
  subject as projectPublishedSubject,
} from "./templates/project-published";
import projectRejected, { subject as projectRejectedSubject } from "./templates/project-rejected";
import eventRegistration, {
  subject as eventRegistrationSubject,
} from "./templates/event-registration";
import eventReminder, { subject as eventReminderSubject } from "./templates/event-reminder";
import certificateIssued, {
  subject as certificateIssuedSubject,
} from "./templates/certificate-issued";
import weeklyDigest, { subject as weeklyDigestSubject } from "./templates/weekly-digest";
import adminNewSubmission, {
  subject as adminNewSubmissionSubject,
} from "./templates/admin-new-submission";
import supportTicketReply, {
  subject as supportTicketReplySubject,
} from "./templates/support-ticket-reply";

/**
 * Registry of code templates (React Email). Keys match `email_templates.key` rows and the
 * template names used by DB triggers (supabase/migrations/*_email_notifications.sql).
 * `marketing: true` adds List-Unsubscribe headers + footer link.
 */
export const templates = {
  welcome: { component: welcome, subject: welcomeSubject, marketing: false },
  "verify-email": { component: verifyEmail, subject: verifyEmailSubject, marketing: false },
  "team-invite": { component: teamInvite, subject: teamInviteSubject, marketing: false },
  "project-submitted": {
    component: projectSubmitted,
    subject: projectSubmittedSubject,
    marketing: false,
  },
  "project-under-review": {
    component: projectUnderReview,
    subject: projectUnderReviewSubject,
    marketing: false,
  },
  "revision-requested": {
    component: revisionRequested,
    subject: revisionRequestedSubject,
    marketing: false,
  },
  "project-approved": {
    component: projectApproved,
    subject: projectApprovedSubject,
    marketing: false,
  },
  "project-published": {
    component: projectPublished,
    subject: projectPublishedSubject,
    marketing: false,
  },
  "project-rejected": {
    component: projectRejected,
    subject: projectRejectedSubject,
    marketing: false,
  },
  "event-registration": {
    component: eventRegistration,
    subject: eventRegistrationSubject,
    marketing: false,
  },
  "event-reminder": { component: eventReminder, subject: eventReminderSubject, marketing: false },
  "certificate-issued": {
    component: certificateIssued,
    subject: certificateIssuedSubject,
    marketing: false,
  },
  "weekly-digest": { component: weeklyDigest, subject: weeklyDigestSubject, marketing: true },
  "admin-new-submission": {
    component: adminNewSubmission,
    subject: adminNewSubmissionSubject,
    marketing: false,
  },
  "support-ticket-reply": {
    component: supportTicketReply,
    subject: supportTicketReplySubject,
    marketing: false,
  },
} as const;

export type TemplateKey = keyof typeof templates;
export type TemplateProps<K extends TemplateKey> = Parameters<
  (typeof templates)[K]["component"]
>[0];

export const TEMPLATE_KEYS = Object.keys(templates) as TemplateKey[];

export function isTemplateKey(key: string): key is TemplateKey {
  return key in templates;
}
