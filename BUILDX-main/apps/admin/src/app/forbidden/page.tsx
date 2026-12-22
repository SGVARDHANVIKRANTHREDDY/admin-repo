import Link from "next/link";
import { Button } from "@buildx/ui/components/button";

export default function Forbidden() {
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-muted-foreground font-mono text-sm">403</p>
      <h1 className="text-2xl font-semibold">Staff access required</h1>
      <p className="text-muted-foreground">
        Your account doesn&apos;t have a role that can open this page. Ask a BuildX admin to grant
        access.
      </p>
      <div className="flex gap-2">
        {process.env.NEXT_PUBLIC_APP_URL ? (
          <Button asChild variant="outline">
            <a href={process.env.NEXT_PUBLIC_APP_URL}>Go to portal</a>
          </Button>
        ) : null}
        <Button asChild variant="ghost">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    </main>
  );
}
