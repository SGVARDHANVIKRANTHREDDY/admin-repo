import { createClient } from "@buildx/db/server";
import { isVerifiedStudentEmail } from "@buildx/auth/email-policy";
import { type NextRequest, NextResponse } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { getRoleRedirect } from "@/lib/auth-redirect";
import { env } from "@/env";

/** OAuth (PKCE) callback: exchanges ?code for a session cookie. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));
  const providerError = searchParams.get("error_description");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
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
  const reason = providerError?.toLowerCase().includes("domain") ? "domain" : "auth";
  return NextResponse.redirect(`${origin}/login?error=${reason}`);
}
