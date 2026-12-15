import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@buildx/ui/components/card";
import { Button } from "@buildx/ui/components/button";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Verify your email" };

export default async function SignupVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string | string[]; next?: string | string[] }>;
}) {
  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email : "";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Verify your SVCE email</CardTitle>
        <CardDescription>
          Check {email ? <strong>{email}</strong> : "your inbox"} and complete the verification
          link.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild className="w-full">
          <Link href="/login">Return to sign in</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
