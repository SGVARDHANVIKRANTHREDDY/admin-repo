import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="bg-muted/40 grid min-h-svh place-items-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <Link
          href={process.env.NEXT_PUBLIC_SITE_URL ?? "/"}
          className="block text-center text-xl font-bold tracking-tight"
        >
          Build<span className="text-accent-brand">X</span>
        </Link>
        {children}
      </div>
    </main>
  );
}
