import { requirePermission } from "@buildx/auth/server";
import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Showcase" };

export default async function Page() {
  await requirePermission("showcase:write");
  return (
    <PlaceholderPage
      title="Showcase"
      description="Curate what the public site shows."
      team="admin"
      issue="ADMIN-31"
      capabilities={[
        "Featured order (featured_at) + unpublish",
        "Collections (collections, collection_items)",
        "SEO title/description overrides",
        "Revalidate public pages via revalidateSite()",
      ]}
    />
  );
}
