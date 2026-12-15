import { UIProviders } from "@buildx/ui/blocks/theme";
import type { Metadata, Viewport } from "next";
import { DM_Sans, Geist, Geist_Mono, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { AppShell } from "@/components/AppShell";
import { BuildXProvider } from "@/context/BuildXContext";
import { resolveCurrentSession } from "@/lib/auth";
import { createEmptyBuildXState } from "@/lib/config/platform";
import { getPublicBuildXState } from "@/lib/server-store";
import { getSupabaseDiagnostics, SupabaseConfigError } from "@/lib/supabase/env";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-geist-sans", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});
const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_ADMIN_URL ?? "https://admin.buildxsvce.me"),
  title: { default: "BuildX Admin Console", template: "%s · BuildX Admin" },
  description:
    "Institutional SaaS platform for managing student accounts, academic departments, project approvals, ticket management, audit trails, email campaigns, analytics, and role-based access control.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#141b2d" },
  ],
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const diag = getSupabaseDiagnostics();

  let initialSignedOut = true;
  let initialAuthState: "authenticated" | "signed_out" | "missing_profile" | "inactive_profile" =
    "signed_out";
  let initialAuthEmail: string | undefined;
  let initialState = createEmptyBuildXState();
  let configError: { message: string; missingVars: string[] } | null = null;

  if (!diag.publicConfigured) {
    configError = {
      message:
        "Supabase configuration is required for BuildX Admin. Set the environment variables below in your .env.local and restart the server.",
      missingVars: diag.missingAdminVars,
    };
  } else {
    try {
      const session = await resolveCurrentSession();
      initialSignedOut = session.signedOut || !session.user;
      initialAuthState =
        session.authState ?? (initialSignedOut ? "signed_out" : "authenticated");
      initialAuthEmail = session.authEmail;
      initialState = await getPublicBuildXState(session.user);
    } catch (err) {
      if (err instanceof SupabaseConfigError) {
        configError = {
          message: err.message,
          missingVars: err.missingVars,
        };
      } else {
        initialSignedOut = true;
        initialState = createEmptyBuildXState();
      }
    }
  }

  return (
    <html
      lang="en"
      data-page="dashboard"
      suppressHydrationWarning
      className={`${sans.variable} ${mono.variable} ${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-svh bg-slate-50 font-sans text-slate-900 antialiased" suppressHydrationWarning>
        <NuqsAdapter>
          <UIProviders nonce={nonce}>
            {configError ? (
              <main className="flex min-h-screen items-center justify-center bg-[#f4f7fc] p-6">
                <section className="w-full max-w-xl rounded-2xl border border-rose-200 bg-white p-8 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
                    BuildX Admin · Backend Configuration Required
                  </p>
                  <h1 className="mt-2 font-display text-2xl font-bold text-slate-900">
                    Supabase Connection Not Configured
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {configError.message}
                  </p>
                  <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold text-slate-700">
                      Missing environment variables in <code className="font-mono">.env.local</code>:
                    </p>
                    <ul className="mt-2 space-y-1 font-mono text-xs text-rose-700">
                      {configError.missingVars.map((v) => (
                        <li key={v}>• {v}</li>
                      ))}
                    </ul>
                  </div>
                  <p className="mt-4 text-xs text-slate-500">
                    Populate credentials for your <strong>BuildX</strong> Supabase project in{" "}
                    <code className="font-mono">.env.local</code> and restart the server.
                  </p>
                </section>
              </main>
            ) : (
              <BuildXProvider
                initialState={initialState}
                initialSignedOut={initialSignedOut}
                initialAuthState={initialAuthState}
                initialAuthEmail={initialAuthEmail}
              >
                <AppShell>{children}</AppShell>
              </BuildXProvider>
            )}
          </UIProviders>
        </NuqsAdapter>
      </body>
    </html>
  );
}
