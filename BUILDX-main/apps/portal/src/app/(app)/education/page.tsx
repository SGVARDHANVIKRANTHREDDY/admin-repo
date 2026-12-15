import { requireAccess } from "@buildx/auth/server";
import { createClient } from "@buildx/db/server";
import { PageHeader } from "@buildx/ui/blocks/page-header";
import { EmptyState } from "@buildx/ui/blocks/states";
import { Card, CardContent, CardHeader, CardTitle } from "@buildx/ui/components/card";
import { GraduationCap } from "lucide-react";
import type { Metadata } from "next";
import { EducationForm } from "./education-form";

export const metadata: Metadata = { title: "Education" };

export default async function EducationPage() {
  const access = await requireAccess();
  const supabase = await createClient();
  const { data: records, error } = await supabase
    .from("education_details")
    .select("id, degree, program, semester, start_year, expected_graduation_year")
    .eq("user_id", access.userId)
    .order("start_year", { ascending: false });
  if (error) throw error;

  return (
    <div className="grid gap-6">
      <PageHeader title="Education" description="Your real academic records." />
      {!records?.length ? (
        <EmptyState
          icon={GraduationCap}
          title="No education details"
          description="Add your SVCE degree and academic years."
        />
      ) : (
        <div className="grid gap-3">
          {records.map((record) => (
            <Card key={record.id}>
              <CardHeader>
                <CardTitle className="text-base">
                  {[record.degree, record.program].filter(Boolean).join(" — ") || "Education"}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground text-sm">
                <p>
                  {record.start_year ?? "—"} – {record.expected_graduation_year ?? "—"}
                </p>
                {record.semester ? <p>{record.semester}</p> : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <EducationForm />
    </div>
  );
}
