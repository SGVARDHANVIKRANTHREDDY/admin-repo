import { requireAccess } from "@buildx/auth/server";
import { getProfile } from "@buildx/db/queries/people";
import { createClient } from "@buildx/db/server";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@buildx/ui/components/card";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const access = await requireAccess({ next: "/onboarding" });
  const supabase = await createClient();
  const profile = await getProfile(supabase, access.userId);
  if (profile?.full_name && profile.roll_number) redirect("/");

  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Welcome to BuildX 👋</CardTitle>
          <CardDescription>
            Set up your maker profile. You can change everything later in Settings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OnboardingForm
            defaults={{
              fullName: profile?.full_name ?? "",
              rollNumber: profile?.roll_number ?? "",
              phoneNumber: profile?.phone_number ?? "",
            }}
          />
        </CardContent>
      </Card>
    </main>
  );
}
