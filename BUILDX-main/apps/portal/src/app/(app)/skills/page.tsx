import { requireAccess } from "@buildx/auth/server";
import { createClient } from "@buildx/db/server";
import { EmptyState } from "@buildx/ui/blocks/states";
import { PageHeader } from "@buildx/ui/blocks/page-header";
import { Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { SkillsForm } from "./skills-form";

export const metadata: Metadata = { title: "Skills" };

export default async function SkillsPage() {
  const access = await requireAccess();
  const supabase = await createClient();
  const { data: skills, error } = await supabase
    .from("student_skills")
    .select("id, skill_name")
    .eq("student_id", access.userId)
    .order("skill_name");
  if (error) throw error;
  const items = (skills ?? []).map((skill) => ({ id: skill.id, name: skill.skill_name }));

  return (
    <div className="grid gap-6">
      <PageHeader title="Skills" description="Skills saved to your real student profile." />
      <SkillsForm skills={items} />
      {!items.length ? (
        <EmptyState
          icon={Sparkles}
          title="No skills yet"
          description="Add a skill to improve project discovery and collaboration."
        />
      ) : null}
    </div>
  );
}
