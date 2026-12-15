import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Help" };

export default function Page() {
  return (
    <PlaceholderPage
      title="Help"
      description="FAQs and support tickets."
      team="portal"
      issue="PORTAL-28"
      capabilities={[
        "FAQs from faqs table",
        "Open a support ticket (support_tickets source portal)",
        "Ticket thread with staff replies",
      ]}
    />
  );
}
