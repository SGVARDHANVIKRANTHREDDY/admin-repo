export const STUDENT_EMAIL_DOMAIN = "svce.edu.in";

/** Exact-match check for the institutional student address domain. */
export function hasStudentEmailDomain(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const at = normalized.lastIndexOf("@");
  return at > 0 && normalized.slice(at + 1) === STUDENT_EMAIL_DOMAIN;
}

/** A student identity is usable only after Supabase has confirmed its email address. */
export function isVerifiedStudentEmail(
  email: string | null | undefined,
  emailConfirmedAt: string | null | undefined,
): boolean {
  return Boolean(emailConfirmedAt) && hasStudentEmailDomain(email);
}
