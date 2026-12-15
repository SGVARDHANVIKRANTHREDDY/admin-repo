import { EmptyState } from "@buildx/ui/blocks/states";
import { Button } from "@buildx/ui/components/button";
import { SearchX } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Not found"
      description="This page doesn't exist, or you don't have access to it."
      action={
        <Button asChild>
          <Link href="/">Back home</Link>
        </Button>
      }
    />
  );
}
