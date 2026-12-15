import type { InboundEmailPayload } from "@buildx/validators";
import type { Email } from "postal-mime";

type Attachment = InboundEmailPayload["attachments"][number];

const lower = (a: { address?: string; name?: string }) => ({
  address: (a.address ?? "").toLowerCase(),
  name: a.name || null,
});

/** Flatten postal-mime address lists (groups included) into plain addresses. */
function flatten(list: Email["to"]): { address: string; name: string | null }[] {
  const out: { address: string; name: string | null }[] = [];
  for (const a of list ?? []) {
    if ("group" in a && Array.isArray(a.group)) out.push(...a.group.map(lower));
    else out.push(lower(a as { address?: string; name?: string }));
  }
  return out.filter((a) => a.address.includes("@"));
}

/** Convert a parsed MIME message into the platform's normalized inbound payload. */
export function toPayload(
  parsed: Email,
  envelope: { from: string; to: string },
  extra: {
    rawKey: string;
    attachments: Attachment[];
    receivedAt: string;
    spamScore: number | null;
  },
): InboundEmailPayload {
  const to = flatten(parsed.to);
  const from = parsed.from
    ? lower(parsed.from as { address?: string; name?: string })
    : { address: envelope.from.toLowerCase(), name: null };
  const references = (parsed.references ?? "").split(/\s+/).filter(Boolean);
  return {
    provider: "cloudflare",
    messageId: parsed.messageId || `<${crypto.randomUUID()}@inbound.buildxsvce.me>`,
    inReplyTo: parsed.inReplyTo ?? null,
    references,
    from: from.address ? from : { address: envelope.from.toLowerCase(), name: null },
    // The envelope recipient is authoritative (BCC / aliases), keep header recipients too.
    to: to.some((a) => a.address === envelope.to.toLowerCase())
      ? to
      : [{ address: envelope.to.toLowerCase(), name: null }, ...to],
    cc: flatten(parsed.cc),
    subject: parsed.subject?.trim() || "(no subject)",
    text: parsed.text ?? null,
    html: parsed.html ?? null,
    receivedAt: extra.receivedAt,
    rawKey: extra.rawKey,
    attachments: extra.attachments,
    spamScore: extra.spamScore,
  };
}
