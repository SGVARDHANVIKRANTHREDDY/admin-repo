"use server";

import { actionClient } from "@buildx/auth/actions";
import { createClient } from "@buildx/db/server";
import { AppError } from "@buildx/utils";
import { isVerifiedStudentEmail } from "@buildx/auth/email-policy";
import { getAccessResult } from "@buildx/auth/server";
import { collegeEmail } from "@buildx/validators";
import { redirect } from "next/navigation";
import { z } from "zod";
import { allowedDomains, env } from "@/env";
import { safeNext } from "@/lib/safe-next";

const emailSchema = z.object({ email: collegeEmail(["svce.edu.in"]), next: z.string().optional() });

const passwordLoginSchema = z.object({
  email: collegeEmail(["svce.edu.in"]),
  password: z.string().min(6),
  next: z.string().optional(),
});

async function redirectSignedInUser(next: string | undefined) {
  const result = await getAccessResult();
  if (!result.access) {
    const messages: Record<typeof result.reason, string> = {
      signed_out: "Your session could not be established. Please sign in again.",
      email_unconfirmed: "Verify your SVCE email before signing in.",
      role_lookup_failed: "Your account role could not be verified.",
      no_role: "No authorized account role is assigned to this user.",
      student_email_unverified: "Use a verified @svce.edu.in account.",
    };
    throw new AppError("FORBIDDEN", messages[result.reason]);
  }
  const { access } = result;
  if (
    access.roles.some(
      (assignment) => assignment.role === "super_admin" || assignment.role === "admin",
    )
  ) {
    redirect(new URL("/", env.NEXT_PUBLIC_ADMIN_URL).toString());
  }
  if (!access.roles.some((assignment) => assignment.role === "student")) {
    throw new AppError("FORBIDDEN", "This account does not have student access.");
  }
  redirect(safeNext(next));
}

export const passwordLoginAction = actionClient
  .metadata({ actionName: "auth.passwordLogin" })
  .inputSchema(passwordLoginSchema)
  .action(async ({ parsedInput }) => {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: parsedInput.email,
      password: parsedInput.password,
    });
    if (error) {
      throw new AppError(
        error.status === 400 ? "VALIDATION" : "VALIDATION",
        error.message.toLowerCase().includes("email not confirmed")
          ? "Verify your SVCE email before signing in."
          : "Email or password is incorrect.",
      );
    }
    const { data } = await supabase.auth.getUser();
    if (!isVerifiedStudentEmail(data.user?.email, data.user?.email_confirmed_at)) {
      await supabase.auth.signOut();
      throw new AppError("FORBIDDEN", "Use a verified @svce.edu.in account.");
    }
    await redirectSignedInUser(parsedInput.next);
  });

/** Step 1: email a 6-digit code (and magic link). The Before-User-Created hook enforces the domain server-side. */
export const sendOtpAction = actionClient
  .metadata({ actionName: "auth.sendOtp" })
  .inputSchema(emailSchema)
  .action(async ({ parsedInput }) => {
    const supabase = await createClient();
    const next = safeNext(parsedInput.next);
    const { error } = await supabase.auth.signInWithOtp({
      email: parsedInput.email,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/confirm?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      // Hook rejections surface as 4xx with our message; rate limits as 429.
      throw new AppError(
        error.status === 429 ? "RATE_LIMITED" : "VALIDATION",
        error.status === 429 ? "Too many attempts. Wait a minute and try again." : error.message,
      );
    }
    return { email: parsedInput.email };
  });

/** Step 2: verify the code. */
export const verifyOtpAction = actionClient
  .metadata({ actionName: "auth.verifyOtp" })
  .inputSchema(
    z.object({
      email: collegeEmail(["svce.edu.in"]),
      token: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
      next: z.string().optional(),
    }),
  )
  .action(async ({ parsedInput }) => {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      email: parsedInput.email,
      token: parsedInput.token,
      type: "email",
    });
    if (error) throw new AppError("VALIDATION", "That code is invalid or has expired.");
    const { data } = await supabase.auth.getUser();
    if (!isVerifiedStudentEmail(data.user?.email, data.user?.email_confirmed_at)) {
      await supabase.auth.signOut();
      throw new AppError("FORBIDDEN", "Use a verified @svce.edu.in account.");
    }
    await redirectSignedInUser(parsedInput.next);
  });

/** Google sign-in restricted to the college Workspace domain via `hd` (the DB hook re-checks). */
export const googleSignInAction = actionClient
  .metadata({ actionName: "auth.google" })
  .inputSchema(z.object({ next: z.string().optional() }))
  .action(async ({ parsedInput }) => {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/callback?next=${encodeURIComponent(safeNext(parsedInput.next))}`,
        queryParams: { hd: allowedDomains[0], prompt: "select_account" },
      },
    });
    if (error || !data.url)
      throw new AppError("INTERNAL", "Google sign-in is unavailable right now.");
    redirect(data.url);
  });

/** Local development only: password login for seeded users (see supabase/seed.sql). */
export const devPasswordAction = actionClient
  .metadata({ actionName: "auth.devPassword" })
  .inputSchema(
    z.object({
      email: collegeEmail(["svce.edu.in"]),
      password: z.string().min(6),
      next: z.string().optional(),
    }),
  )
  .action(async ({ parsedInput }) => {
    if (process.env.NODE_ENV === "production" || env.ALLOW_DEV_PASSWORD_LOGIN !== "true") {
      throw new AppError("FORBIDDEN", "Password login is disabled.");
    }
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: parsedInput.email,
      password: parsedInput.password,
    });
    if (error) throw new AppError("VALIDATION", error.message);
    const { data } = await supabase.auth.getUser();
    if (!isVerifiedStudentEmail(data.user?.email, data.user?.email_confirmed_at)) {
      await supabase.auth.signOut();
      throw new AppError("FORBIDDEN", "Use a verified @svce.edu.in account.");
    }
    await redirectSignedInUser(parsedInput.next);
  });

export const requestPasswordResetAction = actionClient
  .metadata({ actionName: "auth.requestPasswordReset" })
  .inputSchema(emailSchema)
  .action(async ({ parsedInput }) => {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(parsedInput.email, {
      redirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/confirm?next=%2Freset-password`,
    });
    if (error) throw new AppError("VALIDATION", error.message);
    return { email: parsedInput.email };
  });
