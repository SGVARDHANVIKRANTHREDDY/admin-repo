import { shortCode } from "@buildx/utils";
import QRCode from "qrcode";

/** Human-friendly unique certificate ID, e.g. BX-2026-7K3QF9. */
export function generateCertificateCode() {
  return shortCode("BX", 6);
}

/**
 * Tamper-evident hash stored with the certificate and shown on /verify/[id].
 * HMAC(secret, code|recipientId|title|issuedAt) — recomputing proves the record wasn't altered.
 */
export async function certificateHash(
  secret: string,
  input: { code: string; recipientId: string; title: string; issuedAt: string },
) {
  const data = [input.code, input.recipientId, input.title, input.issuedAt].join("|");
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function verifyUrl(siteUrl: string, code: string) {
  return `${siteUrl.replace(/\/$/, "")}/verify/${encodeURIComponent(code)}`;
}

/** QR code (PNG data URL) that links to the public verification page. */
export function qrDataUrl(text: string) {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 240,
    color: { dark: "#16234aff", light: "#ffffffff" },
  });
}

/** LinkedIn "Add to profile" deep link for a certificate. */
export function linkedInAddToProfileUrl(input: {
  name: string;
  code: string;
  issuedAt: string;
  url: string;
  organizationName?: string;
}) {
  const d = new Date(input.issuedAt);
  const params = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: input.name,
    organizationName: input.organizationName ?? "BuildX — GDG on Campus SVCE",
    issueYear: String(d.getUTCFullYear()),
    issueMonth: String(d.getUTCMonth() + 1),
    certUrl: input.url,
    certId: input.code,
  });
  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}

export type CertificateField = {
  key: string;
  x: number;
  y: number;
  fontSize: number;
  align: "left" | "center" | "right";
};
