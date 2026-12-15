import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Network" };

export default function Page() {
  return (
    <PlaceholderPage
      title="Network"
      description="Connect with makers across departments."
      team="portal"
      issue="PORTAL-23"
      capabilities={[
        "Search public_profiles by skill / department",
        "Connection requests (connections table)",
        "Endorse skills (endorsements)",
      ]}
    />
  );
}
