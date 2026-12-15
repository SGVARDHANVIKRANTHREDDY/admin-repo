import { requireAccess } from "@buildx/auth/server";
import { createClient } from "@buildx/db/server";
import { EmptyState } from "@buildx/ui/blocks/states";
import { PageHeader } from "@buildx/ui/blocks/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@buildx/ui/components/card";
import { Trophy } from "lucide-react";
import type { Metadata } from "next";
import { AchievementForm } from "./achievement-form";

export const metadata: Metadata = { title: "Achievements" };

export default async function AchievementsPage() {
  const access = await requireAccess();
  const supabase = await createClient();
  const { data: records, error } = await supabase
    .from("student_achievements")
    .select("id, title, description, issuing_organization, achieved_on")
    .eq("student_id", access.userId)
    .order("achieved_on", { ascending: false });
  if (error) throw error;

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Achievements"
        description="Awards and achievements saved to your profile."
      />
      <AchievementForm />
      {!records?.length ? (
        <EmptyState
          icon={Trophy}
          title="No achievements yet"
          description="Add awards, competitions and recognitions."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {records.map((record) => (
            <Card key={record.id}>
              <CardHeader>
                <CardTitle className="text-base">{record.title}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-1 text-sm">
                {record.description ? <p>{record.description}</p> : null}
                {record.issuing_organization ? (
                  <p className="text-muted-foreground">{record.issuing_organization}</p>
                ) : null}
                {record.achieved_on ? (
                  <p className="text-muted-foreground">{record.achieved_on}</p>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
