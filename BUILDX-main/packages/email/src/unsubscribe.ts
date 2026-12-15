/** Stateless one-click unsubscribe tokens (RFC 8058). Token = HMAC(email) so links can't be forged. */
const encoder = new TextEncoder();

async function hmac(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(value.toLowerCase())),
  );
  return Array.from(sig.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function unsubscribeUrl(siteUrl: string, secret: string, email: string) {
  const t = await hmac(secret, email);
  return `${siteUrl}/api/unsubscribe?e=${encodeURIComponent(email)}&t=${t}`;
}

export async function verifyUnsubscribeToken(secret: string, email: string, token: string) {
  const expected = await hmac(secret, email);
  if (expected.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}
