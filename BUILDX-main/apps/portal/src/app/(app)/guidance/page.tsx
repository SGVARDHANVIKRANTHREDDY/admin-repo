import { requireAccess } from "@buildx/auth/server";
import { createClient } from "@buildx/db/server";
import { EmptyState } from "@/components/blocks/states";
import { PageHeader } from "@/components/blocks/page-header";
import { StatusBadge } from "@/components/blocks/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MessageSquare } from "lucide-react";
import type { Metadata } from "next";
import { GuidanceForm } from "./guidance-form";

export const metadata: Metadata = { title: "Project Guidance" };

export default async function GuidancePage() {
  const access = await requireAccess();
  const supabase = await createClient();
  const { data: tickets, error } = await supabase
    .from("buildx_support_tickets")
    .select("id, ticket_number, subject, description, status, created_at")
    .eq("submitted_by", access.userId)
    .order("created_at", { ascending: false });
  if (error) throw error;

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Project Guidance"
        description="Submit questions and track responses from the BuildX team."
      />
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <GuidanceForm />
        </div>
        <div className="grid gap-4 lg:col-span-7">
          <h2 className="text-base font-semibold">Your guidance requests</h2>
          {!tickets?.length ? (
            <EmptyState
              icon={MessageSquare}
              title="No guidance requests"
              description="You have not submitted a guidance request."
            />
          ) : (
            tickets.map((ticket) => (
              <Card key={ticket.id}>
                <CardHeader className="flex-row items-start justify-between">
                  <div>
                    <CardTitle className="text-base">{ticket.subject}</CardTitle>
                    <p className="text-muted-foreground text-xs">#{ticket.ticket_number}</p>
                  </div>
                  <StatusBadge status={ticket.status} />
                </CardHeader>
                <CardContent className="grid gap-2 text-sm">
                  <p className="text-muted-foreground whitespace-pre-line">{ticket.description}</p>
                  <p className="text-muted-foreground text-xs">
                    Submitted {new Date(ticket.created_at).toLocaleString()}
                  </p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
