import { requirePermission } from "@buildx/auth/server";
import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "API keys" };

export default async function Page() {
  await requirePermission("api_keys:write");
  return (
    <PlaceholderPage
      title="API keys"
      description="Scoped keys for partner integrations."
      team="admin"
      issue="ADMIN-48"
      capabilities={[
        "Create key (hash stored, shown once)",
        "Scopes + expiry",
        "Revoke + last-used tracking",
      ]}
    />
  );
}
