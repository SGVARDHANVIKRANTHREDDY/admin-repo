import { ConsoleProvider } from "./providers/console";
import { CloudflareInboundAdapter, composeProviders } from "./providers/cloudflare";
import { ResendProvider } from "./providers/resend";
import type { EmailProvider } from "./types";

export * from "./types";
export { renderTemplate, interpolate, urlsFromEnv } from "./render";
export {
  templates,
  TEMPLATE_KEYS,
  isTemplateKey,
  type TemplateKey,
  type TemplateProps,
} from "./registry";
export { unsubscribeUrl, verifyUnsubscribeToken } from "./unsubscribe";
export { ResendProvider, CloudflareInboundAdapter, ConsoleProvider, composeProviders };

/**
 * Provider wiring from env:
 *  - sending: Resend (ConsoleProvider when RESEND_API_KEY is missing in local dev)
 *  - inbound: INBOUND_EMAIL_PROVIDER = "cloudflare" (default, Email Routing → Worker) | "resend"
 */
export function getEmailProvider(
  env: Record<string, string | undefined> = process.env,
): EmailProvider {
  const resend = env.RESEND_API_KEY
    ? new ResendProvider(env.RESEND_API_KEY, env.RESEND_WEBHOOK_SECRET)
    : null;
  const sender = resend ?? new ConsoleProvider();
  if ((env.INBOUND_EMAIL_PROVIDER ?? "cloudflare") === "resend" && resend) {
    return composeProviders(sender, resend);
  }
  return composeProviders(sender, new CloudflareInboundAdapter(env.INBOUND_EMAIL_SECRET ?? ""));
}
