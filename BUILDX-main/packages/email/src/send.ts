import type { AdminClient } from "@buildx/db/admin";
import { z } from "zod";
import { type TemplateKey, isTemplateKey, templates } from "./registry";
import { renderTemplate, urlsFromEnv } from "./render";
import type { EmailProvider, OutboundAttachment, SendResult } from "./types";
import { unsubscribeUrl } from "./unsubscribe";

/** Payload of an `outbox` row with topic = 'email' (written by DB triggers and server actions). */
export const outboxEmailSchema = z.object({
  to: z.email(),
  toName: z.string().nullish(),
  cc: z.array(z.email()).default([]),
  recipientProfileId: z.string().nullish(),
  /** Sender identity local part ('team', 'certificates', 'noreply', …) or an identity id. */
  identity: z.string().default("noreply"),
  identityId: z.string().nullish(),
  template: z.string().optional(),
  props: z.record(z.string(), z.unknown()).default({}),
  /** Raw mode (admin compose / inbox replies) when no template is used. */
  subject: z.string().optional(),
  html: z.string().optional(),
  headers: z.record(z.string(), z.string()).default({}),
  threadId: z.string().nullish(),
  attachments: z
    .array(
      z.object({ filename: z.string(), url: z.string().url(), contentType: z.string().optional() }),
    )
    .default([]),
});
export type OutboxEmail = z.infer<typeof outboxEmailSchema>;

type DispatchDeps = {
  db: AdminClient;
  provider: Pick<EmailProvider, "send">;
  unsubscribeSecret?: string;
};

/**
 * Sends one email end-to-end: suppression check → identity → render → log → send → update log.
 * Idempotent: the same `idempotencyKey` never sends twice (DB unique key + provider idempotency).
 */
export async function dispatchEmail(
  deps: DispatchDeps,
  input: OutboxEmail,
  idempotencyKey: string,
): Promise<SendResult> {
  const { db, provider } = deps;
  const to = input.to.toLowerCase();

  const { data: existing } = await db
    .from("email_messages")
    .select("id, status, provider_message_id")
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();
  if (existing?.provider_message_id)
    return { ok: true, providerMessageId: existing.provider_message_id };

  const { data: suppressed } = await db
    .from("email_suppressions")
    .select("id")
    .eq("email", to)
    .maybeSingle();

  const identityQuery = db.from("email_identities").select("*").eq("is_active", true);
  const { data: identity } = input.identityId
    ? await identityQuery.eq("id", input.identityId).maybeSingle()
    : await identityQuery.eq("local_part", input.identity).maybeSingle();
  if (!identity)
    return {
      ok: false,
      error: `Unknown sender identity "${input.identityId ?? input.identity}"`,
      retryable: false,
    };

  let subject: string;
  let html: string;
  let text: string | undefined;
  const headers: Record<string, string> = { ...input.headers };
  const urls = urlsFromEnv();

  const templateKey =
    input.template && isTemplateKey(input.template) ? (input.template as TemplateKey) : null;
  if (templateKey) {
    const marketing = templates[templateKey].marketing;
    const unsub =
      marketing && deps.unsubscribeSecret
        ? await unsubscribeUrl(urls.site, deps.unsubscribeSecret, to)
        : null;
    if (unsub) {
      headers["List-Unsubscribe"] = `<${unsub}>`;
      headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
    }
    // Props come from the outbox payload (validated per template by the producer).
    const rendered = await renderTemplate(templateKey, input.props as never, {
      urls,
      unsubscribeUrl: unsub,
    });
    ({ subject, html, text } = rendered);
  } else if (input.subject && input.html) {
    subject = input.subject;
    html = identity.signature_html ? `${input.html}<br/>${identity.signature_html}` : input.html;
  } else {
    return {
      ok: false,
      error: `No template "${input.template}" and no raw subject/html`,
      retryable: false,
    };
  }

  const { data: log } = await db
    .from("email_messages")
    .upsert(
      {
        idempotency_key: idempotencyKey,
        identity_id: identity.id,
        to_email: to,
        to_name: input.toName ?? null,
        cc: input.cc,
        subject,
        template_key: templateKey,
        status: suppressed ? "suppressed" : "sending",
        recipient_profile_id: input.recipientProfileId ?? null,
        thread_id: input.threadId ?? null,
      },
      { onConflict: "idempotency_key" },
    )
    .select("id")
    .single();

  if (suppressed) return { ok: true, providerMessageId: "suppressed" };

  const attachments: OutboundAttachment[] = [];
  for (const a of input.attachments) {
    const res = await fetch(a.url);
    if (!res.ok)
      return { ok: false, error: `Attachment fetch failed (${res.status})`, retryable: true };
    attachments.push({
      filename: a.filename,
      content: new Uint8Array(await res.arrayBuffer()),
      contentType: a.contentType,
    });
  }

  const result = await provider.send({
    from: { address: `${identity.local_part}@${identity.domain}`, name: identity.display_name },
    to: [{ address: to, name: input.toName }],
    cc: input.cc.map((address) => ({ address })),
    replyTo: identity.reply_to ? [identity.reply_to] : undefined,
    subject,
    html,
    text,
    headers,
    attachments,
    idempotencyKey,
    tags: { template: templateKey ?? "raw" },
  });

  if (log?.id) {
    await db
      .from("email_messages")
      .update(
        result.ok
          ? {
              status: "sent",
              provider_message_id: result.providerMessageId,
              sent_at: new Date().toISOString(),
              error: null,
            }
          : { status: result.retryable ? "queued" : "failed", error: result.error },
      )
      .eq("id", log.id);
  }
  return result;
}
