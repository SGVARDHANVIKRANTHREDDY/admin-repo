import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginCard } from "@/components/auth/LoginCard";
import { env } from "@/env";
import { resolveCurrentSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Staff sign-in" };

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const session = await resolveCurrentSession();
  const sp = await searchParams;
  const next =
    typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//")
      ? sp.next
      : "/";

  if (!session.signedOut && session.user) {
    redirect(next);
  }

  const portalHref = env.NEXT_PUBLIC_APP_URL
    ? `${env.NEXT_PUBLIC_APP_URL}/login?next=${encodeURIComponent(`${env.NEXT_PUBLIC_ADMIN_URL}${next}`)}`
    : undefined;

  return <LoginCard nextPath={next} portalHref={portalHref} />;
}
