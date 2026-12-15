import { requirePermission } from "@buildx/auth/server";
import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Feature flags" };

export default async function Page() {
  await requirePermission("feature_flags:write");
  return (
    <PlaceholderPage
      title="Feature flags"
      description="Roll features out by environment and role."
      team="admin"
      issue="ADMIN-49"
      capabilities={["Toggle flags per environment", "Target roles", "Change history in audit log"]}
    />
  );
}
