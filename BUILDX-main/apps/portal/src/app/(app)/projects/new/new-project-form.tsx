"use client";

import { Button } from "@buildx/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@buildx/ui/components/card";
import { FormField } from "@buildx/ui/components/form-field";
import { Input, Textarea } from "@buildx/ui/components/input";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/ui/sonner";
import { firstError } from "@/lib/action-errors";
import { createProjectAction, searchStudentsAction } from "../actions";

const list = (value: string) => [
  ...new Set(
    value
      .split(/[,\n]/)
      .map((item) => item.trim())
      .filter(Boolean),
  ),
];

export function NewProjectForm() {
  const router = useRouter();
  const [submissionType, setSubmissionType] = useState<"individual" | "team">("individual");
  const [searchText, setSearchText] = useState("");
  const [selectedStudents, setSelectedStudents] = useState<
    { student_id: string; full_name: string; roll_number: string }[]
  >([]);
  const create = useAction(createProjectAction, {
    onSuccess: ({ data }) => {
      if (!data) {
        toast.error("Project submission completed, but no project ID was returned.");
        return;
      }
      if (data.auditRecorded) {
        toast.success("Project submitted for review.");
      } else {
        toast.warning("Project submitted, but its audit log could not be recorded.");
      }
      router.push(`/projects/${data.projectId}`);
    },
    onError: ({ error }) => toast.error(firstError(error) ?? "Could not submit the project."),
  });
  const search = useAction(searchStudentsAction);

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Submission details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <FormField id="submissionType" label="Submission type">
            <div className="flex gap-2">
              {(["individual", "team"] as const).map((type) => (
                <Button
                  key={type}
                  type="button"
                  size="sm"
                  variant={submissionType === type ? "default" : "outline"}
                  aria-pressed={submissionType === type}
                  onClick={() => {
                    setSubmissionType(type);
                    if (type === "individual") setSelectedStudents([]);
                  }}
                >
                  {type === "individual" ? "Individual" : "Team"}
                </Button>
              ))}
            </div>
          </FormField>
          {submissionType === "team" ? (
            <section className="grid gap-3" aria-label="Select team members">
              <FormField
                id="studentSearch"
                label="Find teammates"
                description="Search by name or roll number."
              >
                <div className="flex gap-2">
                  <Input
                    id="studentSearch"
                    value={searchText}
                    onChange={(event) => setSearchText(event.target.value)}
                    maxLength={80}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={search.isPending || searchText.trim().length < 2}
                    onClick={() => search.execute({ query: searchText.trim() })}
                  >
                    {search.isPending ? "Searching…" : "Search"}
                  </Button>
                </div>
              </FormField>
              {search.result.data?.length ? (
                <ul className="grid gap-2">
                  {search.result.data.map((student) => {
                    const selected = selectedStudents.some(
                      (item) => item.student_id === student.student_id,
                    );
                    return (
                      <li key={student.student_id}>
                        <Button
                          type="button"
                          variant={selected ? "secondary" : "outline"}
                          size="sm"
                          aria-pressed={selected}
                          onClick={() =>
                            setSelectedStudents((current) => {
                              const isSelected = current.some(
                                (item) => item.student_id === student.student_id,
                              );
                              return isSelected
                                ? current.filter((item) => item.student_id !== student.student_id)
                                : [...current, student];
                            })
                          }
                        >
                          {student.full_name} · {student.roll_number}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              {search.result.serverError ? (
                <p role="alert" className="text-danger text-sm">
                  {firstError(search.result)}
                </p>
              ) : null}
              <p className="text-muted-foreground text-sm">
                Selected:{" "}
                {selectedStudents.length
                  ? selectedStudents.map((student) => student.full_name).join(", ")
                  : "no teammates"}
              </p>
            </section>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Project</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <FormField id="title" label="Project title">
            <Input id="title" name="title" form="project-submission" required maxLength={120} />
          </FormField>
          <FormField
            id="description"
            label="Description"
            description="Explain the problem and what your project does."
          >
            <Textarea
              id="description"
              name="description"
              form="project-submission"
              rows={7}
              required
              maxLength={10000}
            />
          </FormField>
          <FormField id="category" label="Category">
            <Input id="category" name="category" form="project-submission" maxLength={80} />
          </FormField>
          <FormField id="technologies" label="Technologies" description="Comma-separated values.">
            <Input
              id="technologies"
              name="technologies"
              form="project-submission"
              maxLength={1000}
            />
          </FormField>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField id="githubUrl" label="GitHub URL">
              <Input id="githubUrl" name="githubUrl" form="project-submission" type="url" />
            </FormField>
            <FormField id="demoUrl" label="Demo URL">
              <Input id="demoUrl" name="demoUrl" form="project-submission" type="url" />
            </FormField>
          </div>
        </CardContent>
      </Card>

      <form
        id="project-submission"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const memberIds = form.getAll("memberIds").map(String);
          if (submissionType === "team" && memberIds.length === 0) {
            toast.error("Choose at least one teammate before submitting.");
            return;
          }
          create.execute({
            title: String(form.get("title") ?? ""),
            description: String(form.get("description") ?? ""),
            submissionType,
            memberIds,
            category: String(form.get("category") ?? ""),
            technologies: list(String(form.get("technologies") ?? "")),
            githubUrl: String(form.get("githubUrl") ?? ""),
            demoUrl: String(form.get("demoUrl") ?? ""),
          });
        }}
      >
        {selectedStudents.map((student) => (
          <input
            key={student.student_id}
            type="hidden"
            name="memberIds"
            value={student.student_id}
          />
        ))}
        {create.result.serverError ? (
          <p role="alert" className="text-danger text-sm font-medium">
            {firstError(create.result)}
          </p>
        ) : null}
        <div className="flex justify-end">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? "Submitting…" : "Submit for review"}
          </Button>
        </div>
      </form>
    </div>
  );
}
