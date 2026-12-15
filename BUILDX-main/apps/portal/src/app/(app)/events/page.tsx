import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Events" };

export default function Page() {
  return (
    <PlaceholderPage
      title="Events"
      description="Register for hackathons, workshops and demo days."
      team="portal"
      issue="PORTAL-25"
      capabilities={[
        "Upcoming events + register (event_registrations)",
        "My tickets with QR (ticket_code)",
        "Calendar export (.ics)",
      ]}
    />
  );
}
