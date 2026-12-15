import { isAllowedEmailDomain } from "@buildx/utils";
import { z } from "zod";

export const uuid = z.uuid();
export const url = z.url({ protocol: /^https?$/ }).max(500);
export const optionalUrl = z
  .union([url, z.literal("")])
  .optional()
  .transform((v) => (v ? v : undefined));
export const handle = z
  .string()
  .min(3)
  .max(30)
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, "Use lowercase letters, numbers and hyphens");

/** Build a college-email schema for the configured domains (UI hint; the DB hook is authoritative). */
export function collegeEmail(domains: readonly string[]) {
  // Normalise first (pasted addresses often carry spaces/caps), then validate.
  return z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address"))
    .refine((v) => isAllowedEmailDomain(v, domains), {
      message: `Use your college email (${domains.map((d) => `@${d}`).join(", ")})`,
    });
}

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(20),
});
