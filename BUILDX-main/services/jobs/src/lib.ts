import type { AdminClient } from "@buildx/db/admin";
import type { EmailProvider } from "@buildx/email/types";
import { consumeCertificates } from "./handlers/certificates";
import { drainEmailOutbox } from "./handlers/outbox";

export { drainEmailOutbox } from "./handlers/outbox";
export {
  certificateJobSchema,
  consumeCertificates,
  issueCertificate,
  type CertificateJob,
} from "./handlers/certificates";

export type JobsDeps = {
  db: AdminClient;
  provider: EmailProvider;
  unsubscribeSecret?: string;
  siteUrl: string;
  appUrl: string;
  certificateHashSecret: string;
};

export type JobsSummary = {
  passes: number;
  emailsSent: number;
  emailsFailed: number;
  certificatesIssued: number;
  certificatesFailed: number;
  ms: number;
};

/**
 * Run outbox + certificate passes until there's no work left or the time budget is spent.
 * Used by the serverless cron route (apps/admin /api/cron/jobs) and by the long-running CLI.
 * Safe to call concurrently: outbox rows are claimed with SKIP LOCKED and queue messages use visibility timeouts.
 */
export async function runJobsWithin(deps: JobsDeps, budgetMs: number): Promise<JobsSummary> {
  const started = Date.now();
  const summary: JobsSummary = {
    passes: 0,
    emailsSent: 0,
    emailsFailed: 0,
    certificatesIssued: 0,
    certificatesFailed: 0,
    ms: 0,
  };
  const cfg = {
    siteUrl: deps.siteUrl,
    appUrl: deps.appUrl,
    hashSecret: deps.certificateHashSecret,
  };
  // Leave headroom for the slowest single item (a certificate PDF render ≈ a few seconds).
  while (Date.now() - started < budgetMs - 10_000) {
    summary.passes++;
    const outbox = await drainEmailOutbox({
      db: deps.db,
      provider: deps.provider,
      unsubscribeSecret: deps.unsubscribeSecret,
    });
    const certs = deps.certificateHashSecret
      ? await consumeCertificates(deps.db, cfg, 5)
      : { read: 0, issued: 0, failed: 0 };
    summary.emailsSent += outbox.sent;
    summary.emailsFailed += outbox.failed;
    summary.certificatesIssued += certs.issued;
    summary.certificatesFailed += certs.failed;
    if (outbox.claimed === 0 && certs.read === 0) break;
  }
  summary.ms = Date.now() - started;
  return summary;
}
