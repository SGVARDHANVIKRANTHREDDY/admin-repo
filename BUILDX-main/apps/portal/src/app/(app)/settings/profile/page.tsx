import { requireAccess } from "@buildx/auth/server";
import { createClient } from "@buildx/db/server";
import { PageHeader } from "@buildx/ui/blocks/page-header";
import { Card, CardContent } from "@buildx/ui/components/card";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Edit profile" };

export default async function EditProfilePage() {
  const access = await requireAccess();
  const supabase = await createClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, bio")
    .eq("id", access.userId)
    .maybeSingle();
  const { data: links, error: linksError } = await supabase
    .from("student_professional_links")
    .select("platform, url")
    .eq("student_id", access.userId);

  if (error) throw error;
  if (linksError) throw linksError;
  if (!profile) notFound();

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Edit profile"
        description="Update the profile details shown to other BuildX students."
        breadcrumbs={[{ label: "My profile", href: "/profile" }, { label: "Edit" }]}
      />
      <Card>
        <CardContent className="pt-6">
          <ProfileForm
            values={{
              fullName: profile.full_name ?? "",
              githubUrl: links?.find((link) => link.platform.toLowerCase() === "github")?.url ?? "",
              linkedinUrl:
                links?.find((link) => link.platform.toLowerCase() === "linkedin")?.url ?? "",
              bio: profile.bio ?? "",
              portfolioUrl:
                links?.find((link) => link.platform.toLowerCase() === "portfolio")?.url ?? "",
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
