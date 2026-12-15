import { EmptyState } from "@/components/blocks/states";
import { Button } from "@/components/ui/button";
import { Compass } from "lucide-react";
import Link from "next/link";

export default function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="The student portal route or project you requested does not exist."
      action={
        <Button asChild>
          <Link href="/">Return Home</Link>
        </Button>
      }
    />
  );
}
