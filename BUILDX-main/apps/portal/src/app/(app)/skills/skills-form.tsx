"use client";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { useAction } from "next-safe-action/hooks";
import { addSkillAction, removeSkillAction } from "./actions";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";

export function SkillsForm({ skills }: { skills: { id: string; name: string }[] }) {
  const action = useAction(addSkillAction, {
    onSuccess: () => toast.success("Skill saved."),
    onError: ({ error }) => toast.error(error.serverError ?? "Could not save skill."),
  });
  const remove = useAction(removeSkillAction, {
    onSuccess: () => toast.success("Skill removed."),
    onError: ({ error }) => toast.error(error.serverError ?? "Could not remove skill."),
  });
  return (
    <div className="grid gap-4">
      <form
        className="flex items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          action.execute({ name: String(form.get("name") ?? "") });
          event.currentTarget.reset();
        }}
      >
        <div className="min-w-64 flex-1">
          <FormField id="name" label="Add a skill">
            <Input id="name" name="name" required maxLength={40} />
          </FormField>
        </div>
        <Button type="submit" disabled={action.isPending}>
          {action.isPending ? "Saving…" : "Add skill"}
        </Button>
      </form>
      {skills.length ? (
        <div className="flex flex-wrap gap-2">
          {skills.map((skill) => (
            <Badge key={skill.id} variant="secondary" className="gap-1 pr-1">
              {skill.name}
              <button
                type="button"
                aria-label={`Remove ${skill.name}`}
                disabled={remove.isPending}
                onClick={() => remove.execute({ skillId: skill.id })}
                className="hover:bg-muted ml-1 inline-flex size-5 items-center justify-center rounded-full"
              >
                <X className="size-3" aria-hidden />
              </button>
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}
