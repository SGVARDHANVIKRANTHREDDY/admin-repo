import type { AdminClient } from "@buildx/db/admin";
import type { EmailProvider } from "@buildx/email/types";
import { dispatchEmail, outboxEmailSchema } from "@buildx/email/send";
import { log } from "../log";

/**
 * Drains `outbox` rows (topic=email). claim_outbox() locks rows with FOR UPDATE SKIP LOCKED,
 * so several workers can run safely; complete_outbox() applies exponential backoff and dead-letters.
 */
export async function drainEmailOutbox(
  deps: { db: AdminClient; provider: EmailProvider; unsubscribeSecret?: string },
  batchSize = 25,
) {
  const { data: rows, error } = await deps.db.rpc("claim_outbox", {
    p_topic: "email",
    p_limit: batchSize,
  });
  if (error) throw error;
  let sent = 0;
  let failed = 0;
  for (const row of rows ?? []) {
    const parsed = outboxEmailSchema.safeParse(row.payload);
    if (!parsed.success) {
      failed++;
      await deps.db.rpc("complete_outbox", {
        p_id: row.id,
        p_ok: false,
        p_error: `invalid payload: ${parsed.error.message}`,
      });
      continue;
    }
    try {
      const result = await dispatchEmail(deps, parsed.data, row.idempotency_key);
      if (result.ok) sent++;
      else failed++;
      await deps.db.rpc("complete_outbox", {
        p_id: row.id,
        p_ok: result.ok,
        p_error: result.ok ? null : result.error,
      });
      if (!result.ok)
        log("warn", "email send failed", {
          outboxId: row.id,
          error: result.error,
          retryable: result.retryable,
          attempts: row.attempts,
        });
    } catch (e) {
      failed++;
      await deps.db.rpc("complete_outbox", {
        p_id: row.id,
        p_ok: false,
        p_error: e instanceof Error ? e.message : String(e),
      });
      log("error", "email dispatch threw", { outboxId: row.id, error: String(e) });
    }
  }
  return { claimed: rows?.length ?? 0, sent, failed };
}
