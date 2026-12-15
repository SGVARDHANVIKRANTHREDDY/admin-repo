import { requirePermission } from "@buildx/auth/server";
import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Media" };

export default async function Page() {
  await requirePermission("media:write");
  return (
    <PlaceholderPage
      title="Media"
      description="Everything uploaded to R2 (public + private buckets)."
      team="admin"
      issue="ADMIN-45"
      capabilities={[
        "Browse media_assets with previews",
        "Moderate / delete (removes R2 object)",
        "Orphan cleanup job",
      ]}
    />
  );
}
