import { z } from "zod";
import { uuid } from "./common";

export const issueCertificatesSchema = z.object({
  templateId: uuid,
  title: z.string().trim().min(3).max(140),
  recipientIds: z.array(uuid).min(1).max(1000),
  eventId: uuid.optional(),
  projectId: uuid.optional(),
  identityId: uuid.optional(),
  attachPdf: z.boolean().default(false),
});
export type IssueCertificatesInput = z.input<typeof issueCertificatesSchema>;

export const revokeCertificateSchema = z.object({
  certificateId: uuid,
  reason: z.string().trim().min(3).max(500),
});
