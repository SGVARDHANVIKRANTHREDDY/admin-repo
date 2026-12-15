import * as React from "react";
import { Badge, type BadgeVariant } from "@/components/ui/badge";

/**
 * Maps every status enum in the platform (project, email, ticket, certificate, registration)
 * to a semantic colour. Unknown values fall back to "muted".
 */
const STATUS_VARIANTS: Record<string, BadgeVariant> = {
  // project_status
  draft: "muted",
  submitted: "info",
  under_review: "info",
  revision_required: "warning",
  approved: "success",
  published: "success",
  featured: "default",
  rejected: "danger",
  archived: "muted",
  // email_status
  queued: "muted",
  sending: "info",
  sent: "info",
  delivered: "success",
  opened: "success",
  clicked: "success",
  bounced: "danger",
  complained: "danger",
  failed: "danger",
  suppressed: "warning",
  // ticket_status
  open: "info",
  pending: "warning",
  closed: "muted",
  resolved: "success",
  // certificates
  valid: "success",
  revoked: "danger",
  // generic
  active: "success",
  suspended: "danger",
  invited: "info",
  accepted: "success",
  declined: "muted",
  expired: "muted",
};

export function statusLabel(status: string) {
  return status.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge variant={STATUS_VARIANTS[status] ?? "muted"} className={className}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {statusLabel(status)}
    </Badge>
  );
}
