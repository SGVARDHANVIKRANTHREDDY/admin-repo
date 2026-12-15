import { createClient } from "@buildx/db/server";
import { type NextRequest, NextResponse } from "next/server";

/** POST-only so a cross-site GET can't log users out. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL("/login", request.nextUrl.origin), { status: 303 });
}
