import { requirePermission } from "@buildx/auth/server";
import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Jobs & health" };

export default async function Page() {
  await requirePermission("system:read");
  return (
    <PlaceholderPage
      title="Jobs & health"
      description="Queues, cron jobs, outbox and provider health."
      team="admin"
      issue="ADMIN-50"
      capabilities={[
        "Queue depth + oldest message (queue_metrics)",
        "Outbox: pending / failed with retry",
        "job_runs history",
        "Provider status: Resend, Cloudflare worker, R2",
      ]}
    />
  );
}
