import { z } from "zod";
import { uuid } from "./common";

export const replyToThreadSchema = z.object({
  threadId: uuid,
  identityId: uuid,
  bodyHtml: z.string().min(1, "Write a reply").max(200_000),
  cc: z.array(z.email()).max(20).default([]),
});
export type ReplyToThreadInput = z.input<typeof replyToThreadSchema>;

export const composeEmailSchema = z.object({
  identityId: uuid,
  to: z.array(z.email()).min(1).max(50),
  cc: z.array(z.email()).max(20).default([]),
  subject: z.string().trim().min(1).max(250),
  bodyHtml: z.string().min(1).max(200_000),
  scheduledAt: z.iso.datetime().optional(),
});

export const threadStatusSchema = z.object({
  threadId: uuid,
  status: z.enum(["open", "pending", "closed"]),
});

/** Normalized inbound email posted by services/email-inbound-worker (HMAC-signed). */
export const inboundEmailSchema = z.object({
  provider: z.enum(["cloudflare", "resend"]),
  messageId: z.string().min(1),
  inReplyTo: z.string().nullish(),
  references: z.array(z.string()).default([]),
  from: z.object({ address: z.email(), name: z.string().nullish() }),
  to: z.array(z.object({ address: z.email(), name: z.string().nullish() })).min(1),
  cc: z.array(z.object({ address: z.email(), name: z.string().nullish() })).default([]),
  subject: z.string().default("(no subject)"),
  text: z.string().nullish(),
  html: z.string().nullish(),
  receivedAt: z.iso.datetime(),
  rawKey: z.string().nullish(),
  attachments: z
    .array(
      z.object({
        filename: z.string(),
        contentType: z.string(),
        size: z.number().int().nonnegative(),
        key: z.string(),
      }),
    )
    .default([]),
  spamScore: z.number().nullish(),
});
export type InboundEmailPayload = z.infer<typeof inboundEmailSchema>;
