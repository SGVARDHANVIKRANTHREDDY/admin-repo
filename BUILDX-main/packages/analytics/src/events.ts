/** Typed product-analytics events. Add an entry here before tracking anything new. */
export type AnalyticsEvents = {
  signup_completed: { method: "otp" | "google" };
  onboarding_completed: { departmentCode: string };
  project_created: { kind: "solo" | "team" };
  project_submitted: { projectId: string };
  project_viewed: { slug: string };
  project_upvoted: { slug: string };
  teammate_invited: { count: number };
  certificate_verified: { valid: boolean };
  event_registered: { eventSlug: string };
  partner_form_submitted: Record<string, never>;
};
export type AnalyticsEvent = keyof AnalyticsEvents;
