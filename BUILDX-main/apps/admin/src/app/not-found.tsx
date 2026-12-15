import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function NotFound() {
  return (
    <Card className="mx-auto mt-10 max-w-lg shadow-none">
      <CardContent className="flex flex-col items-center px-6 py-12 text-center">
        <p className="font-mono text-xs font-semibold text-[var(--bx-accent-soft-text)]">
          404 · Route not found
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900">
          Page not available
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          The admin console route you requested does not exist or has moved.
        </p>
        <Link href="/" prefetch={false} className="mt-5">
          <Button type="button" className="gap-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Dashboard
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
