import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@buildx/ui/components/card";
import type { Metadata } from "next";
import { allowedDomains, env } from "@/env";
import { safeNext } from "@/lib/safe-next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  auth: "That sign-in link is invalid or has expired. Request a new code.",
  domain: "Only verified @svce.edu.in accounts can join BuildX.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : undefined);
  const error = typeof sp.error === "string" ? (ERRORS[sp.error] ?? ERRORS.auth) : undefined;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Sign in to BuildX</CardTitle>
        <CardDescription>
          Use your college email ({allowedDomains.map((d) => `@${d}`).join(", ")}). We&apos;ll email
          you a one-time code.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <LoginForm
          next={next}
          initialError={error}
          domains={allowedDomains}
          googleEnabled={env.NEXT_PUBLIC_ENABLE_GOOGLE_LOGIN === "true"}
          devPasswordEnabled={
            process.env.NODE_ENV !== "production" && env.ALLOW_DEV_PASSWORD_LOGIN === "true"
          }
        />
      </CardContent>
    </Card>
  );
}
