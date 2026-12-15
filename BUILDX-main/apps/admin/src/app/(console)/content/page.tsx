import { requirePermission } from "@buildx/auth/server";
import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Content" };

export default async function Page() {
  await requirePermission("content:write");
  return (
    <PlaceholderPage
      title="Content"
      description="Blog posts, CMS pages, announcements and FAQs."
      team="admin"
      issue="ADMIN-38"
      capabilities={[
        "Rich-text editor (Tiptap) → posts / content_pages",
        "Draft → scheduled → published workflow",
        "Announcements to audiences (in-app + email)",
        "FAQ ordering",
      ]}
    />
  );
}
