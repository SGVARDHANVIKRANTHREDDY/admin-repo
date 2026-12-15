import { createClient } from "@buildx/db/server";
import { isVerifiedStudentEmail } from "@buildx/auth/email-policy";
import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { getRoleRedirect } from "@/lib/auth-redirect";
import { env } from "@/env";

/** Magic-link / email-change confirmation (token_hash flow, works across devices). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next"));
  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      const { data } = await supabase.auth.getUser();
      if (isVerifiedStudentEmail(data.user?.email, data.user?.email_confirmed_at)) {
        const destination = await getRoleRedirect(
          supabase,
          data.user!.id,
          next,
          env.NEXT_PUBLIC_ADMIN_URL,
        );
        return NextResponse.redirect(destination);
      }
      await supabase.auth.signOut();
      return NextResponse.redirect(`${origin}/login?error=domain`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=auth`);
}
