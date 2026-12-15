import "server-only";
import type { AdminClient } from "@buildx/db/admin";
import type { Json } from "@buildx/db/types";
import type { NotificationEvent, NotificationPayloads } from "./catalog";

export * from "./catalog";

/**
 * notify(event, payload): fans out to in-app (Realtime) + email/digest via the outbox,
 * honouring the user's preferences. Runs in one DB call (`enqueue_notification`), so the
 * notification is never lost even if the email provider is down — the outbox retries.
 */
export async function notify<E extends NotificationEvent>(
  db: AdminClient,
  event: E,
  input: {
    userId: string;
    title: string;
    body?: string | null;
    href?: string | null;
    data: NotificationPayloads[E];
    email?: { template: string; props: Record<string, unknown> };
    /** Same key = same notification (idempotent retries). */
    dedupeKey?: string;
  },
) {
  const { error } = await db.rpc("enqueue_notification", {
    p_user_id: input.userId,
    p_type: event,
    p_title: input.title,
    p_body: input.body ?? null,
    p_href: input.href ?? null,
    p_data: input.data as unknown as Json,
    p_email_template: input.email?.template ?? null,
    p_email_props: (input.email?.props ?? {}) as Json,
    p_dedupe_key: input.dedupeKey ?? null,
  });
  if (error) throw error;
}

export async function notifyMany<E extends NotificationEvent>(
  db: AdminClient,
  event: E,
  userIds: string[],
  input: Omit<Parameters<typeof notify<E>>[2], "userId">,
) {
  await Promise.all(userIds.map((userId) => notify(db, event, { ...input, userId })));
}
