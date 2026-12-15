"use client";

import { ErrorState } from "@buildx/ui/blocks/states";
import { Button } from "@buildx/ui/components/button";
import { useEffect } from "react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // TODO(platform): report to Sentry.
    console.error(error);
  }, [error]);
  return <ErrorState digest={error.digest} action={<Button onClick={reset}>Try again</Button>} />;
}
