import { z } from "zod";
import { uuid } from "./common";

export const inviteTeammatesSchema = z.object({
  projectId: uuid,
  emails: z
    .array(z.email().transform((v) => v.toLowerCase()))
    .min(1)
    .max(8),
});

export const respondInviteSchema = z.object({
  token: z.string().min(16).max(128),
  accept: z.boolean(),
});
