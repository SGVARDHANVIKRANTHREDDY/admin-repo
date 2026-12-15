"use server";

import { actionClient } from "@buildx/auth/actions";
import { createClient } from "@buildx/db/server";
import { AppError } from "@buildx/utils";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/env";
import { safeNext } from "@/lib/safe-next";

const signupSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email()
      .refine((email) => email.endsWith("@svce.edu.in"), "Use your @svce.edu.in college email."),
    rollNumber: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{6,32}$/, "Enter a valid SVCE roll number."),
    phoneNumber: z
      .string()
      .trim()
      .regex(/^(\+91)?[6-9][0-9]{9}$/, "Enter a valid Indian mobile number."),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters.")
      .regex(/[A-Z]/, "Include an uppercase letter.")
      .regex(/[a-z]/, "Include a lowercase letter.")
      .regex(/[0-9]/, "Include a number."),
    confirmPassword: z.string(),
    next: z.string().optional(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const signupAction = actionClient
  .metadata({ actionName: "auth.signup" })
  .inputSchema(signupSchema)
  .action(async ({ parsedInput }) => {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email: parsedInput.email,
      password: parsedInput.password,
      options: {
        emailRedirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/confirm?next=${encodeURIComponent(safeNext(parsedInput.next))}`,
        data: {
          full_name: parsedInput.fullName,
          roll_number: parsedInput.rollNumber,
          phone_number: parsedInput.phoneNumber,
        },
      },
    });
    if (error) {
      throw new AppError(error.status === 429 ? "RATE_LIMITED" : "VALIDATION", error.message);
    }
    if (data.session) {
      redirect(safeNext(parsedInput.next));
    }
    redirect(
      `/signup/verify?email=${encodeURIComponent(parsedInput.email)}&next=${encodeURIComponent(safeNext(parsedInput.next))}`,
    );
  });
