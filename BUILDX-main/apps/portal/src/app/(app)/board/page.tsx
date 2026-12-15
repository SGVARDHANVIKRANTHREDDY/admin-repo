import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Collab board" };

export default function Page() {
  return (
    <PlaceholderPage
      title="Collab board"
      description="Find teammates or join a project that needs your skills."
      team="portal"
      issue="PORTAL-22"
      capabilities={[
        "collab_posts feed with skill filters (nuqs)",
        "Create / close a post",
        "Express interest → notification to author",
      ]}
    />
  );
}
