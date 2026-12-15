import { z } from "zod";
import { optionalUrl } from "./common";

export const onboardingSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  rollNumber: z.string().trim().min(3).max(32),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^(\+91)?[6-9][0-9]{9}$/, "Enter a valid Indian mobile number."),
  skills: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  githubUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  bio: z.string().trim().max(500).optional(),
  consent: z.literal(true, { error: "You must accept the privacy policy to continue" }),
});
export type OnboardingInput = z.input<typeof onboardingSchema>;

export const profileVisibilitySchema = z.enum(["public", "campus", "private"]);
