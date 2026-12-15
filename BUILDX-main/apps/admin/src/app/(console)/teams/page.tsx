import { requirePermission } from "@buildx/auth/server";
import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Teams" };

export default async function Page() {
  await requirePermission("teams:read");
  return (
    <PlaceholderPage
      title="Teams"
      description="All student teams across departments."
      team="admin"
      issue="ADMIN-33"
      capabilities={[
        "DataTable of teams with member counts",
        "Team detail: members, invites, projects",
        "Disband / transfer lead (teams:write)",
      ]}
    />
  );
}
