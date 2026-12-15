import { requirePermission } from "@buildx/auth/server";
import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Taxonomy" };

export default async function Page() {
  await requirePermission("taxonomy:write");
  return (
    <PlaceholderPage
      title="Taxonomy"
      description="Tags, tech stacks and skills."
      team="admin"
      issue="ADMIN-32"
      capabilities={[
        "CRUD tags (domain / category / award)",
        "Merge duplicate tech stacks + skills",
        "Usage counts",
      ]}
    />
  );
}
