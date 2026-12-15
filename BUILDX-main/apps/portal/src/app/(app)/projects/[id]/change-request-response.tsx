"use client";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { useAction } from "next-safe-action/hooks";
import { respondToChangeRequestAction } from "../actions";

export function ChangeRequestResponse({ requestId }: { requestId: string }) {
  const action = useAction(respondToChangeRequestAction, {
    onSuccess: () => toast.success("Response submitted. The project is now under review."),
    onError: ({ error }) => toast.error(error.serverError ?? "Could not submit the response."),
  });

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const message = String(new FormData(event.currentTarget).get("message") ?? "");
        action.execute({ requestId, message });
      }}
    >
      <Textarea name="message" rows={5} required minLength={1} maxLength={5000} />
      <div className="flex justify-end">
        <Button type="submit" disabled={action.isPending}>
          {action.isPending ? "Submitting..." : "Submit response"}
        </Button>
      </div>
    </form>
  );
}
