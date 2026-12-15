import { inboundEmailSchema } from "@buildx/validators";
import { SIGNATURE_HEADER, verifySignature } from "../hmac";
import type { EmailProvider, InboundEmail, OutboundEmail, SendResult } from "../types";

/**
 * Option B (selected for buildxsvce.me — see docs/adr/0003-inbound-email.md):
 * Cloudflare Email Routing catch-all → services/email-inbound-worker → signed JSON
 * POST to admin `/api/webhooks/inbound`. This adapter only receives; pair it with a
 * sender via `composeProviders(resend, cloudflareInbound)`.
 */
export class CloudflareInboundAdapter implements Pick<
  EmailProvider,
  "parseInbound" | "verifyWebhook"
> {
  constructor(private readonly sharedSecret: string) {}

  async verifyWebhook(req: Request): Promise<boolean> {
    const body = await req.clone().text();
    return verifySignature(this.sharedSecret, body, req.headers.get(SIGNATURE_HEADER));
  }

  async parseInbound(req: Request): Promise<InboundEmail> {
    return inboundEmailSchema.parse(await req.clone().json());
  }
}

/** Combine one sender with one inbound adapter into a full EmailProvider. */
export function composeProviders(
  sender: Pick<EmailProvider, "send" | "sendBatch">,
  inbound: Pick<EmailProvider, "parseInbound" | "verifyWebhook">,
): EmailProvider {
  return {
    send: (m: OutboundEmail): Promise<SendResult> => sender.send(m),
    sendBatch: (m: OutboundEmail[]) => sender.sendBatch(m),
    parseInbound: (r: Request) => inbound.parseInbound(r),
    verifyWebhook: (r: Request) => inbound.verifyWebhook(r),
  };
}
