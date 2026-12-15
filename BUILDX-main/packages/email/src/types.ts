import type { InboundEmailPayload } from "@buildx/validators";

export type Address = { address: string; name?: string | null };

export type OutboundAttachment = {
  filename: string;
  content: Uint8Array | string;
  contentType?: string;
};

export type OutboundEmail = {
  from: Address;
  to: Address[];
  cc?: Address[];
  bcc?: Address[];
  replyTo?: string[];
  subject: string;
  html: string;
  text?: string;
  /** Extra RFC headers: In-Reply-To, References, List-Unsubscribe, … */
  headers?: Record<string, string>;
  attachments?: OutboundAttachment[];
  tags?: Record<string, string>;
  /** Required: retries with the same key never send twice. */
  idempotencyKey: string;
  scheduledAt?: string;
};

export type SendResult =
  | { ok: true; providerMessageId: string; messageId?: string }
  | { ok: false; error: string; retryable: boolean };

/** Normalized inbound email — same shape whichever adapter received it. */
export type InboundEmail = InboundEmailPayload;

/** One interface so the provider can be swapped (docs/adr/0003-inbound-email.md). */
export interface EmailProvider {
  send(msg: OutboundEmail): Promise<SendResult>;
  sendBatch(msgs: OutboundEmail[]): Promise<SendResult[]>;
  /** Normalize a provider webhook payload into InboundEmail. Call verifyWebhook first. */
  parseInbound(req: Request): Promise<InboundEmail>;
  verifyWebhook(req: Request): Promise<boolean>;
}

export function formatAddress(a: Address) {
  if (!a.name) return a.address;
  const safe = a.name.replace(/["\\r\n]/g, "");
  return `"${safe}" <${a.address}>`;
}
