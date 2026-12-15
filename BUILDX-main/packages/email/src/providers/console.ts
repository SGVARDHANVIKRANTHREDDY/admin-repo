import type { EmailProvider, OutboundEmail, SendResult } from "../types";

/**
 * Local/dev provider used when RESEND_API_KEY is missing: logs instead of sending,
 * so every flow works offline. Never used in production (env validation requires the key).
 */
export class ConsoleProvider implements Pick<EmailProvider, "send" | "sendBatch"> {
  async send(msg: OutboundEmail): Promise<SendResult> {
    console.warn(
      `[email:console] ${msg.from.address} → ${msg.to.map((t) => t.address).join(", ")} | ${msg.subject} (key ${msg.idempotencyKey})`,
    );
    return { ok: true, providerMessageId: `console_${crypto.randomUUID()}` };
  }

  async sendBatch(msgs: OutboundEmail[]): Promise<SendResult[]> {
    return Promise.all(msgs.map((m) => this.send(m)));
  }
}
