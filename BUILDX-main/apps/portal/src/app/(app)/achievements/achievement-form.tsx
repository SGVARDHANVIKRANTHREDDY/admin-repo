"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { useAction } from "next-safe-action/hooks";
import { saveAchievementAction } from "./actions";

export function AchievementForm() {
  const action = useAction(saveAchievementAction, {
    onSuccess: () => toast.success("Achievement saved."),
    onError: ({ error }) => toast.error(error.serverError ?? "Could not save achievement."),
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Add achievement</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            action.execute({
              title: String(form.get("title") ?? ""),
              description: String(form.get("description") ?? "") || undefined,
              issuedBy: String(form.get("issuedBy") ?? "") || undefined,
              awardedAt: String(form.get("awardedAt") ?? "") || undefined,
            });
          }}
        >
          <FormField id="title" label="Title">
            <Input id="title" name="title" required maxLength={160} />
          </FormField>
          <FormField id="issuedBy" label="Issued by">
            <Input id="issuedBy" name="issuedBy" maxLength={160} />
          </FormField>
          <FormField id="awardedAt" label="Award date">
            <Input id="awardedAt" name="awardedAt" type="date" />
          </FormField>
          <FormField id="description" label="Description">
            <Textarea id="description" name="description" maxLength={1000} rows={3} />
          </FormField>
          <div className="flex justify-end">
            <Button type="submit" disabled={action.isPending}>
              {action.isPending ? "Saving…" : "Save achievement"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
