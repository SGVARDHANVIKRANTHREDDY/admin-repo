import { requirePermission } from "@buildx/auth/server";
import { PlaceholderPage } from "@buildx/ui/blocks/placeholder-page";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "CRM" };

export default async function Page() {
  await requirePermission("crm:read");
  return (
    <PlaceholderPage
      title="CRM"
      description="Partners, sponsors, recruiters and alumni."
      team="admin"
      issue="ADMIN-43"
      capabilities={[
        "Organizations + contacts",
        "Deals pipeline (kanban by deal_status)",
        "Activity timeline incl. inbox threads",
        "Partner enquiry leads from the public site",
      ]}
    />
  );
}
