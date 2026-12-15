import { inboundEmailSchema } from "@buildx/validators";
import { Resend } from "resend";
import { Webhook } from "svix";
import {
  type EmailProvider,
  formatAddress,
  type InboundEmail,
  type OutboundEmail,
  type SendResult,
} from "../types";

const RESEND_API = "https://api.resend.com";

function toResendPayload(msg: OutboundEmail) {
  return {
    from: formatAddress(msg.from),
    to: msg.to.map(formatAddress),
    cc: msg.cc?.map(formatAddress),
    bcc: msg.bcc?.map(formatAddress),
    replyTo: msg.replyTo,
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
    headers: msg.headers,
    scheduledAt: msg.scheduledAt,
    tags: msg.tags ? Object.entries(msg.tags).map(([name, value]) => ({ name, value })) : undefined,
    attachments: msg.attachments?.map((a) => ({
      filename: a.filename,
      content: typeof a.content === "string" ? a.content : Buffer.from(a.content),
      contentType: a.contentType,
    })),
  };
}

function isRetryable(name?: string, statusCode?: number | null) {
  if (statusCode && (statusCode === 429 || statusCode >= 500)) return true;
  return (
    name === "rate_limit_exceeded" ||
    name === "application_error" ||
    name === "internal_server_error"
  );
}

/**
 * Default sending provider. Also implements Resend Inbound (Option A in docs/adr/0003)
 * for hostnames whose MX points at Resend.
 */
export class ResendProvider implements EmailProvider {
  private readonly client: Resend;

  constructor(
    private readonly apiKey: string,
    private readonly webhookSecret?: string,
  ) {
    this.client = new Resend(apiKey);
  }

  async send(msg: OutboundEmail): Promise<SendResult> {
    const { data, error } = await this.client.emails.send(
      toResendPayload(msg) as Parameters<Resend["emails"]["send"]>[0],
      {
        idempotencyKey: msg.idempotencyKey,
      },
    );
    if (error || !data) {
      const e = error as { name?: string; message?: string; statusCode?: number | null } | null;
      return {
        ok: false,
        error: e?.message ?? "Unknown Resend error",
        retryable: isRetryable(e?.name, e?.statusCode),
      };
    }
    return { ok: true, providerMessageId: data.id };
  }

  async sendBatch(msgs: OutboundEmail[]): Promise<SendResult[]> {
    // Resend batch: up to 100 emails, no attachments / scheduling; fall back to single sends otherwise.
    if (msgs.length > 100 || msgs.some((m) => m.attachments?.length || m.scheduledAt)) {
      return Promise.all(msgs.map((m) => this.send(m)));
    }
    const batchKey = msgs
      .map((m) => m.idempotencyKey)
      .join("|")
      .slice(0, 256);
    const { data, error } = await this.client.batch.send(
      msgs.map((m) => toResendPayload(m)) as Parameters<Resend["batch"]["send"]>[0],
      { idempotencyKey: batchKey },
    );
    if (error || !data) {
      const e = error as { name?: string; message?: string; statusCode?: number | null } | null;
      return msgs.map(() => ({
        ok: false as const,
        error: e?.message ?? "Batch failed",
        retryable: isRetryable(e?.name, e?.statusCode),
      }));
    }
    const ids = (data as { data?: { id: string }[] }).data ?? [];
    return msgs.map((_, i) =>
      ids[i]
        ? { ok: true as const, providerMessageId: ids[i].id }
        : { ok: false as const, error: "Missing id in batch response", retryable: true },
    );
  }

  /** Svix signature check for Resend webhooks (delivery events + email.received). */
  async verifyWebhook(req: Request): Promise<boolean> {
    if (!this.webhookSecret) return false;
    const body = await req.clone().text();
    try {
      new Webhook(this.webhookSecret).verify(body, {
        "svix-id": req.headers.get("svix-id") ?? "",
        "svix-timestamp": req.headers.get("svix-timestamp") ?? "",
        "svix-signature": req.headers.get("svix-signature") ?? "",
      });
      return true;
    } catch {
      return false;
    }
  }

  /** Option A: `email.received` webhook → fetch full content from the Receiving API. */
  async parseInbound(req: Request): Promise<InboundEmail> {
    const event = (await req.clone().json()) as {
      type: string;
      data: { email_id: string; created_at?: string };
    };
    if (event.type !== "email.received") throw new Error(`Not an inbound event: ${event.type}`);
    const res = await fetch(`${RESEND_API}/emails/receiving/${event.data.email_id}`, {
      headers: { Authorization: `Bearer ${this.apiKey}` },
    });
    if (!res.ok) throw new Error(`Resend receiving API returned ${res.status}`);
    const email = (await res.json()) as {
      from: string;
      to: string[];
      cc?: string[];
      subject?: string;
      html?: string | null;
      text?: string | null;
      headers?: Record<string, string>;
      message_id?: string;
      created_at?: string;
      attachments?: { filename: string; content_type: string; size: number; id: string }[];
    };
    const parseAddr = (s: string) => {
      const m = s.match(/^(.*)<([^>]+)>$/);
      return m
        ? { name: m[1]!.trim().replace(/^"|"$/g, "") || null, address: m[2]!.trim().toLowerCase() }
        : { name: null, address: s.trim().toLowerCase() };
    };
    const headers = Object.fromEntries(
      Object.entries(email.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]),
    );
    return inboundEmailSchema.parse({
      provider: "resend",
      messageId:
        email.message_id ?? headers["message-id"] ?? `<${event.data.email_id}@resend.inbound>`,
      inReplyTo: headers["in-reply-to"] ?? null,
      references: (headers.references ?? "").split(/\s+/).filter(Boolean),
      from: parseAddr(email.from),
      to: email.to.map(parseAddr),
      cc: (email.cc ?? []).map(parseAddr),
      subject: email.subject ?? "(no subject)",
      text: email.text ?? null,
      html: email.html ?? null,
      receivedAt: new Date(email.created_at ?? event.data.created_at ?? Date.now()).toISOString(),
      rawKey: null,
      attachments: (email.attachments ?? []).map((a) => ({
        filename: a.filename,
        contentType: a.content_type,
        size: a.size,
        key: `resend:${event.data.email_id}:${a.id}`,
      })),
    });
  }
}
