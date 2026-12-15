"use client";

import { ErrorState } from "@/components/blocks/states";
import { Button } from "@/components/ui/button";

export default function PortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorState
      title="We hit a snag loading this view"
      description={error.message}
      action={<Button onClick={reset}>Try again</Button>}
    />
  );
}
