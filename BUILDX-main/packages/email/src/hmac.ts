/**
 * HMAC-SHA256 signing shared by services/email-inbound-worker (signer) and
 * the admin webhook (verifier). Web Crypto only, so it runs in Workers and Node.
 *
 * Header: `x-buildx-signature: t=<unix seconds>,v1=<hex hmac of "t.body">`
 */
const encoder = new TextEncoder();
export const SIGNATURE_HEADER = "x-buildx-signature";
const TOLERANCE_SECONDS = 5 * 60;

async function hmacHex(secret: string, data: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signPayload(
  secret: string,
  body: string,
  now = Math.floor(Date.now() / 1000),
) {
  return `t=${now},v1=${await hmacHex(secret, `${now}.${body}`)}`;
}

export async function verifySignature(
  secret: string,
  body: string,
  header: string | null,
  now = Math.floor(Date.now() / 1000),
) {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => p.split("=", 2) as [string, string]),
  );
  const t = Number(parts.t);
  if (!parts.v1 || !Number.isFinite(t) || Math.abs(now - t) > TOLERANCE_SECONDS) return false;
  return timingSafeEqual(parts.v1, await hmacHex(secret, `${t}.${body}`));
}
