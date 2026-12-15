import { requirePermission } from "@buildx/auth/server";
import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Badges" };

export default async function Page() {
  await requirePermission("badges:write");
  return (
    <PlaceholderPage
      title="Badges"
      description="Achievement badges shown on maker profiles."
      team="admin"
      issue="ADMIN-39"
      capabilities={[
        "Badge CRUD with icon upload",
        "Award / revoke (user_badges)",
        "Auto-award rules (e.g. first published project)",
      ]}
    />
  );
}
