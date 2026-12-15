"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { useAction } from "next-safe-action/hooks";
import { saveEducationAction } from "./actions";

export function EducationForm() {
  const action = useAction(saveEducationAction, {
    onSuccess: () => toast.success("Education details saved."),
    onError: ({ error }) => toast.error(error.serverError ?? "Could not save education details."),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add education</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const numberValue = (name: string) => {
              const value = String(form.get(name) ?? "").trim();
              return value ? Number(value) : null;
            };
            action.execute({
              degree: String(form.get("degree") ?? "").trim() || null,
              program: String(form.get("program") ?? "").trim() || null,
              semester: String(form.get("semester") ?? "").trim() || null,
              startYear: numberValue("startYear"),
              expectedGraduationYear: numberValue("expectedGraduationYear"),
            });
          }}
        >
          <FormField id="degree" label="Degree">
            <Input id="degree" name="degree" maxLength={120} />
          </FormField>
          <FormField id="program" label="Programme / major">
            <Input id="program" name="program" maxLength={120} />
          </FormField>
          <FormField id="semester" label="Current semester">
            <Input id="semester" name="semester" maxLength={40} />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="startYear" label="Start year">
              <Input id="startYear" name="startYear" type="number" min={2000} max={2100} />
            </FormField>
            <FormField id="expectedGraduationYear" label="Expected graduation year">
              <Input
                id="expectedGraduationYear"
                name="expectedGraduationYear"
                type="number"
                min={2000}
                max={2100}
              />
            </FormField>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={action.isPending}>
              {action.isPending ? "Saving…" : "Save education"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
