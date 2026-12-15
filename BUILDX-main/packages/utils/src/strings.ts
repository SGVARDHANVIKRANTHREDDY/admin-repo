/** URL-safe slug: lowercase ASCII, hyphen separated, max 80 chars. */
export function slugify(input: string) {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function emailDomain(email: string) {
  return email.trim().toLowerCase().split("@")[1] ?? "";
}

/** True when the email's domain equals, or is a subdomain of, one of the allowed domains. */
export function isAllowedEmailDomain(email: string, allowed: readonly string[]) {
  const domain = emailDomain(email);
  if (!domain) return false;
  return allowed.some((d) => {
    const a = d.toLowerCase();
    return domain === a || domain.endsWith(`.${a}`);
  });
}

export function truncate(s: string, max: number) {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

export function normalizeRepoUrl(url: string) {
  return url
    .trim()
    .toLowerCase()
    .replace(/\/+$/, "")
    .replace(/\.git$/, "");
}

/** Short human-friendly id, e.g. certificate numbers: BX-2026-7K3QF9. */
export function shortCode(prefix: string, length = 6) {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  const body = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `${prefix}-${new Date().getFullYear()}-${body}`;
}
