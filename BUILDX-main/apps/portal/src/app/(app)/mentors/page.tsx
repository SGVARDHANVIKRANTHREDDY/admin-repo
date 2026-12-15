import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mentors" };

export default function Page() {
  return (
    <PlaceholderPage
      title="Mentors"
      description="Book time with faculty mentors and alumni."
      team="portal"
      issue="PORTAL-24"
      capabilities={[
        "Mentor directory (role faculty_mentor)",
        "Request mentorship on a project",
        "Office-hours calendar",
      ]}
    />
  );
}
