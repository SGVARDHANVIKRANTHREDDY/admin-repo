"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { useAction } from "next-safe-action/hooks";
import { Send } from "lucide-react";
import { createGuidanceRequestAction } from "./actions";

export function GuidanceForm() {
  const action = useAction(createGuidanceRequestAction, {
    onSuccess: () => toast.success("Guidance request created."),
    onError: ({ error }) =>
      toast.error(error.serverError ?? "Could not create the guidance request."),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Request Project Guidance</CardTitle>
        <CardDescription>Send a support request to the BuildX team.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            action.execute({
              subject: String(form.get("subject") ?? ""),
              abstract: String(form.get("abstract") ?? ""),
              contactPhone: String(form.get("contactPhone") ?? "") || undefined,
              repoUrl: String(form.get("repoUrl") ?? "") || undefined,
            });
          }}
        >
          <FormField id="subject" label="Subject">
            <Input id="subject" name="subject" required minLength={5} maxLength={200} />
          </FormField>
          <FormField id="abstract" label="Problem and questions">
            <Textarea
              id="abstract"
              name="abstract"
              required
              minLength={15}
              maxLength={5000}
              rows={5}
            />
          </FormField>
          <FormField id="repoUrl" label="Repository or prototype URL">
            <Input id="repoUrl" name="repoUrl" type="url" />
          </FormField>
          <FormField id="contactPhone" label="Contact phone">
            <Input id="contactPhone" name="contactPhone" type="tel" />
          </FormField>
          <div className="flex justify-end">
            <Button type="submit" disabled={action.isPending}>
              <Send className="size-4" aria-hidden />
              {action.isPending ? "Submitting..." : "Submit guidance request"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
