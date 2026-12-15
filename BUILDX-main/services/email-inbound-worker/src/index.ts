import { SIGNATURE_HEADER, signPayload } from "@buildx/email/hmac";
import PostalMime from "postal-mime";
import { toPayload } from "./normalize";

export interface Env {
  MAIL_BUCKET: R2Bucket;
  ADMIN_WEBHOOK_URL: string;
  FALLBACK_FORWARD: string;
  MAX_ATTACHMENT_BYTES: string;
  INBOUND_EMAIL_SECRET: string;
}

const MAX_RAW_BYTES = 40 * 1024 * 1024;

async function readRaw(stream: ReadableStream<Uint8Array>, size: number) {
  return new Uint8Array(await new Response(stream).arrayBuffer(), 0, size);
}

/**
 * Inbound pipeline: Cloudflare Email Routing → parse → store raw + attachments in R2 →
 * HMAC-signed JSON POST to the admin webhook. On any failure the message is forwarded to a
 * fallback mailbox, so mail is never dropped (the admin inbox can re-import from R2 later).
 */
export default {
  async email(message: ForwardableEmailMessage, env: Env) {
    if (message.rawSize > MAX_RAW_BYTES) {
      message.setReject("Message too large for BuildX (40 MB limit)");
      return;
    }
    const receivedAt = new Date().toISOString();
    const id = crypto.randomUUID();
    const datePath = receivedAt.slice(0, 7).replace("-", "/");

    try {
      const raw = await readRaw(message.raw, message.rawSize);
      const rawKey = `inboundRaw/${datePath}/${id}.eml`;
      await env.MAIL_BUCKET.put(rawKey, raw, { httpMetadata: { contentType: "message/rfc822" } });

      const parsed = await PostalMime.parse(raw);
      const maxAttachment = Number(env.MAX_ATTACHMENT_BYTES) || 25 * 1024 * 1024;
      const attachments = [];
      for (const [i, a] of (parsed.attachments ?? []).entries()) {
        const content =
          typeof a.content === "string"
            ? new TextEncoder().encode(a.content)
            : new Uint8Array(a.content);
        if (content.byteLength > maxAttachment) continue;
        const safeName = (a.filename ?? `attachment-${i + 1}`)
          .replace(/[^\w.\- ]+/g, "_")
          .slice(0, 120);
        const key = `inboxAttachment/${datePath}/${id}/${i}-${safeName}`;
        await env.MAIL_BUCKET.put(key, content, {
          httpMetadata: { contentType: a.mimeType || "application/octet-stream" },
        });
        attachments.push({
          filename: safeName,
          contentType: a.mimeType || "application/octet-stream",
          size: content.byteLength,
          key,
        });
      }

      // Cloudflare adds spam verdict headers on routed mail; treat as advisory.
      const spamHeader =
        message.headers.get("x-cf-spamh-score") ?? message.headers.get("x-spam-score");
      const payload = toPayload(
        parsed,
        { from: message.from, to: message.to },
        {
          rawKey,
          attachments,
          receivedAt,
          spamScore: spamHeader ? Number(spamHeader) || null : null,
        },
      );

      const body = JSON.stringify(payload);
      const res = await fetch(env.ADMIN_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [SIGNATURE_HEADER]: await signPayload(env.INBOUND_EMAIL_SECRET, body),
        },
        body,
      });
      if (!res.ok) throw new Error(`Admin webhook returned ${res.status}`);
    } catch (error) {
      console.error("inbound email failed; forwarding to fallback", {
        id,
        from: message.from,
        to: message.to,
        error: String(error),
      });
      if (env.FALLBACK_FORWARD) {
        await message.forward(
          env.FALLBACK_FORWARD,
          new Headers({ "X-BuildX-Inbound-Error": "webhook-failed" }),
        );
      } else {
        // No fallback configured: bounce so the sender knows to retry (raw copy may already be in R2).
        message.setReject(
          "BuildX could not accept this message right now. Please try again later.",
        );
      }
    }
  },
} satisfies ExportedHandler<Env>;
