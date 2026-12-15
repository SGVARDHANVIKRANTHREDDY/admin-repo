import { PageHeader } from "@buildx/ui/blocks/page-header";
import { Card, CardContent } from "@buildx/ui/components/card";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Notification preferences" };

export default function PreferencesPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Notification preferences"
        description="Delivery preferences are not available in the connected production schema."
        breadcrumbs={[{ label: "Notifications", href: "/notifications" }, { label: "Preferences" }]}
      />
      <Card>
        <CardContent className="text-muted-foreground pt-6 text-sm">
          The live database stores recipient notifications but has no per-user notification
          preferences table or RPC. This setting remains unavailable until a forward-only schema
          migration is reviewed and approved.
        </CardContent>
      </Card>
    </div>
  );
}
