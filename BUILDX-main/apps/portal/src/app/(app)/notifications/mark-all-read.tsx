"use client";

import { Button } from "@buildx/ui/components/button";
import { CheckCheck } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { markAllReadAction } from "./actions";

export function MarkAllReadButton({ disabled }: { disabled?: boolean }) {
  const { execute, isPending } = useAction(markAllReadAction);
  return (
    <Button variant="outline" size="sm" disabled={disabled || isPending} onClick={() => execute()}>
      <CheckCheck className="size-4" aria-hidden /> Mark all read
    </Button>
  );
}
