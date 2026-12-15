import { PageHeader } from "@buildx/ui/blocks/page-header";
import type { Metadata } from "next";
import { NewProjectForm } from "./new-project-form";

export const metadata: Metadata = { title: "New project" };

export default function NewProjectPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Submit a project"
        description="Submit your project directly for review. The live production workflow does not support drafts."
        breadcrumbs={[{ label: "My projects", href: "/projects" }, { label: "New" }]}
      />
      <NewProjectForm />
    </div>
  );
}
