import { requirePermission } from "@buildx/auth/server";
import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mentors" };

export default async function Page() {
  await requirePermission("mentors:write");
  return (
    <PlaceholderPage
      title="Mentors"
      description="Assign faculty mentors to projects and teams."
      team="admin"
      issue="ADMIN-34"
      capabilities={[
        "Mentor directory + load balancing",
        "Assign mentor to project (assigned_reviewer_id / mentor link)",
        "Mentor availability",
      ]}
    />
  );
}
